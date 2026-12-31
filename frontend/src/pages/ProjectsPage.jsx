import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, FolderKanban, Plus, Search, X } from 'lucide-react'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import EmptyState from '../components/common/EmptyState'
import PageHeader from '../components/common/PageHeader'
import ProjectCard from '../components/projects/ProjectCard'
import ProjectCardSkeleton from '../components/projects/ProjectCardSkeleton'
import ProjectFormModal from '../components/projects/ProjectFormModal'
import { useAuth } from '../context/AuthContext'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import {
  createProject,
  listProjectMembers,
  listProjects,
} from '../services/projectService'
import { getApiErrorMessage } from '../utils/apiError'
import { getProjectRole } from '../utils/projectPermissions'

const SKELETON_COUNT = 6

export default function ProjectsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [projects, setProjects] = useState([])
  const [projectMeta, setProjectMeta] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [flash, setFlash] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!location.state?.flash) return
    setFlash(location.state.flash)
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.state, location.pathname, navigate])

  useEffect(() => {
    let cancelled = false

    setLoading(true)
    setError('')
    setProjectMeta({})

    listProjects()
      .then((data) => {
        if (!cancelled) setProjects(data)
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            getApiErrorMessage(
              requestError,
              'Unable to load projects. Please try again.',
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
  }, [reloadKey])

  // The list endpoint returns ownerId only. Fetch memberships in the background
  // so cards can show accurate roles and member counts without blocking the list.
  useEffect(() => {
    if (loading || projects.length === 0) return

    let cancelled = false

    Promise.allSettled(
      projects.map(async (project) => {
        const members = await listProjectMembers(project.id)
        return [project.id, members]
      }),
    ).then((results) => {
      if (cancelled) return

      const nextMeta = {}

      for (const result of results) {
        if (result.status !== 'fulfilled') continue
        const [projectId, members] = result.value
        const project = projects.find((item) => item.id === projectId)
        if (!project) continue

        const hasOwner = members.some((member) => member.userId === project.ownerId)

        nextMeta[projectId] = {
          role:
            getProjectRole(project, members, user?.id) ||
            (project.ownerId === user?.id ? 'OWNER' : 'MEMBER'),
          memberCount: members.length + (hasOwner ? 0 : 1),
        }
      }

      setProjectMeta(nextMeta)
    })

    return () => {
      cancelled = true
    }
  }, [projects, loading, user?.id])

  const debouncedSearch = useDebouncedValue(search, 250)

  const filteredProjects = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    if (!query) return projects

    return projects.filter((project) => {
      const name = project.name?.toLowerCase() ?? ''
      const description = project.description?.toLowerCase() ?? ''
      return name.includes(query) || description.includes(query)
    })
  }, [projects, debouncedSearch])

  async function handleCreate(values) {
    const data = await createProject(values)
    setCreateOpen(false)
    setSearch('')
    setFlash(data?.message || 'Project created successfully.')
    setReloadKey((key) => key + 1)
  }

  const isSearching = debouncedSearch.trim().length > 0
  const showCount = !loading && !error

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="Create and manage the projects your team is working on."
        actions={
          <Button type="button" icon={Plus} onClick={() => setCreateOpen(true)}>
            New project
          </Button>
        }
      />

      {flash && (
        <Alert type="success" onDismiss={() => setFlash('')}>
          {flash}
        </Alert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <label htmlFor="project-search" className="sr-only">
            Search projects
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="project-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search projects..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-[3px] focus:ring-blue-100"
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

        {showCount && (
          <p className="text-xs text-slate-500">
            {isSearching
              ? `${filteredProjects.length} of ${projects.length} projects`
              : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}
          </p>
        )}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
              <AlertTriangle size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-red-800">Unable to load projects</h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="mt-3"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </Button>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          aria-busy="true"
          aria-label="Loading projects"
        >
          {Array.from({ length: SKELETON_COUNT }).map((_, index) => (
            <ProjectCardSkeleton key={index} />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project to start organizing issues and collaborating with your team."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              <Plus size={17} aria-hidden="true" />
              Create project
            </button>
          }
        />
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching projects"
          description={`No projects match “${search.trim()}”. Try a different search term.`}
          action={
            <button
              type="button"
              onClick={() => setSearch('')}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Clear search
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => {
            const meta = projectMeta[project.id]
            const role =
              meta?.role ?? (project.ownerId === user?.id ? 'OWNER' : 'MEMBER')

            return (
              <ProjectCard
                key={project.id}
                project={project}
                role={role}
                memberCount={meta?.memberCount}
              />
            )
          })}
        </div>
      )}

      {createOpen && (
        <ProjectFormModal
          mode="create"
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  )
}
