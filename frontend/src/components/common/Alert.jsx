import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const TONES = {
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
    role: 'status',
  },
  error: {
    container: 'border-red-200 bg-red-50 text-red-800',
    icon: AlertCircle,
    iconClass: 'text-red-600',
    role: 'alert',
  },
  info: {
    container: 'border-blue-200 bg-blue-50 text-blue-800',
    icon: Info,
    iconClass: 'text-blue-600',
    role: 'status',
  },
}

export default function Alert({ type = 'info', children, onDismiss, className = '' }) {
  const tone = TONES[type] || TONES.info
  const Icon = tone.icon

  return (
    <div
      role={tone.role}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${tone.container} ${className}`}
    >
      <Icon size={18} className={`mt-0.5 shrink-0 ${tone.iconClass}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="-mr-1 -mt-0.5 rounded p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
          aria-label="Dismiss message"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
