import type { Position, World } from './types'

export function getDanger(
  { config, hazardMask }: Pick<World, 'config' | 'hazardMask'>,
  { x, y }: Position
): 'borde' | 'veneno' | null {
  const { width, height } = config
  if (x < 0 || y < 0 || x >= width || y >= height) {
    return 'borde'
  }
  return hazardMask[y * width + x] === 1 ? 'veneno' : null
}
