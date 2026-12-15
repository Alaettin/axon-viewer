/**
 * Macht aus einer Eingabe oder einem gescannten QR-Inhalt eine Item-ID.
 * Angenommen werden die nackte ID, ein Viewer-Link (…/<ItemID> oder …/<ItemID>/experte)
 * und eine AAS-Kennung mit ?itemId=…
 */
export function itemIdFromInput(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) {
    let url: URL;
    try {
      url = new URL(text);
    } catch {
      return null;
    }
    const fromQuery = url.searchParams.get('itemId');
    if (fromQuery) return fromQuery.trim() || null;
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts.at(-1) === 'experte') parts.pop();
    return parts.at(-1) ?? null;
  }
  if (text.includes('/')) return null;
  return text;
}
