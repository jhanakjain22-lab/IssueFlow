import api from './api'

export async function listProjects(options = {}) {
  const response = await api.get('/projects', options)
  return response.data?.projects ?? []
}

export async function getProject(projectId) {
  const response = await api.get(`/projects/${projectId}`)
  return response.data?.project ?? null
}

export async function createProject({ name, description }) {
  const response = await api.post('/projects', { name, description })
  return response.data
}

export async function updateProject(projectId, { name, description }) {
  const response = await api.patch(`/projects/${projectId}`, { name, description })
  return response.data
}

export async function deleteProject(projectId) {
  const response = await api.delete(`/projects/${projectId}`)
  return response.data
}

export async function listProjectMembers(projectId) {
  const response = await api.get(`/projects/${projectId}/members`)
  return response.data?.members ?? []
}

export async function addProjectMember(projectId, email) {
  const response = await api.post(`/projects/${projectId}/members`, { email })
  return response.data
}

export async function removeProjectMember(projectId, userId) {
  const response = await api.delete(`/projects/${projectId}/members/${userId}`)
  return response.data
}

export async function updateProjectMemberRole(projectId, userId, role) {
  const response = await api.patch(`/projects/${projectId}/members/${userId}/role`, { role })
  return response.data
}
