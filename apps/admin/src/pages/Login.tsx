import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBasket } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { apiErrorMessage } from '../lib/api';
import { Button, ErrorBanner, Input } from '../components/ui';

export default function Login() {
  const { requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit Indian mobile number (starts 6-9)');
      return;
    }
    setLoading(true);
    try {
      await requestOtp(phone);
      setStep('otp');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not send OTP'));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await verifyOtp(phone, code);
      navigate('/', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Incorrect OTP'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-orange-50 px-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-card border border-gray-100">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
            <ShoppingBasket size={28} strokeWidth={2} />
          </div>
          <h1 className="text-xl font-bold text-brand-700">Fresh Basket</h1>
          <p className="mt-1 text-sm text-gray-500">Admin Dashboard login</p>
        </div>

        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} />
          </div>
        )}

        {step === 'phone' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <Input
              label="Phone number"
              type="tel"
              inputMode="numeric"
              placeholder="9999999999"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              required
            />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Sending OTP…' : 'Send OTP'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-sm text-gray-500">
              Enter the 6-digit code sent to <span className="font-medium text-gray-800">+91 {phone}</span>.
              In dev, check the API console output for &quot;OTP for {phone}&quot;.
            </p>
            <Input
              label="OTP code"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              required
              autoFocus
            />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Verifying…' : 'Verify & Login'}
            </Button>
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setCode('');
                setError(null);
              }}
              className="w-full text-center text-sm text-gray-500 hover:text-gray-700"
            >
              Use a different number
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
