import { useId, useRef, useState } from 'react'
import Alert from '../common/Alert'
import Button from '../common/Button'
import Modal from '../common/Modal'
import TextArea from '../common/TextArea'
import TextInput from '../common/TextInput'
import { getApiErrorMessage } from '../../utils/apiError'

export default function ProjectFormModal({
  mode = 'create',
  initialValues = { name: '', description: '' },
  onClose,
  onSubmit,
}) {
  const nameRef = useRef(null)
  const formId = useId()
  const [name, setName] = useState(initialValues.name ?? '')
  const [description, setDescription] = useState(initialValues.description ?? '')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isEdit = mode === 'edit'

  function handleClose() {
    if (submitting) return
    onClose()
  }

  function validate() {
    const nextErrors = {}

    if (!name.trim()) {
      nextErrors.name = 'Project name is required.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    if (!validate()) {
      nameRef.current?.focus()
      return
    }

    setSubmitting(true)
    setFormError('')

    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
      })
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          isEdit
            ? 'Unable to update the project. Please try again.'
            : 'Unable to create the project. Please try again.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={isEdit ? 'Edit project' : 'Create project'}
      description={
        isEdit
          ? 'Update the project name or description.'
          : 'Give your project a clear name and an optional description.'
      }
      onClose={handleClose}
      initialFocusRef={nameRef}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            loading={submitting}
            disabled={submitting}
          >
            {submitting
              ? isEdit
                ? 'Saving…'
                : 'Creating…'
              : isEdit
                ? 'Save changes'
                : 'Create project'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert type="error">{formError}</Alert>}

        <TextInput
          inputRef={nameRef}
          label="Project name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (errors.name) setErrors((current) => ({ ...current, name: undefined }))
            if (formError) setFormError('')
          }}
          placeholder="e.g. Website redesign"
          autoComplete="off"
          error={errors.name}
        />

        <TextArea
          label="Description (optional)"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            if (formError) setFormError('')
          }}
          placeholder="What is this project about?"
          rows={4}
        />
      </form>
    </Modal>
  )
}
