import api from './api'

export async function registerUser({ name, email, password }) {
  const response = await api.post('/auth/register', { name, email, password })
  return response.data
}

export async function loginUser({ email, password }) {
  const response = await api.post('/auth/login', { email, password })
  return response.data
}

export async function fetchCurrentUser() {
  const response = await api.get('/auth/me')
  return response.data
}

export function getGoogleAuthUrl(returnTo = '/') {
  const base = (api.defaults.baseURL || 'http://localhost:5001/api').replace(/\/+$/, '')
  const params = new URLSearchParams({ returnTo })
  return `${base}/auth/google?${params.toString()}`
}

export async function exchangeGoogleCode(code) {
  const response = await api.post('/auth/google/exchange', { code })
  return response.data
}

export async function linkGoogleAccount({ linkId, password }) {
  const response = await api.post('/auth/google/link', { linkId, password })
  return response.data
}
