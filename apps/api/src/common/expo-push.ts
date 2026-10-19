// Minimal client for Expo's push notification service — no SDK needed,
// it's a single plain HTTP endpoint. Never throws: a failed push (bad
// token, rider's app never registered for notifications, network hiccup)
// shouldn't fail whatever action triggered it, e.g. assigning a rider.
export async function sendExpoPushNotification(
  to: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
) {
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ to, title, body, data, sound: 'default', priority: 'high' }),
    });
  } catch {
    // Best-effort notification — see above.
  }
}
