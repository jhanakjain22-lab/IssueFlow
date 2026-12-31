import api from './api'

export async function listComments(issueId) {
  const response = await api.get(`/issues/${issueId}/comments`)
  return response.data?.comments ?? []
}

export async function createComment(issueId, content) {
  const response = await api.post(`/issues/${issueId}/comments`, { content })
  return response.data
}
