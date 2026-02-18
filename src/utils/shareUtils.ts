import pako from 'pako';
import type { AvatarState } from '../types/charat';

/** URL-safe base64: replace +/ with -_ and remove padding */
function toUrlSafeBase64(buf: Uint8Array): string {
  let b64 = btoa(String.fromCharCode(...buf));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Reverse URL-safe base64 to standard base64 */
function fromUrlSafeBase64(str: string): string {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = str.length % 4;
  if (pad) b64 += '==='.slice(0, 4 - pad);
  return b64;
}

/** Compress avatar state to a hash string (no # prefix). Use for URL hash #xxxxx */
export function compressState(state: AvatarState): string {
  const json = JSON.stringify(state);
  const compressed = pako.deflate(json, { level: 9 });
  return toUrlSafeBase64(compressed);
}

/** Decompress hash string back to AvatarState. Returns null on parse error. */
export function decompressState(hash: string): AvatarState | null {
  try {
    const b64 = fromUrlSafeBase64(hash);
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const decompressed = pako.inflate(bytes, { to: 'string' });
    const parsed = JSON.parse(decompressed) as AvatarState;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function getShareUrl(_generatorId: string, state: AvatarState): string {
  const hash = compressState(state);
  if (typeof window === 'undefined') return `/#${hash}`;
  // Use current location - we're already on the generator page (e.g. /chibi)
  return `${window.location.origin}${window.location.pathname}#${hash}`;
}
