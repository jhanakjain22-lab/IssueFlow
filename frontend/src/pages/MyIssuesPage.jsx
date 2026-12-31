import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CircleDot,
  FolderKanban,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import LoadingSkeleton from '../components/common/LoadingSkeleton'
import PageHeader from '../components/common/PageHeader'
import SelectInput from '../components/common/SelectInput'
import IssuePriorityBadge from '../components/issues/IssuePriorityBadge'
import IssueStatusBadge from '../components/issues/IssueStatusBadge'
import { useAuth } from '../context/AuthContext'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { listIssues } from '../services/issueService'
import { listProjects } from '../services/projectService'
import { getApiErrorMessage } from '../utils/apiError'
import { formatDate } from '../utils/formatters'
import {
  getIssueKey,
  ISSUE_STATUS_META,
  ISSUE_STATUS_OPTIONS,
} from '../utils/issueUtils'

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All assigned issues' },
  ...ISSUE_STATUS_OPTIONS,
]

function issuePath(projectId, issueId) {
  return `/projects/${projectId}/issues/${issueId}`
}

function MyIssuesSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <LoadingSkeleton className="h-3 w-20" />
        <LoadingSkeleton className="h-8 w-48" />
        <LoadingSkeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <LoadingSkeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <LoadingSkeleton className="h-[72px] rounded-xl" />
      <LoadingSkeleton className="h-72 rounded-xl" />
      <span className="sr-only">Loading your assigned issues...</span>
    </div>
  )
}

function SummaryCard({ label, value, tone = 'text-slate-900' }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tracking-tight ${tone}`}>{value}</p>
    </Card>
  )
}

function IssueRow({ issue, projectName }) {
  return (
    <tr className="hover:bg-slate-50/70">
      <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium text-slate-500">
        {getIssueKey(issue.id)}
      </td>
      <td className="max-w-[22rem] px-4 py-3.5">
        <Link
          to={issuePath(issue.projectId, issue.id)}
          className="group inline-flex min-w-0 flex-col"
        >
          <span className="truncate text-sm font-semibold text-slate-900 transition group-hover:text-blue-600">
            {issue.title}
          </span>
          {issue.description && (
            <span className="mt-0.5 truncate text-xs text-slate-500">
              {issue.description}
            </span>
          )}
        </Link>
      </td>
      <td className="max-w-[14rem] px-4 py-3.5">
        <Link
          to={`/projects/${issue.projectId}`}
          className="inline-flex min-w-0 items-center gap-1.5 text-sm text-slate-600 transition hover:text-blue-600"
          title={projectName}
        >
          <FolderKanban size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{projectName}</span>
        </Link>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        <IssueStatusBadge status={issue.status} />
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        <IssuePriorityBadge priority={issue.priority} />
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600">
        {formatDate(issue.updatedAt || issue.createdAt) || '—'}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-right">
        <Link
          to={issuePath(issue.projectId, issue.id)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium text-blue-600 transition hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`Open ${getIssueKey(issue.id)}: ${issue.title}`}
        >
          View
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </td>
    </tr>
  )
}

function IssueMobileCard({ issue, projectName }) {
  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{getIssueKey(issue.id)}</p>
          <Link
            to={issuePath(issue.projectId, issue.id)}
            className="mt-1 block text-sm font-semibold text-slate-900 hover:text-blue-600"
          >
            {issue.title}
          </Link>
        </div>
        <IssueStatusBadge status={issue.status} />
      </div>

      {issue.description && (
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
          {issue.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <IssuePriorityBadge priority={issue.priority} />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          <FolderKanban size={12} aria-hidden="true" />
          <span className="max-w-[12rem] truncate">{projectName}</span>
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>Updated {formatDate(issue.updatedAt || issue.createdAt) || '—'}</span>
        <Link
          to={issuePath(issue.projectId, issue.id)}
          className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
        >
          Open issue
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </li>
  )
}

export default function MyIssuesPage() {
  const { user } = useAuth()
  const [issues, setIssues] = useState([])
  const [projectNameById, setProjectNameById] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [partialError, setPartialError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)

  useEffect(() => {
    let active = true

    async function loadMyIssues() {
      setLoading(true)
      setError('')
      setPartialError('')

      try {
        const projects = await listProjects()
        if (!active) return

        const safeProjects = Array.isArray(projects) ? projects : []
        const nameMap = {}
        for (const project of safeProjects) {
          nameMap[project.id] = project.name || 'Untitled project'
        }
        setProjectNameById(nameMap)

        if (safeProjects.length === 0) {
          setIssues([])
          return
        }

        const results = await Promise.allSettled(
          safeProjects.map((project) => listIssues(project.id)),
        )
        if (!active) return

        const collected = []
        let failed = 0
        for (const result of results) {
          if (result.status === 'fulfilled') {
            collected.push(...(Array.isArray(result.value) ? result.value : []))
          } else {
            failed += 1
          }
        }

        // Dedupe by issue id defensively.
        const seen = new Set()
        const deduped = []
        for (const issue of collected) {
          if (!issue?.id || seen.has(issue.id)) continue
          seen.add(issue.id)
          deduped.push(issue)
        }

        setIssues(deduped)
        if (failed > 0) {
          setPartialError(
            `Some project issues could not be loaded (${failed} project${failed === 1 ? '' : 's'}). The list below may be incomplete.`,
          )
        }
      } catch (requestError) {
        if (!active) return
        setError(getApiErrorMessage(requestError, 'Unable to load your issues. Please try again.'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadMyIssues()
    return () => {
      active = false
    }
  }, [reloadKey])

  const userId = user?.id
  const assignedIssues = useMemo(() => {
    if (!userId) return []
    return issues.filter((issue) => issue.assigneeId === userId)
  }, [issues, userId])

  const filteredIssues = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    return assignedIssues
      .filter((issue) => (statusFilter === 'ALL' ? true : issue.status === statusFilter))
      .filter((issue) => {
        if (!query) return true
        const title = (issue.title || '').toLowerCase()
        const description = (issue.description || '').toLowerCase()
        return title.includes(query) || description.includes(query)
      })
      .sort((a, b) => {
        const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime()
        const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime()
        return bTime - aTime
      })
  }, [assignedIssues, statusFilter, debouncedSearch])

  const counts = useMemo(() => {
    const base = { total: assignedIssues.length, OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 }
    for (const issue of assignedIssues) {
      if (issue.status && base[issue.status] !== undefined) base[issue.status] += 1
    }
    return base
  }, [assignedIssues])

  const hasActiveFilters = statusFilter !== 'ALL' || Boolean(search.trim())
  const showSkeleton = loading && issues.length === 0 && !error

  function clearFilters() {
    setStatusFilter('ALL')
    setSearch('')
  }

  if (showSkeleton) {
    return <MyIssuesSkeleton />
  }

  return (
    <div className="space-y-6" aria-busy={loading || undefined}>
      <PageHeader
        eyebrow="My work"
        title="My issues"
        description="Issues assigned to you across projects you have access to."
        actions={
          <Button
            type="button"
            variant="secondary"
            icon={RefreshCw}
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <Alert type="error">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button type="button" variant="secondary" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {partialError && !error && (
        <Alert type="info">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{partialError}</span>
            <Button type="button" variant="secondary" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {!error && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Assigned to me" value={counts.total} />
            <SummaryCard label="Open" value={counts.OPEN} tone="text-blue-700" />
            <SummaryCard label="In progress" value={counts.IN_PROGRESS} tone="text-amber-700" />
            <SummaryCard label="Resolved / Closed" value={counts.RESOLVED + counts.CLOSED} tone="text-emerald-700" />
          </div>

          <Card className="p-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px_auto] lg:items-end">
              <div>
                <label htmlFor="my-issues-search" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Search assigned issues
                </label>
                <div className="relative">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="my-issues-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by title or description..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-[3px] focus:ring-blue-100"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      aria-label="Clear search"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <SelectInput
                label="Status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                options={STATUS_FILTER_OPTIONS}
              />

              <div className="flex items-end">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={clearFilters}
                  disabled={!hasActiveFilters}
                  className="w-full sm:w-auto"
                >
                  Clear filters
                </Button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                Showing <span className="font-semibold text-slate-700">{filteredIssues.length}</span> of{' '}
                <span className="font-semibold text-slate-700">{assignedIssues.length}</span> assigned issue
                {assignedIssues.length === 1 ? '' : 's'}
              </span>
              {statusFilter !== 'ALL' && ISSUE_STATUS_META[statusFilter] && (
                <span className="inline-flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${ISSUE_STATUS_META[statusFilter].dot}`} aria-hidden="true" />
                  {ISSUE_STATUS_META[statusFilter].label}
                </span>
              )}
            </div>
          </Card>

          {assignedIssues.length === 0 ? (
            <EmptyState
              icon={CircleDot}
              title="No issues assigned to you"
              description="Issues assigned to you across your projects will appear here. You can open a project to create or assign issues."
              action={
                <Button as={Link} to="/projects" variant="secondary" icon={FolderKanban}>
                  Go to projects
                </Button>
              }
            />
          ) : filteredIssues.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching issues"
              description="No assigned issues match your current search or status filter. Try clearing or adjusting your filters."
              action={
                <Button type="button" variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="hidden overflow-x-auto lg:block">
                <table className="min-w-[980px] w-full divide-y divide-slate-200">
                  <caption className="sr-only">Issues assigned to you across projects</caption>
                  <thead className="bg-slate-50">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Key
                      </th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Title
                      </th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Project
                      </th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Priority
                      </th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Updated
                      </th>
                      <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredIssues.map((issue) => (
                      <IssueRow
                        key={issue.id}
                        issue={issue}
                        projectName={projectNameById[issue.projectId] || 'Unknown project'}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-slate-100 lg:hidden">
                {filteredIssues.map((issue) => (
                  <IssueMobileCard
                    key={issue.id}
                    issue={issue}
                    projectName={projectNameById[issue.projectId] || 'Unknown project'}
                  />
                ))}
              </ul>

              <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-500">
                Tip: open an issue to update its status, priority, or details.
              </div>
            </div>
          )}
        </>
      )}

      {!loading && !error && assignedIssues.length > 0 && (
        <div className="flex items-start gap-2 text-xs text-slate-500">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
          <p>Showing issues assigned to your account across accessible projects. Project-specific issue management is unchanged.</p>
        </div>
      )}
    </div>
  )
}
