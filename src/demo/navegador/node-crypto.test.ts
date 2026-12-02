import * as nativo from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BufferNavegador, createHash, createHmac } from './node-crypto';

// En vitest (Node) `node:crypto` es el nativo: aquí se comparan ambas implementaciones.
describe('sustituto de node:crypto para el navegador', () => {
  const casos = ['', 'abc', 'DEMO-KV26-004P-ORTL', 'ñandú €'.repeat(40), 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64)];
  it('produce las mismas huellas SHA-256 que Node', () => {
    for (const t of casos) expect(createHash('sha256').update(t).digest('hex')).toBe(nativo.createHash('sha256').update(t).digest('hex'));
  });
  it('produce los mismos HMAC que Node, también con claves largas', () => {
    for (const t of casos) for (const k of ['clave', 'k'.repeat(100)]) {
      expect(createHmac('sha256', k).update(t).digest('hex')).toBe(nativo.createHmac('sha256', k).update(t).digest('hex'));
    }
  });
  it('codifica base64url igual que Node y busca texto en bytes', () => {
    const t = JSON.stringify({ a: 'acceso', f: 'KV-2026-005', n: 'ñ' });
    expect(BufferNavegador.from(t).toString('base64url')).toBe(Buffer.from(t).toString('base64url'));
    expect(BufferNavegador.from(Buffer.from(t).toString('base64url'), 'base64url').toString()).toBe(t);
    expect(BufferNavegador.from('abc\n%MARCA\n').includes('%MARCA')).toBe(true);
    expect(BufferNavegador.from('abc').includes('zzz')).toBe(false);
  });
});
