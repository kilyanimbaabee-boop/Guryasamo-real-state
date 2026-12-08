export function resolveAssetUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url;
  }

  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const clean = url.startsWith('/') ? url : `/${url}`;

  if (base && clean.startsWith(`${base}/`)) {
    return clean;
  }
  return `${base}${clean}`;
}
