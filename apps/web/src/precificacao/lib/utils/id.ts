// Porte CRM: substitui o pacote `uuid` (v4) por crypto.randomUUID(),
// que gera o mesmo formato UUID v4, sem dependência nova no apps/web.
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback apenas para ambientes sem WebCrypto (não é criptográfico).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
