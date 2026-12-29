import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, apiErrorMessage } from '../../lib/api';
import { Unit } from '../../lib/types';
import { Button, Card, EmptyState, ErrorBanner, Spinner } from '../../components/ui';

export interface Range {
  storeId: string;
  from: string; // YYYY-MM-DD
  to: string;
}

const UNIT_LABELS: Record<Unit, string> = {
  KG: 'kg',
  GRAM: 'g',
  PIECE: 'pc',
  BUNCH: 'bunch',
  LITRE: 'L',
  PACK: 'pack',
};
export const unitLabel = (unit: Unit) => UNIT_LABELS[unit] ?? unit;
export const formatQty = (qty: number, unit: Unit) =>
  `${qty.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${unitLabel(unit)}`;

export function toInputDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Loads one of the /sales lists for the selected range, and again on reload().
export function useSalesData<T>(path: string, range: Range) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const { storeId, from, to } = range;

  useEffect(() => {
    let active = true;
    setError(null);
    api
      .get<T>(path, { params: { storeId, from, to } })
      .then((res) => active && setData(res.data))
      .catch((err) => {
        if (!active) return;
        setData(null);
        setError(apiErrorMessage(err, 'Failed to load'));
      });
    return () => {
      active = false;
    };
  }, [path, storeId, from, to, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload };
}

// Saves an entry form: tracks the busy state and shows what went wrong.
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(work: () => Promise<unknown>): Promise<boolean> {
    if (saving) return false;
    setSaving(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save'));
      return false;
    } finally {
      setSaving(false);
    }
  }
  return { saving, error, setError, save };
}

type Cell = string | number | null;

// Downloads a table as a CSV that opens directly in Excel.
export function downloadCsv(filename: string, header: string[], rows: Cell[][]) {
  const cell = (value: Cell) => {
    if (value === null) return '';
    if (typeof value === 'number') return String(value);
    // Excel runs text starting with these as a formula; the quote stops it.
    const text = /^[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  // The byte-order mark makes Excel read Tamil names correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
export const rupees = (paise: number | null) => (paise === null ? null : paise / 100);

export interface Column<T> {
  label: string;
  right?: boolean;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  title,
  columns,
  rows,
  rowKey,
  error,
  empty,
  onExport,
  footer,
}: {
  title: string;
  columns: Column<T>[];
  rows: T[] | null;
  rowKey: (row: T) => string;
  error?: string | null;
  empty: string;
  onExport?: () => void;
  footer?: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3">
        <h2 className="text-base font-semibold text-gray-800">{title}</h2>
        {onExport && (
          <Button
            variant="secondary"
            className="px-3 py-1.5 text-xs"
            onClick={onExport}
            disabled={!rows || rows.length === 0}
          >
            <Download size={14} /> Excel (CSV)
          </Button>
        )}
      </div>
      {error ? (
        <div className="p-4">
          <ErrorBanner message={error} />
        </div>
      ) : !rows ? (
        <div className="flex h-40 items-center justify-center">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState message={empty} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-500">
                {columns.map((c, i) => (
                  <th key={i} className={`whitespace-nowrap px-4 py-3 ${c.right ? 'text-right' : ''}`}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={rowKey(row)} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  {columns.map((c, i) => (
                    <td key={i} className={`px-4 py-2.5 text-gray-700 ${c.right ? 'whitespace-nowrap text-right' : ''}`}>
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footer && rows && rows.length > 0 && !error && (
        <div className="border-t border-gray-100 bg-gray-50 px-4 py-3 text-right text-sm font-semibold text-gray-800">
          {footer}
        </div>
      )}
    </Card>
  );
}

export function DeleteButton({ what, path, onDone }: { what: string; path: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm(`Delete ${what}? This can't be undone.`)) return;
    setBusy(true);
    try {
      await api.delete(path);
      onDone();
    } catch (err) {
      window.alert(apiErrorMessage(err, 'Could not delete'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      onClick={remove}
      disabled={busy}
      aria-label={`Delete ${what}`}
      className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
    >
      Delete
    </button>
  );
}
