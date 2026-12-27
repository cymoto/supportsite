// Who may sign in: only one Google account.
//
// The allowed email isn't written out here, because this repo is public. Instead wrangler.jsonc holds
// its SHA-256 hash (ALLOWED_EMAIL_SHA256), and we hash the email Google gives us and compare.
// SHA-256 turns any text into a fixed 64-character "fingerprint", and the same text always gives the
// same fingerprint, so a match means it's the same email. If the setting is missing, nobody gets in.

/** True when this email (from Google's sign-in token) is the one allowed account. */
export async function isAllowedEmail(email: unknown, allowedEmailSha256: string | undefined): Promise<boolean> {
  if (typeof email !== 'string' || !allowedEmailSha256) return false
  return (await emailFingerprint(email)) === allowedEmailSha256.toLowerCase()
}

/** The SHA-256 of the email in lower case, as hex. Gmail ignores letter case, so we do too. */
export async function emailFingerprint(email: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
