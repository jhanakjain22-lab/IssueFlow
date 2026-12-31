export const AUTH_UNAUTHORIZED_EVENT = 'issueflow:unauthorized'

/**
 * Normalizes API errors into a predictable shape so components can show
 * friendly messages without knowing Axios internals.
 */
export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback

  const data = error.response?.data

  if (typeof data === 'string' && data.trim()) return data.trim()
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message.trim()
  }
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return String(data.errors[0])
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Unable to reach the server. Please check your connection and try again.'
  }

  return fallback
}

export function getApiErrorStatus(error) {
  return error?.response?.status ?? null
}
