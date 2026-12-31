import { Flag } from 'lucide-react'
import { getIssuePriorityMeta } from '../../utils/issueUtils'

export default function IssuePriorityBadge({ priority, showIcon = true }) {
  const meta = getIssuePriorityMeta(priority)

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.className}`}
    >
      {showIcon && <Flag size={11} aria-hidden="true" />}
      {meta.label}
    </span>
  )
}
