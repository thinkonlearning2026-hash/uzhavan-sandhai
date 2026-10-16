import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { Category, Product, ProductVariant, Unit } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
  Textarea,
} from '../components/ui';
import { formatPaise } from '../lib/format';

const UNITS: Unit[] = ['KG', 'GRAM', 'PIECE', 'BUNCH', 'LITRE', 'PACK'];

function VariantRow({ productId, variant, onSaved }: { productId: string; variant: ProductVariant; onSaved: () => void }) {
  const [form, setForm] = useState({
    label: variant.label,
    unit: variant.unit,
    unitQty: String(variant.unitQty),
    gstPercent: String(variant.gstPercent),
    isWeighed: variant.isWeighed,
    isActive: variant.isActive,
    sku: variant.sku ?? '',
    barcode: variant.barcode ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api.patch(`/catalog/variants/${variant.id}`, {
        label: form.label,
        unit: form.unit,
        unitQty: Number(form.unitQty),
        gstPercent: Number(form.gstPercent),
        isWeighed: form.isWeighed,
        isActive: form.isActive,
        sku: form.sku || undefined,
        barcode: form.barcode || undefined,
      });
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save variant'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
      {error && <div className="mb-2"><ErrorBanner message={error} /></div>}
      <p className="mb-2 text-xs text-gray-500">
        Price: {formatPaise(variant.price)} · MRP: {formatPaise(variant.mrp)} — update these from the Daily
        Prices page, not here.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Input label="Label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <Select label="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as Unit })}>
          {UNITS.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </Select>
        <Input label="Unit qty" type="number" step="0.001" value={form.unitQty} onChange={(e) => setForm({ ...form, unitQty: e.target.value })} />
        <Input label="GST %" type="number" step="0.01" value={form.gstPercent} onChange={(e) => setForm({ ...form, gstPercent: e.target.value })} />
        <Input label="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
        <Input label="Barcode" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center gap-4 text-sm text-gray-600">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={form.isWeighed} onChange={(e) => setForm({ ...form, isWeighed: e.target.checked })} />
            Weighed
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active
          </label>
        </div>
        <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save variant'}
        </Button>
      </div>
    </div>
  );
}

function NewVariantForm({ productId, onCreated }: { productId: string; onCreated: () => void }) {
  const [form, setForm] = useState({
    label: '',
    unit: 'PIECE' as Unit,
    unitQty: '1',
    mrp: '',
    price: '',
    gstPercent: '0',
    isWeighed: false,
    sku: '',
    barcode: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    if (!form.label || !form.mrp || !form.price) {
      setError('Label, MRP and price are required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post(`/catalog/products/${productId}/variants`, {
        label: form.label,
        unit: form.unit,
        unitQty: Number(form.unitQty),
        mrp: Math.round(Number(form.mrp) * 100),
        price: Math.round(Number(form.price) * 100),
        gstPercent: Number(form.gstPercent),
        isWeighed: form.isWeighed,
        sku: form.sku || undefined,
        barcode: form.barcode || undefined,
      });
      setForm({ label: '', unit: 'PIECE', unitQty: '1', mrp: '', price: '', gstPercent: '0', isWeighed: false, sku: '', barcode: '' });
      onCreated();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to add variant'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-dashed border-brand-300 bg-brand-50/40 p-3">
      {error && <div className="mb-2"><ErrorBanner message={error} /></div>}
      <p className="mb-2 text-xs text-gray-500">
        Set a starting price here — change it day to day from the Daily Prices page instead.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Input label="Label" placeholder="e.g. 1kg" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <Select label="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as Unit })}>
          {UNITS.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </Select>
        <Input label="Unit qty" type="number" step="0.001" value={form.unitQty} onChange={(e) => setForm({ ...form, unitQty: e.target.value })} />
        <Input label="GST %" type="number" step="0.01" value={form.gstPercent} onChange={(e) => setForm({ ...form, gstPercent: e.target.value })} />
        <Input label="MRP (₹)" type="number" step="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
        <Input label="Price (₹)" type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        <Input label="SKU (optional)" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
        <Input label="Barcode (optional)" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <label className="flex items-center gap-1.5 text-sm text-gray-600">
          <input type="checkbox" checked={form.isWeighed} onChange={(e) => setForm({ ...form, isWeighed: e.target.checked })} />
          Weighed item (sold by weight)
        </label>
        <Button className="px-3 py-1.5 text-xs" onClick={create} disabled={saving}>
          {saving ? 'Adding…' : '+ Add variant'}
        </Button>
      </div>
    </div>
  );
}

function ProductForm({
  categories,
  product,
  onClose,
  onSaved,
}: {
  categories: Category[];
  product: Product | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    name: product?.name ?? '',
    description: product?.description ?? '',
    categoryId: product?.categoryId ?? categories[0]?.id ?? '',
    hsnCode: product?.hsnCode ?? '',
    isActive: product?.isActive ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedProduct, setSavedProduct] = useState<Product | null>(product);
  const [refreshKey, setRefreshKey] = useState(0);

  // When editing, re-fetch the product's fresh variant list after an add/edit.
  useEffect(() => {
    if (!savedProduct) return;
    api.get<Product[]>('/catalog/admin/products').then((res) => {
      const fresh = res.data.find((p) => p.id === savedProduct.id);
      if (fresh) setSavedProduct(fresh);
    });
  }, [refreshKey]);

  async function save() {
    if (!form.name || !form.categoryId) {
      setError('Name and category are required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name,
        description: form.description || undefined,
        categoryId: form.categoryId,
        hsnCode: form.hsnCode || undefined,
        ...(savedProduct ? { isActive: form.isActive } : {}),
      };
      if (savedProduct) {
        const res = await api.patch(`/catalog/products/${savedProduct.id}`, payload);
        setSavedProduct({ ...savedProduct, ...res.data });
        onSaved();
      } else {
        const res = await api.post('/catalog/products', payload);
        setSavedProduct({ ...res.data, variants: [] });
        onSaved();
      }
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          label="Product name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Select
          label="Category"
          value={form.categoryId}
          onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Input
          label="HSN code (optional)"
          value={form.hsnCode}
          onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
        />
        {savedProduct && (
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active (visible to customers)
          </label>
        )}
      </div>
      <Textarea
        label="Description (optional)"
        rows={3}
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <Button onClick={save} disabled={saving}>
          {saving ? 'Saving…' : savedProduct ? 'Save changes' : 'Create product'}
        </Button>
      </div>

      {savedProduct && (
        <div className="border-t border-gray-100 pt-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-800">Variants</h3>
          <div className="space-y-3">
            {savedProduct.variants.map((v) => (
              <VariantRow
                key={v.id}
                productId={savedProduct.id}
                variant={v}
                onSaved={() => setRefreshKey((k) => k + 1)}
              />
            ))}
            {savedProduct.variants.length === 0 && (
              <p className="text-sm text-gray-400">No variants yet — add one below.</p>
            )}
            <NewVariantForm productId={savedProduct.id} onCreated={() => setRefreshKey((k) => k + 1)} />
          </div>
        </div>
      )}
      {!savedProduct && (
        <p className="text-xs text-gray-400">Save the product first to add variants.</p>
      )}
    </div>
  );
}

export default function Products() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load(q?: string) {
    setLoading(true);
    setError(null);
    try {
      const [productsRes, categoriesRes] = await Promise.all([
        api.get<Product[]>('/catalog/admin/products', { params: q ? { q } : undefined }),
        categories.length ? Promise.resolve({ data: categories }) : api.get<Category[]>('/catalog/categories'),
      ]);
      setProducts(productsRes.data);
      if (!categories.length) setCategories(categoriesRes.data as Category[]);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load products'));
    } finally {
      setLoading(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!confirm(`Delete "${product.name}"? Customers will no longer see it — you can restore it later from here.`)) {
      return;
    }
    setDeletingId(product.id);
    setError(null);
    try {
      await api.delete(`/catalog/products/${product.id}`);
      load(query || undefined);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to delete product'));
    } finally {
      setDeletingId(null);
    }
  }

  async function restoreProduct(product: Product) {
    setDeletingId(product.id);
    setError(null);
    try {
      await api.patch(`/catalog/products/${product.id}`, { isActive: true });
      load(query || undefined);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to restore product'));
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(query || undefined), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const categoryName = useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c.name]));
    return (id: string) => map.get(id) ?? '—';
  }, [categories]);

  // Active variants only — a deactivated pack size's old price shouldn't
  // show up in the range for something that isn't actually for sale.
  function priceRange(product: Product): string {
    const active = product.variants.filter((v) => v.isActive);
    if (active.length === 0) return '—';
    const prices = active.map((v) => Number(v.price));
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? formatPaise(min) : `${formatPaise(min)} – ${formatPaise(max)}`;
  }

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="Manage the catalog and per-variant pricing"
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + Add Product
          </Button>
        }
      />

      <div className="mb-4 max-w-sm">
        <Input
          placeholder="Search products…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : !products || products.length === 0 ? (
          <EmptyState message="No products found." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Variants</th>
                  <th className="px-4 py-3">Price range</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                    <td className="px-4 py-3 font-medium text-gray-800">{p.name}</td>
                    <td className="px-4 py-3 text-gray-600">{categoryName(p.categoryId)}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {p.variants.filter((v) => v.isActive).length}
                      {p.variants.some((v) => !v.isActive) && (
                        <span className="ml-1 text-xs text-gray-400">
                          (+{p.variants.filter((v) => !v.isActive).length} inactive)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{priceRange(p)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={p.isActive ? 'ACTIVE' : 'INACTIVE'}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          onClick={() => {
                            setEditing(p);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        {p.isActive ? (
                          <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                            disabled={deletingId === p.id}
                            onClick={() => deleteProduct(p)}
                          >
                            {deletingId === p.id ? 'Deleting…' : 'Delete'}
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                            disabled={deletingId === p.id}
                            onClick={() => restoreProduct(p)}
                          >
                            {deletingId === p.id ? 'Restoring…' : 'Restore'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          load(query || undefined);
        }}
        title={editing ? `Edit ${editing.name}` : 'Add Product'}
        wide
      >
        <ProductForm
          categories={categories}
          product={editing}
          onClose={() => {
            setFormOpen(false);
            load(query || undefined);
          }}
          onSaved={() => load(query || undefined)}
        />
      </Modal>
    </div>
  );
}
