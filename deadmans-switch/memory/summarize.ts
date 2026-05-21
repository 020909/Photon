// memory/summarize.ts
// Rewrites MEMORY.md with a current summary of the vault.
// Called after every store operation (debounced).

import fs from 'fs'
import path from 'path'
import { getAllEntries } from './db.ts'
import { callLLM } from '../agent/llm.ts'

const MEMORY_PATH = path.join(process.cwd(), 'MEMORY.md')

let rewriteTimer: ReturnType<typeof setTimeout> | null = null
let pendingCount = 0
const REWRITE_AFTER = 5 // entries

export function scheduleMEMORYRewrite(): void {
  pendingCount++
  if (pendingCount < REWRITE_AFTER) return
  pendingCount = 0

  // Debounce: wait 2s after last store before rewriting
  if (rewriteTimer) clearTimeout(rewriteTimer)
  rewriteTimer = setTimeout(() => {
    rewriteMEMORY().catch(console.error)
  }, 2000)
}

export async function rewriteMEMORY(): Promise<void> {
  const entries = getAllEntries()
  if (entries.length === 0) return

  const rawDump = entries
    .map(e => `[${e.category}] ${e.key}: ${e.value}`)
    .join('\n')

  const prompt = `You are maintaining a MEMORY.md file for an AI agent called Switch.
Here is the complete current vault content:

${rawDump}

Rewrite MEMORY.md as a concise, structured markdown document.
Rules:
- Group by category
- Keep every key piece of information — do not summarize away specifics
- Use short bullet points
- Add a "Last Updated" line at the top
- Keep it under 800 words
- This file will be injected into every future system prompt, so make it dense and useful`

  const result = await callLLM(prompt, [])
  if (result.text) {
    fs.writeFileSync(MEMORY_PATH, result.text, 'utf-8')
    console.log('[MEMORY] MEMORY.md rewritten.')
  }
}
