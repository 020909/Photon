// deadman/heartbeat.ts
// Checks if the user has been silent too long.
// If so, sends their vault summary to trusted contact.

import { getHeartbeat, markAlertSent, getAllEntries } from '../memory/db.ts'
import type { IMessageSDK } from '@photon-ai/imessage-kit'

const THRESHOLD_DAYS = parseInt(process.env.CHECKIN_THRESHOLD_DAYS ?? '3')
const TRUSTED_CONTACT = process.env.TRUSTED_CONTACT_PHONE!
const TRUSTED_CONTACT_NAME = process.env.TRUSTED_CONTACT_NAME ?? 'your trusted contact'

export async function checkHeartbeat(sdk: IMessageSDK): Promise<void> {
  const { last_seen, alert_sent } = getHeartbeat()

  if (alert_sent) return // Already fired, don't spam

  const lastSeenDate = new Date(last_seen)
  const now = new Date()
  const diffDays = (now.getTime() - lastSeenDate.getTime()) / (1000 * 60 * 60 * 24)

  if (diffDays < THRESHOLD_DAYS) return // User is fine

  console.log(`[HEARTBEAT] User silent for ${diffDays.toFixed(1)} days. Firing dead man's switch.`)

  const entries = getAllEntries()
  const vaultSummary = formatVaultForTrustedContact(entries)

  const message = [
    `Hi ${TRUSTED_CONTACT_NAME}. This is Switch — an automated agent set up by someone you know.`,
    ``,
    `They haven't checked in for over ${THRESHOLD_DAYS} days. They set this up so you'd have what you need.`,
    ``,
    `Here's what they wanted you to know:`,
    ``,
    vaultSummary,
    ``,
    `This was sent automatically. If this was a mistake, they can text their Switch agent to reset it.`,
  ].join('\n')

  await sdk.send({ to: TRUSTED_CONTACT, text: message })
  markAlertSent()

  console.log(`[HEARTBEAT] Alert sent to ${TRUSTED_CONTACT}`)
}

function formatVaultForTrustedContact(entries: ReturnType<typeof getAllEntries>): string {
  if (entries.length === 0) return '(No entries stored yet.)'

  const grouped = entries.reduce<Record<string, Array<{ key: string; value: string }>>>((acc, e) => {
    acc[e.category] = acc[e.category] ?? []
    acc[e.category].push({ key: e.key, value: e.value })
    return acc
  }, {})

  return Object.entries(grouped)
    .map(([cat, items]) => {
      const itemLines = items.map(i => `  ${i.key}: ${i.value}`).join('\n')
      return `— ${cat} —\n${itemLines}`
    })
    .join('\n\n')
}

// Start the heartbeat interval — runs every hour
export function startHeartbeatLoop(sdk: IMessageSDK): void {
  console.log(`[HEARTBEAT] Started. Threshold: ${THRESHOLD_DAYS} days.`)
  // Check immediately on start
  checkHeartbeat(sdk).catch(console.error)
  // Then check every hour
  setInterval(() => {
    checkHeartbeat(sdk).catch(console.error)
  }, 60 * 60 * 1000)
}
