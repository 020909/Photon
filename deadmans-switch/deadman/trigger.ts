// deadman/trigger.ts
// Handles !emergency — immediate manual trigger of the switch

import type { IMessageSDK } from '@photon-ai/imessage-kit'
import { getAllEntries } from '../memory/db.ts'

let _sdk: IMessageSDK | null = null

export function registerSDK(sdk: IMessageSDK): void {
  _sdk = sdk
}

export async function triggerEmergency(): Promise<void> {
  if (!_sdk) throw new Error('SDK not registered')
  const TRUSTED_CONTACT = process.env.TRUSTED_CONTACT_PHONE!
  const TRUSTED_CONTACT_NAME = process.env.TRUSTED_CONTACT_NAME ?? 'your contact'

  const entries = getAllEntries()
  const vaultSummary = entries.length === 0
    ? '(No entries stored yet.)'
    : entries.map(e => `[${e.category}] ${e.key}: ${e.value}`).join('\n')

  const message = [
    `🔴 EMERGENCY — This is Switch.`,
    ``,
    `The person who set me up just triggered an emergency send. This is intentional.`,
    ``,
    `Their vault:`,
    ``,
    vaultSummary,
  ].join('\n')

  await _sdk.send({ to: TRUSTED_CONTACT, text: message })
}
