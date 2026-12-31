import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import GoogleAuthButton from '../components/common/GoogleAuthButton'
import PasswordInput from '../components/common/PasswordInput'
import TextInput from '../components/common/TextInput'
import AuthLayout from '../components/layout/AuthLayout'
import { useAuth } from '../context/AuthContext'
import { linkGoogleAccount } from '../services/authService'
import { getApiErrorMessage } from '../utils/apiError'
import {
  getGoogleOAuthErrorMessage,
  isSafeInternalPath,
} from '../utils/oauthErrors'
import { isValidEmail } from '../utils/validation'

export default function LoginPage() {
  const { login, completeOAuthLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [form, setForm] = useState({
    email: location.state?.email || '',
    password: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [googleLink, setGoogleLink] = useState(() =>
    location.state?.googleLink?.linkId ? location.state.googleLink : null
  )
  const [linkPassword, setLinkPassword] = useState('')
  const [linkError, setLinkError] = useState('')
  const [linking, setLinking] = useState(false)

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
    if (!form.email.trim()) errors.email = 'Email is required.'
    else if (!isValidEmail(form.email)) errors.email = 'Enter a valid email address.'
    if (!form.password) errors.password = 'Password is required.'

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
      await login({
        email: form.email.trim().toLowerCase(),
        password: form.password,
      })
      navigate(location.state?.from || '/', { replace: true })
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to sign in. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLinkSubmit(event) {
    event.preventDefault()
    if (linking || !googleLink) return

    if (!linkPassword) {
      setLinkError('Enter your current password to link Google sign-in.')
      return
    }

    setLinking(true)
    setLinkError('')

    try {
      const data = await linkGoogleAccount({
        linkId: googleLink.linkId,
        password: linkPassword,
      })
      completeOAuthLogin({ token: data?.token, user: data?.user })
      navigate(isSafeInternalPath(data?.returnTo) ? data.returnTo : '/', {
        replace: true,
      })
    } catch (error) {
      setLinkError(
        getApiErrorMessage(
          error,
          'Unable to link your Google account. Please try again.'
        )
      )
    } finally {
      setLinking(false)
    }
  }

  function handleCancelLink() {
    setGoogleLink(null)
    setLinkPassword('')
    setLinkError('')
    navigate('/login', { replace: true, state: null })
  }

  if (googleLink) {
    return (
      <AuthLayout
        title="Link your Google account"
        subtitle="Verify your existing account to connect Google sign-in."
        footer={
          <>
            Want to use a different account?{' '}
            <button
              type="button"
              onClick={handleCancelLink}
              className="font-semibold text-blue-600 transition hover:text-blue-700"
            >
              Back to sign in
            </button>
          </>
        }
      >
        <form onSubmit={handleLinkSubmit} noValidate className="space-y-5">
          <Alert type="info">
            An account for <span className="font-semibold">{googleLink.email}</span>{' '}
            already exists. Enter your current IssueFlow password to verify ownership
            and link Google.
          </Alert>
          {linkError && <Alert type="error">{linkError}</Alert>}

          <PasswordInput
            label="Current password"
            value={linkPassword}
            onChange={(event) => {
              setLinkPassword(event.target.value)
              if (linkError) setLinkError('')
            }}
            placeholder="Your current password"
            autoComplete="current-password"
          />

          <Button
            type="submit"
            size="lg"
            loading={linking}
            className="w-full"
          >
            {linking ? 'Verifying password...' : 'Link Google & sign in'}
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={handleCancelLink}
            disabled={linking}
            className="w-full"
          >
            Cancel
          </Button>
        </form>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to your workspace."
      footer={
        <>
          New to IssueFlow?{' '}
          <Link to="/register" className="font-semibold text-blue-600 transition hover:text-blue-700">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {location.state?.registered && (
          <Alert type="success">Account created successfully. Sign in to continue.</Alert>
        )}
        {displayedFormError && <Alert type="error">{displayedFormError}</Alert>}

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
          value={form.password}
          onChange={(event) => updateField('password', event.target.value)}
          autoComplete="current-password"
          error={fieldErrors.password}
        />

        <Button type="submit" size="lg" loading={submitting} icon={LogIn} className="w-full">
          {submitting ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium text-slate-500">or continue with</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <GoogleAuthButton
        returnTo={location.state?.from || '/'}
        disabled={submitting}
      />
    </AuthLayout>
  )
}
