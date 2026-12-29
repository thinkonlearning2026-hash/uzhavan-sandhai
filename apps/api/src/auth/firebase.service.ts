import { Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

// Google's public certificates for Firebase login tokens, by key id.
const CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
// A login is exchanged for our own token straight away, so an older one is
// not a fresh login.
const MAX_LOGIN_AGE_S = 10 * 60;

interface FirebaseClaims {
  sub?: string;
  phone_number?: string;
  auth_time?: number;
  firebase?: { sign_in_provider?: string };
}

// Phone login through Firebase: Google sends the SMS and checks the code, and
// we check Google's signature on the result. Only public values are needed,
// so no Firebase secret key lives on the server.
@Injectable()
export class FirebaseService {
  private readonly logger = new Logger(FirebaseService.name);
  private certs: Record<string, string> = {};
  private certsExpireAt = 0;
  private certsFetchedAt = 0;

  constructor(
    private config: ConfigService,
    private jwt: JwtService,
  ) {}

  // What the login pages need to start Firebase. These are public values.
  // Null until all of them are filled in, and login then works as before.
  webConfig() {
    const get = (name: string) => this.config.get<string>(name)?.trim() || '';
    const projectId = get('FIREBASE_PROJECT_ID');
    const apiKey = get('FIREBASE_API_KEY');
    const appId = get('FIREBASE_APP_ID');
    if (!projectId || !apiKey || !appId) return null;
    return {
      projectId,
      apiKey,
      appId,
      authDomain: get('FIREBASE_AUTH_DOMAIN') || `${projectId}.firebaseapp.com`,
    };
  }

  // Returns the 10-digit phone number that Firebase confirmed.
  async verifiedPhone(idToken: string): Promise<string> {
    const projectId = this.webConfig()?.projectId;
    if (!projectId) throw new UnauthorizedException('Firebase login is not set up');

    const failed = new UnauthorizedException('Login could not be verified. Please try again.');
    const kid = this.keyId(idToken);
    const cert = kid ? await this.cert(kid) : undefined;
    if (!cert) throw failed;

    let claims: FirebaseClaims;
    try {
      claims = await this.jwt.verifyAsync<FirebaseClaims>(idToken, {
        secret: cert,
        algorithms: ['RS256'],
        audience: projectId,
        issuer: `https://securetoken.google.com/${projectId}`,
      });
    } catch {
      throw failed;
    }

    const age = Date.now() / 1000 - (claims.auth_time ?? 0);
    if (!claims.sub || claims.firebase?.sign_in_provider !== 'phone' || age > MAX_LOGIN_AGE_S) {
      throw failed;
    }
    const phone = /^\+91([6-9]\d{9})$/.exec(claims.phone_number ?? '')?.[1];
    if (!phone) throw new UnauthorizedException('Only Indian mobile numbers can log in');
    return phone;
  }

  private keyId(token: string): string | undefined {
    try {
      const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString());
      return typeof header.kid === 'string' ? header.kid : undefined;
    } catch {
      return undefined;
    }
  }

  private async cert(kid: string): Promise<string | undefined> {
    const now = Date.now();
    const known = Object.hasOwn(this.certs, kid);
    // Google changes its keys. An unknown one is looked up again, but not
    // more than once a minute, since anyone can send a made-up key id.
    if (now > this.certsExpireAt || (!known && now - this.certsFetchedAt > 60_000)) {
      try {
        const res = await fetch(CERTS_URL, { signal: AbortSignal.timeout(10_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.certs = (await res.json()) as Record<string, string>;
        const maxAge = /max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1];
        this.certsFetchedAt = now;
        this.certsExpireAt = now + Number(maxAge ?? 3600) * 1000;
      } catch (err) {
        this.logger.error(`Could not get Google's login certificates: ${err}`);
        throw new ServiceUnavailableException('Login is not available right now. Please try again.');
      }
    }
    return Object.hasOwn(this.certs, kid) ? this.certs[kid] : undefined;
  }
}
