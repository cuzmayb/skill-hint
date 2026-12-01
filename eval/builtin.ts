// Built-in commands the session lists, with their own one-line descriptions.
export const BUILTIN: [string, string][] = [
  ['loop', 'Run a prompt or slash command on a recurring interval (e.g. /loop 5m /foo). When the user wants to set up a recurring task, poll for status, or run something repeatedly on an interval'],
  ['schedule', 'Create, update, list, or run scheduled cloud agents (routines) that execute on a cron schedule'],
  ['update-config', 'Use this skill to configure the Claude Code harness via settings.json. Automated behaviors ("from now on when X", "each time X", "whenever X", "before/after X") require hooks configured in settings.json'],
  ['code-review', 'Review the current diff, or a PR number/branch/path target, for correctness bugs'],
  ['simplify', 'Review the changed code for reuse, simplification, efficiency, and altitude cleanups, then apply the fixes'],
  ['security-review', 'Complete a security review of the pending changes on the current branch'],
  ['init', 'Initialize a new CLAUDE.md file with codebase documentation'],
  ['clear', 'Clear conversation history and free up context'],
  ['compact', 'Clear conversation history but keep a summary in context'],
  ['model', 'Set the AI model for Claude Code'],
  ['help', 'Show help and available commands'],
  ['cost', 'Show the total cost and duration of the current session'],
  ['dataviz', 'Use this skill whenever you are about to create ANY chart, graph, plot, dashboard, or data visualization, in ANY output medium'],
]
