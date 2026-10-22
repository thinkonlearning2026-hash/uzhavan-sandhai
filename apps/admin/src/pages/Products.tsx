import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { Category, Product, Unit } from '../lib/types';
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

// A product is just one thing sold one way now — KG, GRAM, PIECE, BUNCH,
// LITRE or PACK — not several differently-labeled pack-size rows under one
// name. This default label is what a weighed/measured item (vegetables,
// fruits — "weigh to order") usually wants; a genuinely fixed pack (milk's
// "500 ml") gets its exact size typed in instead.
const DEFAULT_LABEL: Record<Unit, string> = {
  KG: 'Per kg',
  GRAM: 'Per kg',
  PIECE: 'Per piece',
  BUNCH: 'Per bunch',
  LITRE: 'Per litre',
  PACK: 'Per pack',
};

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
  const existingVariant = product?.variants.find((v) => v.isActive) ?? product?.variants[0] ?? null;

  const [form, setForm] = useState({
    name: product?.name ?? '',
    description: product?.description ?? '',
    categoryId: product?.categoryId ?? categories[0]?.id ?? '',
    hsnCode: product?.hsnCode ?? '',
    unit: (existingVariant?.unit ?? 'KG') as Unit,
    label: existingVariant?.label ?? DEFAULT_LABEL.KG,
    unitQty: existingVariant ? String(existingVariant.unitQty) : '1',
    gstPercent: existingVariant ? String(existingVariant.gstPercent) : '0',
    isWeighed: existingVariant?.isWeighed ?? true,
    sku: existingVariant?.sku ?? '',
    barcode: existingVariant?.barcode ?? '',
    mrp: '',
    price: '',
  });
  const [labelTouched, setLabelTouched] = useState(!!existingVariant);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setUnit(unit: Unit) {
    setForm((f) => ({ ...f, unit, label: labelTouched ? f.label : DEFAULT_LABEL[unit] }));
  }

  async function save() {
    if (!form.name || !form.categoryId) {
      setError('Name and category are required');
      return;
    }
    if (!existingVariant && (!form.mrp || !form.price)) {
      setError('Starting MRP and price are required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const productPayload = {
        name: form.name,
        description: form.description || undefined,
        categoryId: form.categoryId,
        hsnCode: form.hsnCode || undefined,
      };

      let productId = product?.id;
      if (productId) {
        await api.patch(`/catalog/products/${productId}`, productPayload);
      } else {
        const res = await api.post('/catalog/products', productPayload);
        productId = res.data.id;
      }

      const variantPayload = {
        label: form.label,
        unit: form.unit,
        unitQty: Number(form.unitQty),
        gstPercent: Number(form.gstPercent),
        isWeighed: form.isWeighed,
        sku: form.sku || undefined,
        barcode: form.barcode || undefined,
      };
      if (existingVariant) {
        await api.patch(`/catalog/variants/${existingVariant.id}`, variantPayload);
      } else {
        await api.post(`/catalog/products/${productId}/variants`, {
          ...variantPayload,
          mrp: Math.round(Number(form.mrp) * 100),
          price: Math.round(Number(form.price) * 100),
        });
      }

      onSaved();
      onClose();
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
      </div>
      <Textarea
        label="Description (optional)"
        rows={3}
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />

      <div className="border-t border-gray-100 pt-4">
        <h3 className="mb-1 text-sm font-semibold text-gray-800">How it's sold</h3>
        <p className="mb-3 text-xs text-gray-500">
          One unit per product — pick how this is measured, not a list of pack sizes.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Select label="Unit" value={form.unit} onChange={(e) => setUnit(e.target.value as Unit)}>
            {UNITS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </Select>
          <Input
            label="Label"
            value={form.label}
            onChange={(e) => {
              setLabelTouched(true);
              setForm({ ...form, label: e.target.value });
            }}
          />
          <Input
            label="Unit qty"
            type="number"
            step="0.001"
            value={form.unitQty}
            onChange={(e) => setForm({ ...form, unitQty: e.target.value })}
          />
          <Input
            label="GST %"
            type="number"
            step="0.01"
            value={form.gstPercent}
            onChange={(e) => setForm({ ...form, gstPercent: e.target.value })}
          />
          <Input label="SKU (optional)" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
          <Input label="Barcode (optional)" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
        </div>
        <label className="mt-2 flex items-center gap-1.5 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={form.isWeighed}
            onChange={(e) => setForm({ ...form, isWeighed: e.target.checked })}
          />
          Weighed/measured item (sold by however much the customer wants — vegetables, fruits)
        </label>

        {existingVariant ? (
          <p className="mt-3 text-xs text-gray-500">
            Price: {formatPaise(existingVariant.price)} · MRP: {formatPaise(existingVariant.mrp)} — change these
            from the Daily Prices page, not here.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Input
              label="Starting MRP (₹)"
              type="number"
              step="0.01"
              value={form.mrp}
              onChange={(e) => setForm({ ...form, mrp: e.target.value })}
            />
            <Input
              label="Starting price (₹)"
              type="number"
              step="0.01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <Button onClick={save} disabled={saving}>
          {saving ? 'Saving…' : product ? 'Save changes' : 'Create product'}
        </Button>
      </div>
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
  const [actioningId, setActioningId] = useState<string | null>(null);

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
    if (!confirm(`Delete "${product.name}"? If it's never been ordered, this removes it completely.`)) {
      return;
    }
    setActioningId(product.id);
    setError(null);
    try {
      const res = await api.delete<{ hardDeleted: boolean }>(`/catalog/products/${product.id}`);
      if (!res.data.hardDeleted) {
        alert(`"${product.name}" has past orders, so it's been deactivated instead of deleted — that keeps those orders intact. Use Restore to bring it back.`);
      }
      load(query || undefined);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to delete product'));
    } finally {
      setActioningId(null);
    }
  }

  async function restoreProduct(product: Product) {
    setActioningId(product.id);
    setError(null);
    try {
      await api.patch(`/catalog/products/${product.id}`, { isActive: true });
      load(query || undefined);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to restore product'));
    } finally {
      setActioningId(null);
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

  function currentPrice(product: Product): string {
    const v = product.variants.find((x) => x.isActive);
    return v ? formatPaise(v.price) : '—';
  }

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="Manage the catalog — one product, one unit, one price"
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
                  <th className="px-4 py-3">Sold as</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const activeVariant = p.variants.find((v) => v.isActive);
                  return (
                    <tr key={p.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                      <td className="px-4 py-3 font-medium text-gray-800">{p.name}</td>
                      <td className="px-4 py-3 text-gray-600">{categoryName(p.categoryId)}</td>
                      <td className="px-4 py-3 text-gray-500">{activeVariant?.label ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-700">{currentPrice(p)}</td>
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
                              disabled={actioningId === p.id}
                              onClick={() => deleteProduct(p)}
                            >
                              {actioningId === p.id ? 'Deleting…' : 'Delete'}
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              className="px-3 py-1.5 text-xs"
                              disabled={actioningId === p.id}
                              onClick={() => restoreProduct(p)}
                            >
                              {actioningId === p.id ? 'Restoring…' : 'Restore'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
