import { parseHomeCounts, type HomeCounts } from '@/types/homeCounts'

declare const __BUILD_HOME_COUNTS__: HomeCounts | null

const apiBase = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')
const storageKey = `gradchoice:home-counts:v1:${apiBase}`
let lastKnown = __BUILD_HOME_COUNTS__

function keepNewest(candidate: HomeCounts | null) {
  if (candidate && (!lastKnown || candidate.as_of > lastKnown.as_of)) lastKnown = candidate
  return lastKnown
}

export function readHomeCounts() {
  try {
    return keepNewest(parseHomeCounts(JSON.parse(localStorage.getItem(storageKey) ?? 'null')))
  } catch {
    return lastKnown
  }
}

export async function fetchHomeCounts(signal: AbortSignal) {
  const response = await fetch(`${apiBase}/analytics/home-counts`, { credentials: 'omit', signal })
  if (!response.ok) throw new Error('Could not load homepage counts')
  const counts = parseHomeCounts(await response.json())
  if (!counts) throw new Error('Invalid homepage counts')
  readHomeCounts() // Another tab may already have received a newer measurement.
  const newest = keepNewest(counts)!
  try {
    localStorage.setItem(storageKey, JSON.stringify(newest))
  } catch {
    // The current tab still has its last successful reading.
  }
  return newest
}
