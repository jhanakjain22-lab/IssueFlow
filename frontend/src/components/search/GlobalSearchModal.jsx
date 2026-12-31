import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CircleDot,
  FolderKanban,
  Loader2,
  Search,
  X,
} from 'lucide-react'
import Modal from '../common/Modal'
import { listIssues } from '../../services/issueService'
import { listProjects } from '../../services/projectService'
import { getApiErrorMessage } from '../../utils/apiError'
import { formatDate } from '../../utils/formatters'
import { getIssueStatusMeta, getIssueKey } from '../../utils/issueUtils'
import { isCanceledRequest } from '../../utils/notificationUtils'
import {
  filterIssuesByTitle,
  filterProjectsByTitle,
  normalizeSearchTerm,
} from '../../utils/searchUtils'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'

const MAX_RESULTS_PER_GROUP = 8

function Highlight({ text, query }) {
  const source = text || ''
  const normalized = normalizeSearchTerm(source)
  const index = normalized.indexOf(query)
  if (!query || index === -1) return <>{source}</>

  const before = source.slice(0, index)
  const match = source.slice(index, index + query.length)
  const after = source.slice(index + query.length)

  return (
    <>
      {before}
      <mark className="rounded bg-amber-100 px-0.5 text-slate-900">{match}</mark>
      {after}
    </>
  )
}

export default function GlobalSearchModal({ onClose }) {
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query, 300)
  const normalizedQuery = normalizeSearchTerm(debouncedQuery)
  const isDebouncing = normalizeSearchTerm(query) !== normalizedQuery

  const [projects, setProjects] = useState([])
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [issueLoading, setIssueLoading] = useState(false)
  const [error, setError] = useState('')
  const [issueError, setIssueError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      setIssueError('')
      setIssues([])

      try {
        const projectData = await listProjects({ signal: controller.signal })
        if (cancelled) return

        const safeProjects = Array.isArray(projectData) ? projectData : []
        setProjects(safeProjects)
        setLoading(false)

        if (safeProjects.length === 0) return

        setIssueLoading(true)
        const results = await Promise.allSettled(
          safeProjects.map((project) =>
            listIssues(project.id, { signal: controller.signal }),
          ),
        )

        if (cancelled) return

        const loadedIssues = []
        let failures = 0

        for (let index = 0; index < results.length; index += 1) {
          const result = results[index]
          const project = safeProjects[index]
          if (result.status === 'fulfilled') {
            for (const issue of Array.isArray(result.value) ? result.value : []) {
              loadedIssues.push({
                ...issue,
                projectName: project?.name || 'Project',
              })
            }
          } else if (!isCanceledRequest(result.reason)) {
            failures += 1
          }
        }

        setIssues(loadedIssues)
        if (failures > 0) {
          setIssueError(
            `Some project issues could not be searched (${failures} project${
              failures === 1 ? '' : 's'
            }). Results may be incomplete.`,
          )
        }
      } catch (requestError) {
        if (cancelled || isCanceledRequest(requestError)) return
        setError(
          getApiErrorMessage(
            requestError,
            'Unable to load search data. Please try again.',
          ),
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
          setIssueLoading(false)
        }
      }
    }

    load()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [reloadKey])

  const projectMatches = useMemo(
    () => filterProjectsByTitle(projects, normalizedQuery),
    [projects, normalizedQuery],
  )
  const issueMatches = useMemo(
    () => filterIssuesByTitle(issues, normalizedQuery),
    [issues, normalizedQuery],
  )

  const projectResults = projectMatches.slice(0, MAX_RESULTS_PER_GROUP)
  const issueResults = issueMatches.slice(0, MAX_RESULTS_PER_GROUP)

  const hasQuery = normalizedQuery.length > 0
  const noResults =
    hasQuery &&
    !loading &&
    !issueLoading &&
    !error &&
    projectMatches.length === 0 &&
    issueMatches.length === 0

  const modal = (
    <Modal
      title="Search"
      description="Find projects and issues you have access to by title."
      onClose={onClose}
      size="lg"
      initialFocusRef={inputRef}
      footer={
        <p className="text-xs text-slate-500">
          Results include only projects and issues you are authorized to access.
        </p>
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="global-search-input" className="sr-only">
            Search projects and issues
          </label>
          <input
            ref={inputRef}
            id="global-search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects or issues by title..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-20 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            autoComplete="off"
            spellCheck={false}
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {(loading || issueLoading || isDebouncing) && (
              <Loader2
                size={16}
                className="animate-spin text-slate-400"
                aria-label="Loading search data"
              />
            )}
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                aria-label="Clear search"
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">Search unavailable</p>
                <p className="mt-1 text-red-700">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((key) => key + 1)}
                  className="mt-2 rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  Try again
                </button>
              </div>
            </div>
          </div>
        ) : !hasQuery ? (
          isDebouncing ? (
            <div className="px-3 py-10 text-center">
              <p className="text-sm text-slate-500">Searching…</p>
            </div>
          ) : (
            <div className="px-3 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">Search your workspace</p>
              <p className="mt-1 text-sm text-slate-500">
                Start typing a project or issue title to see categorized results.
              </p>
            </div>
          )
        ) : (
          <div className="space-y-4">
            {issueError && (
              <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <span>{issueError}</span>
                <button
                  type="button"
                  onClick={() => setReloadKey((key) => key + 1)}
                  className="shrink-0 font-semibold underline underline-offset-2 hover:text-amber-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  Retry
                </button>
              </div>
            )}

            <section aria-label="Project results">
              <div className="mb-2 flex items-center justify-between px-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Projects
                </h3>
                <span className="text-xs text-slate-400">
                  {loading ? '…' : projectMatches.length}
                </span>
              </div>
              {loading ? (
                <p className="px-2 py-2 text-sm text-slate-500">
                  Loading projects…
                </p>
              ) : projectResults.length > 0 ? (
                <ul className="space-y-1">
                  {projectResults.map((project) => (
                    <li key={project.id}>
                      <Link
                        to={`/projects/${project.id}`}
                        onClick={onClose}
                        className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                          <FolderKanban size={16} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-900">
                            <Highlight text={project.name} query={normalizedQuery} />
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {project.description || 'No description'} · Updated {formatDate(project.updatedAt)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2 py-2 text-sm text-slate-500">
                  No matching projects.
                </p>
              )}
              {projectMatches.length > projectResults.length && (
                <p className="px-2 pt-1 text-xs text-slate-400">
                  Showing first {projectResults.length} of {projectMatches.length}{' '}
                  projects. Refine your search to narrow the results.
                </p>
              )}
            </section>

            <section aria-label="Issue results">
              <div className="mb-2 flex items-center justify-between px-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Issues
                </h3>
                <span className="text-xs text-slate-400">
                  {loading || issueLoading ? 'Loading…' : issueMatches.length}
                </span>
              </div>
              {issueResults.length > 0 ? (
                <ul className="space-y-1">
                  {issueResults.map((issue) => {
                    const status = getIssueStatusMeta(issue.status)
                    return (
                      <li key={issue.id}>
                        <Link
                          to={`/projects/${issue.projectId}/issues/${issue.id}`}
                          onClick={onClose}
                          className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                            <CircleDot size={16} aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-sm font-medium text-slate-900">
                                <Highlight text={issue.title} query={normalizedQuery} />
                              </span>
                              <span className="shrink-0 text-[11px] text-slate-400">
                                {getIssueKey(issue.id)}
                              </span>
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              <span className="truncate">{issue.projectName}</span>
                              <span aria-hidden="true"></span>
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${status.dot}`}
                                  aria-hidden="true"
                                />
                                {status.label}
                              </span>
                            </span>
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              ) : loading || issueLoading ? (
                <p className="px-2 py-2 text-sm text-slate-500">Loading issues…</p>
              ) : (
                <p className="px-2 py-2 text-sm text-slate-500">
                  No matching issues.
                </p>
              )}
              {issueMatches.length > issueResults.length && (
                <p className="px-2 pt-1 text-xs text-slate-400">
                  Showing first {issueResults.length} of {issueMatches.length}{' '}
                  issues. Refine your search to narrow the results.
                </p>
              )}
            </section>

            {noResults && (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-800">No results found</p>
                <p className="mt-1 text-sm text-slate-500">
                  Try a different project or issue title.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )

  return createPortal(modal, document.body)
}
