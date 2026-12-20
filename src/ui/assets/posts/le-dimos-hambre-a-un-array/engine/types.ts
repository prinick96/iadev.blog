import type { ACTIONS, DEFAULT_CONFIG } from './constants'

export type Config = Readonly<Record<keyof typeof DEFAULT_CONFIG, number>>
export type Position = Readonly<{ x: number; y: number }>
export type EndReason = 'borde' | 'veneno' | 'hambre' | 'limite'

export type World = Readonly<{
  config: Config
  seed: number
  poison: readonly Position[]
  hazardMask: Readonly<Uint8Array>
  agent: Position
  food: Position
  foodDraw: number
  ticks: number
  energy: number
  foodsEaten: number
  endReason: EndReason | null
}>

export type Episode = Readonly<{
  world: World
  policyDraw: number
  lastAction: (typeof ACTIONS)[number]['name'] | null
}>
