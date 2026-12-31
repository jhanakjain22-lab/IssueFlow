import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CircleDot,
  Clock3,
  FolderKanban,
  Loader2,
  Pencil,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react'
import Alert from '../components/common/Alert'
import Avatar from '../components/common/Avatar'
import Button from '../components/common/Button'
import ConfirmDialog from '../components/common/ConfirmDialog'
import RoleBadge from '../components/common/RoleBadge'
import SelectInput from '../components/common/SelectInput'
import IssueComments from '../components/issues/IssueComments'
import IssueFormModal from '../components/issues/IssueFormModal'
import IssuePriorityBadge from '../components/issues/IssuePriorityBadge'
import IssueStatusBadge from '../components/issues/IssueStatusBadge'
import { useAuth } from '../context/AuthContext'
import { deleteIssue, getIssue, updateIssue } from '../services/issueService'
import { getProject } from '../services/projectService'
import { getApiErrorMessage, getApiErrorStatus } from '../utils/apiError'
import { formatDateTime } from '../utils/formatters'
import {
  canDeleteIssue,
  canUpdateIssue,
  getIssueAssigneeOptions,
  getIssueKey,
  getPersonName,
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
} from '../utils/issueUtils'
import {
  getProjectRole,
  normalizeProjectMembers,
  PROJECT_ROLE_LABELS,
} from '../utils/projectPermissions'

export default function IssueDetailsPage() {
  const { id, issueId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [issue, setIssue] = useState(null)
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [flash, setFlash] = useState('')
  const [actionError, setActionError] = useState('')
  const [updatingField, setUpdatingField] = useState(null)

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    let cancelled = false

    setLoading(true)
    setError('')
    setErrorStatus(null)
    setIssue(null)
    setProject(null)

    Promise.all([getIssue(issueId), getProject(id)])
      .then(([issueData, projectData]) => {
        if (cancelled) return

        if (!issueData || !projectData) {
          setError('Issue not found or you do not have access to it.')
          setErrorStatus(404)
          return
        }

        if (issueData.projectId !== projectData.id) {
          setError('This issue does not belong to the selected project.')
          setErrorStatus(404)
          return
        }

        setIssue(issueData)
        setProject(projectData)
      })
      .catch((requestError) => {
        if (cancelled) return

        const status = getApiErrorStatus(requestError)
        setErrorStatus(status)

        if (status === 404) {
          setError('Issue not found or you do not have access to it.')
        } else if (status === 403) {
          setError('You do not have permission to view this issue.')
        } else {
          setError(
            getApiErrorMessage(
              requestError,
              'Unable to load this issue. Please try again.',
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
  }, [issueId, id, reloadKey])

  const members = useMemo(
    () => (project ? normalizeProjectMembers(project, user) : []),
    [project, user],
  )
  const role = project ? getProjectRole(project, project.members, user?.id) : null

  const assignees = useMemo(
    () =>
      project
        ? getIssueAssigneeOptions(
            project,
            project.members,
            user,
            issue?.assignee ? [issue.assignee] : [],
          )
        : [],
    [project, user, issue?.assignee],
  )

  const assigneeSelectOptions = assignees.map((assignee) => ({
    value: assignee.userId,
    label: `${assignee.name}${assignee.isMember === false ? ' (not a project member)' : ''}`,
    disabled: assignee.isMember === false,
  }))

  const canEdit = issue ? canUpdateIssue(role, user?.id, issue) : false
  const canDelete = canDeleteIssue(role)
  const canRetry = errorStatus !== 404 && errorStatus !== 403

  async function handleQuickUpdate(field, rawValue) {
    if (!issue || !canEdit || updatingField) return

    const nextValue = field === 'assigneeId' ? rawValue || null : rawValue
    if ((issue[field] ?? null) === nextValue) return

    const previousIssue = issue
    setActionError('')
    setFlash('')
    setUpdatingField(field)

    if (field === 'assigneeId') {
      const selected = assignees.find((assignee) => assignee.userId === nextValue) || null
      setIssue((current) =>
        current
          ? {
              ...current,
              assigneeId: nextValue,
              assignee: selected
                ? {
                    id: selected.userId,
                    name: selected.name,
                    email: selected.email,
                  }
                : null,
            }
          : current,
      )
    } else {
      setIssue((current) =>
        current ? { ...current, [field]: nextValue } : current,
      )
    }

    try {
      const data = await updateIssue(issue.id, { [field]: nextValue })
      setIssue((current) => (current ? { ...current, ...data.issue } : current))
      setFlash(data?.message || 'Issue updated successfully.')
    } catch (requestError) {
      setIssue(previousIssue)
      setActionError(
        getApiErrorMessage(
          requestError,
          'Unable to update this issue. Please try again.',
        ),
      )
    } finally {
      setUpdatingField(null)
    }
  }

  async function handleEdit(values) {
    if (!issue) return

    const data = await updateIssue(issue.id, values)
    const updatedAssigneeId = data.issue?.assigneeId ?? null
    const selected =
      assignees.find((assignee) => assignee.userId === updatedAssigneeId) || null

    setIssue((current) =>
      current
        ? {
            ...current,
            ...data.issue,
            assignee: selected
              ? {
                  id: selected.userId,
                  name: selected.name,
                  email: selected.email,
                }
              : null,
          }
        : current,
    )
    setEditOpen(false)
    setActionError('')
    setFlash(data?.message || 'Issue updated successfully.')
  }

  async function handleDelete() {
    if (!issue) return

    setDeleting(true)
    setDeleteError('')

    try {
      await deleteIssue(issue.id)
      navigate(`/projects/${id}/issues`, {
        replace: true,
        state: { flash: 'Issue deleted successfully.' },
      })
    } catch (requestError) {
      setDeleteError(
        getApiErrorMessage(
          requestError,
          'Unable to delete this issue. Please try again.',
        ),
      )
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading issue...</span>
        <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="space-y-3">
            <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
            <div className="h-7 w-2/3 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <div className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
          <div className="space-y-6">
            <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl">
        <Link
          to={`/projects/${id}/issues`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-blue-700"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to issues
        </Link>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Unable to open issue</h2>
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

  if (!issue || !project) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            to={`/projects/${project.id}/issues`}
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition hover:text-blue-700"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to issues
          </Link>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <Link
            to={`/projects/${project.id}`}
            className="font-medium text-slate-500 transition hover:text-blue-700"
          >
            {project.name}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <Button
              type="button"
              variant="secondary"
              icon={Pencil}
              onClick={() => {
                setActionError('')
                setEditOpen(true)
              }}
            >
              Edit issue
            </Button>
          )}

          {canDelete && (
            <Button
              type="button"
              variant="danger"
              icon={Trash2}
              onClick={() => {
                setDeleteError('')
                setDeleteOpen(true)
              }}
            >
              Delete
            </Button>
          )}
        </div>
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

      {!canEdit && (
        <Alert type="info">
          Your project role is {PROJECT_ROLE_LABELS[role] || 'viewer'}. Only project
          owners, admins, and this issue&apos;s creator or assignee can update it.
        </Alert>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-medium text-slate-500"
                title={issue.id}
              >
                {getIssueKey(issue.id)}
              </span>
              <RoleBadge role={role} />
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <FolderKanban size={14} aria-hidden="true" />
                {project.name}
              </span>
            </div>
            <h2 className="mt-2 break-words text-2xl font-semibold tracking-tight text-slate-900">
              {issue.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <IssueStatusBadge status={issue.status} />
            <IssuePriorityBadge priority={issue.priority} />
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <CircleDot size={17} className="text-blue-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Description</h3>
            </div>
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
              {issue.description}
            </p>
          </section>

          <IssueComments
            issueId={issue.id}
            initialCommentCount={issue.comments?.length ?? 0}
            currentUser={user}
          />
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Issue details</h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <FolderKanban size={14} aria-hidden="true" />
                  Project
                </dt>
                <dd className="min-w-0 text-right">
                  <Link
                    to={`/projects/${project.id}`}
                    className="font-medium text-blue-700 transition hover:text-blue-800"
                  >
                    {project.name}
                  </Link>
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Issue ID</dt>
                <dd className="min-w-0 break-all text-right font-mono text-xs text-slate-600">
                  {issue.id}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <User size={14} aria-hidden="true" />
                  Assignee
                </dt>
                <dd className="min-w-0 text-right">
                  {issue.assignee ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="truncate font-medium text-slate-900">
                        {getPersonName(issue.assignee)}
                      </span>
                      <Avatar
                        name={issue.assignee.name}
                        email={issue.assignee.email}
                        size="sm"
                      />
                    </span>
                  ) : (
                    <span className="text-slate-400">Unassigned</span>
                  )}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Creator</dt>
                <dd className="min-w-0 text-right">
                  {issue.creator ? (
                    <div className="flex items-center justify-end gap-2">
                      <span className="truncate font-medium text-slate-900">
                        {getPersonName(issue.creator, 'Unknown')}
                      </span>
                      <Avatar
                        name={issue.creator.name}
                        email={issue.creator.email}
                        size="sm"
                      />
                    </div>
                  ) : (
                    <span className="text-slate-400">Unknown</span>
                  )}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <CalendarDays size={14} aria-hidden="true" />
                  Created
                </dt>
                <dd className="text-right font-medium text-slate-900">
                  <time dateTime={issue.createdAt}>{formatDateTime(issue.createdAt)}</time>
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <Clock3 size={14} aria-hidden="true" />
                  Updated
                </dt>
                <dd className="text-right font-medium text-slate-900">
                  <time dateTime={issue.updatedAt}>{formatDateTime(issue.updatedAt)}</time>
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck size={17} className="text-blue-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Workflow</h3>
            </div>

            {canEdit ? (
              <div className="mt-4 space-y-4">
                <SelectInput
                  label="Status"
                  value={issue.status}
                  onChange={(event) => handleQuickUpdate('status', event.target.value)}
                  options={ISSUE_STATUS_OPTIONS}
                  disabled={updatingField !== null}
                />
                <SelectInput
                  label="Priority"
                  value={issue.priority}
                  onChange={(event) => handleQuickUpdate('priority', event.target.value)}
                  options={ISSUE_PRIORITY_OPTIONS}
                  disabled={updatingField !== null}
                />
                <SelectInput
                  label="Assignee"
                  value={issue.assigneeId ?? ''}
                  onChange={(event) =>
                    handleQuickUpdate('assigneeId', event.target.value)
                  }
                  options={assigneeSelectOptions}
                  placeholder="Unassigned"
                  disabled={updatingField !== null}
                  hint="Only the project owner and project members can be assigned."
                />

                <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span>Changes are saved immediately.</span>
                  {updatingField && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-blue-700">
                      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      Saving...
                    </span>
                  )}
                </div>

                {!canDelete && (
                  <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                    Only project owners and admins can delete issues.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-slate-600">
                <p>
                  You can view this issue, but your project role does not allow updating
                  its workflow.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <IssueStatusBadge status={issue.status} />
                  <IssuePriorityBadge priority={issue.priority} />
                </div>
                <p>
                  Assignee:{' '}
                  <span className="font-medium text-slate-900">
                    {getPersonName(issue.assignee)}
                  </span>
                </p>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Your access</h3>
            <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
              <RoleBadge role={role} />
              <span>
                {canEdit ? 'Can update this issue' : 'View only'}
                {canDelete ? ' and delete it' : ''}
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Permissions are enforced by the backend on every request.
            </p>
          </section>
        </aside>
      </div>

      {editOpen && (
        <IssueFormModal
          mode="edit"
          projectName={project.name}
          assignees={assignees}
          initialValues={{
            title: issue.title,
            description: issue.description,
            priority: issue.priority,
            assigneeId: issue.assigneeId ?? '',
          }}
          onClose={() => setEditOpen(false)}
          onSubmit={handleEdit}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete issue?"
          message={`This will permanently delete "${issue.title}" and its comments. This action cannot be undone.`}
          confirmLabel="Delete issue"
          onCancel={() => {
            if (deleting) return
            setDeleteOpen(false)
            setDeleteError('')
          }}
          onConfirm={handleDelete}
          loading={deleting}
          error={deleteError}
        />
      )}
    </div>
  )
}
