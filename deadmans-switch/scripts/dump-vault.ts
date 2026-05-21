// scripts/dump-vault.ts
// Dump all vault entries to stdout

import { db, getAllEntries } from '../memory/db.ts'

const entries = getAllEntries()

if (entries.length === 0) {
  console.log('Vault is empty.')
} else {
  console.log(`Vault: ${entries.length} entries\n`)
  for (const e of entries) {
    console.log(`[${e.category}] ${e.key}: ${e.value}`)
    console.log(`  (stored ${e.created_at})`)
  }
}

db.close()
