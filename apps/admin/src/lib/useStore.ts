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
  deliveryZone: { lat: number; lng: number }[] | null;
  isOpen: boolean;
  freeDeliveryAboveAmount: number | null;
  flatDeliveryFee: number | null;
  maxNegotiationPercent: number | null;
}

const SELECTED_STORE_KEY = 'fb_admin_selected_store_id';

// The database has always supported many stores (every order/stock row
// carries a storeId); this was the one place that hardcoded "the first
// store in the list" instead of letting the admin pick which one they're
// managing. Now backed by a real switcher — see the Stores page and the
// header dropdown in Layout.tsx.
let cachedStores: Store[] | null = null;
let cachedStore: Store | null = null;
const listeners = new Set<(store: Store | null, stores: Store[]) => void>();

function notify() {
  listeners.forEach((fn) => fn(cachedStore, cachedStores ?? []));
}

async function loadStores(): Promise<Store[]> {
  const res = await api.get<Store[]>('/stores');
  cachedStores = res.data;

  const savedId = localStorage.getItem(SELECTED_STORE_KEY);
  const selected = cachedStores.find((s) => s.id === savedId) ?? cachedStores[0] ?? null;
  cachedStore = selected;
  notify();
  return cachedStores;
}

export function useMainStore() {
  const [store, setStore] = useState<Store | null>(cachedStore);
  const [loading, setLoading] = useState(!cachedStores);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const listener = (s: Store | null) => setStore(s);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (cachedStores) return;
    let active = true;
    loadStores()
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

// All stores this admin can switch between, for the header dropdown and
// the Stores management page.
export function useStores() {
  const [stores, setStores] = useState<Store[]>(cachedStores ?? []);
  const [loading, setLoading] = useState(!cachedStores);

  useEffect(() => {
    const listener = (_s: Store | null, all: Store[]) => setStores(all);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (cachedStores) return;
    let active = true;
    loadStores().finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { stores, loading, reload: loadStores };
}

// Switches which store the admin is currently managing — every screen
// reading useMainStore() re-renders with the new one immediately.
export function selectStore(storeId: string) {
  const match = (cachedStores ?? []).find((s) => s.id === storeId);
  if (!match) return;
  localStorage.setItem(SELECTED_STORE_KEY, storeId);
  cachedStore = match;
  notify();
}

// Called after Settings saves changes to the currently-selected store, or
// after a new store is created, so every screen reflects it immediately
// without a full page reload.
export function setMainStore(store: Store) {
  cachedStores = (cachedStores ?? []).some((s) => s.id === store.id)
    ? (cachedStores ?? []).map((s) => (s.id === store.id ? store : s))
    : [...(cachedStores ?? []), store];
  if (cachedStore?.id === store.id || !cachedStore) {
    cachedStore = store;
  }
  notify();
}
