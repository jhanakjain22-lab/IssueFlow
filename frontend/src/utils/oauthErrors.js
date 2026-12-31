const OAUTH_ERROR_MESSAGES = {
  cancelled: 'Google sign-in was cancelled. You can try again or sign in with your email and password.',
  invalid_state: 'Your Google sign-in session expired or could not be verified. Please try signing in again.',
  not_configured: 'Google sign-in is not set up on the server yet. Please use your email and password.',
  token_exchange: 'Google sign-in could not be completed. Please try again.',
  invalid_token: 'Google could not verify your account. Please try signing in again.',
  email_unverified: 'Your Google email address is not verified. Verify it with Google or use email and password.',
  account_conflict: 'This email is already linked to a different Google account. Please sign in with your password.',
  email_exists: 'An account with this email already exists. Sign in with your password to link Google.',
  database_unavailable: 'The database is temporarily unreachable. Please try again in a moment.',
  oauth_failed: 'Google sign-in could not be completed. Please try again or use your email and password.',
}

export function getGoogleOAuthErrorMessage(code) {
  if (typeof code !== 'string' || !code) return ''
  return OAUTH_ERROR_MESSAGES[code] || OAUTH_ERROR_MESSAGES.oauth_failed
}

export function isSafeInternalPath(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 200 &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !/[\r\n]/.test(value)
  )
}
