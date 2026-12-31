import {
  PROJECT_ROLE_LABELS,
  PROJECT_ROLE_STYLES,
} from '../../utils/projectPermissions'

export default function RoleBadge({ role }) {
  if (!role) return null

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        PROJECT_ROLE_STYLES[role] || PROJECT_ROLE_STYLES.MEMBER
      }`}
    >
      {PROJECT_ROLE_LABELS[role] || role}
    </span>
  )
}
