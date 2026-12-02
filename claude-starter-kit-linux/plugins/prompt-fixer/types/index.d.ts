export type LastFix = { before: string; after: string; family: string; tasks: string[] }

declare module 'claude-code' {
  interface PluginState {
    'prompt-fixer': {
      isOn: boolean
      lastFix: LastFix | null
      notesSent: string[]
      bandView: 'closed' | 'small' | 'open'
    }
  }
}
