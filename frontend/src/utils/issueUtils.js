import { normalizeProjectMembers } from './projectPermissions'

export const ISSUE_STATUS_META = {
  OPEN: {
    label: 'Open',
    className: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    dot: 'bg-blue-500',
  },
  IN_PROGRESS: {
    label: 'In progress',
    className: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    dot: 'bg-amber-500',
  },
  RESOLVED: {
    label: 'Resolved',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  CLOSED: {
    label: 'Closed',
    className: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    dot: 'bg-slate-400',
  },
}

export const ISSUE_PRIORITY_META = {
  LOW: {
    label: 'Low',
    className: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  },
  MEDIUM: {
    label: 'Medium',
    className: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  },
  HIGH: {
    label: 'High',
    className: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  },
  URGENT: {
    label: 'Urgent',
    className: 'bg-red-50 text-red-700 ring-red-600/20',
  },
}

export const ISSUE_STATUS_OPTIONS = Object.entries(ISSUE_STATUS_META).map(
  ([value, meta]) => ({ value, label: meta.label }),
)

export const ISSUE_PRIORITY_OPTIONS = Object.entries(ISSUE_PRIORITY_META).map(
  ([value, meta]) => ({ value, label: meta.label }),
)

export const ISSUE_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'priority', label: 'Priority' },
  { value: 'status', label: 'Status' },
  { value: 'title', label: 'Title A-Z' },
]

const STATUS_RANK = {
  OPEN: 0,
  IN_PROGRESS: 1,
  RESOLVED: 2,
  CLOSED: 3,
}

const PRIORITY_RANK = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
}

export function getIssueStatusMeta(status) {
  return (
    ISSUE_STATUS_META[status] || {
      label: status || 'Unknown',
      className: 'bg-slate-100 text-slate-700 ring-slate-500/20',
      dot: 'bg-slate-400',
    }
  )
}

export function getIssuePriorityMeta(priority) {
  return (
    ISSUE_PRIORITY_META[priority] || {
      label: priority || 'Unknown',
      className: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    }
  )
}

export function getIssueKey(issueId) {
  if (!issueId) return ''
  return `#${String(issueId).slice(-6).toUpperCase()}`
}

export function getPersonName(user, fallback = 'Unassigned') {
  if (!user) return fallback
  return user.name?.trim() || user.email || fallback
}

/**
 * Mirrors the backend issue update rule: project owners and admins can update
 * any issue; members can update issues they created or are assigned to.
 */
export function canUpdateIssue(role, userId, issue) {
  if (!role || !userId || !issue) return false
  if (role === 'OWNER' || role === 'ADMIN') return true
  return issue.creatorId === userId || issue.assigneeId === userId
}

/**
 * Mirrors the backend issue delete rule: only project owners and admins.
 */
export function canDeleteIssue(role) {
  return role === 'OWNER' || role === 'ADMIN'
}

/**
 * Builds valid assignee options from the project owner and members. Extra
 * users can be supplied for an already-assigned user who is no longer a
 * member, so an existing assignment remains visible without becoming selectable.
 */
export function getIssueAssigneeOptions(
  project,
  members,
  currentUser,
  extraUsers = [],
) {
  const normalizedMembers = project
    ? normalizeProjectMembers(
        {
          ...project,
          members: Array.isArray(members) ? members : project.members ?? [],
        },
        currentUser,
      )
    : []

  const options = []
  const seen = new Set()

  for (const member of normalizedMembers) {
    const userId = member.userId || member.user?.id
    if (!userId || seen.has(userId)) continue

    seen.add(userId)
    options.push({
      userId,
      name: getPersonName(member.user, 'Unnamed member'),
      email: member.user?.email || '',
      role: member.role || null,
      isMember: true,
    })
  }

  for (const user of extraUsers) {
    const userId = user?.id || user?.userId
    if (!userId || seen.has(userId)) continue

    seen.add(userId)
    options.push({
      userId,
      name: getPersonName(user, 'Unnamed user'),
      email: user.email || '',
      role: user.role || null,
      isMember: false,
    })
  }

  return options
}

export function filterIssues(issues, filters) {
  const {
    search = '',
    status = 'ALL',
    priority = 'ALL',
    assigneeId = 'ALL',
  } = filters || {}
  const query = search.trim().toLowerCase()

  return issues.filter((issue) => {
    if (status !== 'ALL' && issue.status !== status) return false
    if (priority !== 'ALL' && issue.priority !== priority) return false

    if (assigneeId === 'UNASSIGNED' && issue.assigneeId) return false
    if (
      assigneeId !== 'ALL' &&
      assigneeId !== 'UNASSIGNED' &&
      issue.assigneeId !== assigneeId
    ) {
      return false
    }

    if (!query) return true

    return [
      issue.id,
      issue.title,
      issue.description,
      issue.creator?.name,
      issue.creator?.email,
      issue.assignee?.name,
      issue.assignee?.email,
    ].some((value) => String(value || '').toLowerCase().includes(query))
  })
}

export function sortIssues(issues, sortBy) {
  const sorted = [...issues]
  const newestFirst = (a, b) =>
    new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()

  switch (sortBy) {
    case 'oldest':
      return sorted.sort(
        (a, b) =>
          new Date(a.createdAt || 0).getTime() -
          new Date(b.createdAt || 0).getTime(),
      )
    case 'priority':
      return sorted.sort((a, b) => {
        const rankDiff =
          (PRIORITY_RANK[a.priority] ?? 99) - (PRIORITY_RANK[b.priority] ?? 99)
        return rankDiff || newestFirst(a, b)
      })
    case 'status':
      return sorted.sort((a, b) => {
        const rankDiff =
          (STATUS_RANK[a.status] ?? 99) - (STATUS_RANK[b.status] ?? 99)
        return rankDiff || newestFirst(a, b)
      })
    case 'title':
      return sorted.sort((a, b) =>
        String(a.title || '').localeCompare(String(b.title || '')),
      )
    case 'newest':
    default:
      return sorted.sort(newestFirst)
  }
}
