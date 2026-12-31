export const NOTIFICATION_POLL_INTERVAL_MS = 60_000

export function isCanceledRequest(error) {
  return error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError'
}

export function getNotificationIssuePath(notification) {
  if (!notification?.projectId || !notification?.issueId) return null

  return `/projects/${encodeURIComponent(notification.projectId)}/issues/${encodeURIComponent(notification.issueId)}`
}

export function getNotificationProjectPath(notification) {
  if (!notification?.projectId) return null

  return `/projects/${encodeURIComponent(notification.projectId)}`
}
