import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Category } from '../lib/types';

// One shared fetch for the whole session — the header tabs and the floating
// category button both read from it.
let cache: Category[] | null = null;
let inflight: Promise<Category[]> | null = null;

export function useCategories(): Category[] {
  const [cats, setCats] = useState<Category[]>(cache ?? []);
  useEffect(() => {
    if (cache) return;
    inflight ??= api.get<Category[]>('/catalog/categories', false).catch(() => []);
    inflight.then((c) => {
      cache = c;
      setCats(c);
    });
  }, []);
  return cats;
}
