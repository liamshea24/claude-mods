import { expect, test } from 'claude-code/testing'
import { familyOf, isSafeRewrite, notesFor, rewriterSystem, shouldRewrite, tasksOf } from '../hooks/register'

const PROMPT = 'remove the timer thing that says like 10 min left and make a prompt fixer look at https://example.com/prompting-guide for how to prompt each model'
const FIXED = 'Please remove the timer that shows "10 min left". Then build a prompt fixer, using https://example.com/prompting-guide to learn how to prompt each model.'

test('model families and tasks are recognized', () => {
  expect(familyOf('claude-fable-5-2')).toBe('fable')
  expect(familyOf('claude-opus-5-5[1m]')).toBe('opus')
  expect(familyOf('claude-haiku-5-5')).toBe('haiku')
  expect(familyOf('gpt-x')).toBe('other')
  expect(tasksOf('update my CLAUDE.md rules')).toContain('instructions')
  expect(tasksOf('redesign the landing page css')).toContain('frontend')
  expect(tasksOf('give me ideas for a name')).toEqual(['ideas'])
})

test('short go-aheads, code and pasted text are left as typed', () => {
  expect(shouldRewrite('yes')).toBe(false)
  expect(shouldRewrite('do it')).toBe(false)
  expect(shouldRewrite('raw: keep this exactly as i typed it ok')).toBe(false)
  expect(shouldRewrite('fix this ```const x = 1``` please and also the other thing')).toBe(false)
  expect(shouldRewrite(PROMPT)).toBe(true)
})

test('a rewrite that drops a URL or turns into an answer is refused', () => {
  expect(isSafeRewrite(PROMPT, FIXED)).toBe(true)
  expect(isSafeRewrite(PROMPT, 'Sure! Here is how to remove the timer.')).toBe(false)
  expect(isSafeRewrite(PROMPT, '')).toBe(false)
})

test('notes come once per chat and fit the model', () => {
  const first = notesFor('fable', ['code', 'instructions'], [])
  expect(first.text).toContain('Fable')
  expect(first.text).toContain('own this codebase')
  expect(first.text).toContain('think step by step')
  const again = notesFor('fable', ['code', 'instructions'], first.keys)
  expect(again.text).toBe(null)
  expect(notesFor('opus', ['frontend'], []).text).toContain('pill buttons')
    expect(notesFor('opus', ['frontend'], []).text).toContain('reference site')
  expect(notesFor('other', [], []).text).toBe(null)
})

test('a typed prompt is cleaned up, the original rides along, notes are added', async ($, on) => {
  on('session.model', () => ({ value: 'claude-fable-5-2' }) as never)
  on('model.complete', () => ({ value: { isAnswered: true, text: FIXED, usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }) as never)
  const r = (await $.prompt.submit({ text: PROMPT })) as { text: string; context?: string[] }
  expect(r.text).toBe(FIXED)
  expect(r.context?.join('\n')).toContain("The user's original words")
  expect(r.context?.join('\n')).toContain(PROMPT)
  expect(r.context?.join('\n')).toContain('Prompt fixer notes for Claude Fable')
})

test("the app's reminder in front of the prompt doesn't stop the fix and is kept", async ($, on) => {
  const NOTE = '<system-reminder>\nLinked sessions now: a = local_1 (idle)\n</system-reminder>\n\n'
  on('session.model', () => ({ value: 'claude-opus-5-5' }) as never)
  on('model.complete', () => ({ value: { isAnswered: true, text: FIXED, usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }) as never)
  const r = (await $.prompt.submit({ text: NOTE + PROMPT })) as { text: string; context?: string[] }
  expect(r.text).toBe(NOTE + FIXED)
  expect(r.context?.join('\n')).toContain(PROMPT)
  expect(r.context?.join('\n')).not.toContain('Linked sessions')
})

test('a bad rewrite falls back to what the user typed', async ($, on) => {
  on('session.model', () => ({ value: 'claude-opus-5-5' }) as never)
  on('model.complete', () => ({ value: { isAnswered: true, text: 'Sure! I will do that.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }) as never)
  const r = (await $.prompt.submit({ text: PROMPT })) as { text: string; context?: string[] }
  expect(r.text).toBe(PROMPT)
  expect(r.context?.join('\n') ?? '').not.toContain("The user's original words")
})

test('after a fix, /fixer show gives the before and after', async ($, on) => {
  on('session.model', () => ({ value: 'claude-opus-5-5' }) as never)
  on('model.complete', () => ({ value: { isAnswered: true, text: FIXED, usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }) as never)
  await $.prompt.submit({ text: PROMPT })
  const shown = JSON.stringify(await $.command.run({ command: 'fixer', args: 'show' } as never))
  expect(shown).toContain('You typed:')
  expect(shown).toContain('Sent:')
})

test('new-build clarify note and "Not stated:" line reach the model and the fix screen', async ($, on) => {
  const NS = FIXED + '\nNot stated: which folder to build it in.'
  on('session.model', () => ({ value: 'claude-sonnet-5-5' }) as never)
  on('model.complete', () => ({ value: { isAnswered: true, text: NS, usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }) as never)
  const r = (await $.prompt.submit({ text: PROMPT + ' then build a new app for it' })) as { text: string; context?: string[] }
  expect(r.text).toBe(NS)
  expect(r.context?.join('\n')).toContain('restate the goal and your assumptions')
  expect(r.context?.join('\n')).toContain('"Not stated:"')
  expect(JSON.stringify(await $.command.run({ command: 'fixer', args: 'show' } as never))).toContain('Not stated: which folder')
  expect(rewriterSystem('opus')).toContain('not how')
})
