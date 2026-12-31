import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  FolderKanban,
  LayoutGrid,
  Pencil,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import ConfirmDialog from '../components/common/ConfirmDialog'
import RoleBadge from '../components/common/RoleBadge'
import AddMemberModal from '../components/projects/AddMemberModal'
import ProjectFormModal from '../components/projects/ProjectFormModal'
import ProjectMembersSection from '../components/projects/ProjectMembersSection'
import { useAuth } from '../context/AuthContext'
import {
  addProjectMember,
  deleteProject,
  getProject,
  listProjectMembers,
  removeProjectMember,
  updateProject,
  updateProjectMemberRole,
} from '../services/projectService'
import { getApiErrorMessage, getApiErrorStatus } from '../utils/apiError'
import { formatDate } from '../utils/formatters'
import {
  canChangeProjectMemberRole,
  canDeleteProject,
  canEditProject,
  canManageProjectMembers,
  getProjectRole,
  normalizeProjectMembers,
} from '../utils/projectPermissions'

export default function ProjectDetailsPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [flash, setFlash] = useState('')
  const [actionError, setActionError] = useState('')

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState('')
  const [updatingRoleId, setUpdatingRoleId] = useState(null)

  useEffect(() => {
    let cancelled = false

    setLoading(true)
    setError('')
    setErrorStatus(null)

    getProject(id)
      .then((data) => {
        if (!cancelled) setProject(data)
      })
      .catch((requestError) => {
        if (cancelled) return

        const status = getApiErrorStatus(requestError)
        setErrorStatus(status)

        if (status === 404) {
          setError('Project not found or you do not have access to it.')
        } else if (status === 403) {
          setError('You do not have permission to view this project.')
        } else {
          setError(
            getApiErrorMessage(
              requestError,
              'Unable to load this project. Please try again.',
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

  const role = project ? getProjectRole(project, project.members, user?.id) : null
  const members = project ? normalizeProjectMembers(project, user) : []
  const ownerMember = members.find((member) => member.userId === project?.ownerId)
  const ownerName =
    ownerMember?.user?.name?.trim() ||
    ownerMember?.user?.email ||
    (project?.ownerId === user?.id ? user?.name || user?.email : 'Project owner')

  const canEdit = canEditProject(role)
  const canDelete = canDeleteProject(role)
  const canManageMembers = canManageProjectMembers(role)
  const canChangeRoles = canChangeProjectMemberRole(role)
  const issueCount = project?.issues?.length ?? 0
  const canRetry = errorStatus !== 404 && errorStatus !== 403

  async function handleEdit(values) {
    const data = await updateProject(id, values)
    setProject((current) => (current ? { ...current, ...data.project } : current))
    setEditOpen(false)
    setActionError('')
    setFlash(data?.message || 'Project updated successfully.')
  }

  async function handleDelete() {
    setDeleting(true)
    setDeleteError('')

    try {
      await deleteProject(id)
      navigate('/projects', {
        replace: true,
        state: { flash: 'Project deleted successfully.' },
      })
    } catch (requestError) {
      setDeleteError(
        getApiErrorMessage(requestError, 'Unable to delete this project. Please try again.'),
      )
    } finally {
      setDeleting(false)
    }
  }

  async function refreshMembers() {
    try {
      const updatedMembers = await listProjectMembers(id)
      setProject((current) =>
        current ? { ...current, members: updatedMembers } : current,
      )
    } catch {
      // The mutation already succeeded; keep the locally updated member list.
    }
  }

  async function handleAddMember(email) {
    const data = await addProjectMember(id, email)

    if (data?.member) {
      setProject((current) =>
        current
          ? {
              ...current,
              members: (current.members ?? []).some(
                (member) => member.userId === data.member.userId,
              )
                ? current.members
                : [...(current.members ?? []), data.member],
            }
          : current,
      )
    }

    setAddMemberOpen(false)
    setActionError('')
    setFlash('Member added successfully.')
    await refreshMembers()
  }

  async function handleRemoveMember() {
    if (!memberToRemove) return

    setRemoving(true)
    setRemoveError('')

    try {
      await removeProjectMember(id, memberToRemove.userId)
      setProject((current) =>
        current
          ? {
              ...current,
              members: current.members.filter(
                (member) => member.userId !== memberToRemove.userId,
              ),
            }
          : current,
      )
      setMemberToRemove(null)
      setActionError('')
      setFlash('Member removed successfully.')
      await refreshMembers()
    } catch (requestError) {
      setRemoveError(
        getApiErrorMessage(requestError, 'Unable to remove this member. Please try again.'),
      )
    } finally {
      setRemoving(false)
    }
  }

  async function handleRoleChange(member, newRole) {
    setUpdatingRoleId(member.userId)
    setActionError('')

    try {
      const data = await updateProjectMemberRole(id, member.userId, newRole)
      setProject((current) =>
        current
          ? {
              ...current,
              members: current.members.map((item) =>
                item.userId === member.userId ? data.member : item,
              ),
            }
          : current,
      )
      setFlash(data?.message || 'Member role updated successfully.')
      await refreshMembers()
    } catch (requestError) {
      setActionError(
        getApiErrorMessage(
          requestError,
          'Unable to update this member role. Please try again.',
        ),
      )
    } finally {
      setUpdatingRoleId(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading project...</span>
        <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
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
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
          <div className="space-y-6">
            <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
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
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Unable to open project</h2>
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
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-blue-700"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to projects
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button as={Link} to={`/projects/${project.id}/board`} variant="secondary" icon={LayoutGrid}>
            Board
          </Button>

          <Button as={Link} to={`/projects/${project.id}/issues`} variant="secondary" icon={CircleDot}>
            View issues
          </Button>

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
              Edit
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

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FolderKanban size={24} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {project.name}
              </h2>
              <RoleBadge role={role} />
            </div>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              {project.description || 'No description provided.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} aria-hidden="true" />
                Created {formatDate(project.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users size={14} aria-hidden="true" />
                {members.length} {members.length === 1 ? 'member' : 'members'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CircleDot size={14} aria-hidden="true" />
                {issueCount} {issueCount === 1 ? 'issue' : 'issues'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <ProjectMembersSection
            members={members}
            role={role}
            currentUserId={user?.id}
            onAddMember={canManageMembers ? () => setAddMemberOpen(true) : undefined}
            onChangeRole={handleRoleChange}
            onRemoveMember={(member) => {
              setRemoveError('')
              setMemberToRemove(member)
            }}
            updatingUserId={updatingRoleId}
          />
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Project details</h3>
            <dl className="mt-3 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Owner</dt>
                <dd className="text-right font-medium text-slate-900">{ownerName}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Your role</dt>
                <dd>
                  <RoleBadge role={role} />
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Created</dt>
                <dd className="text-right font-medium text-slate-900">
                  {formatDate(project.createdAt)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-500">Updated</dt>
                <dd className="text-right font-medium text-slate-900">
                  {formatDate(project.updatedAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">Issues</h3>
              <CircleDot size={16} className="text-slate-400" aria-hidden="true" />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Search, filter, create, and update issues for this project.
            </p>
            <div className="mt-4 rounded-lg bg-slate-50 p-4">
              <p className="text-2xl font-semibold text-slate-900">{issueCount}</p>
              <p className="text-xs text-slate-500">
                {issueCount === 1 ? 'issue in this project' : 'issues in this project'}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link
                to={`/projects/${project.id}/issues`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 transition hover:text-blue-700"
              >
                Manage issues
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link
                to={`/projects/${project.id}/board`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 transition hover:text-blue-700"
              >
                Open board
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-blue-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Your permissions</h3>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
                View project details and members
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
                Collaborate on project issues
              </li>
              {canManageMembers && (
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  Add and remove members
                </li>
              )}
              {canChangeRoles && (
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  Change member roles
                </li>
              )}
              {canEdit && (
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  Edit project details
                </li>
              )}
              {canDelete && (
                <li className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  Delete the project
                </li>
              )}
            </ul>
          </section>
        </aside>
      </div>

      {editOpen && (
        <ProjectFormModal
          mode="edit"
          initialValues={{
            name: project.name,
            description: project.description || '',
          }}
          onClose={() => setEditOpen(false)}
          onSubmit={handleEdit}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete project?"
          message={`This will permanently delete "${project.name}" and all of its issues and comments. This action cannot be undone.`}
          confirmLabel="Delete project"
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

      {addMemberOpen && (
        <AddMemberModal
          onClose={() => setAddMemberOpen(false)}
          onSubmit={handleAddMember}
        />
      )}

      {memberToRemove && (
        <ConfirmDialog
          title="Remove member?"
          message={`Remove ${
            memberToRemove.user?.name || memberToRemove.user?.email || 'this member'
          } from "${project.name}"? They will lose access to this project and its issues.`}
          confirmLabel="Remove member"
          onCancel={() => {
            if (removing) return
            setMemberToRemove(null)
            setRemoveError('')
          }}
          onConfirm={handleRemoveMember}
          loading={removing}
          error={removeError}
        />
      )}
    </div>
  )
}
