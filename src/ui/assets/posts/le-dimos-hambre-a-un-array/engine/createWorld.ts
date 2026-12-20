import { ACTIONS, DEFAULT_CONFIG } from './constants'
import { getDanger } from './getDanger'
import { placeFood } from './placeFood'
import { randomAt } from './randomAt'
import type { Config, Position, World } from './types'

const MAX_PLACEMENT_ATTEMPTS = 10_000

function configWith(overrides: Partial<Config>): Config {
  const config = { ...DEFAULT_CONFIG, ...overrides }
  const { width, height, poisonCount, initialEnergy, maxEnergy, foodEnergy, maxSteps } = config
  if (
    Object.values(config).some((value) => !Number.isInteger(value) || value < 0) ||
    width < 4 ||
    width > 100 ||
    height < 4 ||
    height > 100 ||
    poisonCount > Math.floor((width * height) / 8) ||
    initialEnergy < 1 ||
    maxEnergy < initialEnergy ||
    foodEnergy < 1 ||
    maxSteps < 1 ||
    maxSteps > 100_000
  ) {
    throw new RangeError('Configuración del mundo fuera de rango.')
  }
  return config
}

function connected(board: Pick<World, 'config' | 'hazardMask'>, start: number, freeCount: number): boolean {
  const {
    config: { width },
    hazardMask,
  } = board
  const seen = new Uint8Array(hazardMask.length)
  const queue = [start]
  seen[start] = 1

  for (const index of queue) {
    const x = index % width
    const y = Math.floor(index / width)
    for (const { dx, dy } of ACTIONS) {
      const neighbor = { x: x + dx, y: y + dy }
      const next = neighbor.y * width + neighbor.x
      if (!seen[next] && getDanger(board, neighbor) === null) {
        seen[next] = 1
        queue.push(next)
      }
    }
  }

  return queue.length === freeCount
}

function createMap(config: Config, seed: number, agent: Position) {
  const { width, height, poisonCount } = config
  const hazardMask = new Uint8Array(width * height)
  const poison: Position[] = []
  const board = { config, hazardMask }
  const start = agent.y * width + agent.x

  if (poisonCount === 0) {
    return { ...board, poison, foodDraw: 1 }
  }

  for (const attempt of new Array(MAX_PLACEMENT_ATTEMPTS).keys()) {
    const xDraw = 2 * attempt + 1
    const x = Math.floor(randomAt(seed, xDraw) * width)
    const y = Math.floor(randomAt(seed, xDraw + 1) * height)
    const index = y * width + x
    if (index === start || hazardMask[index]) {
      continue
    }

    hazardMask[index] = 1
    if (!connected(board, start, hazardMask.length - poison.length - 1)) {
      hazardMask[index] = 0
      continue
    }

    poison.push({ x, y })
    if (poison.length === poisonCount) {
      return { ...board, poison, foodDraw: xDraw + 2 }
    }
  }

  throw new Error('No se pudo construir el mundo.')
}

export function createWorld(seed: number, overrides: Partial<Config> = {}): World {
  const config = configWith(overrides)
  const agent = { x: Math.floor(config.width / 2), y: Math.floor(config.height / 2) }
  const map = createMap(config, seed, agent)
  const food = placeFood({ ...map, agent }, randomAt(seed, map.foodDraw))

  return {
    ...map,
    seed,
    agent,
    food,
    ticks: 0,
    energy: config.initialEnergy,
    foodsEaten: 0,
    endReason: null,
  }
}
