import { SERVER_ORIGIN } from '../lib/api';

// Falls back to a tasteful CSS placeholder using the product's initial
// when there's no photo yet. When there is one, imageUrl from the API is
// root-relative (e.g. "/uploads/xyz.jpg") — that only resolves correctly
// against the API's own origin, not this storefront's, since uploads
// are served by the API, not this static site. Absolute http(s) URLs
// (e.g. the old Wikipedia placeholders some products still have) are
// used as-is.
export function ProductImage({
  imageUrl,
  name,
  className = '',
}: {
  imageUrl: string | null;
  name: string;
  className?: string;
}) {
  if (imageUrl) {
    const src = /^https?:\/\//.test(imageUrl) ? imageUrl : `${SERVER_ORIGIN}${imageUrl}`;
    return <img src={src} alt={name} className={`object-contain ${className}`} />;
  }

  const initial = name.trim().charAt(0).toUpperCase();
  // Deterministic pastel tone from the product name so a listing feels varied.
  const hues = [142, 95, 35, 200, 320, 15];
  const hue = hues[name.charCodeAt(0) % hues.length];

  return (
    <div
      className={`flex items-center justify-center placeholder-produce ${className}`}
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 55% 92%) 0%, hsl(${hue} 60% 85%) 100%)`,
      }}
    >
      <span className="text-3xl font-display font-bold" style={{ color: `hsl(${hue} 45% 35%)` }}>
        {initial}
      </span>
    </div>
  );
}
