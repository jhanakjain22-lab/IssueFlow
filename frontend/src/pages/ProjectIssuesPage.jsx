import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CircleDot,
  FolderKanban,
  LayoutGrid,
  Plus,
  Search,
  Users,
} from 'lucide-react'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import EmptyState from '../components/common/EmptyState'
import RoleBadge from '../components/common/RoleBadge'
import IssueFilters from '../components/issues/IssueFilters'
import IssueFormModal from '../components/issues/IssueFormModal'
import IssueTable from '../components/issues/IssueTable'
import { useAuth } from '../context/AuthContext'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { createIssue, listIssues } from '../services/issueService'
import { getProject } from '../services/projectService'
import { getApiErrorMessage, getApiErrorStatus } from '../utils/apiError'
import {
  filterIssues,
  getIssueAssigneeOptions,
  sortIssues,
} from '../utils/issueUtils'
import {
  getProjectRole,
  normalizeProjectMembers,
} from '../utils/projectPermissions'

const SKELETON_ROWS = 5

export default function ProjectIssuesPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [project, setProject] = useState(null)
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [flash, setFlash] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [assigneeFilter, setAssigneeFilter] = useState('ALL')
  const [sortBy, setSortBy] = useState('newest')

  useEffect(() => {
    if (!location.state?.flash) return
    setFlash(location.state.flash)
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.state, location.pathname, navigate])

  useEffect(() => {
    let cancelled = false

    setLoading(true)
    setError('')
    setErrorStatus(null)

    Promise.all([getProject(id), listIssues(id)])
      .then(([projectData, issueData]) => {
        if (cancelled) return
        setProject(projectData)
        setIssues(issueData)
      })
      .catch((requestError) => {
        if (cancelled) return

        const status = getApiErrorStatus(requestError)
        setErrorStatus(status)

        if (status === 404) {
          setError('Project not found or you do not have access to its issues.')
        } else if (status === 403) {
          setError('You do not have permission to view issues in this project.')
        } else {
          setError(
            getApiErrorMessage(
              requestError,
              'Unable to load issues. Please try again.',
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, reloadKey])

  const members = useMemo(
    () => (project ? normalizeProjectMembers(project, user) : []),
    [project, user],
  )
  const role = project ? getProjectRole(project, project.members, user?.id) : null
  const canCreateIssue = Boolean(role)

  const assigneeOptions = useMemo(
    () =>
      project ? getIssueAssigneeOptions(project, project.members, user) : [],
    [project, user],
  )

  const filterAssigneeOptions = useMemo(() => {
    const options = [...assigneeOptions]
    const seen = new Set(options.map((option) => option.userId))

    for (const issue of issues) {
      const assignee = issue.assignee
      if (!assignee?.id || seen.has(assignee.id)) continue

      seen.add(assignee.id)
      options.push({
        userId: assignee.id,
        name: assignee.name?.trim() || assignee.email || 'Unnamed user',
        email: assignee.email || '',
        role: null,
        isMember: false,
      })
    }

    return options
  }, [assigneeOptions, issues])

  const debouncedSearch = useDebouncedValue(search, 250)

  const filteredIssues = useMemo(
    () =>
      sortIssues(
        filterIssues(issues, {
          search: debouncedSearch,
          status: statusFilter,
          priority: priorityFilter,
          assigneeId: assigneeFilter,
        }),
        sortBy,
      ),
    [issues, debouncedSearch, statusFilter, priorityFilter, assigneeFilter, sortBy],
  )

  const isFiltering =
    Boolean(debouncedSearch.trim()) ||
    statusFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    assigneeFilter !== 'ALL'

  const issueCount = issues.length
  const canRetry = errorStatus !== 404 && errorStatus !== 403

  function clearFilters() {
    setSearch('')
    setStatusFilter('ALL')
    setPriorityFilter('ALL')
    setAssigneeFilter('ALL')
  }

  async function handleCreate(values) {
    const data = await createIssue({ ...values, projectId: id })
    setCreateOpen(false)
    clearFilters()
    setFlash(data?.message || 'Issue created successfully.')
    setReloadKey((key) => key + 1)
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading issues...</span>
        <div className="flex items-center justify-between gap-3">
          <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
          <div className="h-10 w-28 animate-pulse rounded-lg bg-slate-200" />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 animate-pulse rounded-xl bg-slate-200" />
            <div className="flex-1 space-y-3">
              <div className="h-6 w-1/2 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        </div>
        <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-4 border-b border-slate-100 px-5 py-4 last:border-b-0"
            >
              <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
              <div className="ml-auto h-8 w-24 animate-pulse rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-blue-700"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to projects
        </Link>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Unable to open issues</h2>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {canRetry && (
              <Button type="button" onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </Button>
            )}
            <Button as={Link} to="/projects" variant="secondary">
              Back to projects
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (!project) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-blue-700"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to project
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button as={Link} to={`/projects/${project.id}/board`} variant="secondary" icon={LayoutGrid}>
            Board view
          </Button>

          {canCreateIssue && (
            <Button type="button" icon={Plus} onClick={() => setCreateOpen(true)}>
              New issue
            </Button>
          )}
        </div>
      </div>

      {flash && (
        <Alert type="success" onDismiss={() => setFlash('')}>
          {flash}
        </Alert>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FolderKanban size={24} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {project.name} issues
              </h2>
              <RoleBadge role={role} />
            </div>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              {project.description ||
                'Search, filter, and manage the issues tracked in this project.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CircleDot size={14} aria-hidden="true" />
                {issueCount} {issueCount === 1 ? 'issue' : 'issues'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users size={14} aria-hidden="true" />
                {members.length} {members.length === 1 ? 'member' : 'members'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {issueCount > 0 && (
        <IssueFilters
          search={search}
          onSearchChange={setSearch}
          status={statusFilter}
          onStatusChange={setStatusFilter}
          priority={priorityFilter}
          onPriorityChange={setPriorityFilter}
          assigneeId={assigneeFilter}
          onAssigneeChange={setAssigneeFilter}
          sort={sortBy}
          onSortChange={setSortBy}
          assigneeOptions={filterAssigneeOptions}
          resultCount={filteredIssues.length}
          totalCount={issueCount}
          isFiltering={isFiltering}
          onClearFilters={clearFilters}
        />
      )}

      {issueCount === 0 ? (
        canCreateIssue ? (
          <EmptyState
            icon={CircleDot}
            title="No issues yet"
            description="Create the first issue for this project to start tracking work and assignments."
            action={
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                <Plus size={17} aria-hidden="true" />
                Create issue
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={CircleDot}
            title="No issues yet"
            description="This project does not have any issues yet."
          />
        )
      ) : filteredIssues.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching issues"
          description="No issues match your current search and filters. Try adjusting them or clear the filters."
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <IssueTable
          issues={filteredIssues}
          projectId={project.id}
          projectName={project.name}
        />
      )}

      {createOpen && (
        <IssueFormModal
          mode="create"
          projectName={project.name}
          assignees={assigneeOptions}
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  )
}
