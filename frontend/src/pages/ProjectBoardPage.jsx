import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CircleDot,
  FolderKanban,
  GripVertical,
  LayoutGrid,
  List,
  Users,
} from 'lucide-react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import RoleBadge from '../components/common/RoleBadge'
import BoardColumn from '../components/board/BoardColumn'
import BoardFilters from '../components/board/BoardFilters'
import { BoardIssueCardPreview } from '../components/board/BoardIssueCard'
import { useAuth } from '../context/AuthContext'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { listIssues, updateIssue } from '../services/issueService'
import { getProject } from '../services/projectService'
import { getApiErrorMessage, getApiErrorStatus } from '../utils/apiError'
import {
  BOARD_STATUSES,
  applyIssueStatus,
  filterBoardIssues,
  groupIssuesByStatus,
  replaceIssue,
} from '../utils/boardUtils'
import {
  canUpdateIssue,
  getIssueAssigneeOptions,
  getIssueStatusMeta,
} from '../utils/issueUtils'
import {
  getProjectRole,
  normalizeProjectMembers,
} from '../utils/projectPermissions'

const DND_INSTRUCTIONS = {
  draggable:
    'To pick up an issue, press Space or Enter. Use the arrow keys to move between status columns, then press Space or Enter to drop. Press Escape to cancel.',
}

function activeIssueTitle(active) {
  return active?.data?.current?.issue?.title || 'issue'
}

function overColumnLabel(over) {
  const status = over?.data?.current?.status
  return status ? getIssueStatusMeta(status).label : null
}

const DND_ANNOUNCEMENTS = {
  onDragStart({ active }) {
    return `Picked up issue ${activeIssueTitle(active)}.`
  },
  onDragOver({ active, over }) {
    const label = overColumnLabel(over)
    return label
      ? `Issue ${activeIssueTitle(active)} is over the ${label} column.`
      : `Issue ${activeIssueTitle(active)} is not over a column.`
  },
  onDragEnd({ active, over }) {
    const label = overColumnLabel(over)
    return label
      ? `Issue ${activeIssueTitle(active)} dropped in the ${label} column.`
      : `Issue ${activeIssueTitle(active)} was not moved.`
  },
  onDragCancel({ active }) {
    return `Moving issue ${activeIssueTitle(active)} was cancelled.`
  },
}

export default function ProjectBoardPage() {
  const { id } = useParams()
  const { user } = useAuth()

  const [project, setProject] = useState(null)
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [flash, setFlash] = useState('')
  const [actionError, setActionError] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [assigneeFilter, setAssigneeFilter] = useState('ALL')

  const [activeIssue, setActiveIssue] = useState(null)
  const [updatingIssueId, setUpdatingIssueId] = useState(null)
  const updateLockRef = useRef(null)

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  )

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
          setError('Project not found or you do not have access to its board.')
        } else if (status === 403) {
          setError('You do not have permission to view this project board.')
        } else {
          setError(
            getApiErrorMessage(
              requestError,
              'Unable to load the project board. Please try again.',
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
      filterBoardIssues(issues, {
        search: debouncedSearch,
        status: statusFilter,
        priority: priorityFilter,
        assigneeId: assigneeFilter,
      }),
    [issues, debouncedSearch, statusFilter, priorityFilter, assigneeFilter],
  )

  const groupedIssues = useMemo(
    () => groupIssuesByStatus(filteredIssues),
    [filteredIssues],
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

  async function moveIssue(issue, nextStatus) {
    if (!issue || !nextStatus || nextStatus === issue.status) return
    if (updateLockRef.current) return

    if (!canUpdateIssue(role, user?.id, issue)) {
      setActionError('You do not have permission to update this issue.')
      return
    }

    const previousIssue = issue
    updateLockRef.current = issue.id
    setUpdatingIssueId(issue.id)
    setActionError('')
    setFlash('')

    setIssues((current) => applyIssueStatus(current, issue.id, nextStatus))

    try {
      const data = await updateIssue(issue.id, { status: nextStatus })

      if (data?.issue) {
        setIssues((current) => replaceIssue(current, data.issue))
      }

      const movedLabel = getIssueStatusMeta(nextStatus).label
      setFlash(
        statusFilter !== 'ALL' && nextStatus !== statusFilter
          ? `Moved "${issue.title}" to ${movedLabel}. It is hidden by the current status filter.`
          : `Moved "${issue.title}" to ${movedLabel}.`,
      )
    } catch (requestError) {
      setIssues((current) => replaceIssue(current, previousIssue))
      setActionError(
        getApiErrorMessage(
          requestError,
          'Unable to update the issue status. The card was restored to its previous column.',
        ),
      )
    } finally {
      updateLockRef.current = null
      setUpdatingIssueId(null)
    }
  }

  function handleDragStart({ active }) {
    setFlash('')
    setActionError('')
    setActiveIssue(active.data.current?.issue ?? null)
  }

  function handleDragCancel() {
    setActiveIssue(null)
  }

  function handleDragEnd({ active, over }) {
    const issue = active.data.current?.issue
    const nextStatus = over?.data.current?.status
    setActiveIssue(null)

    if (!issue || !nextStatus || issue.status === nextStatus) return
    void moveIssue(issue, nextStatus)
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading project board...</span>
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
        <div className="flex gap-4 overflow-hidden">
          {BOARD_STATUSES.map((status) => (
            <div
              key={status}
              className="h-64 w-[18rem] shrink-0 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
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
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Unable to open board
          </h2>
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

        <Link
          to={`/projects/${project.id}/issues`}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <List size={16} aria-hidden="true" />
          List view
        </Link>
      </div>

      {flash && (
        <Alert type="success" onDismiss={() => setFlash('')}>
          {flash}
        </Alert>
      )}

      {actionError && (
        <Alert type="error" onDismiss={() => setActionError('')}>
          {actionError}
        </Alert>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <LayoutGrid size={24} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {project.name} board
              </h2>
              <RoleBadge role={role} />
            </div>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              Drag cards between columns to update status and track work through
              the project workflow.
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
              <span className="inline-flex items-center gap-1.5">
                <LayoutGrid size={14} aria-hidden="true" />
                {BOARD_STATUSES.length} status columns
              </span>
            </div>
          </div>
        </div>
      </section>

      {issueCount === 0 && (
        <Alert type="info">
          No issues yet. Open the{' '}
          <Link
            to={`/projects/${project.id}/issues`}
            className="font-semibold underline underline-offset-2"
          >
            list view
          </Link>{' '}
          to create the first issue for this project.
        </Alert>
      )}

      {issueCount > 0 && (
        <BoardFilters
          search={search}
          onSearchChange={setSearch}
          status={statusFilter}
          onStatusChange={setStatusFilter}
          priority={priorityFilter}
          onPriorityChange={setPriorityFilter}
          assigneeId={assigneeFilter}
          onAssigneeChange={setAssigneeFilter}
          assigneeOptions={filterAssigneeOptions}
          resultCount={filteredIssues.length}
          totalCount={issueCount}
          isFiltering={isFiltering}
          onClearFilters={clearFilters}
        />
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 shadow-sm">
        <GripVertical
          size={16}
          className="mt-0.5 shrink-0 text-slate-400"
          aria-hidden="true"
        />
        <p id="board-drag-help">
          Drag a card by its handle, or use its{' '}
          <span className="font-medium text-slate-700">Move...</span> menu. Keyboard
          users can focus a handle, press Space or Enter, use the arrow keys, then
          press Space or Enter again. You can only move issues you have permission
          to edit.
        </p>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
        accessibility={{
          screenReaderInstructions: DND_INSTRUCTIONS,
          announcements: DND_ANNOUNCEMENTS,
        }}
      >
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          <div className="flex min-w-full snap-x snap-mandatory gap-4">
            {BOARD_STATUSES.map((status) => (
              <BoardColumn
                key={status}
                status={status}
                issues={groupedIssues[status] ?? []}
                projectId={project.id}
                role={role}
                currentUserId={user?.id}
                updatingIssueId={updatingIssueId}
                onMoveIssue={moveIssue}
                isFiltering={isFiltering}
              />
            ))}
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {activeIssue ? (
            <BoardIssueCardPreview issue={activeIssue} />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
