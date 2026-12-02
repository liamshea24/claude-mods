import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'
import type { LastFix } from '../types'

// Prompt fixer: cleans up each prompt you type (spelling, punctuation, run-on blocks, order) with a
// cheap model call, then adds short notes for the model this chat runs on and the kind of task.
// Source: Anthropic's per-model prompting guides on platform.claude.com (checked 2026-11-14).

const isOn = atom({ plugin: 'prompt-fixer', key: 'isOn' } as const, true)
const lastFix = atom({ plugin: 'prompt-fixer', key: 'lastFix' } as const, null as LastFix | null)
// The line above the prompt after a fix: small (one line), open (before and after), closed (hidden until the next fix).
const bandView = atom({ plugin: 'prompt-fixer', key: 'bandView' } as const, 'small' as 'closed' | 'small' | 'open')
const notesSent = atom({ plugin: 'prompt-fixer', key: 'notesSent' } as const, [] as string[])

export type Family = 'fable' | 'opus' | 'sonnet' | 'haiku' | 'other'
export type Task = 'code' | 'frontend' | 'instructions' | 'research' | 'writing' | 'ideas' | 'school'

export const familyOf = (model: string): Family => {
  const m = model.toLowerCase()
  for (const f of ['fable', 'mythos', 'opus', 'sonnet', 'haiku'] as const) if (m.includes(f)) return f === 'mythos' ? 'fable' : f
  return 'other'
}

const TASKS: [Task, RegExp][] = [
  ['instructions', /\b(claude\.md|agents\.md|memory\.md|skill\.md|skills?|system prompt|rules? file|instructions? file|memory (file|note)s?|\.md files?)\b/i],
  ['frontend', /\b(website|web ?site|web ?app|landing page|frontend|front-end|ui|ux|css|html|page design|redesign|layout)\b/i],
  ['code', /\b(code|coding|bug|fix|build|app|mod|plugin|script|repo|function|deploy\w*|test|server|api|refactor|feature)\b/i],
  ['research', /\b(research|look up|find (out|others|more)|latest|current|price|cost|compare|news|search|sources?|tiktoks?|videos?)\b/i],
  ['writing', /\b(essay|email|letter|write( up)?|report|summary|summari[sz]e|cover letter|paragraph|post)\b/i],
  ['ideas', /\b(ideas?|brainstorm|options|plan|what should i|suggest)\b/i],
  ['school', /\b(homework|worksheet|quiz|test review|study guide|lab report|assignment|exam)\b/i],
]

export const tasksOf = (text: string): Task[] => TASKS.filter(([, re]) => re.test(text)).map(([t]) => t)

// What each model needs, from its official guide. Short, so they cost little every chat.
const MODEL_NOTES: Record<Family, string[]> = {
  fable: [
    "Finish the whole task: don't stop to list what's left or offer to continue while work is still owed; work through ordinary errors and timeouts. Still confirm risky or destructive steps.",
    "Before saying something is done, prove it: run the real check (tests, build, the command itself) and say plainly if a file or fact could not be found instead of filling the gap.",
    'Give a one-line update every few tool calls, and close with a recap that stands on its own.',
  ],
  opus: [
    "Keep going until everything asked is done; only stop when you can't go on without the user or before a risky step.",
    "When the work is done and checked, stop and report. Don't start extra review rounds or reviewer subagents unless asked.",
  ],
  sonnet: [
    "Keep working until everything asked is done, and only stop to ask when you can't go on without the user or before a risky step.",
    "When the work is done and checked, stop and report. Don't add features, tests, files, docs or refactors that weren't asked for; mention them at the end instead.",
  ],
  haiku: [
    "Keep working until everything asked is done; don't hand the task back early.",
    'Before reporting code done, run a real check that exercises it, or say which check you could not run.',
  ],
  other: [],
}

const TASK_NOTES: Partial<Record<Task, Partial<Record<Family | 'all', string>>>> = {
  code: {
    fable: "If this is the user's own project: you own this codebase and its design is up to you (reuse and consolidate instead of copying code). If the user only wants a small change, keep the diff small and skip the ownership stance.",
    all: 'Run a real check that exercises the change (tests, type-check, build or the command) before reporting it done. For a new feature or app (not a small edit), first restate the goal and your assumptions in two or three lines so a wrong guess shows early. If the prompt ends with "Not stated:", pick a sensible default for each gap, say it in one line, and ask the user only when a wrong guess would be costly to undo.',
  },
  frontend: {
    all: 'Avoid the default AI look by name: no cream or off-white background, no italic accent words in headlines, no numbered 01/02/03 section labels, no monospace labels, no pill buttons, unless the user asks for them. For any UI design or redesign, ask for a reference site whose layout the user likes if none was given, in one short question with a suggestion.',
  },
  instructions: {
    all:
      'The user is editing instruction files (CLAUDE.md, skills, memory, rules). Current models follow these closely, so cut what hurts them: "think step by step" or "think carefully" lines, "explain your reasoning step by step" (can be refused as reasoning extraction; ask for a short why instead), "answer without deliberating" or "think less" lines (effort controls that now), standing "always use subagents" or "always verify with a reviewer" rules, hard style limits like "20 words per sentence", shouting (CRITICAL, MUST), and old cautions whose reason is gone. Rewrite every "never X" as a scoped rule with its reason ("ask before deleting files" instead of "never delete files"). Keep real safety rules.',
    fable: 'For Fable 5.2 especially: it obeys rules almost to the letter, so trim prescriptive style rules and delegation rules hardest.',
  },
  research: {
    all: "Search for anything that may have changed since training (prices, versions, rules, anything \"latest\") even when you feel sure, and gather current sources instead of writing from memory.",
  },
  writing: {
    all: 'Write for a low-context reader: key point first, plain words, short sentences, prose where ideas connect, bullets only for separate items. Keep it in the user\'s voice.',
  },
  ideas: {
    all: "If the user asked for ideas, options or a plan, give that and stop; don't build anything until they say go.",
  },
  school: {
    all: 'School work: never shorten or weaken study material; use the teacher\'s method.',
  },
}

/** The notes for this model and these tasks, minus any key already sent in this chat. */
export const notesFor = (family: Family, tasks: Task[], sent: readonly string[]): { keys: string[]; text: string | null } => {
  const lines: string[] = []
  const keys: string[] = []
  const add = (key: string, line?: string) => {
    if (!line || sent.includes(key) || keys.includes(key)) return
    keys.push(key)
    lines.push(`- ${line}`)
  }
  MODEL_NOTES[family].forEach((line, i) => add(`${family}:${i}`, line))
  for (const t of tasks) {
    add(`${t}:all`, TASK_NOTES[t]?.all)
    add(`${t}:${family}`, TASK_NOTES[t]?.[family])
  }
  if (!lines.length) return { keys, text: null }
  const who = family === 'other' ? 'this model' : `Claude ${family[0].toUpperCase()}${family.slice(1)}`
  return { keys, text: `Prompt fixer notes for ${who} (from Anthropic's prompting guide for it):\n${lines.join('\n')}` }
}

// What the rewriter must keep. Phrases a model now refuses or ignores are removed here too.
export const rewriterSystem = (family: Family): string =>
  [
    "You rewrite a chat prompt that the user typed fast, often as one long block with no punctuation and with typos. The user is a student who also builds software with Claude Code. Return ONLY the rewritten prompt, as the user's own words in first person. Never answer it, never add a preface.",
    'Keep every request, question, name, file path, URL, number, quote and constraint exactly. Fix spelling, grammar and punctuation. Put the asks in a sensible order.',
    'Short prompt (under about 40 words): one or two clean sentences, nothing added. Longer prompt with several asks: a one-line goal, then a short numbered list of the separate asks, then "Done when:" with one line, only if the prompt already implies it.',
    'Say what the user wants, not how: never add a tech choice, tool or design the user did not name. If a build or change request leaves out something that would change the result (which project or folder, who it is for, what done looks like), end with one extra line starting "Not stated:" that names only those gaps as short phrases like "which folder" or "what data", with no options in parentheses and no suggested answers. Never fill them in or guess. Skip that line for short prompts and when nothing is missing.',
    'Do not invent requirements, facts, tools or deadlines. You may drop filler ("like", "ect", "obviously") and repeated words.',
    'Never make the prompt shorter at the cost of meaning: keep every detail, example, reason, worry and side remark that could change what the user gets back. Shorter is only fine when it says exactly the same thing. When unsure, keep the user\'s wording.',
    'Remove phrases that hurt current Claude models: "think step by step", "explain your reasoning step by step", "show your full thinking", "don\'t think, just answer". Replace a request to explain reasoning with "briefly say why". Replace shouting (ALL CAPS, CRITICAL, MUST) with plain words.',
    family === 'fable'
      ? 'The target is Claude Fable 5.2: it follows wording almost literally, so make vague go-aheads specific ("go" becomes what to go ahead with) when the prompt says what.'
      : '',
    'If the prompt is already clear, return it with only spelling and punctuation fixed.',
  ]
    .filter(Boolean)
    .join('\n')

// shortcut: prompts with code blocks or pasted content are left as typed (the rewriter could mangle them); notes still apply.
export const shouldRewrite = (text: string): boolean =>
  text.trim().length >= 25 && !/```|<pasted_content|<\/?[a-z_]+>/i.test(text) && !/^raw:/i.test(text.trim()) && !/^(yes|no|ok|go|do it|continue)\b[.! ]*$/i.test(text.trim())

/** The app's own <system-reminder> blocks (e.g. "Linked sessions now") ride in front of the prompt; split them off so they don't count as pasted content. */
export const splitReminders = (text: string): { head: string; body: string } => {
  const m = text.match(/^(\s*<system-reminder>[\s\S]*?<\/system-reminder>\s*)+/)
  return m ? { head: m[0], body: text.slice(m[0].length) } : { head: '', body: text }
}

/** A rewrite is kept only if it looks like the same prompt: not empty, not an answer, keeps its URLs and paths. */
export const isSafeRewrite = (before: string, after: string): boolean => {
  const a = after.trim()
  if (!a || a.length > before.length * 2.5 + 400 || a.length < before.trim().length * 0.4) return false
  const keep = before.match(/https?:\/\/\S+|[~/][\w.\-/]+\.\w+|\b\d{2,}\b/g) ?? []
  return keep.every(k => a.includes(k.replace(/[.,)]+$/, '')))
}

// No origin (a test's own submit) counts as typed; a peer, notification or plugin prompt does not.
const isTyped = (kind?: string) => !kind || kind === 'composer' || kind === 'bridge' || kind === 'sdk'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    $.ui.status((await read($, isOn)) ? '✎ Prompt fixer on' : '✎ Prompt fixer off')
    await $.command.register({ name: 'fixer', description: 'Prompt fixer: /fixer on|off|show (last original and fixed prompt). Start a prompt with raw: to send it as typed.' })
    return next(e)
  })

  on('command.run', { command: 'fixer' }, async ($, e) => {
    const arg = String((e as any).args ?? '').trim().toLowerCase()
    if (arg === 'on' || arg === 'off') {
      await update($, isOn, () => arg === 'on')
      $.ui.status(arg === 'on' ? '✎ Prompt fixer on' : '✎ Prompt fixer off')
      return { text: `Prompt fixer ${arg} for this chat.` }
    }
    const f = await read($, lastFix)
    const state = (await read($, isOn)) ? 'on' : 'off'
    if (!f) return { text: `Prompt fixer is ${state}. Nothing fixed yet in this chat.` }
    return { text: `Prompt fixer is ${state}. Last fix (${f.family}, ${f.tasks.join(', ') || 'general'}):\n\nYou typed:\n${f.before}\n\nSent:\n${f.after}` }
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta || !isTyped(e.origin?.kind) || !(await read($, isOn))) return next(e)
    const { head, body: typed } = splitReminders(e.text)
    const raw = /^raw:\s*/i.test(typed.trim())
    const family = familyOf(await $.session.model())
    const tasks = tasksOf(typed)
    let text = raw ? typed.trim().replace(/^raw:\s*/i, '') : typed

    if (!raw && shouldRewrite(typed)) {
      const r = await $.model.complete({ model: 'sonnet', system: rewriterSystem(family), prompt: typed, effort: 'low', maxTokens: 2000, timeoutMs: 15000 })
      if (r.isAnswered && isSafeRewrite(typed, r.text)) text = r.text.trim()
    }

    const context = [...(e.context ?? [])]
    if (!raw && text !== typed) {
      context.push(`Prompt fixer cleaned up the user's prompt. The user's original words, in case the cleanup lost anything (the original wins if they differ):\n${typed}`)
      await update($, lastFix, () => ({ before: typed, after: text, family, tasks }))
      await update($, bandView, () => 'small')
      $.ui.status(`✎ Fixed your last prompt for ${family === 'other' ? 'this model' : family}${tasks.length ? ` (${tasks.slice(0, 2).join(', ')})` : ''} · /fixer show`)
      $.ui.toast(`Prompt fixed for ${family === 'other' ? 'this model' : family}${tasks.length ? ` · ${tasks.slice(0, 2).join(', ')}` : ''} · /fixer show`)
    }
    else if (!raw) $.ui.status('✎ Prompt fixer on · last prompt was already clear')
    const notes = notesFor(family, tasks, await read($, notesSent))
    if (notes.text) {
      context.push(notes.text)
      await update($, notesSent, s => [...s, ...notes.keys])
    }
    return next({ ...e, text: head + text, context })
  })
  // While open, the fix screen takes the dashboard's place above the prompt; ← Back returns to it.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if ((await read($, bandView)) !== 'open' || e.props.hasSurvey) return next(e)
    const f = await read($, lastFix)
    const { Box, Text, Button } = $.ui.resolve(e)
    const who = f ? (f.family === 'other' ? 'this model' : f.family[0]!.toUpperCase() + f.family.slice(1)) : ''
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" alignItems="center" gap={1}>
          <Button key="fixer:back" plain label="← Back" onPress={() => update($, bandView, () => 'small')} />
          <Text bold>Prompt fix</Text>
          {f ? <Text dimColor>for {who}{f.tasks.length ? ` · ${f.tasks.slice(0, 2).join(', ')}` : ''}</Text> : null}
        </Box>
        {f ? (
          <Box flexDirection="column">
            <Text dimColor>You typed</Text>
            <Text>{f.before}</Text>
            <Text dimColor>Sent</Text>
            <Text>{f.after}</Text>
          </Box>
        ) : (
          <Text dimColor>Nothing fixed yet in this chat: your prompts were already clear.</Text>
        )}
      </Box>
    )
  })
}
