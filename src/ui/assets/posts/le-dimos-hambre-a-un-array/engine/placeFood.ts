import type { Position, World } from './types'

export function placeFood(
  { config, hazardMask, agent }: Pick<World, 'config' | 'hazardMask' | 'agent'>,
  roll: number
): Position {
  const { width } = config
  const occupied = agent.y * width + agent.x
  const free: number[] = []

  for (const [index, hazard] of hazardMask.entries()) {
    if (!hazard && index !== occupied) {
      free.push(index)
    }
  }

  const index = free[Math.floor(roll * free.length)]
  return { x: index % width, y: Math.floor(index / width) }
}
