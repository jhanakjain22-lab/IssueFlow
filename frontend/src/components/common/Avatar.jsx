import { getInitials } from '../../utils/formatters'

const TONES = {
  OWNER: 'bg-violet-100 text-violet-700',
  ADMIN: 'bg-blue-100 text-blue-700',
  MEMBER: 'bg-slate-100 text-slate-600',
}

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
}

export default function Avatar({ name, email, role = 'MEMBER', size = 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${
        SIZES[size] || SIZES.md
      } ${TONES[role] || TONES.MEMBER}`}
    >
      {getInitials(name, email)}
    </span>
  )
}
