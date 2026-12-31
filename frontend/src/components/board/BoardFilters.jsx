import { Search, X } from 'lucide-react'
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
} from '../../utils/issueUtils'

const controlClassName =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400'

export default function BoardFilters({
  search,
  onSearchChange,
  status,
  onStatusChange,
  priority,
  onPriorityChange,
  assigneeId,
  onAssigneeChange,
  assigneeOptions,
  resultCount,
  totalCount,
  isFiltering,
  onClearFilters,
}) {
  return (
    <section
      aria-label="Board filters"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
        <div className="min-w-0 flex-1">
          <label
            htmlFor="board-search"
            className="text-xs font-medium text-slate-600"
          >
            Search issues
          </label>
          <div className="relative mt-1.5">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="board-search"
              type="search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search by title, description, ID, or person…"
              className={`${controlClassName} pl-9 pr-9`}
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                aria-label="Clear issue search"
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:w-[34rem]">
          <div>
            <label
              htmlFor="board-status"
              className="text-xs font-medium text-slate-600"
            >
              Status
            </label>
            <select
              id="board-status"
              value={status}
              onChange={(event) => onStatusChange(event.target.value)}
              className={`${controlClassName} mt-1.5`}
            >
              <option value="ALL">All statuses</option>
              {ISSUE_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="board-priority"
              className="text-xs font-medium text-slate-600"
            >
              Priority
            </label>
            <select
              id="board-priority"
              value={priority}
              onChange={(event) => onPriorityChange(event.target.value)}
              className={`${controlClassName} mt-1.5`}
            >
              <option value="ALL">All priorities</option>
              {ISSUE_PRIORITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="board-assignee"
              className="text-xs font-medium text-slate-600"
            >
              Assignee
            </label>
            <select
              id="board-assignee"
              value={assigneeId}
              onChange={(event) => onAssigneeChange(event.target.value)}
              className={`${controlClassName} mt-1.5`}
            >
              <option value="ALL">All assignees</option>
              <option value="UNASSIGNED">Unassigned</option>
              {assigneeOptions.map((option) => (
                <option key={option.userId} value={option.userId}>
                  {option.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
        <p aria-live="polite">
          <span className="font-semibold text-slate-700">{resultCount}</span> of{' '}
          {totalCount} {totalCount === 1 ? 'issue' : 'issues'} shown
        </p>

        {isFiltering && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 font-medium text-blue-600 transition hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X size={13} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>
    </section>
  )
}
