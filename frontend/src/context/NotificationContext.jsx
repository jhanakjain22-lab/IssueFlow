import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { getUnreadNotificationCount } from '../services/notificationService'
import {
  isCanceledRequest,
  NOTIFICATION_POLL_INTERVAL_MS,
} from '../utils/notificationUtils'
import { useAuth } from './AuthContext'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { isAuthenticated, user } = useAuth()
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadCountError, setUnreadCountError] = useState(false)
  const mountedRef = useRef(true)
  const requestSequenceRef = useRef(0)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  const fetchUnreadCount = useCallback(async ({ signal } = {}) => {
    const requestId = requestSequenceRef.current + 1
    requestSequenceRef.current = requestId

    try {
      const count = await getUnreadNotificationCount({ signal })

      if (
        !mountedRef.current ||
        signal?.aborted ||
        requestId !== requestSequenceRef.current
      ) {
        return null
      }

      setUnreadCount(count)
      setUnreadCountError(false)
      return count
    } catch (error) {
      if (
        !mountedRef.current ||
        signal?.aborted ||
        isCanceledRequest(error) ||
        requestId !== requestSequenceRef.current
      ) {
        return null
      }

      setUnreadCountError(true)
      return null
    }
  }, [])

  const refreshUnreadCount = useCallback(
    () => fetchUnreadCount(),
    [fetchUnreadCount],
  )

  useEffect(() => {
    if (!isAuthenticated) {
      requestSequenceRef.current += 1
      setUnreadCount(0)
      setUnreadCountError(false)
      return undefined
    }

    let controller

    function loadUnreadCount() {
      controller?.abort()
      controller = new AbortController()
      void fetchUnreadCount({ signal: controller.signal })
    }

    loadUnreadCount()
    const intervalId = window.setInterval(
      loadUnreadCount,
      NOTIFICATION_POLL_INTERVAL_MS,
    )

    return () => {
      window.clearInterval(intervalId)
      controller?.abort()
    }
  }, [fetchUnreadCount, isAuthenticated, user?.id])

  const value = useMemo(
    () => ({
      unreadCount,
      unreadCountError,
      refreshUnreadCount,
    }),
    [refreshUnreadCount, unreadCount, unreadCountError],
  )

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotificationCenter() {
  const context = useContext(NotificationContext)

  if (!context) {
    throw new Error(
      'useNotificationCenter must be used within a NotificationProvider.',
    )
  }

  return context
}
