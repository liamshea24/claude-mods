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
  screen?: number
  rain?: number[]
  headline?: string
  heads?: string[]
  live?: { kind: string; start: number } | null
  source?: string
  todos?: { text: string; done: boolean }[]
  git?: { branch: string; last: string; dirty: number; files?: string[] } | null
  spot?: { state: string; title: string; artist: string; album: string; pct: number; raw?: string; cover?: string[]; dur?: number; since?: number; exact?: boolean } | null
  activity?: string[]
  count?: { label: string; date: string } | null
  mine?: { text: string; done: boolean }[]
}

declare module 'claude-code' {
  interface PluginState {
    'racing-themes': { sky: Sky }
  }
}
