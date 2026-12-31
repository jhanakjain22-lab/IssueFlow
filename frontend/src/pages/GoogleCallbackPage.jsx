import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import Alert from '../components/common/Alert'
import AuthLayout from '../components/layout/AuthLayout'
import { useAuth } from '../context/AuthContext'
import { exchangeGoogleCode } from '../services/authService'
import { getApiErrorMessage } from '../utils/apiError'
import { isSafeInternalPath } from '../utils/oauthErrors'

export default function GoogleCallbackPage() {
  const { completeOAuthLogin } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [error, setError] = useState(() =>
    searchParams.get('code')
      ? ''
      : 'Google sign-in could not be completed because the response code is missing.'
  )
  // StrictMode double-invokes effects in dev; share one exchange Promise for the
  // single-use code so only the second (non-cancelled) effect run applies the result.
  const exchangePromiseRef = useRef(null)

  useEffect(() => {
    const code = searchParams.get('code')
    if (!code) return undefined

    if (!exchangePromiseRef.current) {
      exchangePromiseRef.current = exchangeGoogleCode(code)
    }

    let active = true

    async function finishLogin() {
      try {
        const data = await exchangePromiseRef.current
        if (!active) return

        if (data?.linkRequired && data?.linkId) {
          navigate('/login', {
            replace: true,
            state: {
              googleLink: {
                linkId: data.linkId,
                email: data.email || '',
                returnTo: data.returnTo || '/',
              },
            },
          })
          return
        }

        completeOAuthLogin({ token: data?.token, user: data?.user })
        navigate(isSafeInternalPath(data?.returnTo) ? data.returnTo : '/', {
          replace: true,
        })
      } catch (err) {
        if (!active) return
        setError(
          getApiErrorMessage(
            err,
            'Google sign-in could not be completed. Please try again.'
          )
        )
      }
    }

    finishLogin()

    return () => {
      active = false
    }
  }, [searchParams, completeOAuthLogin, navigate])

  return (
    <AuthLayout
      title="Google sign-in"
      subtitle={
        error
          ? 'We could not finish signing you in.'
          : 'Completing your secure sign-in…'
      }
    >
      {error ? (
        <div className="space-y-4">
          <Alert type="error">{error}</Alert>
          <Link
            to="/login"
            className="inline-block text-sm font-semibold text-blue-600 transition hover:text-blue-700"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 size={18} className="animate-spin text-blue-600" aria-hidden="true" />
          <span>Verifying with Google…</span>
        </div>
      )}
    </AuthLayout>
  )
}
