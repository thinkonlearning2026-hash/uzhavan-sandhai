import type { FirebaseOptions } from 'firebase/app';
import type { Auth, ConfirmationResult } from 'firebase/auth';

// Phone login through Firebase: Google texts the code and checks it. The
// server sends the settings, so there is nothing to fill in here, and
// Firebase is only downloaded when someone actually logs in.

let auth: Auth | null = null;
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
export class LoginError extends Error {}

function readable(err: unknown): Error {
  if (err instanceof LoginError) return err;
  const code = (err as { code?: string }).code;
  return new LoginError((code && MESSAGES[code]) || `Could not log in (${code ?? 'unknown error'})`);
}

export async function sendFirebaseCode(config: FirebaseOptions, phone: string) {
  const [{ initializeApp }, fb] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);
  auth ??= fb.getAuth(initializeApp(config));
  // Google's check that this is a person. Usually invisible. It can only be
  // used once, so every code gets a new one.
  const holder = document.body.appendChild(document.createElement('div'));
  const verifier = new fb.RecaptchaVerifier(auth, holder, { size: 'invisible' });
  try {
    sent = { phone, confirmation: await fb.signInWithPhoneNumber(auth, `+91${phone}`, verifier) };
  } catch (err) {
    throw readable(err);
  } finally {
    verifier.clear();
    holder.remove();
  }
}

// Checks the code and returns the proof that our server exchanges for a login.
export async function confirmFirebaseCode(phone: string, code: string): Promise<string> {
  if (!auth || sent?.phone !== phone) throw new LoginError('Request a new code');
  try {
    const { user } = await sent.confirmation.confirm(code);
    const idToken = await user.getIdToken();
    // Our own login takes over from here.
    await auth.signOut();
    return idToken;
  } catch (err) {
    throw readable(err);
  }
}
