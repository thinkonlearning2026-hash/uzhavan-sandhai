import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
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
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.setGlobalPrefix('api');
  app.use(helmet());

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
  app.enableCors({ origin: corsOrigins, credentials: true });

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
