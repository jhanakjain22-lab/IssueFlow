import { useDraggable } from '@dnd-kit/core'
import { GripVertical, Loader2, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import Avatar from '../common/Avatar'
import IssuePriorityBadge from '../issues/IssuePriorityBadge'
import {
  ISSUE_STATUS_OPTIONS,
  getIssueKey,
  getPersonName,
} from '../../utils/issueUtils'

function Assignee({ issue, compact = false }) {
  if (!issue.assignee) {
    return (
      <span
        className={`text-xs text-slate-400 ${compact ? 'italic' : ''}`}
      >
        Unassigned
      </span>
    )
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar
        name={issue.assignee.name}
        email={issue.assignee.email}
        size="sm"
      />
      <span
        className="truncate text-xs font-medium text-slate-600"
        title={issue.assignee.email || undefined}
      >
        {getPersonName(issue.assignee, 'Unassigned')}
      </span>
    </div>
  )
}

export default function BoardIssueCard({
  issue,
  projectId,
  canEdit,
  isUpdating,
  isMoveDisabled,
  onMove,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    isDragging,
  } = useDraggable({
    id: issue.id,
    data: { issue },
    disabled: !canEdit || isUpdating || isMoveDisabled,
  })

  const handleSelect = (event) => {
    const nextStatus = event.currentTarget.value
    event.currentTarget.value = ''
    if (nextStatus) onMove(issue, nextStatus)
  }

  const moveDisabled = !canEdit || isUpdating || isMoveDisabled

  return (
    <article
      ref={setNodeRef}
      aria-busy={isUpdating || undefined}
      className={`relative rounded-xl border bg-white p-3 shadow-sm transition ${
        isDragging
          ? 'border-blue-300 opacity-40 ring-2 ring-blue-400/40'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-slate-400">
            {getIssueKey(issue.id)}
          </span>
          <IssuePriorityBadge priority={issue.priority} />
        </div>

        {canEdit ? (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            disabled={moveDisabled}
            aria-label={`Move ${issue.title} to another status`}
            aria-describedby="board-drag-help"
            title="Drag to move. Keyboard: press Space or Enter, use arrow keys, then press Space or Enter again."
            className="shrink-0 touch-none rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <GripVertical size={16} aria-hidden="true" />
          </button>
        ) : (
          <span
            className="shrink-0 rounded-md p-1 text-slate-300"
            title="You do not have permission to change this issue's status."
          >
            <Lock size={14} aria-hidden="true" />
            <span className="sr-only">
              You cannot change the status of this issue.
            </span>
          </span>
        )}
      </div>

      <Link
        to={`/projects/${projectId}/issues/${issue.id}`}
        className="mt-2 block line-clamp-2 text-sm font-semibold leading-5 text-slate-900 underline-offset-2 transition hover:text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        {issue.title}
      </Link>

      <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-100 pt-2.5">
        <Assignee issue={issue} />

        {canEdit && (
          <select
            defaultValue=""
            onChange={handleSelect}
            disabled={moveDisabled}
            aria-label={`Change status for ${issue.title}`}
            className="max-w-[7.75rem] shrink-0 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="" disabled>
              Move…
            </option>
            {ISSUE_STATUS_OPTIONS.filter(
              (option) => option.value !== issue.status,
            ).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {isUpdating && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/80 backdrop-blur-[1px]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-inset ring-slate-200">
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            Updating…
          </span>
        </div>
      )}
    </article>
  )
}

export function BoardIssueCardPreview({ issue }) {
  return (
    <article
      aria-hidden="true"
      className="w-72 rotate-1 cursor-grabbing rounded-xl border border-blue-200 bg-white p-3 shadow-xl ring-2 ring-blue-500/20"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-slate-400">
          {getIssueKey(issue.id)}
        </span>
        <IssuePriorityBadge priority={issue.priority} />
      </div>

      <p className="mt-2 line-clamp-2 text-sm font-semibold leading-5 text-slate-900">
        {issue.title}
      </p>

      <div className="mt-3 border-t border-slate-100 pt-2.5">
        <Assignee issue={issue} compact />
      </div>
    </article>
  )
}
