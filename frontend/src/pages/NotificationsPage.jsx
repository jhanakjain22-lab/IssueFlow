import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  CirclePlus,
  Loader2,
  MessageSquare,
  RefreshCw,
  UserPlus,
} from 'lucide-react'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import EmptyState from '../components/common/EmptyState'
import PageHeader from '../components/common/PageHeader'
import { useNotificationCenter } from '../context/NotificationContext'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService'
import { listProjects } from '../services/projectService'
import { getApiErrorMessage } from '../utils/apiError'
import { formatDateTime } from '../utils/formatters'
import { getIssueKey } from '../utils/issueUtils'
import {
  getNotificationIssuePath,
  getNotificationProjectPath,
  isCanceledRequest,
  NOTIFICATION_POLL_INTERVAL_MS,
} from '../utils/notificationUtils'

const TYPE_META = {
  ISSUE_ASSIGNED: {
    label: 'Assigned',
    icon: UserPlus,
    badgeClass: 'bg-violet-50 text-violet-700 ring-violet-600/20',
    iconClass: 'bg-violet-50 text-violet-600',
  },
  ISSUE_CREATED: {
    label: 'Issue created',
    icon: CirclePlus,
    badgeClass: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    iconClass: 'bg-blue-50 text-blue-600',
  },
  STATUS_CHANGED: {
    label: 'Status changed',
    icon: RefreshCw,
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    iconClass: 'bg-amber-50 text-amber-600',
  },
  COMMENT_ADDED: {
    label: 'New comment',
    icon: MessageSquare,
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    iconClass: 'bg-emerald-50 text-emerald-600',
  },
  DEFAULT: {
    label: 'Notification',
    icon: Bell,
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    iconClass: 'bg-slate-100 text-slate-600',
  },
}

const SKELETON_ROWS = [0, 1, 2, 3]

function NotificationRow({
  notification,
  projectName,
  projectNamesLoaded,
  marking,
  disabled,
  onMarkRead,
}) {
  const meta = TYPE_META[notification.type] || TYPE_META.DEFAULT
  const Icon = meta.icon
  const issuePath = getNotificationIssuePath(notification)
  const projectPath = getNotificationProjectPath(notification)
  const projectUnavailable =
    projectNamesLoaded && Boolean(notification.projectId) && !projectName
  const canOpenIssue = Boolean(issuePath) && !projectUnavailable

  return (
    <li
      className={`flex gap-3 px-5 py-4 sm:gap-4 sm:px-6 ${
        notification.isRead ? 'bg-white' : 'bg-blue-50/40'
      }`}
    >
      <span
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${meta.iconClass}`}
      >
        <Icon size={17} aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.badgeClass}`}
          >
            {meta.label}
          </span>

          {!notification.isRead && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
              <span
                className="h-1.5 w-1.5 rounded-full bg-blue-600"
                aria-hidden="true"
              />
              Unread
            </span>
          )}

          <time
            dateTime={notification.createdAt}
            className="text-xs text-slate-500"
          >
            {formatDateTime(notification.createdAt)}
          </time>
        </div>

        <p
          className={`mt-2 text-sm leading-6 ${
            notification.isRead
              ? 'text-slate-600'
              : 'font-medium text-slate-900'
          }`}
        >
          {notification.message}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {notification.projectId && (
            <span>
              {projectName && projectPath ? (
                <Link
                  to={projectPath}
                  className="font-medium text-slate-600 transition hover:text-blue-700"
                >
                  {projectName}
                </Link>
              ) : projectUnavailable ? (
                'Project unavailable'
              ) : (
                'Project'
              )}
            </span>
          )}

          {notification.issueId && (
            <span className="font-medium text-slate-500">
              Issue {getIssueKey(notification.issueId)}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {canOpenIssue && (
            <Link
              to={issuePath}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              View issue
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          )}

          {!notification.isRead && (
            <button
              type="button"
              onClick={() => onMarkRead(notification)}
              disabled={marking || disabled}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {marking ? (
                <Loader2
                  size={13}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Check size={13} aria-hidden="true" />
              )}
              {marking ? 'Marking...' : 'Mark as read'}
            </button>
          )}
        </div>
      </div>
    </li>
  )
}

function NotificationsSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      aria-busy="true"
    >
      <span className="sr-only">Loading notifications...</span>
      <div className="divide-y divide-slate-100">
        {SKELETON_ROWS.map((row) => (
          <div key={row} className="flex gap-3 px-5 py-4 sm:gap-4 sm:px-6">
            <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-36 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
              <div className="h-3 w-48 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function NotificationsPage() {
  const { unreadCount, refreshUnreadCount } = useNotificationCenter()

  const [notifications, setNotifications] = useState([])
  const [projectNames, setProjectNames] = useState({})
  const [projectNamesLoaded, setProjectNamesLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [actionError, setActionError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [pendingIds, setPendingIds] = useState(() => new Set())
  const [markingAll, setMarkingAll] = useState(false)

  const pendingRef = useRef(new Set())
  const markingAllRef = useRef(false)
  const listRequestIdRef = useRef(0)

  useEffect(() => {
    let active = true
    let controller

    async function loadNotifications(isInitial = false) {
      if (markingAllRef.current || pendingRef.current.size > 0) return

      const requestId = listRequestIdRef.current + 1
      listRequestIdRef.current = requestId
      controller?.abort()
      controller = new AbortController()

      if (isInitial) {
        setLoading(true)
        setLoadError('')
        setRefreshError('')
      }

      try {
        const [data, projects] = await Promise.all([
          listNotifications({ signal: controller.signal }),
          listProjects({ signal: controller.signal }).catch(() => null),
        ])

        if (!active || requestId !== listRequestIdRef.current) return

        setNotifications(data.notifications)
        setLoadError('')
        setRefreshError('')

        if (projects) {
          const nextProjectNames = {}

          for (const project of projects) {
            if (project?.id) nextProjectNames[project.id] = project.name
          }

          setProjectNames(nextProjectNames)
          setProjectNamesLoaded(true)
        }
      } catch (error) {
        if (
          !active ||
          requestId !== listRequestIdRef.current ||
          isCanceledRequest(error)
        ) {
          return
        }

        const message = getApiErrorMessage(
          error,
          'Unable to load notifications. Please try again.',
        )

        if (isInitial) {
          setLoadError(message)
        } else {
          setRefreshError(message)
        }
      } finally {
        if (
          active &&
          requestId === listRequestIdRef.current &&
          isInitial
        ) {
          setLoading(false)
        }
      }
    }

    loadNotifications(true)
    const intervalId = window.setInterval(
      () => loadNotifications(false),
      NOTIFICATION_POLL_INTERVAL_MS,
    )

    return () => {
      active = false
      window.clearInterval(intervalId)
      controller?.abort()
    }
  }, [reloadKey])

  const unreadOnPage = notifications.filter(
    (notification) => !notification.isRead,
  ).length
  const displayedUnread = loading || loadError ? unreadCount : unreadOnPage
  const canMarkAll =
    !loading &&
    !loadError &&
    !markingAll &&
    pendingIds.size === 0 &&
    unreadOnPage > 0

  function setPending(notificationId, pending) {
    if (pending) {
      pendingRef.current.add(notificationId)
    } else {
      pendingRef.current.delete(notificationId)
    }

    setPendingIds(new Set(pendingRef.current))
  }

  async function handleMarkRead(notification) {
    if (
      !notification ||
      notification.isRead ||
      pendingRef.current.has(notification.id) ||
      markingAllRef.current
    ) {
      return
    }

    setPending(notification.id, true)
    setActionError('')
    setFeedback('')
    listRequestIdRef.current += 1

    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, isRead: true } : item,
      ),
    )

    try {
      const data = await markNotificationRead(notification.id)
      setFeedback(data?.message || 'Notification marked as read.')
      await refreshUnreadCount()
    } catch (error) {
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, isRead: false } : item,
        ),
      )
      setActionError(
        getApiErrorMessage(
          error,
          'Unable to mark this notification as read. Please try again.',
        ),
      )
    } finally {
      setPending(notification.id, false)
    }
  }

  async function handleMarkAllRead() {
    if (
      markingAllRef.current ||
      pendingRef.current.size > 0 ||
      unreadOnPage === 0
    ) {
      return
    }

    markingAllRef.current = true
    setMarkingAll(true)
    setActionError('')
    setFeedback('')
    listRequestIdRef.current += 1

    const readState = new Map(
      notifications.map((notification) => [
        notification.id,
        notification.isRead,
      ]),
    )

    setNotifications((current) =>
      current.map((notification) => ({ ...notification, isRead: true })),
    )

    try {
      const data = await markAllNotificationsRead()
      setFeedback(data?.message || 'All notifications marked as read.')
      await refreshUnreadCount()
    } catch (error) {
      setNotifications((current) =>
        current.map((notification) =>
          readState.has(notification.id)
            ? {
                ...notification,
                isRead: readState.get(notification.id),
              }
            : notification,
        ),
      )
      setActionError(
        getApiErrorMessage(
          error,
          'Unable to mark all notifications as read. Please try again.',
        ),
      )
    } finally {
      markingAllRef.current = false
      setMarkingAll(false)
    }
  }

  return (
    <div className="space-y-6" aria-busy={loading || undefined}>
      <PageHeader
        eyebrow="Activity center"
        title="Notifications"
        description="Keep up with assignments, status changes, and new comments across your projects."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                displayedUnread > 0
                  ? 'bg-blue-50 text-blue-700 ring-blue-600/20'
                  : 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
              }`}
              aria-live="polite"
            >
              {displayedUnread > 0 ? `${displayedUnread} unread` : 'All caught up'}
            </span>
            <Button
              type="button"
              variant="secondary"
              onClick={handleMarkAllRead}
              disabled={!canMarkAll}
              loading={markingAll}
              icon={CheckCheck}
            >
              {markingAll ? 'Marking all...' : 'Mark all as read'}
            </Button>
          </div>
        }
      />

      {feedback && (
        <Alert type="success" onDismiss={() => setFeedback('')}>
          {feedback}
        </Alert>
      )}

      {actionError && (
        <Alert type="error" onDismiss={() => setActionError('')}>
          {actionError}
        </Alert>
      )}

      {refreshError && !loading && !loadError && (
        <Alert type="error" onDismiss={() => setRefreshError('')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{refreshError}</span>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="font-semibold underline underline-offset-2"
            >
              Retry
            </button>
          </div>
        </Alert>
      )}

      {loading ? (
        <NotificationsSkeleton />
      ) : loadError ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle size={22} aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            Unable to load notifications
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-5 inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            Try again
          </button>
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Notifications about assignments, status changes, and new comments will appear here."
          action={
            <Link
              to="/projects"
              className="inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              Browse projects
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <ul className="divide-y divide-slate-100">
            {notifications.map((notification) => (
              <NotificationRow
                key={notification.id}
                notification={notification}
                projectName={projectNames[notification.projectId]}
                projectNamesLoaded={projectNamesLoaded}
                marking={pendingIds.has(notification.id)}
                disabled={markingAll}
                onMarkRead={handleMarkRead}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
