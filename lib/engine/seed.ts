/**
 * Deterministic seeding. The same (email, secret) always yields the same
 * 32-bit seed, and the same seed always yields the same PRNG stream — on both
 * the client (display) and the server (grading). No Date/Math.random anywhere.
 */

export type Rng = () => number;

/** xmur3 string hash → seed generator (Bret Mulligan / bryc, public domain). */
export function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

/** mulberry32 PRNG → uniform [0,1). Integer-based, identical across V8. */
export function mulberry32(a: number): Rng {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Server-side peppered seed. The secret pepper means a candidate's inputs
 * cannot be enumerated/forged from their email alone.
 */
export function deriveSeed(email: string, secret: string): number {
  const h = xmur3(`${secret}::${normalizeEmail(email)}`);
  // mix twice for avalanche
  return (h() ^ h()) >>> 0;
}

export function makeRng(seed: number): Rng {
  return mulberry32(seed >>> 0);
}
