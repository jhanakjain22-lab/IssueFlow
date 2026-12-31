export const STATUS_ORDER = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']
export const PRIORITY_ORDER = ['URGENT', 'HIGH', 'MEDIUM', 'LOW']

export const STATUS_LABELS = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
}

export const PRIORITY_LABELS = {
  URGENT: 'Urgent',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
}

export const STATUS_COLORS = {
  OPEN: '#2563eb',
  IN_PROGRESS: '#d97706',
  RESOLVED: '#059669',
  CLOSED: '#64748b',
}

export const PRIORITY_COLORS = {
  URGENT: '#dc2626',
  HIGH: '#ea580c',
  MEDIUM: '#0284c7',
  LOW: '#64748b',
}

export const DATE_RANGE_OPTIONS = [
  { value: 'all', label: 'All time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
]

function toTimestamp(value) {
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

export function isWithinDateRange(value, range) {
  if (!range || range === 'all') return true

  const days = Number.parseInt(range, 10)
  if (!Number.isFinite(days)) return true

  const timestamp = toTimestamp(value)
  if (timestamp === null) return false

  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
  return timestamp >= cutoff
}

export function dedupeIssuesById(issues) {
  const seen = new Set()
  const result = []

  for (const issue of issues) {
    if (!issue?.id || seen.has(issue.id)) continue
    seen.add(issue.id)
    result.push(issue)
  }

  return result
}

export function filterIssues(issues, { projectId = 'all', dateRange = 'all' } = {}) {
  return issues.filter((issue) => {
    if (projectId !== 'all' && issue.projectId !== projectId) return false
    return isWithinDateRange(issue.createdAt, dateRange)
  })
}

export function filterNotifications(
  notifications,
  { projectId = 'all', dateRange = 'all' } = {},
) {
  return notifications.filter((notification) => {
    if (projectId !== 'all' && notification.projectId !== projectId) return false
    return isWithinDateRange(notification.createdAt, dateRange)
  })
}

export function buildStatusCounts(issues) {
  const counts = Object.fromEntries(STATUS_ORDER.map((status) => [status, 0]))

  for (const issue of issues) {
    if (counts[issue.status] !== undefined) counts[issue.status] += 1
  }

  return counts
}

export function buildPriorityCounts(issues) {
  const counts = Object.fromEntries(
    PRIORITY_ORDER.map((priority) => [priority, 0]),
  )

  for (const issue of issues) {
    if (counts[issue.priority] !== undefined) counts[issue.priority] += 1
  }

  return counts
}

export function buildStatusChartData(issues) {
  const counts = buildStatusCounts(issues)

  return STATUS_ORDER.map((status) => ({
    status,
    name: STATUS_LABELS[status],
    value: counts[status],
    fill: STATUS_COLORS[status],
  }))
}

export function buildPriorityChartData(issues) {
  const counts = buildPriorityCounts(issues)

  return PRIORITY_ORDER.map((priority) => ({
    priority,
    name: PRIORITY_LABELS[priority],
    value: counts[priority],
    fill: PRIORITY_COLORS[priority],
  }))
}

export function buildProjectDistribution(projects, issues) {
  const counts = new Map()

  for (const project of projects) {
    counts.set(project.id, {
      projectId: project.id,
      name: project.name || 'Untitled project',
      total: 0,
    })
  }

  for (const issue of issues) {
    const existing = counts.get(issue.projectId)
    if (existing) {
      existing.total += 1
    } else {
      counts.set(issue.projectId, {
        projectId: issue.projectId,
        name: 'Unknown project',
        total: 1,
      })
    }
  }

  return Array.from(counts.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total
    return a.name.localeCompare(b.name)
  })
}

export function buildProjectProgress(projects, issues) {
  const rows = new Map()

  for (const project of projects) {
    rows.set(project.id, {
      projectId: project.id,
      name: project.name || 'Untitled project',
      total: 0,
      open: 0,
      inProgress: 0,
      resolved: 0,
      closed: 0,
      done: 0,
      remaining: 0,
      completion: 0,
    })
  }

  for (const issue of issues) {
    const row = rows.get(issue.projectId)
    if (!row) continue

    row.total += 1
    if (issue.status === 'OPEN') row.open += 1
    if (issue.status === 'IN_PROGRESS') row.inProgress += 1
    if (issue.status === 'RESOLVED') row.resolved += 1
    if (issue.status === 'CLOSED') row.closed += 1
  }

  return Array.from(rows.values())
    .map((row) => {
      const done = row.resolved + row.closed
      const remaining = Math.max(row.total - done, 0)

      return {
        ...row,
        done,
        remaining,
        completion: row.total === 0 ? 0 : Math.round((done / row.total) * 100),
      }
    })
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total
      return a.name.localeCompare(b.name)
    })
}

export function getRecentIssues(issues, limit = 6) {
  return [...issues]
    .sort((a, b) => (toTimestamp(b.createdAt) ?? 0) - (toTimestamp(a.createdAt) ?? 0))
    .slice(0, limit)
}
