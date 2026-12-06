import { useEffect, useRef, useState } from 'react';
import { api, SERVER_ORIGIN } from '../lib/api';

interface Banner {
  id: string;
  imageUrl: string | null;
  title: string | null;
  subtitle: string | null;
  bgColor: string | null;
}

const AUTO_ADVANCE_MS = 4000;

// The admin-managed hero slides at the top of the home page — each one
// is either an uploaded photo or a text-only design (title + subtitle
// on a solid color, for when there's no photo ready yet). Renders the
// static fallback banner (passed as `fallback`) until at least one real
// slide loads, so the page never looks empty while this fetches.
export function HeroCarousel({ fallback }: { fallback: React.ReactNode }) {
  const [banners, setBanners] = useState<Banner[] | null>(null);
  const [index, setIndex] = useState(0);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    api
      .get<Banner[]>('/banners/active', false)
      .then(setBanners)
      .catch(() => setBanners([]));
  }, []);

  useEffect(() => {
    if (!banners || banners.length < 2) return;
    timerRef.current = window.setInterval(() => {
      setIndex((i) => (i + 1) % banners.length);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timerRef.current);
  }, [banners]);

  if (banners === null) return null; // avoid a flash of the fallback before the fetch resolves
  if (banners.length === 0) return <>{fallback}</>;

  const b = banners[index];

  return (
    <section className="relative mb-2 h-60 overflow-hidden rounded-2xl shadow-soft sm:h-72 lg:h-96">
      {b.imageUrl ? (
        <img src={`${SERVER_ORIGIN}${b.imageUrl}`} alt="" className="h-full w-full object-cover" />
      ) : (
        <div
          className="flex h-full flex-col justify-center px-6 lg:px-8"
          style={{ backgroundColor: b.bgColor ?? '#16A34A' }}
        >
          <h2 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-5xl">
            {b.title}
          </h2>
          {b.subtitle && <p className="mt-3 text-base text-white/85 lg:text-lg">{b.subtitle}</p>}
        </div>
      )}

      {banners.length > 1 && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
          {banners.map((slide, i) => (
            <button
              key={slide.id}
              onClick={() => setIndex(i)}
              aria-label={`Slide ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
