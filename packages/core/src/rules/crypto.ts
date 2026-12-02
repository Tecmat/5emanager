/**
 * Crittografia dei backup (.5ebackup): AES-GCM con chiave derivata via PBKDF2.
 * Usa WebCrypto (disponibile in browser, Tauri, Capacitor e Node >= 19), niente dipendenze.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 120_000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function b64(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

function unb64(s: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

/** 165: cifra un testo con passphrase -> string base64 (salt+iv+ciphertext) */
export async function encryptText(plain: string, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain));
  const packed = new Uint8Array(salt.length + iv.length + ct.byteLength);
  packed.set(salt, 0);
  packed.set(iv, salt.length);
  packed.set(new Uint8Array(ct), salt.length + iv.length);
  return b64(packed.buffer);
}

/** decifra il formato di encryptText; lancia se la passphrase è sbagliata o il dato è corrotto */
export async function decryptText(packedB64: string, passphrase: string): Promise<string> {
  const packed = unb64(packedB64);
  const salt = packed.slice(0, 16) as Uint8Array<ArrayBuffer>;
  const iv = packed.slice(16, 28) as Uint8Array<ArrayBuffer>;
  const ct = packed.slice(28) as Uint8Array<ArrayBuffer>;
  const key = await deriveKey(passphrase, salt);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return dec.decode(plain);
}

/** 170: checksum SHA-256 di un testo (integrità dei file importati) */
export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
