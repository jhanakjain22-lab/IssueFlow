import { useId, useRef, useState } from 'react'
import Alert from '../common/Alert'
import Button from '../common/Button'
import Modal from '../common/Modal'
import TextInput from '../common/TextInput'
import { getApiErrorMessage } from '../../utils/apiError'
import { isValidEmail } from '../../utils/validation'

export default function AddMemberModal({ onClose, onSubmit }) {
  const emailRef = useRef(null)
  const formId = useId()
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleClose() {
    if (submitting) return
    onClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    const value = email.trim().toLowerCase()

    if (!value) {
      setFieldError('Enter the email address of an existing user.')
      emailRef.current?.focus()
      return
    }

    if (!isValidEmail(value)) {
      setFieldError('Enter a valid email address.')
      emailRef.current?.focus()
      return
    }

    setFieldError('')
    setFormError('')
    setSubmitting(true)

    try {
      await onSubmit(value)
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to add this member. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title="Add member"
      description="Add an existing IssueFlow user to this project. New members join with the Member role."
      onClose={handleClose}
      initialFocusRef={emailRef}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={submitting} disabled={submitting}>
            {submitting ? 'Adding…' : 'Add member'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert type="error">{formError}</Alert>}

        <TextInput
          inputRef={emailRef}
          label="Member email"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            if (fieldError) setFieldError('')
            if (formError) setFormError('')
          }}
          placeholder="teammate@company.com"
          autoComplete="off"
          error={fieldError}
        />

        <p className="text-xs text-slate-500">
          The user must already have an IssueFlow account. You can promote them to Admin
          after they join.
        </p>
      </form>
    </Modal>
  )
}
