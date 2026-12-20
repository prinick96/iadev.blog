const MAX_SEED = 0xffffffff

export function randomAt(seed: number, draw: number): number {
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
    throw new RangeError(`La semilla debe ser un entero entre 0 y ${MAX_SEED}.`)
  }
  if (!Number.isSafeInteger(draw) || draw < 1) {
    throw new RangeError('El número de tirada debe ser un entero positivo.')
  }

  // Mulberry32 adds the same increment on every draw, so we can jump straight to any draw.
  const state = (seed + Math.imul(draw, 0x6d2b79f5)) >>> 0
  const mixed = Math.imul(state ^ (state >>> 15), 1 | state)
  const scrambled = mixed ^ (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed))
  return ((scrambled ^ (scrambled >>> 14)) >>> 0) / (MAX_SEED + 1)
}
