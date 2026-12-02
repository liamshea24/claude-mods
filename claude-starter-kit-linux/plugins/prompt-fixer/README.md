# prompt-fixer

A Claude Code mod. When you send a prompt it (1) cleans up spelling, punctuation and run-on blocks with a short model call, keeping every detail, and (2) adds short notes for the model your chat runs on and the kind of task (code, website, instructions, research, writing, ideas, school), taken from Anthropic's prompting guides. Your original words ride along, so nothing is lost.

- `/fixer show` shows your last original and fixed prompt. `/fixer off` and `/fixer on` switch it for this chat.
- Start a prompt with `raw:` to send it exactly as typed. Prompts with code blocks or pasted text are left as typed.
- It makes one extra small model call per longer prompt on your own account, so it uses a little of your usage. Turn it off with `/fixer off` if you do not want that.
- It reads your typed prompt only. It writes no files and makes no network calls of its own.

Run its tests with `claude plugin test plugins/prompt-fixer`. Edit the notes in `hooks/register.tsx` (`MODEL_NOTES`, `TASK_NOTES`) to change what it adds.
