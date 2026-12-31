import { ISSUE_STATUS_OPTIONS } from './issueUtils'

/**
 * The backend IssueStatus enum currently contains exactly these values. Deriving
 * the board order from the shared status options keeps columns and labels aligned.
 */
export const BOARD_STATUSES = ISSUE_STATUS_OPTIONS.map((option) => option.value)

export function filterBoardIssues(issues, filters) {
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

    if (
      query &&
      ![
        issue.id,
        issue.title,
        issue.description,
        issue.creator?.name,
        issue.creator?.email,
        issue.assignee?.name,
        issue.assignee?.email,
      ].some((value) => String(value || '').toLowerCase().includes(query))
    ) {
      return false
    }

    return true
  })
}

export function groupIssuesByStatus(issues) {
  const groups = Object.fromEntries(
    BOARD_STATUSES.map((status) => [status, []]),
  )

  for (const issue of issues) {
    if (groups[issue.status]) {
      groups[issue.status].push(issue)
    }
  }

  return groups
}

export function applyIssueStatus(issues, issueId, status) {
  return issues.map((issue) =>
    issue.id === issueId ? { ...issue, status } : issue,
  )
}

export function replaceIssue(issues, nextIssue) {
  if (!nextIssue?.id) return issues

  return issues.map((issue) =>
    issue.id === nextIssue.id ? { ...issue, ...nextIssue } : issue,
  )
}
