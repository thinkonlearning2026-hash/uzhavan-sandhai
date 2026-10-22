import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { api } from '../lib/api';
import { Address } from '../lib/types';
import { useAuth } from './AuthContext';

export interface AddressInput {
  label?: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  pincode: string;
  lat?: number;
  lng?: number;
  isDefault?: boolean;
}

interface AddressContextValue {
  addresses: Address[];
  loading: boolean;
  selectedId: string | null;
  selectedAddress: Address | null;
  selectAddress: (id: string) => void;
  refresh: () => Promise<void>;
  createAddress: (input: AddressInput) => Promise<Address>;
  updateAddress: (id: string, input: Partial<AddressInput>) => Promise<Address>;
  deleteAddress: (id: string) => Promise<void>;
}

const AddressContext = createContext<AddressContextValue | null>(null);

const SELECTED_KEY = 'fb_selected_address_id';

export function AddressProvider({ children }: { children: ReactNode }) {
  const { isLoggedIn } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => localStorage.getItem(SELECTED_KEY) || null,
  );

  const refresh = useCallback(async () => {
    if (!isLoggedIn) {
      setAddresses([]);
      return;
    }
    setLoading(true);
    try {
      const list = await api.get<Address[]>('/addresses');
      setAddresses(list);
      setSelectedId((prev) => {
        const next =
          (prev && list.some((a) => a.id === prev) && prev) ||
          list.find((a) => a.isDefault)?.id ||
          list[0]?.id ||
          null;
        if (next) localStorage.setItem(SELECTED_KEY, next);
        return next;
      });
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function selectAddress(id: string) {
    setSelectedId(id);
    localStorage.setItem(SELECTED_KEY, id);
  }

  async function createAddress(input: AddressInput) {
    const created = await api.post<Address>('/addresses', input);
    await refresh();
    selectAddress(created.id);
    return created;
  }

  async function updateAddress(id: string, input: Partial<AddressInput>) {
    const updated = await api.patch<Address>(`/addresses/${id}`, input);
    await refresh();
    return updated;
  }

  async function deleteAddress(id: string) {
    await api.delete(`/addresses/${id}`);
    await refresh();
  }

  const selectedAddress = addresses.find((a) => a.id === selectedId) || null;

  return (
    <AddressContext.Provider
      value={{
        addresses,
        loading,
        selectedId,
        selectedAddress,
        selectAddress,
        refresh,
        createAddress,
        updateAddress,
        deleteAddress,
      }}
    >
      {children}
    </AddressContext.Provider>
  );
}

export function useAddresses() {
  const ctx = useContext(AddressContext);
  if (!ctx) throw new Error('useAddresses must be used within AddressProvider');
  return ctx;
}
