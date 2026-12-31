import { getIssueStatusMeta } from '../../utils/issueUtils'

export default function IssueStatusBadge({ status, showDot = true }) {
  const meta = getIssueStatusMeta(status)

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.className}`}
    >
      {showDot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${meta.dot}`}
          aria-hidden="true"
        />
      )}
      {meta.label}
    </span>
  )
}
