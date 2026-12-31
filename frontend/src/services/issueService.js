import api from './api'

export async function listIssues(projectId, options = {}) {
  const response = await api.get('/issues', {
    ...options,
    params: { projectId },
  })
  return response.data?.issues ?? []
}

export async function getIssue(issueId) {
  const response = await api.get(`/issues/${issueId}`)
  return response.data?.issue ?? null
}

export async function createIssue({
  title,
  description,
  projectId,
  priority,
  assigneeId,
}) {
  const response = await api.post('/issues', {
    title,
    description,
    projectId,
    priority,
    assigneeId,
  })
  return response.data
}

export async function updateIssue(issueId, values) {
  const response = await api.patch(`/issues/${issueId}`, values)
  return response.data
}

export async function deleteIssue(issueId) {
  const response = await api.delete(`/issues/${issueId}`)
  return response.data
}
