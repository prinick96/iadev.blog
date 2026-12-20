export const DEFAULT_CONFIG = Object.freeze({
  width: 20,
  height: 20,
  poisonCount: 12,
  initialEnergy: 60,
  maxEnergy: 100,
  foodEnergy: 40,
  maxSteps: 400,
})

export const ACTIONS = Object.freeze([
  Object.freeze({ dx: 0, dy: -1, name: 'arriba' }),
  Object.freeze({ dx: 1, dy: 0, name: 'derecha' }),
  Object.freeze({ dx: 0, dy: 1, name: 'abajo' }),
  Object.freeze({ dx: -1, dy: 0, name: 'izquierda' }),
])
