// scripts/reset-heartbeat.ts
// Manually reset the heartbeat — use after a false alarm

import { db, updateHeartbeat, getHeartbeat } from '../memory/db.ts'

const before = getHeartbeat()
updateHeartbeat()
const after = getHeartbeat()

console.log(`Heartbeat reset.`)
console.log(`  Before: last_seen=${before.last_seen}, alert_sent=${before.alert_sent}`)
console.log(`  After:  last_seen=${after.last_seen}, alert_sent=${after.alert_sent}`)

db.close()
