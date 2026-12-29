import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Logger, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { join } from 'node:path';
import { AppModule } from './app.module';

// Refuse to boot in production with the placeholder secret from
// .env.example — a real one takes two seconds to generate (see that
// file) and shipping with "change-me" would let anyone forge a login.
function assertRealJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret === 'change-me')) {
    throw new Error(
      'Refusing to start: JWT_SECRET is unset or still the placeholder "change-me". ' +
        'Generate a real one: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"',
    );
  }
}

async function bootstrap() {
  assertRealJwtSecret();

  // rawBody is needed to verify the Razorpay webhook's HMAC signature,
  // which has to be computed over the exact raw request bytes.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  // In production every request arrives through nginx on the same machine.
  // Without this, all of them look like one IP address and the whole shop
  // shares a single rate limit.
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.setGlobalPrefix('api');
  app.use(helmet());

  // Uploaded images (banner photos etc.) — served outside the /api JSON
  // namespace since these are plain files, not API responses. Each app
  // (admin web, customer phone) prefixes the root-relative url it gets
  // back from POST /api/uploads/image with its own already-configured API
  // host, so this never bakes in a hostname like "localhost" that a
  // physical phone on the network couldn't reach.
  app.useStaticAssets(join(__dirname, '..', 'uploads'), {
    prefix: '/uploads',
    setHeaders: (res) => {
      // helmet() above defaults this to same-origin, which would block the
      // admin web app (a different origin from the API) from embedding
      // these images directly in an <img> tag.
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  });

  // Only the known front ends may call this API — not enableCors()'s
  // default of "anyone". CORS_ORIGINS is a comma-separated allowlist;
  // falls back to the local dev ports if unset.
  const corsOrigins = (
    process.env.CORS_ORIGINS ??
    'http://localhost:5173,http://localhost:5174,http://localhost:5176,http://localhost:8081,http://localhost:8082'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({
    // The packaged POS app loads its UI from a file:// URL (not a web
    // server), so Electron/Chromium sends either no Origin header or a
    // literal "null" on its requests — neither ever matches a real
    // https:// entry in the allowlist above, so both are let through
    // here explicitly instead of being rejected as "unknown origin."
    origin: (origin, callback) => {
      if (!origin || origin === 'null' || corsOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  new Logger('Bootstrap').log(`CORS allowed for: ${corsOrigins.join(', ')}`);
}

bootstrap();
