export interface HomeCounts {
  total_supervisors: number
  total_ratings: number
  total_schools: number
  as_of: string
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

// Both the release build and the browser accept the same four public fields.
export function parseHomeCounts(value: unknown): HomeCounts | null {
  if (!value || typeof value !== 'object') return null
  const { total_supervisors, total_ratings, total_schools, as_of } = value as Partial<HomeCounts>
  if (!isCount(total_supervisors) || !isCount(total_ratings) || !isCount(total_schools)
    || total_schools > total_supervisors || typeof as_of !== 'string'
    || !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(as_of)) return null

  const timestamp = Date.parse(as_of)
  if (!Number.isFinite(timestamp) || timestamp > Date.now() + 5 * 60_000) return null
  return { total_supervisors, total_ratings, total_schools, as_of: new Date(timestamp).toISOString() }
}
