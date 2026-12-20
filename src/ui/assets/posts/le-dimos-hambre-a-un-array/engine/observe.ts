import { ACTIONS } from './constants'
import { getDanger } from './getDanger'
import type { World } from './types'

export function observe(world: World): number[] {
  const { agent, food, config } = world
  return [
    (food.x - agent.x) / (config.width - 1),
    (food.y - agent.y) / (config.height - 1),
    ...ACTIONS.map(({ dx, dy }) => Number(getDanger(world, { x: agent.x + dx, y: agent.y + dy }) !== null)),
    world.energy / config.maxEnergy,
  ]
}
