import { useId, useRef, useState } from 'react'
import { CircleDot, FolderKanban } from 'lucide-react'
import Alert from '../common/Alert'
import Button from '../common/Button'
import Modal from '../common/Modal'
import SelectInput from '../common/SelectInput'
import TextArea from '../common/TextArea'
import TextInput from '../common/TextInput'
import { getApiErrorMessage } from '../../utils/apiError'
import { ISSUE_PRIORITY_OPTIONS } from '../../utils/issueUtils'

export default function IssueFormModal({
  mode = 'create',
  projectName,
  assignees = [],
  initialValues = {},
  onClose,
  onSubmit,
}) {
  const titleRef = useRef(null)
  const formId = useId()
  const [title, setTitle] = useState(initialValues.title ?? '')
  const [description, setDescription] = useState(initialValues.description ?? '')
  const [priority, setPriority] = useState(initialValues.priority ?? 'MEDIUM')
  const [assigneeId, setAssigneeId] = useState(initialValues.assigneeId ?? '')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isEdit = mode === 'edit'

  const assigneeOptions = assignees.map((assignee) => ({
    value: assignee.userId,
    label: `${assignee.name}${assignee.email ? ` (${assignee.email})` : ''}${
      assignee.isMember === false ? ' — not a project member' : ''
    }`,
    disabled: assignee.isMember === false,
  }))

  function handleClose() {
    if (submitting) return
    onClose()
  }

  function validate() {
    const nextErrors = {}

    if (!title.trim()) {
      nextErrors.title = 'Issue title is required.'
    }

    if (!description.trim()) {
      nextErrors.description = 'Issue description is required.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    if (!validate()) {
      titleRef.current?.focus()
      return
    }

    setSubmitting(true)
    setFormError('')

    const nextAssigneeId = assigneeId || null
    const payload = {
      title: title.trim(),
      description: description.trim(),
      priority,
    }

    // The backend only accepts the project owner or current members as
    // assignees. On edit, leave an unchanged assignment untouched.
    if (!isEdit || nextAssigneeId !== (initialValues.assigneeId ?? null)) {
      payload.assigneeId = nextAssigneeId
    }

    try {
      await onSubmit(payload)
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          isEdit
            ? 'Unable to update the issue. Please try again.'
            : 'Unable to create the issue. Please try again.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={isEdit ? 'Edit issue' : 'Create issue'}
      description={
        isEdit
          ? 'Update the issue details and assignment.'
          : 'Add a clear title and enough detail for your team to act on it.'
      }
      onClose={handleClose}
      initialFocusRef={titleRef}
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={submitting} disabled={submitting}>
            {submitting
              ? isEdit
                ? 'Saving…'
                : 'Creating…'
              : isEdit
                ? 'Save changes'
                : 'Create issue'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert type="error">{formError}</Alert>}

        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <FolderKanban size={17} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Project
            </p>
            <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
              {projectName || 'Current project'}
            </p>
          </div>
        </div>

        <TextInput
          inputRef={titleRef}
          label="Title"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            if (errors.title) setErrors((current) => ({ ...current, title: undefined }))
            if (formError) setFormError('')
          }}
          placeholder="e.g. Login button does not respond on mobile"
          autoComplete="off"
          error={errors.title}
        />

        <TextArea
          label="Description"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            if (errors.description) {
              setErrors((current) => ({ ...current, description: undefined }))
            }
            if (formError) setFormError('')
          }}
          placeholder="Describe the problem, expected behaviour, and any useful context."
          rows={6}
          required
          error={errors.description}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectInput
            label="Priority"
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value)
              if (formError) setFormError('')
            }}
            options={ISSUE_PRIORITY_OPTIONS}
          />

          <SelectInput
            label="Assignee (optional)"
            value={assigneeId}
            onChange={(event) => {
              setAssigneeId(event.target.value)
              if (formError) setFormError('')
            }}
            options={assigneeOptions}
            placeholder="Unassigned"
            hint="Only the project owner and project members can be assigned."
          />
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
          <CircleDot size={15} className="mt-0.5 shrink-0 text-blue-600" aria-hidden="true" />
          <p>
            {isEdit
              ? 'Status is changed from the issue details page so workflow updates stay explicit.'
              : 'New issues start with Open status. You can change the status after creating the issue.'}
          </p>
        </div>
      </form>
    </Modal>
  )
}
