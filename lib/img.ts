/**
 * Pomožne funkcije za optimizirane slike.
 * Slike iz Vercel Blob gredo skozi Next.js Image Optimization (pomanjšane,
 * pretvorjene v AVIF/WebP). Tuje URL-je pustimo pri miru.
 */
export function isOptimizable(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    return new URL(url).hostname.endsWith('.public.blob.vercel-storage.com');
  } catch {
    return false;
  }
}

/** URL za <img> v lightboxu — širina mora biti ena izmed Next deviceSizes. */
export function optimizedSrc(url: string, width: 640 | 828 | 1080 | 1200 | 1920 = 1920, quality = 80): string {
  if (!isOptimizable(url)) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=${quality}`;
}
