// agent/llm.ts
// Claude API wrapper. Always injects SOUL.md + MEMORY.md context.

import Anthropic from '@anthropic-ai/sdk'
import fs from 'fs'
import path from 'path'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

const SOUL_PATH = path.join(process.cwd(), 'SOUL.md')
const MEMORY_PATH = path.join(process.cwd(), 'MEMORY.md')

function loadContext(): string {
  const soul = fs.existsSync(SOUL_PATH) ? fs.readFileSync(SOUL_PATH, 'utf-8') : ''
  const memory = fs.existsSync(MEMORY_PATH)
    ? `\n\n---\n## Current Memory State\n${fs.readFileSync(MEMORY_PATH, 'utf-8')}`
    : ''
  return soul + memory
}

export interface LLMResponse {
  text: string
  toolCall?: {
    name: string
    input: Record<string, unknown>
  }
}

export async function callLLM(
  userMessage: string,
  tools?: Anthropic.Tool[],
  extraSystemContext?: string
): Promise<LLMResponse> {
  const systemPrompt = loadContext() + (extraSystemContext ? `\n\n${extraSystemContext}` : '')

  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: userMessage }
  ]

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: systemPrompt,
    tools: tools ?? [],
    messages,
  })

  // Check for tool use
  for (const block of response.content) {
    if (block.type === 'tool_use') {
      return {
        text: '',
        toolCall: {
          name: block.name,
          input: block.input as Record<string, unknown>,
        },
      }
    }
  }

  // Text response
  const textBlock = response.content.find((b) => b.type === 'text')
  return { text: textBlock?.type === 'text' ? textBlock.text : '' }
}
