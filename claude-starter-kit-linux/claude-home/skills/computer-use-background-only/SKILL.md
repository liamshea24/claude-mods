---
name: "computer-use-background-only"
description: "Use before any computer use (controlling apps on the user's Mac): always work in the background with app-only control, never full-screen control unless the user says OK in that chat."
---

# Computer use: background only

Standing rule from the user for every chat and Cowork session:

- When using computer use, always work in the background with app-only control (the per-app tools such as computer_app_*, app screenshots, and app-scoped access).
- Never take over the user's full screen. Never call computer_request_full_control, and never use whole-display tools (computer_screenshot, computer_left_click, computer_type, computer_key and similar) unless the user has said full-screen control is OK in the current chat.
- If a step can only be done with full-screen control, stop and ask the user first, saying which step needs it and why. Wait for a clear yes in that chat. A yes applies only to that chat and does not carry over to other chats.
- Prefer other routes first: shell commands on the Mac (device_bash), connectors, and the browser tools, before any UI control.
- Scheduled tasks and unattended runs never use full-screen control; if a step needs it, skip it and note it in the final message.