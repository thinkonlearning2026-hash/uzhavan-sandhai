import { useEffect, useState } from 'react';
import { api } from './api';

export interface Store {
  id: string;
  name: string;
  code: string;
  address: string;
  gstin: string | null;
  fssaiNumber: string | null;
  phone: string | null;
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  isOpen: boolean;
  freeDeliveryAboveAmount: number | null;
  flatDeliveryFee: number | null;
}

// There is exactly one seeded store ("MAIN") for v1. This hook fetches it
// once and hands back its id for every store-scoped request.
let cachedStore: Store | null = null;
const listeners = new Set<(store: Store) => void>();

export function useMainStore() {
  const [store, setStore] = useState<Store | null>(cachedStore);
  const [loading, setLoading] = useState(!cachedStore);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listeners.add(setStore);
    return () => {
      listeners.delete(setStore);
    };
  }, []);

  useEffect(() => {
    if (cachedStore) return;
    let active = true;
    api
      .get<Store[]>('/stores')
      .then((res) => {
        if (!active) return;
        const first = res.data[0] ?? null;
        cachedStore = first;
        if (first) setStore(first);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message ?? 'Failed to load store');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { store, loading, error };
}

// Called after Settings saves store changes, so every screen that reads
// useMainStore() (the header's open/closed dot, etc.) reflects the update
// immediately without a full page reload.
export function setMainStore(store: Store) {
  cachedStore = store;
  listeners.forEach((fn) => fn(store));
}
