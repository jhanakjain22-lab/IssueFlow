import axios from 'axios'
import { getStoredToken, setStoredToken } from '../utils/tokenStorage'
import { AUTH_UNAUTHORIZED_EVENT } from '../utils/apiError'

const baseURL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api').replace(/\/+$/, '')

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
})

// Attach the JWT to every outgoing request when one is stored.
api.interceptors.request.use((config) => {
  const token = getStoredToken()

  if (token) {
    config.headers = config.headers ?? {}
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

// Centralized handling for expired/invalid sessions.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const hadToken = Boolean(getStoredToken())

    if (status === 401 && hadToken) {
      setStoredToken(null)
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
    }

    return Promise.reject(error)
  },
)

export default api
