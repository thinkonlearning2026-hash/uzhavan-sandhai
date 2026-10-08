import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBasket } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PHONE_REGEX = /^[6-9]\d{9}$/;

export function LoginPage() {
  const { requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from || '/';

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!PHONE_REGEX.test(phone)) {
      setError('Enter a valid 10-digit Indian mobile number (starting 6-9).');
      return;
    }
    setLoading(true);
    try {
      await requestOtp(phone);
      setStep('otp');
    } catch (err: any) {
      setError(err.message || 'Could not send OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (code.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setLoading(true);
    try {
      await verifyOtp(phone, code);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Incorrect code');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-offwhite flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-soft p-7">
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center mb-3 shadow-sm">
            <ShoppingBasket size={28} strokeWidth={2} />
          </div>
          <h1 className="font-display font-extrabold text-2xl text-gray-900">Fresh Basket</h1>
          <p className="text-sm text-gray-500 mt-1">Groceries delivered in 10 minutes</p>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleRequestOtp} className="flex flex-col gap-3">
            <label className="text-sm font-semibold text-gray-700">Mobile number</label>
            <div className="flex items-center h-12 rounded-xl border border-gray-200 focus-within:border-primary px-3.5">
              <span className="text-gray-500 text-sm mr-2">+91</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                inputMode="numeric"
                className="flex-1 outline-none text-sm"
                autoFocus
              />
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              disabled={loading}
              className="h-12 rounded-xl bg-primary text-white font-bold mt-2 active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              {loading ? 'Sending…' : 'Send OTP'}
            </button>
            <p className="text-xs text-gray-400 text-center mt-1">
              No SMS is sent in this dev build — the OTP is printed to the API server console.
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="flex flex-col gap-3">
            <p className="text-sm text-gray-600">
              Enter the 6-digit code sent to <span className="font-semibold">+91 {phone}</span>
            </p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              inputMode="numeric"
              className="h-12 rounded-xl border border-gray-200 focus:border-primary outline-none px-3.5 text-center text-lg tracking-[0.5em] font-bold"
              autoFocus
            />
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              disabled={loading}
              className="h-12 rounded-xl bg-primary text-white font-bold mt-2 active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              {loading ? 'Verifying…' : 'Verify & Continue'}
            </button>
            <button
              type="button"
              onClick={() => setStep('phone')}
              className="text-sm text-gray-500 hover:text-primary mt-1"
            >
              ← Change number
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
