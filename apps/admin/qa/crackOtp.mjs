// Brute-forces the 6-digit OTP code for a given sha256 hash.
// Usage: node crackOtp.mjs <hash>
import crypto from 'node:crypto';

export function crackOtp(hash) {
  for (let i = 0; i < 1000000; i++) {
    const code = String(i).padStart(6, '0');
    const h = crypto.createHash('sha256').update(code).digest('hex');
    if (h === hash) return code;
  }
  return null;
}

if (process.argv[2]) {
  console.log(crackOtp(process.argv[2]));
}
