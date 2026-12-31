import { Search, X } from 'lucide-react'
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_SORT_OPTIONS,
  ISSUE_STATUS_OPTIONS,
} from '../../utils/issueUtils'

const SELECT_CLASSES =
  'w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-8 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

function FilterSelect({ id, label, value, onChange, options }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-slate-600">
        {label}
      </label>
      <select id={id} value={value} onChange={onChange} className={SELECT_CLASSES}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export default function IssueFilters({
  search,
  onSearchChange,
  status,
  onStatusChange,
  priority,
  onPriorityChange,
  assigneeId,
  onAssigneeChange,
  sort,
  onSortChange,
  assigneeOptions = [],
  resultCount,
  totalCount,
  isFiltering,
  onClearFilters,
}) {
  const assigneeFilterOptions = [
    { value: 'ALL', label: 'All assignees' },
    { value: 'UNASSIGNED', label: 'Unassigned' },
    ...assigneeOptions.map((assignee) => ({
      value: assignee.userId,
      label: assignee.name,
    })),
  ]

  return (
    <section
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      aria-label="Issue search and filters"
    >
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="w-full xl:max-w-sm">
          <label
            htmlFor="issue-search"
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Search issues
          </label>
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="issue-search"
              type="search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search by title, description, ID, or person…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:w-auto xl:min-w-[34rem]">
          <FilterSelect
            id="issue-status-filter"
            label="Status"
            value={status}
            onChange={(event) => onStatusChange(event.target.value)}
            options={[{ value: 'ALL', label: 'All statuses' }, ...ISSUE_STATUS_OPTIONS]}
          />
          <FilterSelect
            id="issue-priority-filter"
            label="Priority"
            value={priority}
            onChange={(event) => onPriorityChange(event.target.value)}
            options={[
              { value: 'ALL', label: 'All priorities' },
              ...ISSUE_PRIORITY_OPTIONS,
            ]}
          />
          <FilterSelect
            id="issue-assignee-filter"
            label="Assignee"
            value={assigneeId}
            onChange={(event) => onAssigneeChange(event.target.value)}
            options={assigneeFilterOptions}
          />
          <FilterSelect
            id="issue-sort"
            label="Sort by"
            value={sort}
            onChange={(event) => onSortChange(event.target.value)}
            options={ISSUE_SORT_OPTIONS}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-500" aria-live="polite">
          {isFiltering
            ? `${resultCount} of ${totalCount} issues match your filters`
            : `${totalCount} ${totalCount === 1 ? 'issue' : 'issues'}`}
        </p>
        {isFiltering && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X size={13} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>
    </section>
  )
}
