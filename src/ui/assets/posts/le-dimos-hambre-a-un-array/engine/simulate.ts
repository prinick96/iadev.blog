import { advanceEpisode, createEpisode } from './episode'
import type { Config } from './types'

export function simulate(seed: number, config?: Partial<Config>) {
  const initial = createEpisode(seed, config)
  const steps = Array.from({ length: initial.world.config.maxSteps })
  const { world } = steps.reduce<typeof initial>((episode) => advanceEpisode(episode), initial)
  const { ticks, foodsEaten, energy, endReason } = world
  return { ticks, foodsEaten, energy, endReason, survived: endReason === 'limite' }
}
