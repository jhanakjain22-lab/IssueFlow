import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, UserPlus } from 'lucide-react'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import GoogleAuthButton from '../components/common/GoogleAuthButton'
import PasswordInput from '../components/common/PasswordInput'
import TextInput from '../components/common/TextInput'
import AuthLayout from '../components/layout/AuthLayout'
import { useAuth } from '../context/AuthContext'
import { getApiErrorMessage } from '../utils/apiError'
import { getGoogleOAuthErrorMessage } from '../utils/oauthErrors'
import { isValidEmail } from '../utils/validation'

const PASSWORD_MIN = 8
const PASSWORD_MAX = 72

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const oauthErrorMessage = getGoogleOAuthErrorMessage(
    searchParams.get('oauth_error')
  )
  const displayedFormError = formError || oauthErrorMessage

  function clearOauthErrorParam() {
    if (!searchParams.has('oauth_error')) return
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('oauth_error')
    setSearchParams(nextParams, { replace: true })
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
    if (formError) setFormError('')
    clearOauthErrorParam()
  }

  function validate() {
    const errors = {}
    if (form.name.trim().length > 100) errors.name = 'Name must be 100 characters or fewer.'
    if (!form.email.trim()) errors.email = 'Email is required.'
    else if (!isValidEmail(form.email)) errors.email = 'Enter a valid email address.'
    if (!form.password) errors.password = 'Password is required.'
    else if (form.password.length < PASSWORD_MIN) errors.password = `Password must be at least ${PASSWORD_MIN} characters.`
    else if (form.password.length > PASSWORD_MAX) errors.password = `Password must be ${PASSWORD_MAX} characters or fewer.`
    if (!form.confirmPassword) errors.confirmPassword = 'Confirm your password.'
    else if (form.password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match.'

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || !validate()) return

    setSubmitting(true)
    setFormError('')
    clearOauthErrorParam()

    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      })
      navigate('/login', {
        replace: true,
        state: { registered: true, email: form.email.trim().toLowerCase() },
      })
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to create your account. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start tracking projects and issues with your team."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-blue-600 transition hover:text-blue-700">
            Sign in
          </Link>
        </>
      }
    >
      <>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {displayedFormError && <Alert type="error">{displayedFormError}</Alert>}

          <TextInput
            label="Full name (optional)"
            value={form.name}
            onChange={(event) => updateField('name', event.target.value)}
            placeholder="Your name"
            autoComplete="name"
            required={false}
            error={fieldErrors.name}
          />
          <TextInput
            label="Email address"
            type="email"
            value={form.email}
            onChange={(event) => updateField('email', event.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            error={fieldErrors.email}
          />
          <PasswordInput
            label="Password"
            value={form.password}
            onChange={(event) => updateField('password', event.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <PasswordInput
            label="Confirm password"
            value={form.confirmPassword}
            onChange={(event) => updateField('confirmPassword', event.target.value)}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
          />

          <Button type="submit" size="lg" loading={submitting} icon={UserPlus} className="w-full">
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>

          <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
            Your password is hashed by the server and never stored in the browser.
          </p>
        </form>

        <div className="my-5 flex items-center gap-3" aria-hidden="true">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs font-medium text-slate-500">or sign up with</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <GoogleAuthButton label="Continue with Google" returnTo="/" disabled={submitting} />
      </>
    </AuthLayout>
  )
}
