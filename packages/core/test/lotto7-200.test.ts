import { describe, expect, it } from 'vitest';
import { decryptText, encryptText, sha256Hex } from '../src/index.js';

describe('Backlog 200 — Lotto 7 (dati, export & backup)', () => {
  it('165: backup crittografato AES-GCM round-trip (passphrase errata fallisce)', async () => {
    const secret = '{"app":"5emanager","kind":"backup"}';
    const enc = await encryptText(secret, 'pass-segreta');
    expect(enc).not.toContain('5emanager');
    expect(await decryptText(enc, 'pass-segreta')).toBe(secret);
    await expect(decryptText(enc, 'sbagliata')).rejects.toThrow();
  });

  it('170: checksum SHA-256 stabile e sensibile ai cambiamenti', async () => {
    const a = await sha256Hex('ciao');
    expect(a).toHaveLength(64);
    expect(await sha256Hex('ciao')).toBe(a);
    expect(await sha256Hex('ciao!')).not.toBe(a);
  });
});
