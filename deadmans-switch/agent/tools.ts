// agent/tools.ts
// Tool definitions in Anthropic's native format.
// These tell the LLM what actions it can take.

import type Anthropic from '@anthropic-ai/sdk'

export const STORE_TOOL: Anthropic.Tool = {
  name: 'store_entry',
  description: `Store a piece of life context into the vault.
Call this when the user shares any important personal information they want remembered.
Extract the most specific category, a short memorable key, and the full value.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      category: {
        type: 'string',
        enum: ['IDENTITY', 'FINANCIAL', 'MEDICAL', 'LEGAL', 'RELATIONSHIPS', 'PROPERTY', 'ACCESS', 'WISHES', 'MISC'],
        description: 'Category of the information'
      },
      key: {
        type: 'string',
        description: 'Short label for this entry. e.g. "Chase checking account", "emergency contact - sister"'
      },
      value: {
        type: 'string',
        description: 'The full content to store. Be complete. Do not truncate.'
      }
    },
    required: ['category', 'key', 'value']
  }
}

export const QUERY_TOOL: Anthropic.Tool = {
  name: 'query_vault',
  description: `Search the vault for stored information.
Call this when the user asks what they've stored, asks to find something, or asks a question that requires retrieving stored data.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      query: {
        type: 'string',
        description: 'Search terms to look for in the vault'
      },
      category: {
        type: 'string',
        enum: ['IDENTITY', 'FINANCIAL', 'MEDICAL', 'LEGAL', 'RELATIONSHIPS', 'PROPERTY', 'ACCESS', 'WISHES', 'MISC', 'ALL'],
        description: 'Optional: filter by category. Use ALL to search everything.'
      }
    },
    required: ['query']
  }
}

export const STATUS_TOOL: Anthropic.Tool = {
  name: 'get_status',
  description: `Return the current status of the vault and dead man's switch.
Call this when the user asks about their vault status, how many entries they have, when the switch will fire, etc.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      include_summary: {
        type: 'boolean',
        description: 'Whether to include a full summary of stored categories'
      }
    },
    required: []
  }
}

export const ALL_TOOLS = [STORE_TOOL, QUERY_TOOL, STATUS_TOOL]
