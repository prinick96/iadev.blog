import { DEFAULT_CONFIG } from '@/ui/assets/posts/le-dimos-hambre-a-un-array/engine/constants'
import { advanceEpisode, createEpisode } from '@/ui/assets/posts/le-dimos-hambre-a-un-array/engine/episode'
import { observe } from '@/ui/assets/posts/le-dimos-hambre-a-un-array/engine/observe'
import { randomAt } from '@/ui/assets/posts/le-dimos-hambre-a-un-array/engine/randomAt'
import { simulate } from '@/ui/assets/posts/le-dimos-hambre-a-un-array/engine/simulate'
import type { World } from '@/ui/assets/posts/le-dimos-hambre-a-un-array/engine/types'

const DEFAULT_SEED = 101
const LAST_BITE_SEED = 4176
const LAST_BITE_CONFIG = { initialEnergy: 1 }
const { width, height, maxSteps } = DEFAULT_CONFIG
const STAGES = {
  map: {
    title: 'Etapa 1: construir el mundo',
    description: `${width} × ${height} · reinicia con otra semilla para cambiar el mapa.`,
  },
  step: {
    title: 'Etapa 2: gastar el último punto de energía',
    description: 'Elige una dirección. Hay comida a la derecha y veneno a la izquierda.',
  },
  sensors: {
    title: 'Etapa 3: mirar desde la casilla del organismo',
    description: 'Elige una dirección y comprueba qué cambió en los siete sensores.',
  },
  full: {
    title: 'Etapa 4: el simulador completo',
    description: `${width} × ${height} · hasta ${maxSteps} pasos · movimiento aleatorio.`,
  },
}

const END_STATUS = {
  borde: 'Salió del tablero.',
  veneno: 'Pisó veneno.',
  hambre: 'Se quedó sin energía.',
  limite: 'Alcanzó el límite de pasos.',
}
const decimal = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })

class SurvivalWorldElement extends HTMLElement {
  #episode = createEpisode(DEFAULT_SEED)
  #stage: keyof typeof STAGES = 'full'
  #controller?: AbortController
  #frame?: number
  #lastTime?: number
  #elapsed = 0

  connectedCallback(): void {
    const template = document.querySelector<HTMLTemplateElement>('#survival-world-template')
    if (!template || this.#controller) {
      return
    }

    const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' })
    if (!root.hasChildNodes()) {
      root.append(template.content.cloneNode(true))
      const stage = this.dataset.stage
      this.#stage = stage === 'map' || stage === 'step' || stage === 'sensors' ? stage : 'full'
      const { title, description } = STAGES[this.#stage]
      this.#find('data-title').textContent = title
      this.#find('data-description').textContent = description
      root.querySelectorAll<HTMLElement>('[data-stages]').forEach((element) => {
        element.hidden = !element.dataset.stages?.split(' ').includes(this.#stage)
      })
      root.querySelector('details')?.toggleAttribute('open', this.#stage === 'sensors')
      const seed = this.#stage === 'step' ? LAST_BITE_SEED : DEFAULT_SEED
      this.#find<HTMLInputElement>('data-seed').value = String(seed)
      if (this.#stage === 'step') {
        this.#episode = createEpisode(seed, LAST_BITE_CONFIG)
      }
      this.#announceReset()
    }
    this.#controller = new AbortController()
    const { signal } = this.#controller
    this.#find<HTMLFormElement>('data-reset').addEventListener('submit', this.#reset, { signal })
    this.#find<HTMLButtonElement>('data-step').addEventListener('click', () => this.#takeStep(), { signal })
    root.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((button) => {
      button.addEventListener('click', () => this.#takeStep(Number(button.dataset.move)), { signal })
    })
    this.#find<HTMLButtonElement>('data-play').addEventListener('click', this.#togglePlayback, { signal })
    this.#find<HTMLInputElement>('data-speed').addEventListener('input', this.#updateSpeed, { signal })
    document.addEventListener('visibilitychange', this.#pauseWhenHidden, { signal })
    this.#render()
  }

  disconnectedCallback(): void {
    this.#stop()
    this.#controller?.abort()
    this.#controller = undefined
  }

  #find<T extends HTMLElement>(attribute: string): T {
    const element = this.shadowRoot?.querySelector<T>(`[${attribute}]`)
    if (!element) {
      throw new Error(`Falta el control ${attribute} del simulador.`)
    }
    return element
  }

  #setStatus(message: string): void {
    this.#find('data-status').textContent = message
  }

  #stop(): void {
    if (this.#frame !== undefined) {
      cancelAnimationFrame(this.#frame)
    }
    this.#frame = undefined
    this.#elapsed = 0
    this.#lastTime = undefined
    if (this.shadowRoot?.hasChildNodes()) {
      this.#find('data-play').textContent = 'Iniciar'
    }
  }

  #pauseWhenHidden = (): void => {
    if (document.hidden && this.#frame !== undefined) {
      this.#stop()
      this.#setStatus('En pausa.')
    }
  }

  #reset = (event: Event): void => {
    event.preventDefault()
    this.#stop()
    const seed = this.#find<HTMLInputElement>('data-seed').valueAsNumber
    this.#episode = createEpisode(seed, this.#stage === 'step' ? LAST_BITE_CONFIG : undefined)
    this.#render()
    this.#announceReset()
  }

  #announceReset(): void {
    const { seed, food, poison } = this.#episode.world
    if (this.#stage === 'map') {
      this.#setStatus(`Semilla ${seed} · comida en (${food.x}, ${food.y}) · ${poison.length} casillas con veneno.`)
      return
    }
    this.#setStatus(`Listo para empezar con la semilla ${seed}.`)
  }

  #updateSpeed = (): void => {
    this.#find('data-speed-value').textContent = this.#find<HTMLInputElement>('data-speed').value
  }

  #takeStep(direction?: number): void {
    this.#stop()
    this.#episode = advanceEpisode(this.#episode, direction)
    this.#render()
    this.#setStatus(this.#ending() ?? `Última acción: ${this.#episode.lastAction}.`)
  }

  #togglePlayback = (): void => {
    if (this.#frame !== undefined) {
      this.#stop()
      this.#setStatus('En pausa.')
      return
    }
    this.#find('data-play').textContent = 'Pausar'
    this.#setStatus('Simulación en curso.')
    this.#frame = requestAnimationFrame(this.#animate)
  }

  #animate = (time: number): void => {
    this.#elapsed += Math.min(250, time - (this.#lastTime ?? time))
    this.#lastTime = time
    const interval = 1000 / this.#find<HTMLInputElement>('data-speed').valueAsNumber
    const previousTick = this.#episode.world.ticks

    while (this.#elapsed >= interval && this.#episode.world.endReason === null) {
      this.#episode = advanceEpisode(this.#episode)
      this.#elapsed -= interval
    }
    if (this.#episode.world.ticks !== previousTick) {
      this.#render()
    }
    const ending = this.#ending()
    if (ending) {
      this.#stop()
      this.#setStatus(ending)
    } else {
      this.#frame = requestAnimationFrame(this.#animate)
    }
  }

  #ending(): string | undefined {
    const { endReason, ticks } = this.#episode.world
    if (endReason) {
      return `${END_STATUS[endReason]} Fin tras ${ticks} ${ticks === 1 ? 'paso' : 'pasos'}.`
    }
  }

  #render(): void {
    const { world } = this.#episode
    const { ticks, config, agent, foodsEaten, energy, endReason } = world
    const ended = endReason !== null
    this.#find('data-metrics').textContent =
      `Pasos: ${ticks} / ${config.maxSteps} · Comidas: ${foodsEaten} · Posición: (${agent.x}, ${agent.y})`
    this.#find('data-energy').textContent = `${energy} / ${config.maxEnergy}`
    this.#find<HTMLMeterElement>('data-meter').value = energy
    this.#find<HTMLButtonElement>('data-step').disabled = ended
    this.#find<HTMLButtonElement>('data-play').disabled = ended
    this.shadowRoot?.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((button) => {
      button.disabled = ended
    })

    const values = observe(world)
    this.shadowRoot?.querySelectorAll('[data-sensor]').forEach((sensor, index) => {
      sensor.textContent = index >= 2 && index <= 5 && values[index] === 1 ? '1 · sí' : decimal.format(values[index])
    })
    this.#draw(world)
  }

  #draw({ config, poison, food, agent, endReason }: World): void {
    const canvas = this.shadowRoot?.querySelector('canvas')
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) {
      return
    }

    const { width, height } = canvas
    const cell = width / config.width
    ctx.fillStyle = '#0d0f14'
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = '#2b3440'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const column of new Array(config.width).keys()) {
      ctx.moveTo(column * cell, 0)
      ctx.lineTo(column * cell, height)
    }
    for (const row of new Array(config.height).keys()) {
      ctx.moveTo(0, row * cell)
      ctx.lineTo(width, row * cell)
    }
    ctx.stroke()

    ctx.strokeStyle = '#ef9f9f'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (const { x, y } of poison) {
      ctx.moveTo((x + 0.26) * cell, (y + 0.26) * cell)
      ctx.lineTo((x + 0.74) * cell, (y + 0.74) * cell)
      ctx.moveTo((x + 0.74) * cell, (y + 0.26) * cell)
      ctx.lineTo((x + 0.26) * cell, (y + 0.74) * cell)
    }
    ctx.stroke()

    ctx.fillStyle = '#8ddcb1'
    ctx.beginPath()
    ctx.arc((food.x + 0.5) * cell, (food.y + 0.5) * cell, cell * 0.27, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = endReason === null || endReason === 'limite' ? '#4fc3f7' : '#b8b8b5'
    ctx.fillRect((agent.x + 0.15) * cell, (agent.y + 0.15) * cell, cell * 0.7, cell * 0.7)
  }
}

customElements.define('survival-world', SurvivalWorldElement)
Object.assign(window, { LifeLab: Object.freeze({ randomAt, simulate }) })
