import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeMessageRule, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { ACT_LEN, ACT_NEWS, buildHighway } from './highway.js'
import type { Phase, Weather } from './highway.js'
import { clean, firstHeadline, headlinesOf, localClock, localDate, NEWS_URL, twilightAt, NWS_URL, phaseAt, seasonAt, WEATHER_URL, weatherFromCode, weatherFromText } from './sky.js'
import { WHEEL, WORDS } from './spinner.js'

type Color = NonNullable<ThemeMessageRule['color']>

type Hex = `#${string}`
const WHITE: Hex = '#ffffff'
const BLACK: Hex = '#141c12'
type Anchors4 = [Hex, Hex, Hex, Hex]
type Anchors5 = [Hex, Hex, Hex, Hex, Hex]

// One palette per mode. The message colors (user bubble, assistant bubble) are set
// from the same anchors as the page, so the chat and the text box always agree.
const mk = (label: string, accent: Hex, light: Anchors4, dark: Anchors5, bright = false) => {
  const roles = { accent, danger: '#d63a2f', success: '#3f9a52', warning: '#c98a10', pro: '#8a5fc9' }
  const lightMode = {
    gray: {
      anchors: {
        'surface-0': light[0],
        'surface-1': light[1],
        'surface-2': light[2],
        'text-primary': light[3],
        'text-secondary': '#4a4a4a',
        'text-muted': '#626262',
      },
    },
  }
  const darkMode = {
    gray: {
      anchors: {
        'surface-0': dark[0],
        'surface-1': dark[1],
        'surface-2': dark[2],
        'surface-3': dark[3],
        'text-primary': dark[4],
        'text-secondary': bright ? '#e6e6ea' : '#c9c9c9',
        'text-muted': bright ? '#c2c2ca' : '#a3a3a3',
      },
    },
  }
  // A look made for one mode (white text on dark panels) is declared dark-only; a light half with white
  // text is refused by the theme builder, and a refused theme keeps the previous version running.
  const { theme } = makeColors(bright ? { label, roles, only: 'dark', dark: darkMode } : { label, roles, light: lightMode, dark: darkMode })
  const messages = { 'bg-user-message': BLACK, 'text-user-message': WHITE, 'bg-assistant-message': BLACK, 'text-assistant-message': WHITE }

  return {
    ...theme,
    inputs: bright
      ? { dark: { ...theme.inputs.dark, ...messages } }
      : { light: { ...theme.inputs.light, ...messages }, dark: { ...theme.inputs.dark, ...messages } },
  }
}

// Smoked glass. The app only accepts a text style whose colours all keep white text readable, so every
// colour here is dark or mid-tone: a translucent dark-navy body, a mid-blue rim, a lighter highlight along
// the top and left, a depth line along the bottom and a glint in the corner. No white fills.
const rr = (i: number, r: number) =>
  `M${i + r} ${i}H${96 - i - r}A${r} ${r} 0 0 1 ${96 - i} ${i + r}V${96 - i - r}A${r} ${r} 0 0 1 ${96 - i - r} ${96 - i}H${i + r}A${r} ${r} 0 0 1 ${i} ${96 - i - r}V${i + r}A${r} ${r} 0 0 1 ${i + r} ${i}Z`
const GLASS_FRAME = {
  viewBox: 96,
  slice: 28,
  paths: [
    { d: rr(0.5, 27), color: '#0d0d0d99' },
    { d: rr(1, 26), strokeWidth: 1.2, color: '#8a8a8a' },
    { d: rr(4, 23), strokeWidth: 1, color: '#333333' },
    { d: 'M2 28A26 26 0 0 1 28 2H68', strokeWidth: 1.8, color: '#a0a0a0' },
    { d: 'M94 68A26 26 0 0 1 68 94H28', strokeWidth: 1.4, color: '#666666' },
    { d: 'M30 91H66', strokeWidth: 3, color: '#00000052' },
    { d: 'M14 12A12 12 0 0 1 26 8Q18 10 14 18Z', color: '#9a9a9a' },
  ],
} as const
const GLASS_SHEEN = { angle: 135, stops: [{ at: 0, color: '#242424a6' }, { at: 0.6, color: '#0d0d0d99' }, { at: 1, color: '#181818a6' }] } as const
type Frame = 'frame' | 'sheen' | 'clear'
const pane = (tint: Color, kind: Frame): ThemeMessageRule =>
  kind === 'clear'
    ? { radius: 22, padding: 14, backgroundColor: '#0000', borderColor: '#0000', borderWidth: 0, color: '#ffffff' }
    : {
        radius: 22,
        padding: 16,
        backgroundColor: tint,
        fill: kind === 'frame' ? { vector: GLASS_FRAME } : { gradient: GLASS_SHEEN },
        borderColor: '#8a8a8a',
        borderWidth: 1,
        shadow: { x: 0, y: 8, blur: 26, color: '#00000066' },
        color: '#ffffff',
      }
const user = (kind: Frame): ThemeMessageRule => pane('#1a1a1a99', kind)
const reply = (kind: Frame): ThemeMessageRule => pane('#0d0d0d99', kind)

// If the app refuses any of that, the same look is applied without the box styling.
const plain = (look: ThemeSetArgs): ThemeSetArgs => {
  const copy = JSON.parse(JSON.stringify(look)) as { style?: Record<string, unknown>; backdrop?: Record<string, unknown> }

  if (copy.style !== undefined) {
    delete copy.style.UserMessage
    delete copy.style.AssistantMessage
    delete copy.style.ToolUse
  }
  if (copy.backdrop !== undefined) {
    delete copy.backdrop.glass
  }

  return copy as ThemeSetArgs
}

// Tool-use rows: the same glass, tighter. Built without a padding key (an undefined value is refused).
const tool = (kind: Frame): ThemeMessageRule => {
  const { padding: _padding, ...rest } = pane('#0d0d0d66', kind)

  return { ...rest, radius: 14, paddingX: 12, paddingY: 6, shadow: 'none' }
}

const racing = (kind: Frame): ThemeSetArgs => ({
  colors: mk('Highway', '#2563b0', ['#141c12', '#182016', '#1c261a', '#ffffff'], ['#141c12', '#182016', '#1c261a', '#212c1f', '#ffffff'], true),
  overrideColorScheme: 'dark',
  // No blur: the app's panels (behind the type box, the sidebar strip) are a light dark tint, so the road shows through.
  backdrop: { scene: 'racing', glass: { blur: 0, tint: '#0d0d0d', opacity: 0.18 } },
  style: {
    Text: { fontFamily: ['mono'], color: '#ffffff' },
    UserMessage: user(kind),
    AssistantMessage: reply(kind),
    ToolUse: tool(kind),
  },
})

// A quiet road hum with distant passing cars, and short cues (the app plays them only once the person
// turns the theme's sound on; a build without sound support refuses the set, so the look is also tried without it).
const SOUND: NonNullable<ThemeSetArgs['sound']> = {
  ambience: {
    layers: [
      { wave: 'brown', drone: true, gain: 0.2, filter: { type: 'lowpass', hz: 320 } },
      { wave: 'pink', scatter: 0.25, gain: 0.07, filter: { type: 'bandpass', hz: 700, to: 300 }, attack: 1.2, release: 1.6 },
    ],
  },
  cues: {
    send: { layers: [{ wave: 'triangle', notes: ['C6'], gain: 0.12 }] },
    done: { layers: [{ wave: 'sine', notes: ['E5', 'A5'], step: 0.12, gain: 0.22 }] },
    ask: { layers: [{ wave: 'triangle', notes: ['A4', 'A4'], step: 0.16, gain: 0.2 }] },
    error: { layers: [{ wave: 'saw', notes: ['A3', 'E3'], step: 0.15, gain: 0.14 }] },
  },
}
const racingVariants = (): ThemeSetArgs[] => [{ ...racing('frame'), sound: SOUND }, racing('frame'), racing('sheen'), racing('clear')]

const LOOKS: Record<string, ThemeSetArgs> = {
  racing: racing('frame'),
  synthwave: {
    colors: mk('Synthwave', '#ff3ec8', ['#f1e9fb', '#f7f1fd', '#fcf9ff', '#22103a'], ['#150a26', '#1d0f33', '#26143f', '#2e1a4a', '#f4e8ff']),
    backdrop: { color: 'surface-0' },
    style: { UserMessage: user('sheen'), AssistantMessage: reply('sheen') },
  },
  forest: {
    colors: mk('Forest', '#3f8f5a', ['#e6ecdf', '#eef3e8', '#f6f9f1', '#1c2a1d'], ['#0f1a12', '#16241a', '#1d2d21', '#243627', '#e6f0e4']),
  },
  ocean: {
    colors: mk('Ocean', '#2b7fc4', ['#e2edf3', '#ebf3f8', '#f4f9fc', '#10222e'], ['#0a1822', '#10212d', '#162b3a', '#1c3547', '#e2f0f8']),
  },
}

const sky = atom({ plugin: 'racing-themes', key: 'sky' } as const, { phase: 'day', wx: 'clear', tempF: null, note: '', ctx: 0, usd: 0, five: 0, msg: '', busy: false, pin: -1, screen: -1, rain: [], headline: '', source: '', heads: [], live: null, todos: [], git: null, count: null, mine: [], spot: null, activity: [] })

// What the person forced with /time and /weather; otherwise the real Chapel Hill sky.
let forcedPhase: Phase | undefined
let forcedWx: Weather | undefined
let tick = 0
const SCENES = new Map<string, string>()

const WX_WORD: Record<Weather, string> = { clear: 'CLEAR', cloudy: 'CLOUDY', fog: 'FOG', rain: 'RAIN', storm: 'STORM', snow: 'SNOW' }

// The message sign's pages (up to three lines each). The time is rounded to 5 minutes so the sign
// repaints (and restarts its cycle) rarely, and the chat stats page waits until there are numbers.
const pagesFor = (s: { wx: Weather; tempF: number | null; ctx?: number; usd?: number; five?: number; msg?: string; busy?: boolean; pin?: number }, now: number): string[][] => {
  const stamp = now - (now % 300_000)
  const pages: string[][] = [
    ['CHAPEL HILL', s.tempF === null ? WX_WORD[s.wx] : `${Math.round(s.tempF)}F ${WX_WORD[s.wx]}`],
    [localDate(stamp), localClock(stamp)],
  ]

  if ((s.ctx ?? 0) > 0 || (s.usd ?? 0) > 0) {
    pages.push([`CONTEXT ${Math.round(s.ctx ?? 0)}%`, `COST $${(s.usd ?? 0).toFixed(2)}`, `5H LIMIT ${Math.round(s.five ?? 0)}%`])
  }

  pages.push(['CLAUDE', s.busy === true ? 'WORKING' : 'READY'])
  if ((s.msg ?? '') !== '') {
    pages.unshift(s.msg!.toUpperCase().split('|').slice(0, 3).map(l => l.trim().slice(0, 14)))
  }
  // Pinned with the Sign pane or /page: just that page, held still.
  if ((s.pin ?? -1) >= 0) {
    const one = pages[(s.pin ?? 0) % pages.length]

    return one === undefined ? pages : [one]
  }

  return pages
}

// The highway is one program of four acts (about 17 minutes) with something new roughly every minute, then it starts over. The acts
// take turns. The picture is redrawn whenever the sign or the sky changes, so every animation is started
// part-way in (a negative delay), which keeps the road's timeline running instead of restarting it.
const VARIANTS = ACT_LEN.length

// A press handler returns at once: waiting for a command to finish would run past the 10 second limit.
const fire = (p: Promise<unknown>): void => {
  p.catch(() => undefined)
}
const actLen = (): number => ACT_LEN[variant] ?? 912
let variant = 0
let variantStart = 0
let lastTw = ''
let lastNews = ''

const rephase = (svg: string, off: number): string => {
  const o = off.toFixed(2)

  return svg
    .replace(/animation-delay:(-?\d+(?:\.\d+)?)s/g, (_, d: string) => `animation-delay:${(Number(d) - off).toFixed(2)}s`)
    .replace(/\{([^{}]*animation:[^{}]*)\}/g, (all, body: string) => (body.includes('animation-delay') ? all : `{${body};animation-delay:-${o}s}`))
}

// What the screen in the corner shows: -1 follows the news (chase and crash), -2 is off, 0 and up pin a page.
const LIVE_MS = 45_000
const SCREEN_NAMES = ['CAMERA', 'GAUGES', 'LOCAL NEWS', 'WEATHER', 'TO-DO', 'GIT', 'COUNTDOWN', 'SCHEDULE', 'FOR YOU', 'SPOTIFY']

const screenFor = (s: { live?: { kind: string; start: number } | null; screen?: number; ctx?: number; usd?: number; five?: number; tempF: number | null; wx: Weather; rain?: number[]; headline?: string; source?: string; heads?: string[]; todos?: { text: string; done: boolean }[]; git?: { branch: string; last: string; dirty: number } | null; count?: { label: string; date: string } | null; mine?: { text: string; done: boolean }[]; spot?: { state: string; title: string; artist: string; album: string; pct: number; raw?: string; cover?: string[]; dur?: number; since?: number; exact?: boolean } | null; activity?: string[] }, now: number) => {
  const page = s.screen ?? -1
  const base = { page }

  if (page < 1) {
    return base
  }
  const zone = new Date(now).getTime()
  const into = variantStart > 0 ? Math.round((((now - variantStart) / 1000) + ACT_LEN.slice(0, variant).reduce((a, b) => a + b, 0)) / 10) * 10 : 0
  const year = new Date(now).getFullYear()
  const xmas = Date.parse(`${year}-12-25T00:00:00-05:00`) + 86_400_000 > now ? year : year + 1
  const count = s.count ?? { label: 'CHRISTMAS', date: `${xmas}-12-25` }
  const days = Math.ceil((Date.parse(`${count.date}T00:00:00-05:00`) - zone) / 86_400_000)

  const live = s.live !== undefined && s.live !== null && now - s.live.start < LIVE_MS ? { kind: s.live.kind, ago: (now - s.live.start) / 1000 } : null

  return {
    page,
    live,
    ctx: Math.round(s.ctx ?? 0),
    usd: Math.round((s.usd ?? 0) * 100) / 100,
    five: Math.round(s.five ?? 0),
    temp: s.tempF === null ? null : Math.round(s.tempF),
    wx: s.wx,
    rain: s.rain ?? [],
    headline: s.headline ?? '',
    heads: (s.heads ?? []).map(h => clean(h).slice(0, 96)),
    source: s.source ?? '',
    todos: (s.todos ?? []).slice(0, 7),
    git: s.git ?? null,
    count: { label: count.label, days },
    spot:
      s.spot === null || s.spot === undefined
        ? null
        : {
            state: s.spot.state,
            title: s.spot.title,
            artist: s.spot.artist,
            album: s.spot.album,
            raw: s.spot.raw,
            cover: s.spot.cover,
            dur: s.spot.dur,
            elapsed: s.spot.since !== undefined && s.spot.since > 0 ? Math.max(0, Math.round((now - s.spot.since) / 10_000) * 10) : 0,
            exact: s.spot.exact,
          },
    activity: (s.activity ?? []).slice(-8),
    mine: (s.mine ?? []).slice(0, 7),
    into,
  }
}

const sceneFor = (phase: Phase, wx: Weather, pages: string[][], season: ReturnType<typeof seasonAt>, off: number, tw: { color: string; opacity: number } | null, screen: ReturnType<typeof screenFor>): string => {
  const key = `${phase}/${wx}/${JSON.stringify(pages)}/${season}/${variant}/${JSON.stringify(tw)}/${JSON.stringify(screen)}`
  let base = SCENES.get(key)

  if (base === undefined) {
    base = buildHighway(phase, wx, pages, season, variant, tw, screen)
    SCENES.clear()
    SCENES.set(key, base)
  }
  let out = rephase(base, off)
  let shown = pages

  // The picture has a hard size limit; if the sign's lettering would push it over, draw fewer pages.
  while (out.length > 130_900 && shown.length > 0) {
    shown = shown.slice(0, -1)
    out = rephase(buildHighway(phase, wx, shown, season, variant, tw, screen), off)
  }

  return out
}

const sky_schedule = ($: EngineInterface): void => {
  read($, sky)
    .then(st => {
      if ((st.screen ?? -1) === 7 || (st.screen ?? -1) === 9) {
        $.ui.invalidate('ui.render')
      }
    })
    .catch(error => $.ui.log(String(error)))
}

// Tasks for the person: a checklist file that Claude writes ("- [ ] do this") and the screen shows. The /done command ticks one.
let homeDir = ''
const minePath = (): string => `${homeDir === '' ? '/root' : homeDir}/.claude/for-you.md`
const MINE_RE = /^\s*[-*]\s*\[( |x|X)\]\s*(.+?)\s*$/
const MINE_HINT = () =>
  `Tasks for the user: when you need the user to do something by hand (something only they can do), add one line "- [ ] short task" to ${minePath()} (create the file if it is missing) and tick it "- [x]" when it is done. It shows on the user's FOR YOU screen. Do not mention this note.`
let hinted = false

const readMine = async ($: EngineInterface): Promise<{ text: string; done: boolean }[]> => {
  try {
    const raw = await $.fs.read(minePath())

    if (typeof raw !== 'string') {
      return []
    }

    return raw.split('\n').flatMap(line => {
      const m = MINE_RE.exec(line)

      return m === null ? [] : [{ text: clean(m[2] ?? '').slice(0, 40), done: m[1] !== ' ' }]
    })
  } catch {
    return []
  }
}

async function refreshMine($: EngineInterface) {
  const items = await readMine($)
  const before = (await read($, sky)).mine ?? []

  if (JSON.stringify(items) === JSON.stringify(before)) {
    return
  }
  await update($, sky, s => ({ ...s, mine: items }))
  const fresh = items.filter(i => !i.done && !before.some(b => b.text === i.text))[0]

  if (fresh !== undefined && before.length + items.length > 0) {
    $.ui.toast(`New task for you: ${fresh.text.toLowerCase()}. Type /screen foryou to see the list.`, { timeoutMs: 9000 })
  }
  $.ui.invalidate('ui.render')
}

// A web page's text. The mod host's own lookups do not resolve names here, but curl follows the session's proxy.
const getText = async ($: EngineInterface, url: string, headers: string[] = []): Promise<{ ok: boolean; status: number; text: string }> => {
  try {
    const r = await $.process.run(['curl', '-sS', '-L', '-m', '20', '-A', 'claude-mods-highway', '-w', '\n__STATUS__%{http_code}', ...headers.flatMap(h => ['-H', h]), url])
    const at = r.stdout.lastIndexOf('\n__STATUS__')
    const status = at >= 0 ? Number(r.stdout.slice(at + 11)) : 0

    if (r.exitCode === 0 && status >= 200 && status < 300) {
      return { ok: true, status, text: r.stdout.slice(0, at) }
    }
  } catch {
    /* fall back to the engine's own request */
  }
  const res = await $.http.fetch(url, { headers: Object.fromEntries(headers.map(h => h.split(': ', 2) as [string, string])) })

  return { ok: res.ok, status: res.status, text: res.text }
}

// The connector names the playing track by its Spotify code only; the track's own page has the title and artist.
let spotId = ''
let spotTitle = ''
let spotArtist = ''
let spotAlbum = ''
let spotCover: string[] = []
let spotDur = 0
let spotSince = 0
let spotExact = false

// The album cover as a 12 x 12 grid of colours (each channel rounded to 16 levels so neighbours merge); [] when it cannot be made.
async function fetchCover($: EngineInterface, url: string): Promise<string[]> {
  try {
    const dl = await $.process.run(['curl', '-s', '-L', '-m', '20', '-o', '/tmp/claude-mods-cover.jpg', url])

    if (dl.exitCode !== 0) {
      return []
    }
    const py = await $.process.run(['python3', '-W', 'ignore', '-c', "from PIL import Image\nim = Image.open('/tmp/claude-mods-cover.jpg').convert('RGB').resize((12, 12), Image.BILINEAR)\nprint(','.join('%02x%02x%02x' % p for p in im.getdata()))"])

    if (py.exitCode !== 0) {
      return []
    }
    const cells = py.stdout.trim().split(',')

    if (cells.length !== 144) {
      return []
    }

    return cells.map(c => {
      const ch = (i: number): string => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) / 16) * 16).toString(16).padStart(2, '0')

      return `${ch(0)}${ch(2)}${ch(4)}`
    })
  } catch {
    return []
  }
}

// Looks a track up by its Spotify code (once per track): title, artist, album, cover and length, from the track's page.
async function spotLookup($: EngineInterface, kind: string, id: string) {
  if (id === spotId) {
    return
  }
  try {
    const page = await getText($, `https://open.spotify.com/${kind}/${id}`, ['Accept-Language: en-US'])
    const head = /<title>([^<]*)<\/title>/.exec(page.text)?.[1] ?? ''
    const m = /^(.*?) - (?:Song|song|Single|Podcast|Episode)[^|]*? by (.*?) \| Spotify/.exec(head) ?? /^(.*?) \| Spotify/.exec(head)
    const desc = (/property="og:description" content="([^"]*)"/.exec(page.text)?.[1] ?? '').split(' \u00b7 ')
    const img = /property="og:image" content="([^"]*)"/.exec(page.text)?.[1] ?? ''
    const dur = Number(/name="music:duration" content="(\d+)"/.exec(page.text)?.[1] ?? 0)

    spotId = id
    spotTitle = clean(m?.[1] ?? '').slice(0, 60)
    spotArtist = clean(m?.[2] ?? desc[0] ?? '').slice(0, 50)
    spotAlbum = kind === 'track' ? clean(desc[1] ?? '').slice(0, 50) : ''
    spotDur = Number.isFinite(dur) ? dur : 0
    spotExact = spotSince > 0
    spotSince = Date.now()
    spotCover = img !== '' ? await fetchCover($, img) : []
  } catch {
    spotId = ''
  }
}

// What Spotify says is playing, through the connector; the answer's shape is read loosely.
async function refreshSpotify($: EngineInterface) {
  let state = 'none'
  let title = ''
  let artist = ''
  let album = ''
  let pct = 0
  let raw = ''

  try {
    let result: { content?: { type?: string; text?: string }[]; isError?: boolean } | undefined
    let last = ''

    for (const server of ['claude.ai Spotify', 'Spotify', 'claude_ai_Spotify']) {
      try {
        result = (await $.mcp.call(server, 'get_currently_playing')) as typeof result
        break
      } catch (error) {
        last = String(error)
      }
    }
    if (result === undefined) {
      state = /sign in|auth|login/i.test(last) ? 'auth' : 'error'
    } else {
      const text = (result.content ?? []).map(c => c.text ?? '').join('\n')

      if (/sign in|re-?authenticate|authorize/i.test(text) && result.isError === true) {
        state = 'auth'
      } else if (/content not available|cannot be di/i.test(text)) {
        state = 'unavail'
        raw = clean(text).slice(0, 220)
      } else {
        try {
          const data: unknown = JSON.parse(text)
          const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
          // The track is the first object (searching down) that has a name and an artist, artists or album.
          const find = (v: unknown, depth: number): Record<string, unknown> | null => {
            if (depth > 6) {
              return null
            }
            if (isObj(v)) {
              if (typeof v.name === 'string' && (v.artists !== undefined || v.artist !== undefined || v.album !== undefined)) {
                return v
              }
              for (const k of Object.keys(v)) {
                const hit = find(v[k], depth + 1)

                if (hit !== null) {
                  return hit
                }
              }
            } else if (Array.isArray(v)) {
              for (const x of v) {
                const hit = find(x, depth + 1)

                if (hit !== null) {
                  return hit
                }
              }
            }

            return null
          }
          const nameOf = (v: unknown): string => (typeof v === 'string' ? v : isObj(v) && typeof v.name === 'string' ? v.name : '')
          const root = isObj(data) ? data : {}
          const ent = isObj(root.currently_playing_entity) ? root.currently_playing_entity : null
          const track = find(data, 0)

          if (ent !== null && typeof ent.name === 'string' && ent.name !== '') {
            // The connector's own shape: name, creators, parent (the album) and playback.duration_ms.
            const uri = /spotify:(track|episode):([A-Za-z0-9]{10,})/.exec(String(ent.uri ?? ''))
            const id = uri?.[2] ?? ''
            const durMs = Number(isObj(ent.playback) ? ent.playback.duration_ms : 0)

            if (id !== '' && id !== spotId) {
              spotId = id
              spotSince = Date.now()
              spotExact = false
              spotCover = []
              try {
                const page = await getText($, `https://open.spotify.com/${uri?.[1] ?? 'track'}/${id}`, ['Accept-Language: en-US'])
                const img = /property="og:image" content="([^"]*)"/.exec(page.text)?.[1] ?? ''

                spotCover = img !== '' ? await fetchCover($, img) : []
              } catch {
                spotCover = []
              }
            }
            spotTitle = clean(ent.name).slice(0, 60)
            spotArtist = clean(Array.isArray(ent.creators) ? ent.creators.map(nameOf).filter(n => n !== '').join(' AND ') : '').slice(0, 50)
            spotAlbum = clean(nameOf(ent.parent)).slice(0, 50)
            spotDur = Number.isFinite(durMs) && durMs > 0 ? Math.round(durMs / 1000) : 0
            state = 'playing'
            title = spotTitle
            artist = spotArtist
            album = spotAlbum
            pct = 0
          } else if (track === null && /spotify:(track|episode):/.test(text) === false) {
            state = 'none'
            raw = clean(text).slice(0, 90)
          }

          const code = /spotify:(track|episode):([A-Za-z0-9]{10,})/.exec(text)

          if (ent !== null && typeof ent.name === 'string' && ent.name !== '') {
            // already read above
          } else if (track === null && code !== null) {
            // The connector names the track by its code only: look it up on the track's page.
            await spotLookup($, code[1] ?? 'track', code[2] ?? '')
            state = 'playing'
            title = spotTitle !== '' ? spotTitle : 'A SONG IS PLAYING'
            artist = spotArtist
            album = spotAlbum
            pct = 0
          } else if (track === null) {
            state = 'none'
            raw = clean(text).slice(0, 90)
          } else {
            const playing = root.is_playing ?? root.isPlaying ?? root.playing
            const dur = Number(track.duration_ms ?? track.durationMs ?? 0)
            const prog = Number(root.progress_ms ?? root.progressMs ?? 0)
            const artists = Array.isArray(track.artists) ? track.artists.map(nameOf).filter(n => n !== '').join(' AND ') : nameOf(track.artists ?? track.artist)

            state = playing === false ? 'paused' : 'playing'
            title = clean(String(track.name)).slice(0, 60)
            artist = clean(artists).slice(0, 50)
            album = clean(nameOf(track.album)).slice(0, 50)
            pct = dur > 0 ? Math.round((prog / dur) * 100) : 0
          }
        } catch {
          const uri = /spotify:(track|episode):([A-Za-z0-9]{10,})/.exec(text)

          if (uri !== null) {
            // "Currently playing entity: URI: spotify:track:... Entity type: music": look the track up on its page.
            const kind = uri[1] ?? 'track'
            const id = uri[2] ?? ''

            await spotLookup($, kind, id)
            state = 'playing'
            title = spotTitle !== '' ? spotTitle : 'A SONG IS PLAYING'
            artist = spotArtist
            album = spotAlbum
            pct = 0
          } else {
          // Not JSON: read lines like "Track: ..." and "Artist: ...".
          const line = (re: RegExp): string => clean(re.exec(text)?.[1] ?? '').slice(0, 60)

          title = line(/(?:track|song|title|name)\W+([^\n]+)/i) || clean(text.split('\n')[0] ?? '').slice(0, 60)
          artist = line(/artists?\W+([^\n]+)/i)
          album = line(/album\W+([^\n]+)/i)
          state = /no active|nothing is playing|not playing/i.test(text) || title === '' ? 'none' : /paused/i.test(text) ? 'paused' : 'playing'
          if (state === 'none') {
            raw = clean(text).slice(0, 90)
          }
          }
        }
      }
    }
  } catch (error) {
    state = /sign in|auth/i.test(String(error)) ? 'auth' : 'error'
  }
  await update($, sky, s => ({ ...s, spot: { state, title, artist, album, pct, raw, cover: state === 'playing' ? spotCover : [], dur: spotDur, since: spotSince, exact: spotExact } }))
}

// The newest local headline, from a news feed.
async function refreshNews($: EngineInterface) {
  const res = await getText($, NEWS_URL)

  if (!res.ok) {
    throw new Error(`news HTTP ${res.status}`)
  }
  const found = firstHeadline(res.text)

  if (found !== null) {
    const heads = headlinesOf(res.text, 6).map(h => clean(h).slice(0, 96))

    await update($, sky, s => ({ ...s, headline: clean(found[0]).slice(0, 120), source: clean(found[1]).slice(0, 24), heads }))
  }
}

// The branch, the last commit and how many files changed, where the session is.
async function refreshGit($: EngineInterface) {
  const run = async (argv: string[]): Promise<string> => {
    const r = await $.process.run(argv)

    return r.exitCode === 0 ? r.stdout.trim() : ''
  }
  const branch = await run(['git', 'rev-parse', '--abbrev-ref', 'HEAD'])

  if (branch === '') {
    const files = (await run(['ls', '-t'])).split('\n').filter(f => f !== '').slice(0, 7).map(f => clean(f).slice(0, 34))

    await update($, sky, s => ({ ...s, git: { branch: '', last: '', dirty: -1, files } }))

    return
  }
  const last = await run(['git', 'log', '-1', '--pretty=%s'])
  const dirty = (await run(['git', 'status', '--porcelain'])).split('\n').filter(l => l !== '').length

  await update($, sky, s => ({ ...s, git: { branch: clean(branch).slice(0, 30), last: clean(last).slice(0, 90), dirty } }))
}

// Works out Chapel Hill's time of day from the clock, and every 15 minutes asks Open-Meteo for the weather.
async function refreshSky($: EngineInterface, withWeather: boolean) {
  const now = await $.clock.now()
  const phase = forcedPhase ?? phaseAt(now)

  await update($, sky, s => ({ ...s, phase }))
  if (!withWeather) {
    return
  }
  let note = 'weather unavailable'

  // First choice: Open-Meteo. If it refuses (it rate-limits shared networks), the National Weather
  // Service's Raleigh-Durham station is the backup.
  try {
    const res = await getText($, WEATHER_URL)

    if (res.ok) {
      const body = JSON.parse(res.text) as { current?: { temperature_2m?: number; weather_code?: number; cloud_cover?: number }; hourly?: { precipitation_probability?: number[] } }
      const cur = body.current
      const wx = forcedWx ?? weatherFromCode(cur?.weather_code ?? 0, cur?.cloud_cover ?? 0)
      const rain = (body.hourly?.precipitation_probability ?? []).slice(0, 12).map(n => Math.max(0, Math.min(100, Math.round(n))))

      await update($, sky, s => ({ ...s, wx, tempF: cur?.temperature_2m ?? null, rain, note: 'live, Open-Meteo' }))

      return
    }
    note = `Open-Meteo HTTP ${res.status}`
  } catch (error) {
    note = `Open-Meteo: ${String(error).slice(0, 260)}`
  }
  try {
    const res = await getText($, NWS_URL, ['Accept: application/geo+json'])

    if (res.ok) {
      const props = (JSON.parse(res.text) as { properties?: { textDescription?: string; temperature?: { value?: number | null } } }).properties
      const c = props?.temperature?.value
      const wx = forcedWx ?? weatherFromText(props?.textDescription ?? '')

      await update($, sky, s => ({ ...s, wx, tempF: typeof c === 'number' ? (c * 9) / 5 + 32 : null, note: 'live, National Weather Service (RDU)' }))

      return
    }
    note = `${note}; NWS HTTP ${res.status}`
  } catch (error) {
    note = `${note}; NWS: ${String(error).slice(0, 260)}`
  }
  await update($, sky, s => ({ ...s, wx: forcedWx ?? s.wx, note }))
}

// Applies the first look the app accepts: glass frames, then the sheen, then no box styling at all.
async function applyLook($: EngineInterface, variants: ThemeSetArgs[]) {
  for (const v of variants) {
    try {
      return await $.theme.set(v)
    } catch (error) {
      $.ui.log(String(error))
    }
  }
  const first = variants[0]

  return $.theme.set(first === undefined ? {} : plain(first))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const [name, description] of [['carcrash', 'Start a car crash on the highway right now (about 45 seconds)'], ['crash', 'Same as /carcrash'], ['chase', 'Start a police chase on the highway right now'], ['breakdown', 'Start a breakdown with a tow truck right now'], ['stop', 'Start a traffic stop on the shoulder right now']]) {
      void $.command.register({ name, description }).catch(error => $.ui.log(String(error)))
    }
    await $.command.register({ name: 'look', description: `Switch look: ${Object.keys(LOOKS).join(', ')}` })
    await $.command.register({ name: 'weather', description: 'Chapel Hill time and weather for the highway; /weather rain forces it, /weather auto goes back to live' })
    await $.command.register({ name: 'screen', description: 'The screen in the corner: /screen next, /screen prev, /screen auto (news only), /screen off, or a name: camera gauges news weather todo git countdown schedule foryou spotify', immediate: true })
    await $.command.register({ name: 'foryou', description: 'The list of tasks Claude left for you (also on the FOR YOU screen)' })
    await $.command.register({ name: 'done', description: 'Tick off (or un-tick) one of your tasks: /done 2' })
    await $.command.register({ name: 'countdown', description: 'Count down to a date on the screen: /countdown 2026-12-25 CHRISTMAS (/countdown off clears it)' })
    await $.command.register({ name: 'pages', description: 'Open the Sign pane: click through the sign pages and turn the news view on or off' })
    await $.command.register({ name: 'page', description: 'Sign page: /page next, /page prev, /page auto, or /page 1 to 5' })
    await $.command.register({ name: 'sign', description: 'Put your own words on the highway sign: /sign GOOD LUCK | SHIP IT (use | for new lines, /sign off clears it)' })
    await $.command.register({ name: 'time', description: 'Force the highway to day, dusk or night; /time auto goes back to the real Chapel Hill time' })
    // Apply the look first, so a slow weather request can never hold it up.
    try {
      const set = await applyLook($, racingVariants())

      $.ui.toast(set.isDrawn ? 'Highway look applied' : `Highway backdrop not drawn here: ${set.reason}`)
    } catch (error) {
      $.ui.log(String(error))
    }
    // Time of day now (no network), weather in the background, and a redraw so a reloaded mod repaints.
    try {
      await update($, sky, s => ({ ...s, phase: phaseAt(Date.now()) }))
    } catch (error) {
      $.ui.log(String(error))
    }
    refreshSky($, true).catch(error => $.ui.log(String(error)))
    try {
      const r = await $.process.run(['sh', '-c', 'printf %s "$HOME"'])

      homeDir = r.exitCode === 0 ? r.stdout.trim() : ''
      if (!(await $.fs.exists(minePath()))) {
        await $.fs.write(minePath(), '# Tasks for you (Claude adds lines like the ones below; /done 1 ticks one)\n')
      }
    } catch (error) {
      $.ui.log(String(error))
    }
    refreshMine($).catch(error => $.ui.log(String(error)))
    refreshNews($).catch(error => $.ui.log(String(error)))
    refreshGit($).catch(error => $.ui.log(String(error)))
    // Start at a random point in the program: pick an act, then a moment inside it.
    let into = Math.random() * ACT_LEN.reduce((a, b) => a + b, 0)

    variant = 0
    while (variant < VARIANTS - 1 && into >= (ACT_LEN[variant] ?? 0)) {
      into -= ACT_LEN[variant] ?? 0
      variant += 1
    }
    variantStart = Date.now() - into * 1000
    $.clock.every(10_000, () => {
      // The schedule page shows a clock, so it redraws every ten seconds; the task list is read again too.
      sky_schedule($)
      read($, sky).then(st => ((st.screen ?? -1) === 9 ? refreshSpotify($) : undefined)).catch(error => $.ui.log(String(error)))
      refreshMine($).catch(error => $.ui.log(String(error)))
    })
    $.clock.every(5000, () => {
      // A "breaking news" notice when the chase or the crash begins and the news helicopter goes up.
      const news = ACT_NEWS[variant]
      const into = (Date.now() - variantStart) / 1000

      if (news !== null && news !== undefined && into >= news.t && into < news.t + 15 && lastNews !== `${variant}/${variantStart}`) {
        lastNews = `${variant}/${variantStart}`
        $.ui.toast(news.kind === 'chase' ? 'Breaking news: police chase on I-40. The news helicopter is on it.' : 'Breaking news: crash on I-40, a lane is closed. The news helicopter is overhead.', { timeoutMs: 8000 })
      }
      if (Date.now() - variantStart >= actLen() * 1000) {
        variantStart += actLen() * 1000
        variant = (variant + 1) % VARIANTS
        $.ui.invalidate('ui.render')
      }
    })
    $.clock.every(60_000, () => {
      const tw = JSON.stringify(forcedPhase === undefined ? twilightAt(Date.now()) : null)

      if (tw !== lastTw) {
        lastTw = tw
        $.ui.invalidate('ui.render')
      }
      tick += 1
      if (tick % 30 === 1) {
        refreshNews($).catch(error => $.ui.log(String(error)))
      }
      if (tick % 2 === 0) {
        refreshGit($).catch(error => $.ui.log(String(error)))
      }
      refreshSky($, tick % 15 === 0).catch(error => $.ui.log(String(error)))
    })
    $.ui.invalidate('ui.render')

    return next(e)
  })

  on('command.run', { command: 'screen' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const st = await read($, sky)
    const now = st.screen ?? -1
    const last = SCREEN_NAMES.length - 1
    const names: Record<string, number> = { camera: 0, cam: 0, gauges: 1, news: 2, local: 2, weather: 3, todo: 4, 'to-do': 4, git: 5, countdown: 6, schedule: 7, foryou: 8, you: 8, mine: 8, spotify: 9, music: 9 }
    let screen = now

    if (arg === 'auto') {
      screen = -1
    } else if (arg === 'off') {
      screen = -2
    } else if (arg === 'next') {
      screen = now < 0 ? 0 : now >= last ? -1 : now + 1
    } else if (arg === 'prev') {
      screen = now < 0 ? last : now - 1
    } else if (names[arg] !== undefined) {
      screen = names[arg] ?? 0
    } else {
      return { text: `The screen shows: ${now === -1 ? 'the news camera during chases and crashes' : now === -2 ? 'nothing' : SCREEN_NAMES[now]}. (racing-themes 0.27.7.) Try /screen next, /screen prev, /screen auto, /screen off, or a name: camera gauges news weather todo git countdown schedule foryou spotify.` }
    }
    await update($, sky, d => ({ ...d, screen }))
    if (screen === 9) {
      refreshSpotify($).catch(error => $.ui.log(String(error)))
    }
    if (screen === 5) {
      refreshGit($).catch(error => $.ui.log(String(error)))
    }
    $.ui.invalidate('ui.render')

    return { text: screen === -1 ? 'Screen: news camera only during chases and crashes.' : screen === -2 ? 'Screen off.' : `Screen: ${SCREEN_NAMES[screen]}.` }
  })

  on('command.run', { command: 'foryou' }, async $ => {
    const items = await readMine($)

    return { text: items.length === 0 ? `No tasks for you yet. Claude adds them to ${minePath()}.` : items.map((it, i) => `${i + 1}. [${it.done ? 'x' : ' '}] ${it.text.toLowerCase()}`).join('\n') }
  })

  on('command.run', { command: 'done' }, async ($, e) => {
    const n = Number(e.args.trim())

    try {
      const raw = String(await $.fs.read(minePath()))
      const lines = raw.split('\n')
      let seen = 0
      let hit = false

      for (let i = 0; i < lines.length; i++) {
        const m = MINE_RE.exec(lines[i] ?? '')

        if (m !== null) {
          seen += 1
          if (seen === n) {
            lines[i] = (lines[i] ?? '').replace(/\[( |x|X)\]/, m[1] === ' ' ? '[x]' : '[ ]')
            hit = true
          }
        }
      }
      if (!hit) {
        return { text: `There is no task ${Number.isFinite(n) ? n : ''}. Type /foryou to see the list.` }
      }
      await $.fs.write(minePath(), lines.join('\n'))
    } catch {
      return { text: 'No task list yet.' }
    }
    await refreshMine($)

    return { text: `Task ${n} updated.` }
  })

  // The on-demand events: /carcrash starts one on the highway right away.
  // Events started by command, right now: each lasts about 45 seconds on the highway.
  const LIVE_EVENTS: Record<string, { kind: string; what: string }> = {
    carcrash: { kind: 'crash', what: 'Car crash on the highway, lanes blocked' },
    crash: { kind: 'crash', what: 'Car crash on the highway, lanes blocked' },
    chase: { kind: 'chase', what: 'Police chase on the highway, a suspect running the left lane' },
    breakdown: { kind: 'breakdown', what: 'Breakdown on the shoulder, a tow truck on the way' },
    stop: { kind: 'stop', what: 'Traffic stop on the shoulder' },
  }
  for (const [name, ev] of Object.entries(LIVE_EVENTS)) {
    on('command.run', { command: name }, async $ => {
      await update($, sky, s => ({ ...s, live: { kind: ev.kind, start: Date.now() } }))
      $.ui.invalidate('ui.render')

      return { text: `${ev.what} for about 45 seconds.` }
    })
  }

  on('command.run', { command: 'countdown' }, async ($, e) => {
    const m = /^(\d{4}-\d{2}-\d{2})\s*(.*)$/.exec(e.args.trim())

    if (e.args.trim().toLowerCase() === 'off') {
      await update($, sky, s => ({ ...s, count: null }))
      $.ui.invalidate('ui.render')

      return { text: 'Countdown cleared.' }
    }
    if (m === null) {
      return { text: 'Use /countdown 2026-12-25 CHRISTMAS (a date, then a name), or /countdown off.' }
    }
    await update($, sky, s => ({ ...s, count: { date: m[1] ?? '', label: clean(m[2] ?? '').slice(0, 24) || 'THE DAY' } }))
    $.ui.invalidate('ui.render')

    return { text: `Counting down to ${m[1]}. Use /screen countdown to see it.` }
  })

  on('command.run', { command: 'pages' }, async $ => {
    await $.ui.open({ id: 'sign', title: 'Sign' })

    return { text: 'Sign pane opened.' }
  })

  on('command.run', { command: 'page' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const cur = await read($, sky)
    const count = pagesFor({ ...cur, pin: -1 }, Date.now()).length
    const now = cur.pin ?? -1
    let pin = now

    if (arg === 'auto' || arg === 'off') {
      pin = -1
    } else if (arg === 'next') {
      pin = (now < 0 ? 0 : now + 1) % count
    } else if (arg === 'prev') {
      pin = (now < 0 ? count - 1 : now - 1 + count) % count
    } else if (/^[1-9]$/.test(arg)) {
      pin = (Number(arg) - 1) % count
    } else {
      return { text: now < 0 ? 'The sign is cycling by itself. Try /page next, /page prev or /page 1 to 5. /page auto goes back.' : `The sign is held on page ${now + 1} of ${count}. /page auto lets it cycle again.` }
    }
    await update($, sky, st => ({ ...st, pin }))
    $.ui.invalidate('ui.render')

    return { text: pin < 0 ? 'Sign cycling by itself again.' : `Sign held on page ${pin + 1} of ${count}.` }
  })

  // The Sign pane: Prev and Next to step through the pages, Auto to let them cycle, and a switch for the news view.
  on('ui.render', { component: 'Pane', requestId: 'sign' }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const st = await read($, sky)
    const pages = pagesFor({ ...st, pin: -1 }, Date.now())
    const count = pages.length
    const pin = st.pin ?? -1
    const mode = st.screen ?? -1
    const setPin = async (next: number) => {
      await update($, sky, d => ({ ...d, pin: next }))
      $.ui.invalidate('ui.render')
    }

    return (
      <Box flexDirection="column" gap={1}>
        <Text weight="medium">{pin < 0 ? 'Sign: cycling by itself' : `Sign: page ${pin + 1} of ${count}`}</Text>
        {pin >= 0 && <Text>{(pages[pin % count] ?? []).join(' / ')}</Text>}
        <Box gap={1} alignItems="center">
          <Button key="prev" label="Prev" onPress={() => setPin(pin < 0 ? count - 1 : (pin - 1 + count) % count)} />
          <Button key="next" label="Next" onPress={() => setPin(pin < 0 ? 0 : (pin + 1) % count)} />
          <Button key="auto" label="Auto" onPress={() => setPin(-1)} />
        </Box>
        <Text weight="medium">Screen: {mode === -1 ? 'news camera during chases and crashes' : mode === -2 ? 'off' : SCREEN_NAMES[mode]}</Text>
        <Box gap={1} alignItems="center">
          <Button key="s-prev" label="Prev" onPress={() => fire($.command.run({ command: 'screen', args: 'prev' }))} />
          <Button key="s-next" label="Next" onPress={() => fire($.command.run({ command: 'screen', args: 'next' }))} />
          <Button key="s-auto" label="Auto" onPress={() => fire($.command.run({ command: 'screen', args: 'auto' }))} />
          <Button key="s-off" label="Off" onPress={() => fire($.command.run({ command: 'screen', args: 'off' }))} />
        </Box>
      </Box>
    )
  })

  on('command.run', { command: 'sign' }, async ($, e) => {
    const arg = e.args.trim()
    const msg = arg.toLowerCase() === 'off' ? '' : arg

    await update($, sky, s => ({ ...s, msg }))
    $.ui.invalidate('ui.render')

    return { text: msg === '' ? 'Sign message cleared.' : `Sign now shows: ${msg.toUpperCase()}` }
  })

  // The to-do page: what Claude's task list says (TodoWrite, or TaskCreate and TaskUpdate).
  on('tool.call', async ($, e, next) => {
    try {
      const input = e as unknown as { tool?: string; todos?: { content?: string; subject?: string; status?: string }[]; subject?: string; taskId?: string | number; status?: string; file_path?: string; command?: string; pattern?: string; path?: string }
      const target = input.file_path ?? input.command ?? input.pattern ?? input.path ?? ''
      const line = clean(`${input.tool ?? ''} ${target.split('/').slice(-2).join('/')}`).slice(0, 34)

      if (line !== '') {
        await update($, sky, st => ({ ...st, activity: [...(st.activity ?? []), line].slice(-8) }))
      }

      if (input.tool === 'TodoWrite' && Array.isArray(input.todos)) {
        const list = input.todos.map(t => ({ text: clean(t.content ?? t.subject ?? '').slice(0, 40), done: t.status === 'completed' }))

        await update($, sky, s => ({ ...s, todos: list }))
      } else if (input.tool === 'TaskCreate' && typeof input.subject === 'string') {
        const text = clean(input.subject).slice(0, 40)

        await update($, sky, s => ({ ...s, todos: [...(s.todos ?? []), { text, done: false }].slice(-12) }))
      } else if (input.tool === 'TaskUpdate' && input.status === 'completed') {
        const idx = Number(input.taskId) - 1

        await update($, sky, s => ({ ...s, todos: (s.todos ?? []).map((t, i) => (i === idx ? { ...t, done: true } : t)) }))
      }
    } catch (error) {
      $.ui.log(String(error))
    }

    return next(e)
  })

  // The sign's status page: WORKING while Claude is on a turn, READY after.
  on('prompt.submit', async ($, e, next) => {
    try {
      await update($, sky, s => ({ ...s, busy: true }))
      $.ui.invalidate('ui.render')
    } catch (error) {
      $.ui.log(String(error))
    }
    if (!hinted && e.origin.kind === 'composer' && !e.text.startsWith('/')) {
      hinted = true

      return next({ ...e, context: [...(e.context ?? []), MINE_HINT()] })
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    refreshMine($).catch(error => $.ui.log(String(error)))

    try {
      await update($, sky, s => ({ ...s, busy: false }))
      $.ui.invalidate('ui.render')
    } catch (error) {
      $.ui.log(String(error))
    }

    return result
  })

  on('command.run', { command: 'look' }, async ($, e) => {
    const name = e.args.trim().toLowerCase()
    const look = LOOKS[name]

    if (look === undefined) {
      return { text: `Looks: ${Object.keys(LOOKS).join(', ')}. Usage: /look racing` }
    }
    try {
      const set = await applyLook($, name === 'racing' ? racingVariants() : [look])

      return { text: set.isDrawn ? `Look: ${name}` : `Set, but nothing draws it here: ${set.reason}` }
    } catch (error) {
      return { text: `Could not set ${name}: ${String(error)}` }
    }
  })

  on('command.run', { command: 'weather' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const choices = ['clear', 'cloudy', 'fog', 'rain', 'storm', 'snow']

    if (arg === 'auto') {
      forcedWx = undefined
      await refreshSky($, true)
    } else if (choices.includes(arg)) {
      forcedWx = arg as Weather
      await update($, sky, s => ({ ...s, wx: arg as Weather }))
    }
    const s = await read($, sky)
    const now = await $.clock.now()
    const temp = s.tempF === null ? 'unknown temperature' : `${Math.round(s.tempF)}°F`

    return { text: `Chapel Hill, ${localClock(now)}: ${s.phase}, ${s.wx}, ${temp} (${s.note || 'no weather yet'}). Options: /weather ${choices.join(' | ')} | auto` }
  })

  on('command.run', { command: 'time' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === 'auto') {
      forcedPhase = undefined
      await refreshSky($, false)
    } else if (arg === 'day' || arg === 'dusk' || arg === 'night') {
      forcedPhase = arg
      await update($, sky, s => ({ ...s, phase: arg as Phase }))
    }
    const s = await read($, sky)

    return { text: `Highway time of day: ${s.phase}${forcedPhase === undefined ? ' (real Chapel Hill time)' : ' (forced)'}. Options: /time day | dusk | night | auto` }
  })

  // Chat stats for the sign: repaint only when they move a good step, so the sign keeps cycling.
  on('session.measure', async ($, e, next) => {
    const five = e.rateLimits.find(l => l.kind.includes('five'))
    const ctx = Math.round(e.context.percent ?? 0)
    const usd = e.cost?.usd ?? 0
    const fivePct = Math.round(five?.percentUsed ?? 0)

    try {
      const before = await read($, sky)
      const moved =
        Math.floor(ctx / 5) !== Math.floor((before.ctx ?? 0) / 5) ||
        Math.floor(usd * 2) !== Math.floor((before.usd ?? 0) * 2) ||
        Math.floor(fivePct / 5) !== Math.floor((before.five ?? 0) / 5) ||
        (before.ctx ?? 0) + (before.usd ?? 0) === 0

      await update($, sky, s => ({ ...s, ctx, usd, five: fivePct }))
      if (moved) {
        $.ui.invalidate('ui.render')
      }
    } catch (error) {
      $.ui.log(String(error))
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.scene !== 'racing' || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const s = await read($, sky)

    return <Svg source={sceneFor(s.phase, s.wx, pagesFor(s, Date.now()), seasonAt(Date.now()), ((Date.now() - variantStart) / 1000) % actLen(), forcedPhase === undefined ? twilightAt(Date.now()) : null, screenFor(s, Date.now()))} alt={`A top-down highway at ${s.phase}, ${s.wx}, with police chasing sports cars through traffic`} isInteractive />
  })

  // The working line: a wheel doing a burnout, with a driving word for what the turn is doing.
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    if (e.surface === 'terminal') {
      return next(e)
    }
    const { Box, Svg, Text } = $.ui.resolve(e)

    return (
      <Box>
        <Svg source={WHEEL} alt="A wheel spinning in a burnout" width={40} height={32} />
        <Text>{WORDS[e.props.mode] ?? 'Revving'}...</Text>
      </Box>
    )
  })
}
