import { Loader2, Plus, UserMinus } from 'lucide-react'
import Avatar from '../common/Avatar'
import RoleBadge from '../common/RoleBadge'
import { formatDate } from '../../utils/formatters'
import {
  canChangeProjectMemberRole,
  canManageProjectMembers,
  canRemoveProjectMember,
} from '../../utils/projectPermissions'

export default function ProjectMembersSection({
  members,
  role,
  currentUserId,
  onAddMember,
  onChangeRole,
  onRemoveMember,
  updatingUserId,
}) {
  const canManage = canManageProjectMembers(role)
  const canChangeRoles = canChangeProjectMemberRole(role)

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Members</h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {members.length}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">People with access to this project.</p>
        </div>

        {onAddMember && (
          <button
            type="button"
            onClick={onAddMember}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            <Plus size={15} aria-hidden="true" />
            Add member
          </button>
        )}
      </div>

      {members.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-slate-500">No members yet.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {members.map((member) => {
            const isOwner = member.role === 'OWNER'
            const isCurrentUser = member.userId === currentUserId
            const canRemove = canRemoveProjectMember(role, member, currentUserId)
            const displayName = member.user?.name?.trim() || member.user?.email || 'Unknown user'

            return (
              <li
                key={member.id || member.userId}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    name={member.user?.name}
                    email={member.user?.email}
                    role={member.role}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{displayName}</p>
                      {isCurrentUser && (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/20">
                          You
                        </span>
                      )}
                    </div>
                    {member.user?.email && (
                      <p className="truncate text-xs text-slate-500">{member.user.email}</p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-400">
                      Joined {formatDate(member.joinedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {canChangeRoles && !isOwner && onChangeRole ? (
                    <label className="inline-flex items-center gap-1.5">
                      <span className="sr-only">Role for {displayName}</span>
                      <select
                        value={member.role}
                        onChange={(event) => onChangeRole(member, event.target.value)}
                        disabled={updatingUserId === member.userId}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="MEMBER">Member</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                      {updatingUserId === member.userId && (
                        <Loader2
                          size={14}
                          className="animate-spin text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                    </label>
                  ) : (
                    <RoleBadge role={member.role} />
                  )}

                  {canRemove && onRemoveMember && (
                    <button
                      type="button"
                      onClick={() => onRemoveMember(member)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                      aria-label={`Remove ${displayName} from project`}
                    >
                      <UserMinus size={14} aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {!canManage && (
        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          Only project owners and admins can manage members.
        </div>
      )}
    </section>
  )
}
