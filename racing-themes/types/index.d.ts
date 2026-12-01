export type Sky = {
  phase: 'day' | 'dusk' | 'night'
  wx: 'clear' | 'cloudy' | 'fog' | 'rain' | 'storm' | 'snow'
  tempF: number | null
  note: string
  ctx?: number
  usd?: number
  five?: number
  msg?: string
  busy?: boolean
  pin?: number
  news?: number
}

declare module 'claude-code' {
  interface PluginState {
    'racing-themes': { sky: Sky }
  }
}
