// config/settings.ts
// User configuration — loaded from environment variables

export const settings = {
  myPhoneNumber: process.env.MY_PHONE_NUMBER!,
  trustedContactPhone: process.env.TRUSTED_CONTACT_PHONE!,
  trustedContactName: process.env.TRUSTED_CONTACT_NAME ?? 'your trusted contact',
  checkinThresholdDays: parseInt(process.env.CHECKIN_THRESHOLD_DAYS ?? '3'),
  agentName: process.env.AGENT_NAME ?? 'Switch',
  debug: process.env.DEBUG === 'true',
} as const
