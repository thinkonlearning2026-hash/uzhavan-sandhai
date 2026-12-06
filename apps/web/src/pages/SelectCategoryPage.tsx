import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, MapPin, ShieldCheck, Store } from 'lucide-react';
import { api, SERVER_ORIGIN } from '../lib/api';
import { Category } from '../lib/types';
import { categoryIcon } from '../lib/categoryIcons';
import { useAddresses } from '../context/AddressContext';
import { useAuth } from '../context/AuthContext';
import { AddressModal } from '../components/AddressModal';

// The very first screen: pick a category to start browsing, or jump
// straight into the full store. Deliberately chrome-free (no header/bottom
// tabs) — it's a landing moment, not a tab in the main app shell.
export function SelectCategoryPage() {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { selectedAddress, addresses } = useAddresses();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddressModal, setShowAddressModal] = useState(false);

  useEffect(() => {
    api
      .get<Category[]>('/catalog/categories', false)
      .then(setCategories)
      .finally(() => setLoading(false));
  }, []);

  const locationLabel = isLoggedIn
    ? selectedAddress
      ? `${selectedAddress.city}`
      : addresses.length === 0
        ? 'Add address'
        : 'Select address'
    : 'Dindigul';

  return (
    <div className="min-h-screen bg-offwhite flex flex-col">
      <div className="max-w-3xl w-full mx-auto px-5 pt-6 pb-10 flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-8">
          <img src="/favicon.png" alt="Ulavan Santhai" className="w-10 h-10 rounded-xl" />
          <button
            onClick={() => setShowAddressModal(true)}
            className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-full px-3.5 py-2 text-sm font-semibold text-gray-700"
          >
            <MapPin size={15} className="text-primary" />
            {locationLabel}
            <ChevronDown size={14} className="text-gray-400" />
          </button>
        </div>

        <h1 className="font-display text-2xl lg:text-3xl text-gray-900 mb-1.5">
          Select any one to begin
        </h1>
        <p className="text-sm text-gray-500 mb-7 max-w-sm">
          Pick a market aisle below — you can switch anytime once you're inside.
        </p>

        {loading ? (
          <p className="text-gray-400 text-sm">Loading categories…</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {categories.map((c) => {
              const Icon = categoryIcon(c.slug);
              return (
                <button
                  key={c.id}
                  onClick={() => navigate(`/shop?category=${c.slug}`)}
                  className="bg-white rounded-xl p-4 flex flex-col gap-3 text-left shadow-card hover:shadow-soft transition-shadow"
                >
                  <div className="w-full aspect-square rounded-lg bg-primary-light overflow-hidden flex items-center justify-center">
                    {c.imageUrl ? (
                      <img
                        src={/^https?:\/\//.test(c.imageUrl) ? c.imageUrl : `${SERVER_ORIGIN}${c.imageUrl}`}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Icon size={32} className="text-primary" strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-gray-900 leading-tight">
                      {c.name}
                    </span>
                    <span className="shrink-0 w-7 h-7 rounded-full bg-leaf-container flex items-center justify-center text-leaf-on-container">
                      <ArrowRight size={14} strokeWidth={2.5} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-7 bg-primary rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-white font-semibold text-sm">Fresh off the farm, every day</p>
            <p className="text-white/70 text-xs mt-0.5">Sourced daily from farms around Dindigul.</p>
          </div>
          <ShieldCheck size={26} className="text-gold shrink-0" strokeWidth={1.75} />
        </div>

        <button
          onClick={() => navigate('/shop')}
          className="mt-auto pt-8 w-full h-13 rounded-full bg-primary-dark text-white font-semibold text-sm flex items-center justify-center gap-2 py-3.5"
        >
          Explore full store
          <Store size={16} strokeWidth={2.25} />
        </button>
      </div>

      <AddressModal open={showAddressModal} onClose={() => setShowAddressModal(false)} />
    </div>
  );
}
