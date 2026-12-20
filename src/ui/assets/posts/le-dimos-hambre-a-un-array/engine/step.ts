import { ACTIONS } from './constants'
import { getDanger } from './getDanger'
import { placeFood } from './placeFood'
import { randomAt } from './randomAt'
import type { World } from './types'

function eat(world: World): World {
  const { seed, config } = world
  const foodDraw = world.foodDraw + 1
  return {
    ...world,
    energy: Math.min(config.maxEnergy, world.energy + config.foodEnergy),
    foodsEaten: world.foodsEaten + 1,
    food: placeFood(world, randomAt(seed, foodDraw)),
    foodDraw,
  }
}

export function step(world: World, action: number): World {
  if (world.endReason !== null) {
    return world
  }

  const movement = ACTIONS[action]
  if (!Number.isInteger(action) || !movement) {
    throw new RangeError('Acción inválida.')
  }

  const ticks = world.ticks + 1
  const energy = world.energy - 1
  const agent = { x: world.agent.x + movement.dx, y: world.agent.y + movement.dy }
  const danger = getDanger(world, agent)
  if (danger) {
    return { ...world, ticks, energy, endReason: danger }
  }

  const moved = { ...world, agent, ticks, energy }
  const ate = agent.x === world.food.x && agent.y === world.food.y
  const next = ate ? eat(moved) : moved
  if (next.energy <= 0) {
    return { ...next, endReason: 'hambre' }
  }
  if (ticks >= world.config.maxSteps) {
    return { ...next, endReason: 'limite' }
  }
  return next
}
