/** The list is authoritative, including when empty; old records retain their single URL. */
export function getEvidenceUrls(item: { evidenceUrl?: string; evidenceUrls?: string[] }): string[] {
  const urls = Array.isArray(item.evidenceUrls) ? item.evidenceUrls : [item.evidenceUrl || ''];
  return [...new Set(urls.filter((url): url is string => typeof url === 'string').map((url) => url.trim()).filter(Boolean))];
}
