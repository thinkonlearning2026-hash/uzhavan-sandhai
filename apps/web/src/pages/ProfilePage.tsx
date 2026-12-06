import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Heart, Moon, Monitor, Sun } from 'lucide-react';
import { useTheme, ThemeChoice } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useAddresses } from '../context/AddressContext';
import { AddressModal } from '../components/AddressModal';

export function ProfilePage() {
  const { user, logout, updateProfile } = useAuth();
  const { addresses, deleteAddress, selectedId, selectAddress } = useAddresses();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [showAddressModal, setShowAddressModal] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile({ name: name || undefined, email: email || undefined });
      setSaved(true);
    } catch (err: any) {
      setError(err.message || 'Could not update profile');
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="max-w-2xl mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-10">
      <h1 className="font-display font-bold text-2xl text-gray-900 mb-5">My Account</h1>

      <section className="bg-white rounded-2xl shadow-card p-5 mb-5">
        <h2 className="font-bold text-gray-900 mb-3">Profile Details</h2>
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase">Mobile Number</label>
            <p className="text-sm text-gray-700 font-semibold mt-1">+91 {user?.phone}</p>
          </div>
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase">Name</label>
            <input
              className="input mt-1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase">Email</label>
            <input
              className="input mt-1"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              type="email"
            />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          {saved && <p className="text-primary-dark text-sm font-semibold">Saved ✓</p>}
          <button
            disabled={saving}
            className="h-11 rounded-xl bg-primary text-white font-bold mt-1 active:scale-[0.99] transition-transform disabled:opacity-60 w-fit px-6"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </section>

      <Link
        to="/wishlist"
        className="bg-white rounded-2xl shadow-card p-4 mb-5 flex items-center justify-between hover:shadow-soft transition-shadow"
      >
        <span className="flex items-center gap-2 font-bold text-gray-900">
          <Heart size={18} className="text-primary" /> My wishlist
        </span>
        <span className="text-primary text-sm font-bold">View →</span>
      </Link>

      <AppearanceSection />

      <section className="bg-white rounded-2xl shadow-card p-5 mb-5">
        <div className="flex justify-between items-center mb-3">
          <h2 className="font-bold text-gray-900">Saved Addresses</h2>
          <button
            onClick={() => setShowAddressModal(true)}
            className="text-primary text-sm font-bold hover:underline"
          >
            + Add new
          </button>
        </div>
        {addresses.length === 0 ? (
          <p className="text-sm text-gray-400">No addresses saved yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {addresses.map((a) => (
              <div
                key={a.id}
                className={`flex items-start justify-between gap-3 p-3 rounded-xl border-2 ${
                  selectedId === a.id ? 'border-primary bg-primary-light/40' : 'border-gray-100'
                }`}
              >
                <button
                  onClick={() => selectAddress(a.id)}
                  className="text-left text-sm flex-1"
                >
                  <p className="font-bold text-gray-900">
                    {a.label || 'Address'}{' '}
                    {a.isDefault && <span className="text-xs text-primary font-semibold">(Default)</span>}
                  </p>
                  <p className="text-gray-500">
                    {a.line1}
                    {a.line2 ? `, ${a.line2}` : ''}, {a.city} - {a.pincode}
                  </p>
                </button>
                <button
                  onClick={() => deleteAddress(a.id)}
                  className="text-xs text-gray-400 hover:text-red-500 shrink-0"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <button
        onClick={handleLogout}
        className="h-12 px-6 rounded-xl border-2 border-red-200 text-red-500 font-bold hover:bg-red-50 transition-colors"
      >
        Log out
      </button>

      <AddressModal open={showAddressModal} onClose={() => setShowAddressModal(false)} />
    </div>
  );
}

function AppearanceSection() {
  const { choice, setChoice } = useTheme();
  const options: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', Icon: Sun },
    { value: 'dark', label: 'Dark', Icon: Moon },
    { value: 'system', label: 'System', Icon: Monitor },
  ];
  return (
    <section className="bg-white rounded-2xl shadow-card p-5 mb-5">
      <h2 className="font-bold text-gray-900 mb-3">Appearance</h2>
      <div className="grid grid-cols-3 gap-2">
        {options.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => setChoice(value)}
            aria-pressed={choice === value}
            className={`flex flex-col items-center gap-1 py-3 rounded-xl border-2 text-sm font-semibold transition-colors ${
              choice === value
                ? 'border-primary bg-primary-light/40 text-primary'
                : 'border-gray-100 text-gray-600'
            }`}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
