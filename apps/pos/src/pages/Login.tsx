import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ApiError } from '../lib/api';

type Step = 'phone' | 'otp';

export default function Login() {
  const { requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Only ever set outside production, when there's no real SMS provider —
  // see AuthService.requestOtp.
  const [devCode, setDevCode] = useState<string | null>(null);
  // With SMS login on, the counter uses a code the admin gives out instead.
  const [fromAdmin, setFromAdmin] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setBusy(true);
    try {
      const { devCode: dc, askAdmin } = await requestOtp(phone);
      setFromAdmin(!!askAdmin);
      setStep('otp');
      if (dc) {
        setDevCode(dc);
        setCode(dc);
      } else {
        setDevCode(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send OTP. Is the API running?');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyOtp(phone, code);
      navigate('/billing', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify OTP.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
      <div className="w-full max-w-sm rounded-xl border-2 border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center">
          <img src="/logo.png" alt="Ulavan Santhai" className="mb-3 h-16 w-auto" />
          <p className="text-sm text-slate-500">Counter billing login</p>
        </div>

        {step === 'phone' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Cashier phone number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                autoFocus
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9999999999"
                className="w-full rounded border-2 border-slate-300 px-4 py-3 text-lg tracking-wider focus:border-brand focus:outline-none"
              />
            </div>
            {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded bg-brand py-3 text-lg font-bold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {busy ? 'Please wait...' : 'Continue'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                {fromAdmin ? `Enter the login code for ${phone}` : `Enter the 6-digit OTP sent to ${phone}`}
              </label>
              {fromAdmin && (
                <p className="mb-2 rounded bg-brand/10 px-3 py-2 text-xs font-semibold text-brand-dark">
                  Ask the admin for it: Admin → Staff → POS login code. It works once, for 15
                  minutes.
                </p>
              )}
              {devCode && (
                <p className="mb-2 rounded bg-brand/10 px-3 py-2 text-xs font-semibold text-brand-dark">
                  No SMS service connected yet — your code ({devCode}) has been filled in below.
                </p>
              )}
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="______"
                className="w-full rounded border-2 border-slate-300 px-4 py-3 text-center text-2xl tracking-[0.5em] focus:border-brand focus:outline-none"
              />
            </div>
            {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="w-full rounded bg-brand py-3 text-lg font-bold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {busy ? 'Verifying...' : 'Verify & Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setCode('');
                setError(null);
                setDevCode(null);
              }}
              className="w-full text-sm font-semibold text-slate-500 hover:underline"
            >
              Use a different number
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
