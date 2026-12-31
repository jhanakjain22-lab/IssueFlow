import { useDroppable } from '@dnd-kit/core'
import { CircleDashed } from 'lucide-react'
import BoardIssueCard from './BoardIssueCard'
import {
  canUpdateIssue,
  getIssueStatusMeta,
} from '../../utils/issueUtils'

export default function BoardColumn({
  status,
  issues,
  projectId,
  role,
  currentUserId,
  updatingIssueId,
  onMoveIssue,
  isFiltering,
}) {
  const meta = getIssueStatusMeta(status)
  const { setNodeRef, isOver } = useDroppable({
    id: `board-column-${status}`,
    data: { status },
  })

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`board-column-title-${status}`}
      className={`flex w-[18rem] shrink-0 snap-start flex-col rounded-2xl border transition sm:w-[19rem] xl:w-auto xl:min-w-[17rem] xl:flex-1 ${
        isOver
          ? 'border-blue-400 bg-blue-50/70 ring-2 ring-blue-400/30'
          : 'border-slate-200 bg-slate-100/60'
      }`}
    >
      <header className="flex items-center gap-2 border-b border-slate-200/80 px-3 py-3">
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.dot}`}
          aria-hidden="true"
        />
        <h3
          id={`board-column-title-${status}`}
          className="text-sm font-semibold text-slate-800"
        >
          {meta.label}
        </h3>
        <span
          className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200"
          aria-label={`${issues.length} ${
            issues.length === 1 ? 'issue' : 'issues'
          }`}
        >
          {issues.length}
        </span>
      </header>

      <div className="flex min-h-[12rem] flex-1 flex-col gap-3 p-3">
        {issues.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 px-4 py-8 text-center">
            <CircleDashed
              size={22}
              className="text-slate-300"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-slate-600">
              {isFiltering ? 'No matching issues' : 'No issues in this stage'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {isFiltering
                ? 'Try adjusting or clearing the board filters.'
                : 'Issues appear here when they reach this status.'}
            </p>
          </div>
        ) : (
          issues.map((issue) => (
            <BoardIssueCard
              key={issue.id}
              issue={issue}
              projectId={projectId}
              canEdit={canUpdateIssue(role, currentUserId, issue)}
              isUpdating={updatingIssueId === issue.id}
              isMoveDisabled={Boolean(updatingIssueId)}
              onMove={onMoveIssue}
            />
          ))
        )}
      </div>
    </section>
  )
}
