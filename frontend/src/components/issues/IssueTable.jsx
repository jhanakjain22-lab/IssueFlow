import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight } from 'lucide-react'
import Avatar from '../common/Avatar'
import IssuePriorityBadge from './IssuePriorityBadge'
import IssueStatusBadge from './IssueStatusBadge'
import { formatDate } from '../../utils/formatters'
import { getIssueKey, getPersonName } from '../../utils/issueUtils'

function Person({ user, fallback }) {
  if (!user) {
    return <span className="text-sm text-slate-400">{fallback}</span>
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar name={user.name} email={user.email} size="sm" />
      <span className="truncate text-sm text-slate-700" title={user.email || undefined}>
        {getPersonName(user, fallback)}
      </span>
    </div>
  )
}

function issuePath(projectId, issueId) {
  return `/projects/${projectId}/issues/${issueId}`
}

export default function IssueTable({ issues, projectId, projectName }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-[980px] divide-y divide-slate-200">
          <caption className="sr-only">Issues for {projectName}</caption>
          <thead className="bg-slate-50">
            <tr>
              <th
                scope="col"
                className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Issue
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Priority
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Assignee
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Creator
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Updated
              </th>
              <th scope="col" className="px-5 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issues.map((issue) => (
              <tr key={issue.id} className="transition hover:bg-slate-50/70">
                <td className="px-5 py-4 align-top">
                  <div className="max-w-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={issuePath(projectId, issue.id)}
                        className="font-medium text-slate-900 transition hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {issue.title}
                      </Link>
                      <span
                        className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-500"
                        title={issue.id}
                      >
                        {getIssueKey(issue.id)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {issue.description}
                    </p>
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-4 align-top">
                  <IssueStatusBadge status={issue.status} />
                </td>
                <td className="whitespace-nowrap px-3 py-4 align-top">
                  <IssuePriorityBadge priority={issue.priority} />
                </td>
                <td className="px-3 py-4 align-top">
                  <Person user={issue.assignee} fallback="Unassigned" />
                </td>
                <td className="px-3 py-4 align-top">
                  <Person user={issue.creator} fallback="Unknown" />
                </td>
                <td className="whitespace-nowrap px-3 py-4 align-top text-sm text-slate-500">
                  <time dateTime={issue.updatedAt}>{formatDate(issue.updatedAt)}</time>
                </td>
                <td className="px-5 py-4 text-right align-top">
                  <Link
                    to={issuePath(projectId, issue.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    aria-label={`Open issue ${issue.title}`}
                  >
                    Open
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 md:hidden">
        {issues.map((issue) => (
          <Link
            key={issue.id}
            to={issuePath(projectId, issue.id)}
            className="block px-4 py-4 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-500">
                    {getIssueKey(issue.id)}
                  </span>
                  <IssueStatusBadge status={issue.status} />
                  <IssuePriorityBadge priority={issue.priority} />
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-900">{issue.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{issue.description}</p>
              </div>
              <ChevronRight
                size={18}
                className="mt-0.5 shrink-0 text-slate-400"
                aria-hidden="true"
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
              <div className="min-w-0">
                <p className="text-slate-400">Assignee</p>
                <div className="mt-1">
                  <Person user={issue.assignee} fallback="Unassigned" />
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-slate-400">Creator</p>
                <div className="mt-1">
                  <Person user={issue.creator} fallback="Unknown" />
                </div>
              </div>
              <div className="col-span-2 text-slate-400">
                Updated{' '}
                <time dateTime={issue.updatedAt} className="text-slate-600">
                  {formatDate(issue.updatedAt)}
                </time>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
