export function normalizeSearchTerm(value) {
  return (value || '').toString().trim().toLowerCase()
}

export function matchesTitle(text, normalizedQuery) {
  if (!normalizedQuery) return false
  return normalizeSearchTerm(text).includes(normalizedQuery)
}

export function filterProjectsByTitle(projects, query, limit = Infinity) {
  const normalized = normalizeSearchTerm(query)
  if (!normalized) return []

  return (Array.isArray(projects) ? projects : [])
    .filter((project) => matchesTitle(project?.name, normalized))
    .slice(0, limit)
}

export function filterIssuesByTitle(issues, query, limit = Infinity) {
  const normalized = normalizeSearchTerm(query)
  if (!normalized) return []

  return (Array.isArray(issues) ? issues : [])
    .filter((issue) => matchesTitle(issue?.title, normalized))
    .slice(0, limit)
}
