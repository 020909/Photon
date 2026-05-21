// deadman/status.ts
// Returns a human-readable status of the vault + switch state

import { getHeartbeat, getAllEntries } from '../memory/db.ts'

const THRESHOLD_DAYS = parseInt(process.env.CHECKIN_THRESHOLD_DAYS ?? '3')

export async function getStatus(): Promise<string> {
  const { last_seen, alert_sent } = getHeartbeat()
  const entries = getAllEntries()

  const lastSeenDate = new Date(last_seen)
  const now = new Date()
  const diffDays = (now.getTime() - lastSeenDate.getTime()) / (1000 * 60 * 60 * 24)
  const daysLeft = Math.max(0, THRESHOLD_DAYS - diffDays)

  const categories = [...new Set(entries.map(e => e.category))]
  const counts = categories.map(cat => {
    const n = entries.filter(e => e.category === cat).length
    return `${cat}: ${n}`
  })

  const lines = [
    `🔒 SWITCH STATUS`,
    ``,
    `Vault: ${entries.length} entries`,
    counts.length > 0 ? counts.join(' | ') : '(empty)',
    ``,
    `Dead man's switch: ${alert_sent ? '🔴 FIRED' : '🟢 ARMED'}`,
    alert_sent
      ? `Alert already sent to your trusted contact.`
      : `Fires in ~${daysLeft.toFixed(1)} days if you go silent.`,
    `Threshold: ${THRESHOLD_DAYS} days`,
    `Last check-in: ${lastSeenDate.toLocaleDateString()}`,
    ``,
    `Commands: !emergency !list !status`,
    `Or just text me anything to remember.`,
  ]

  return lines.join('\n')
}
