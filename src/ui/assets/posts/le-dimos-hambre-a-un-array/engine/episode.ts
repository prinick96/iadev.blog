import { ACTIONS } from './constants'
import { createWorld } from './createWorld'
import { randomAt } from './randomAt'
import { step } from './step'
import type { Config, Episode } from './types'

const POLICY_SEED_MASK = 0xa5a5a5a5

export function createEpisode(seed: number, config?: Partial<Config>): Episode {
  return { world: createWorld(seed, config), policyDraw: 0, lastAction: null }
}

export function advanceEpisode(episode: Episode, direction?: number): Episode {
  const { world } = episode
  if (world.endReason !== null) {
    return episode
  }

  const policySeed = (world.seed ^ POLICY_SEED_MASK) >>> 0
  const policyDraw = episode.policyDraw + Number(direction === undefined)
  const action = direction ?? Math.floor(randomAt(policySeed, policyDraw) * ACTIONS.length)
  const next = step(world, action)
  return { world: next, policyDraw, lastAction: ACTIONS[action].name }
}
