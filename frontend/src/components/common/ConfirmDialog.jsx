import { AlertTriangle } from 'lucide-react'
import Alert from './Alert'
import Button from './Button'
import Modal from './Modal'

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
  error = '',
  variant = 'danger',
}) {
  function handleCancel() {
    if (!loading) onCancel()
  }

  return (
    <Modal
      title={title}
      onClose={handleCancel}
      size="sm"
      dismissible={!loading}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={handleCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant === 'danger' ? 'danger-solid' : 'primary'}
            onClick={onConfirm}
            loading={loading}
            disabled={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle size={20} aria-hidden="true" />
        </span>
        <p className="text-sm leading-relaxed text-slate-600">{message}</p>
      </div>
      {error && (
        <Alert type="error" className="mt-4">
          {error}
        </Alert>
      )}
    </Modal>
  )
}
