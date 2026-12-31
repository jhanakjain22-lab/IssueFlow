import api from './api'

export async function listNotifications({ signal } = {}) {
  const response = await api.get('/notifications', { signal })

  return {
    notifications: Array.isArray(response.data?.notifications)
      ? response.data.notifications
      : [],
    count:
      typeof response.data?.count === 'number' ? response.data.count : 0,
  }
}

export async function getUnreadNotificationCount({ signal } = {}) {
  const response = await api.get('/notifications/unread-count', { signal })

  return typeof response.data?.count === 'number' ? response.data.count : 0
}

export async function markNotificationRead(notificationId) {
  const response = await api.patch(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
  )
  return response.data
}

export async function markAllNotificationsRead() {
  const response = await api.patch('/notifications/read-all')
  return response.data
}
