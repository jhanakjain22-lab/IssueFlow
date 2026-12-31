import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Bell,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FolderKanban,
  Layers3,
  RefreshCw,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import Alert from '../components/common/Alert'
import Badge from '../components/common/Badge'
import Button from '../components/common/Button'
import Card, { CardHeader } from '../components/common/Card'
import EmptyState from '../components/common/EmptyState'
import LoadingSkeleton from '../components/common/LoadingSkeleton'
import SelectInput from '../components/common/SelectInput'
import StatCard from '../components/common/StatCard'
import { useAuth } from '../context/AuthContext'
import { listIssues } from '../services/issueService'
import { listNotifications } from '../services/notificationService'
import { listProjects } from '../services/projectService'
import { getApiErrorMessage } from '../utils/apiError'
import { formatDate, formatDateTime } from '../utils/formatters'
import {
  buildPriorityChartData,
  buildProjectDistribution,
  buildProjectProgress,
  buildStatusChartData,
  DATE_RANGE_OPTIONS,
  dedupeIssuesById,
  filterIssues,
  filterNotifications,
  getRecentIssues,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../utils/dashboardUtils'
import { getIssueKey } from '../utils/issueUtils'
import {
  getNotificationIssuePath,
  getNotificationProjectPath,
} from '../utils/notificationUtils'

const EMPTY_STATS = {
  totalProjects: 0,
  totalIssues: 0,
  openIssues: 0,
  inProgressIssues: 0,
  resolvedIssues: 0,
  closedIssues: 0,
}

const STATUS_TONES = {
  OPEN: 'blue',
  IN_PROGRESS: 'amber',
  RESOLVED: 'emerald',
  CLOSED: 'slate',
}
const PRIORITY_TONES = {
  URGENT: 'red',
  HIGH: 'amber',
  MEDIUM: 'blue',
  LOW: 'slate',
}

const TOOLTIP_STYLE = {
  borderRadius: 10,
  border: '1px solid #e2e8f0',
  boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
  fontSize: 12,
}

function ChartCard({ title, description, children, summary }) {
  return (
    <Card>
      <div className="px-5 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
      </div>
      <div className="p-5 pt-3">{children}</div>
      {summary && <p className="sr-only">{summary}</p>}
    </Card>
  )
}

function ChartEmpty({ message }) {
  return (
    <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
      {message}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">Loading dashboard analytics...</span>
      <Card className="p-6">
        <LoadingSkeleton className="h-3 w-28" />
        <LoadingSkeleton className="mt-3 h-7 w-56" />
        <LoadingSkeleton className="mt-3 h-4 w-full max-w-xl" />
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map((item) => <LoadingSkeleton key={item} className="h-10" />)}
        </div>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => <LoadingSkeleton key={item} className="h-32 rounded-xl" />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        {[0, 1, 2, 3].map((item) => <LoadingSkeleton key={item} className="h-80 rounded-xl" />)}
      </div>
    </div>
  )
}

function notificationTypeLabel(type) {
  const labels = {
    ISSUE_ASSIGNED: 'Assignment',
    STATUS_CHANGED: 'Status change',
    COMMENT_ADDED: 'Comment',
    ISSUE_CREATED: 'Issue created',
  }
  return labels[type] || 'Notification'
}

export default function DashboardPage() {
  const { user } = useAuth()
  const firstName = user?.name?.trim()?.split(/\s+/)[0]

  const [projects, setProjects] = useState([])
  const [issues, setIssues] = useState([])
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [partialError, setPartialError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [projectFilter, setProjectFilter] = useState('all')
  const [dateRange, setDateRange] = useState('all')

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setLoading(true)
      setError('')
      setPartialError('')

      try {
        const [projectData, notificationData] = await Promise.all([
          listProjects(),
          listNotifications().catch(() => null),
        ])
        if (!active) return

        const safeProjects = Array.isArray(projectData) ? projectData : []
        setProjects(safeProjects)

        if (notificationData?.notifications) {
          setNotifications(notificationData.notifications)
        } else {
          setNotifications([])
          if (notificationData === null) {
            setPartialError('Some dashboard data could not be loaded. Issue analytics are shown, but recent notifications are unavailable right now.')
          }
        }

        if (safeProjects.length === 0) {
          setIssues([])
          return
        }

        const issueResults = await Promise.allSettled(
          safeProjects.map((project) => listIssues(project.id)),
        )
        if (!active) return

        const loadedIssues = []
        let issueFailures = 0
        for (const result of issueResults) {
          if (result.status === 'fulfilled') {
            loadedIssues.push(...(Array.isArray(result.value) ? result.value : []))
          } else {
            issueFailures += 1
          }
        }

        setIssues(dedupeIssuesById(loadedIssues))
        if (issueFailures > 0) {
          setPartialError((current) => current || `Some project issue data could not be loaded (${issueFailures} project${issueFailures === 1 ? '' : 's'}). Totals and charts reflect the data that was loaded.`)
        }
      } catch (requestError) {
        if (!active) return
        setError(getApiErrorMessage(requestError, 'Unable to load dashboard analytics. Please try again.'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()
    return () => { active = false }
  }, [reloadKey])

  const projectOptions = useMemo(
    () => [
      { value: 'all', label: 'All projects' },
      ...projects.map((project) => ({ value: project.id, label: project.name || 'Untitled project' })),
    ],
    [projects],
  )

  useEffect(() => {
    if (projectFilter !== 'all' && !projects.some((project) => project.id === projectFilter)) {
      setProjectFilter('all')
    }
  }, [projectFilter, projects])

  const visibleProjects = useMemo(
    () => (projectFilter === 'all' ? projects : projects.filter((p) => p.id === projectFilter)),
    [projectFilter, projects],
  )
  const filteredIssues = useMemo(
    () => filterIssues(issues, { projectId: projectFilter, dateRange }),
    [issues, projectFilter, dateRange],
  )
  const filteredNotifications = useMemo(
    () => filterNotifications(notifications, { projectId: projectFilter, dateRange }).slice(0, 6),
    [notifications, projectFilter, dateRange],
  )

  const stats = useMemo(() => {
    const totals = { ...EMPTY_STATS }
    totals.totalProjects = visibleProjects.length
    totals.totalIssues = filteredIssues.length
    for (const issue of filteredIssues) {
      if (issue.status === 'OPEN') totals.openIssues += 1
      if (issue.status === 'IN_PROGRESS') totals.inProgressIssues += 1
      if (issue.status === 'RESOLVED') totals.resolvedIssues += 1
      if (issue.status === 'CLOSED') totals.closedIssues += 1
    }
    return totals
  }, [filteredIssues, visibleProjects])

  const statusChartData = useMemo(() => buildStatusChartData(filteredIssues), [filteredIssues])
  const priorityChartData = useMemo(() => buildPriorityChartData(filteredIssues), [filteredIssues])
  const projectDistribution = useMemo(() => buildProjectDistribution(visibleProjects, filteredIssues), [visibleProjects, filteredIssues])
  const projectProgress = useMemo(() => buildProjectProgress(visibleProjects, filteredIssues).slice(0, 6), [visibleProjects, filteredIssues])
  const recentIssues = useMemo(() => getRecentIssues(filteredIssues, 6), [filteredIssues])

  const projectNameById = useMemo(() => {
    const map = new Map()
    for (const project of projects) map.set(project.id, project.name)
    return map
  }, [projects])

  const handleRefresh = useCallback(() => setReloadKey((key) => key + 1), [])

  const hasIssueData = filteredIssues.length > 0
  const hasProjects = visibleProjects.length > 0
  const statusSummary = statusChartData.map((item) => `${item.name}: ${item.value}`).join(', ')
  const prioritySummary = priorityChartData.map((item) => `${item.name}: ${item.value}`).join(', ')

  if (loading) return <DashboardSkeleton />

  if (error) {
    return (
      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h2>
          <p className="mt-2 text-sm text-slate-600">Real analytics from the projects and issues you can access.</p>
        </Card>
        <Alert type="error">
          <p className="font-medium">Could not load dashboard analytics</p>
          <p className="mt-1">{error}</p>
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={handleRefresh} className="mt-3">
            Try again
          </Button>
        </Alert>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 bg-white p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Workspace overview</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                Welcome back{firstName ? `, ${firstName}` : ''}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Analytics below are calculated from projects and issues you are authorized to access.
                Recent activity uses your real notifications.
              </p>
            </div>
            <Button variant="secondary" icon={RefreshCw} onClick={handleRefresh} className="self-start">
              Refresh
            </Button>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:max-w-3xl">
            <SelectInput
              label="Project"
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              options={projectOptions}
            />
            <SelectInput
              label="Issue created date"
              value={dateRange}
              onChange={(event) => setDateRange(event.target.value)}
              options={DATE_RANGE_OPTIONS}
            />
          </div>
        </div>
      </Card>

      {partialError && <Alert type="error">{partialError}</Alert>}

      {!hasProjects ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create or join a project to see issue analytics, charts, and recent activity here."
          action={
            <Button as={Link} to="/projects" icon={ArrowRight}>Go to projects</Button>
          }
        />
      ) : (
        <>
          <section aria-label="Summary statistics">
            <div className="mb-3">
              <h3 className="text-sm font-semibold text-slate-900">Summary</h3>
              <p className="mt-1 text-xs text-slate-500">Counts reflect the selected project and created-date filter.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard label="Total Projects" value={String(stats.totalProjects)} note={projectFilter === 'all' ? 'Accessible projects' : 'Selected project'} icon={FolderKanban} tone="blue" />
              <StatCard label="Total Issues" value={String(stats.totalIssues)} note="Issues in selected scope" icon={Layers3} tone="slate" />
              <StatCard label="Open Issues" value={String(stats.openIssues)} note="Status: Open" icon={CircleAlert} tone="amber" />
              <StatCard label="In Progress" value={String(stats.inProgressIssues)} note="Status: In progress" icon={Clock3} tone="blue" />
              <StatCard label="Resolved" value={String(stats.resolvedIssues)} note="Status: Resolved" icon={CheckCircle2} tone="emerald" />
              <StatCard label="Closed" value={String(stats.closedIssues)} note="Status: Closed" icon={BarChart3} tone="slate" />
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard title="Issues by status" description="Current issue counts grouped by workflow status." summary={`Issues by status. ${statusSummary}.`}>
              {hasIssueData ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} />
                      <Bar dataKey="value" name="Issues" radius={[6, 6, 0, 0]}>
                        {statusChartData.map((entry) => <Cell key={entry.status} fill={entry.fill} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty message="No issues match the selected filters." />}
            </ChartCard>

            <ChartCard title="Issues by priority" description="Current issue counts grouped by priority." summary={`Issues by priority. ${prioritySummary}.`}>
              {hasIssueData ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={priorityChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} />
                      <Bar dataKey="value" name="Issues" radius={[6, 6, 0, 0]}>
                        {priorityChartData.map((entry) => <Cell key={entry.priority} fill={entry.fill} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty message="No issues match the selected filters." />}
            </ChartCard>

            <ChartCard title="Project-wise issue distribution" description="Number of matching issues in each accessible project.">
              {hasProjects ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={projectDistribution} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} />
                      <Bar dataKey="total" name="Issues" fill="#2563eb" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty message="No projects available." />}
            </ChartCard>

            <ChartCard title="Project progress overview" description="Completed issues are Resolved or Closed. Based on the selected filters.">
              {projectProgress.length > 0 ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={projectProgress} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} />
                      <Bar dataKey="done" name="Completed" stackId="progress" fill="#059669" />
                      <Bar dataKey="remaining" name="Remaining" stackId="progress" fill="#cbd5e1" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty message="No projects available." />}
            </ChartCard>
          </div>

          <div className="grid gap-6 xl:grid-cols-5">
            <Card className="xl:col-span-3">
              <CardHeader
                title="Recently created issues"
                description="Real issue records, sorted by creation time."
                action={<Link to="/projects" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700">All projects <ArrowRight size={13} aria-hidden="true" /></Link>}
              />
              {recentIssues.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {recentIssues.map((issue) => (
                    <li key={issue.id} className="px-5 py-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/projects/${issue.projectId}/issues/${issue.id}`} className="text-sm font-semibold text-slate-900 transition hover:text-blue-700">
                              {issue.title}
                            </Link>
                            <span className="text-xs text-slate-400">{getIssueKey(issue.id)}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {projectNameById.get(issue.projectId) || 'Project'} · Created {formatDateTime(issue.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Badge tone={STATUS_TONES[issue.status] || 'slate'}>{STATUS_LABELS[issue.status] || issue.status}</Badge>
                          <Badge tone={PRIORITY_TONES[issue.priority] || 'slate'}>{PRIORITY_LABELS[issue.priority] || issue.priority}</Badge>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-10 text-center text-sm text-slate-500">No issues found for the selected filters.</p>
              )}
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader
                title="Recent activity"
                description="From your notification feed. Not a full audit log."
                action={<Link to="/notifications" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700">View all <ArrowRight size={13} aria-hidden="true" /></Link>}
              />
              {filteredNotifications.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {filteredNotifications.map((notification) => {
                    const projectName = projectNameById.get(notification.projectId)
                    const issuePath = getNotificationIssuePath(notification)
                    const projectPath = getNotificationProjectPath(notification)
                    return (
                      <li key={notification.id} className="flex gap-3 px-5 py-4">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <Bell size={15} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-6 text-slate-800">{notification.message}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                            <span className="font-medium text-slate-600">{notificationTypeLabel(notification.type)}</span>
                            {projectName && projectPath && (
                              <><span aria-hidden="true">·</span><Link to={projectPath} className="hover:text-blue-700">{projectName}</Link></>
                            )}
                            {notification.issueId && issuePath && (
                              <><span aria-hidden="true">·</span><Link to={issuePath} className="hover:text-blue-700">{getIssueKey(notification.issueId)}</Link></>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 text-xs text-slate-400">{formatDate(notification.createdAt)}</span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="px-5 py-10 text-center text-sm text-slate-500">No recent notifications for the selected filters.</p>
              )}
            </Card>
          </div>

          <Card>
            <CardHeader title="Project overview" description="Real project records and issue counts from the selected scope." />
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3 font-semibold">Project</th>
                    <th className="px-3 py-3 font-semibold">Total</th>
                    <th className="px-3 py-3 font-semibold">Open</th>
                    <th className="px-3 py-3 font-semibold">In progress</th>
                    <th className="px-3 py-3 font-semibold">Done</th>
                    <th className="px-3 py-3 font-semibold">Completion</th>
                    <th className="px-5 py-3 font-semibold">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projectProgress.map((project) => {
                    const sourceProject = projects.find((item) => item.id === project.projectId)
                    return (
                      <tr key={project.projectId} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <Link to={`/projects/${project.projectId}`} className="font-semibold text-slate-900 hover:text-blue-700">{project.name}</Link>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{project.total}</td>
                        <td className="px-3 py-3 text-slate-600">{project.open}</td>
                        <td className="px-3 py-3 text-slate-600">{project.inProgress}</td>
                        <td className="px-3 py-3 text-slate-600">{project.done}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-blue-600" style={{ width: `${project.completion}%` }} />
                            </div>
                            <span className="text-xs font-medium text-slate-600">{project.completion}%</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-slate-600">{formatDate(sourceProject?.updatedAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
