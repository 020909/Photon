// agent/router.ts
// Classifies intent and routes to the right handler.
// Special commands bypass LLM entirely for speed + reliability.

import { callLLM } from './llm.ts'
import { ALL_TOOLS } from './tools.ts'
import { insertEntry, searchEntries, getEntriesByCategory, getAllEntries, updateHeartbeat, getHeartbeat } from '../memory/db.ts'
import { triggerEmergency } from '../deadman/trigger.ts'
import { getStatus } from '../deadman/status.ts'
import { scheduleMEMORYRewrite } from '../memory/summarize.ts'
import type { Message } from '@photon-ai/imessage-kit'

export async function handleMessage(msg: Message): Promise<string> {
  const text = msg.text?.trim() ?? ''
  const lower = text.toLowerCase()

  // Always update heartbeat — user is alive
  updateHeartbeat()

  // --- Hard-coded command shortcuts (no LLM) ---

  if (lower === '!emergency') {
    await triggerEmergency()
    return '🔴 Emergency protocol triggered. Sending your vault summary to your trusted contact now.'
  }

  if (lower === '!status') {
    return await getStatus()
  }

  if (lower === '!list') {
    const all = getAllEntries()
    if (all.length === 0) return "Your vault is empty. Start texting me things that matter."
    const grouped = all.reduce<Record<string, string[]>>((acc, e) => {
      acc[e.category] = acc[e.category] ?? []
      acc[e.category].push(`• ${e.key}`)
      return acc
    }, {})
    return Object.entries(grouped)
      .map(([cat, items]) => `**${cat}**\n${items.join('\n')}`)
      .join('\n\n')
  }

  if (lower.startsWith('!delete ')) {
    return "Delete not yet implemented. Text me to remind me."
  }

  // --- LLM routing ---
  // Pass message + all tools to Claude. Let it decide what to do.

  const response = await callLLM(text, ALL_TOOLS)

  if (response.toolCall) {
    const { name, input } = response.toolCall

    if (name === 'store_entry') {
      const { category, key, value } = input as { category: string; key: string; value: string }
      insertEntry(category, key, value, text)
      // Trigger async MEMORY.md rewrite (don't await — fire and forget)
      scheduleMEMORYRewrite()
      return `✓ Stored under ${category}: "${key}"`
    }

    if (name === 'query_vault') {
      const { query, category } = input as { query: string; category?: string }
      let results = category && category !== 'ALL'
        ? getEntriesByCategory(category)
        : searchEntries(query)

      if (results.length === 0) return `Nothing found for "${query}". Try different words or !list to see everything.`

      // Send results back to LLM to format a natural response
      const resultsText = results
        .slice(0, 5)
        .map(e => `[${e.category}] ${e.key}: ${e.value}`)
        .join('\n')

      const formatted = await callLLM(
        `The user asked: "${text}"\n\nHere is what I found in the vault:\n${resultsText}\n\nAnswer their question directly using only this data. Be concise.`,
        [] // no tools in follow-up
      )
      return formatted.text
    }

    if (name === 'get_status') {
      return await getStatus()
    }
  }

  // If LLM returned plain text (couldn't classify)
  if (response.text) return response.text

  // Fallback
  return "Got it. Not sure what to do with that — try !list to see your vault or just tell me something to remember."
}
