import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';
import { Address } from './types';

// The shop's own location (Ulavan Santhai, Ashok Nagar, Dindigul 624001).
// Used as a sensible default location so catalog browsing works before a
// customer has logged in or saved an address.
export const DEFAULT_LAT = 10.3558;
export const DEFAULT_LNG = 77.9835;

const SELECTED_ADDRESS_KEY = 'fresh_basket_selected_address';

interface ServiceableResult {
  serviceable: boolean;
  distanceKm?: number;
  store?: {
    id: string;
    name: string;
    address: string;
    freeDeliveryAboveAmount: number;
    flatDeliveryFee: number;
  };
}

interface LocationContextValue {
  storeId: string | null;
  storeName: string | null;
  // Both null until a store resolves — the free-delivery banner stays
  // hidden rather than showing a wrong/default threshold meanwhile.
  freeDeliveryAboveAmount: number | null;
  flatDeliveryFee: number | null;
  serviceable: boolean;
  addressLabel: string;
  addressSubLabel: string;
  selectedAddress: Address | null;
  loading: boolean;
  selectAddress: (address: Address) => Promise<void>;
  useDefaultLocation: () => Promise<void>;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [storeId, setStoreId] = useState<string | null>(null);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [freeDeliveryAboveAmount, setFreeDeliveryAboveAmount] = useState<number | null>(null);
  const [flatDeliveryFee, setFlatDeliveryFee] = useState<number | null>(null);
  const [serviceable, setServiceable] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [loading, setLoading] = useState(true);

  const resolve = useCallback(async (lat: number, lng: number) => {
    try {
      const res = await api.get<ServiceableResult>(
        `/stores/serviceable?lat=${lat}&lng=${lng}`,
        false,
      );
      setServiceable(res.serviceable);
      setStoreId(res.store?.id ?? null);
      setStoreName(res.store?.name ?? null);
      setFreeDeliveryAboveAmount(res.store?.freeDeliveryAboveAmount ?? null);
      setFlatDeliveryFee(res.store?.flatDeliveryFee ?? null);
    } catch {
      setServiceable(false);
    }
  }, []);

  const useDefaultLocation = useCallback(async () => {
    setSelectedAddress(null);
    await AsyncStorage.removeItem(SELECTED_ADDRESS_KEY);
    await resolve(DEFAULT_LAT, DEFAULT_LNG);
  }, [resolve]);

  const selectAddress = useCallback(
    async (address: Address) => {
      setSelectedAddress(address);
      await AsyncStorage.setItem(SELECTED_ADDRESS_KEY, JSON.stringify(address));
      await resolve(address.lat ?? DEFAULT_LAT, address.lng ?? DEFAULT_LNG);
    },
    [resolve],
  );

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(SELECTED_ADDRESS_KEY);
        if (stored) {
          const addr = JSON.parse(stored) as Address;
          setSelectedAddress(addr);
          await resolve(addr.lat ?? DEFAULT_LAT, addr.lng ?? DEFAULT_LNG);
        } else {
          await resolve(DEFAULT_LAT, DEFAULT_LNG);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [resolve]);

  const addressLabel = selectedAddress
    ? selectedAddress.label || 'Delivery address'
    : 'Dindigul';
  const addressSubLabel = selectedAddress
    ? [selectedAddress.line1, selectedAddress.line2].filter(Boolean).join(', ')
    : storeName || 'Choose your delivery location';

  return (
    <LocationContext.Provider
      value={{
        storeId,
        storeName,
        freeDeliveryAboveAmount,
        flatDeliveryFee,
        serviceable,
        addressLabel,
        addressSubLabel,
        selectedAddress,
        loading,
        selectAddress,
        useDefaultLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationContext must be used within LocationProvider');
  return ctx;
}
