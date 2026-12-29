import { getApp } from '@react-native-firebase/app';
import {
  getAuth,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
} from '@react-native-firebase/auth';
import { ApiError } from '../api/client';

// Phone login through Firebase: Google texts the code and checks it. The
// app's Firebase settings come from google-services.json when it is built.

let sent: { phone: string; confirmation: ConfirmationResult } | null = null;

const MESSAGES: Record<string, string> = {
  'auth/invalid-verification-code': 'Incorrect OTP',
  'auth/code-expired': 'This code has expired. Request a new one.',
  'auth/session-expired': 'This code has expired. Request a new one.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/quota-exceeded': 'Too many codes sent right now. Please try again later.',
  'auth/network-request-failed': 'No internet connection. Please try again.',
  'auth/invalid-phone-number': 'Enter a valid mobile number',
};

// Anything else is a setup problem, so the code is shown: it is what the
// owner needs to look up.
function readable(err: unknown): Error {
  if (err instanceof ApiError) return err;
  const code = (err as { code?: string }).code;
  return new ApiError(0, (code && MESSAGES[code]) || `Could not log in (${code ?? 'unknown error'})`);
}

export async function sendFirebaseCode(phone: string) {
  try {
    const auth = getAuth(getApp());
    if (auth.currentUser) await signOut(auth);
    sent = { phone, confirmation: await signInWithPhoneNumber(auth, `+91${phone}`) };
  } catch (err) {
    throw readable(err);
  }
}

// Checks the code and returns the proof that our server exchanges for a login.
export async function confirmFirebaseCode(phone: string, code: string): Promise<string> {
  if (sent?.phone !== phone) throw new ApiError(0, 'Request a new code');
  try {
    const auth = getAuth(getApp());
    // Android can read the SMS by itself and finish the login first, and the
    // code is then already used up.
    if (auth.currentUser?.phoneNumber !== `+91${phone}`) await sent.confirmation.confirm(code);
    const user = auth.currentUser;
    if (!user) throw new ApiError(0, 'Request a new code');
    const idToken = await user.getIdToken();
    // Our own login takes over from here.
    await signOut(auth);
    return idToken;
  } catch (err) {
    throw readable(err);
  }
}
