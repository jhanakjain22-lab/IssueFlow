export const PROJECT_ROLE_LABELS = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  MEMBER: 'Member',
}

export const PROJECT_ROLE_STYLES = {
  OWNER: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  ADMIN: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  MEMBER: 'bg-slate-100 text-slate-700 ring-slate-500/20',
}

const ROLE_RANK = { OWNER: 0, ADMIN: 1, MEMBER: 2 }

/**
 * Resolves the signed-in user's effective project role. The backend treats the
 * project owner as OWNER even if their membership row is missing or stale.
 */
export function getProjectRole(project, members, userId) {
  if (!project || !userId) return null
  if (project.ownerId === userId) return 'OWNER'

  const list = Array.isArray(members) ? members : project.members ?? []
  const membership = list.find((member) => member.userId === userId)
  return membership?.role ?? null
}

export function canEditProject(role) {
  return role === 'OWNER'
}

export function canDeleteProject(role) {
  return role === 'OWNER'
}

export function canManageProjectMembers(role) {
  return role === 'OWNER' || role === 'ADMIN'
}

export function canChangeProjectMemberRole(role) {
  return role === 'OWNER'
}

/**
 * The backend never allows the owner to be removed. This helper also hides
 * self-removal so a user cannot accidentally lock themselves out from the UI.
 */
export function canRemoveProjectMember(role, member, currentUserId) {
  if (!canManageProjectMembers(role) || !member) return false
  if (member.role === 'OWNER') return false
  if (member.userId === currentUserId) return false
  return true
}

/**
 * Ensures the owner is always displayed. Legacy projects created before owner
 * memberships were stored may not include the owner in the members array.
 */
export function normalizeProjectMembers(project, currentUser) {
  if (!project) return []

  const members = Array.isArray(project.members) ? [...project.members] : []
  const hasOwner = members.some((member) => member.userId === project.ownerId)

  if (!hasOwner) {
    const isCurrentUser = currentUser?.id === project.ownerId
    members.unshift({
      id: `owner-${project.ownerId}`,
      projectId: project.id,
      userId: project.ownerId,
      role: 'OWNER',
      joinedAt: project.createdAt,
      user: {
        id: project.ownerId,
        name: isCurrentUser ? currentUser.name ?? null : 'Project owner',
        email: isCurrentUser ? currentUser.email ?? null : null,
      },
    })
  }

  return members.sort((a, b) => {
    const roleDiff = (ROLE_RANK[a.role] ?? 3) - (ROLE_RANK[b.role] ?? 3)
    if (roleDiff !== 0) return roleDiff
    return new Date(a.joinedAt || 0).getTime() - new Date(b.joinedAt || 0).getTime()
  })
}
