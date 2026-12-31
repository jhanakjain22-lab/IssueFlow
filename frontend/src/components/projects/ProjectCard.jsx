import { CalendarDays, FolderKanban, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import RoleBadge from '../common/RoleBadge'
import { formatDate } from '../../utils/formatters'

export default function ProjectCard({ project, role, memberCount }) {
  const isOwner = role === 'OWNER'

  return (
    <Link
      to={`/projects/${project.id}`}
      aria-label={`Open project ${project.name}`}
      className="group flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
    >
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 transition group-hover:bg-blue-100">
            <FolderKanban size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-700">
              {project.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {isOwner ? 'Owned by you' : 'Shared with you'}
            </p>
          </div>
        </div>
        <RoleBadge role={role} />
      </div>

      <p className="line-clamp-2 px-5 text-sm text-slate-600">
        {project.description || 'No description provided.'}
      </p>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays size={14} aria-hidden="true" />
          Created {formatDate(project.createdAt)}
        </span>
        {typeof memberCount === 'number' ? (
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} aria-hidden="true" />
            {memberCount} {memberCount === 1 ? 'member' : 'members'}
          </span>
        ) : null}
      </div>
    </Link>
  )
}
