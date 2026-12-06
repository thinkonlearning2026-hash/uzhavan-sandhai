import { useEffect, useState } from 'react';
import { api } from './api';
import { Category } from './types';

// One shared category fetch for the whole app: the tab rows on every screen
// and the floating category button all read from it.
let cache: Category[] | null = null;
let inflight: Promise<Category[]> | null = null;

export function useCategories(): Category[] {
  const [cats, setCats] = useState<Category[]>(cache ?? []);
  useEffect(() => {
    if (cache) return;
    inflight ??= api.get<Category[]>('/catalog/categories', false).catch(() => []);
    inflight.then((c) => {
      if (c.length) cache = c;
      else inflight = null; // allow a retry after a failed load
      setCats(c);
    });
  }, []);
  return cats;
}
