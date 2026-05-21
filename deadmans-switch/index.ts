// index.ts
// Main entry point. Starts the iMessage watcher and heartbeat loop.

import { IMessageSDK } from '@photon-ai/imessage-kit'
import { handleMessage } from './agent/router.ts'
import { startHeartbeatLoop } from './deadman/heartbeat.ts'
import { registerSDK } from './deadman/trigger.ts'

async function main() {
  console.log('🔒 Switch is starting...')

  // Validate required env vars
  const required = ['ANTHROPIC_API_KEY', 'MY_PHONE_NUMBER', 'TRUSTED_CONTACT_PHONE']
  for (const key of required) {
    if (!process.env[key]) {
      console.error(`Missing required env var: ${key}`)
      process.exit(1)
    }
  }

  const sdk = new IMessageSDK({
    debug: process.env.DEBUG === 'true',
  })

  registerSDK(sdk)

  // Start dead man's switch heartbeat
  startHeartbeatLoop(sdk)

  // Start watching for incoming iMessages
  await sdk.startWatching({
    onDirectMessage: async (msg) => {
      // Only respond to messages NOT from me (incoming from user's number)
      if (msg.isFromMe) return
      // Only process messages from our configured phone number
      if (msg.participant !== process.env.MY_PHONE_NUMBER) return

      console.log(`[MSG] Received: ${msg.text?.slice(0, 50)}...`)

      try {
        const reply = await handleMessage(msg)
        if (msg.chatId) {
          await sdk.send({ to: msg.chatId, text: reply })
        }
      } catch (err) {
        console.error('[ERROR] Failed to handle message:', err)
        if (msg.chatId) {
          await sdk.send({
            to: msg.chatId,
            text: 'Something broke on my end. Try again.',
          })
        }
      }
    },

    onError: (err) => {
      console.error('[SDK ERROR]', err)
    },
  })

  console.log(`✓ Switch is armed. Watching for messages from ${process.env.MY_PHONE_NUMBER}`)
  console.log(`✓ Dead man's switch: ${process.env.CHECKIN_THRESHOLD_DAYS ?? 3} day threshold`)
  console.log(`✓ Trusted contact: ${process.env.TRUSTED_CONTACT_NAME ?? 'your contact'} (${process.env.TRUSTED_CONTACT_PHONE})`)

  // Keep process alive
  process.on('SIGINT', async () => {
    console.log('\n[SHUTDOWN] Closing Switch...')
    await sdk.close()
    process.exit(0)
  })
}

main().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
