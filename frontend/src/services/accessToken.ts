import { useSyncExternalStore } from 'react'

let tabToken: string | null | undefined

export function getAccessToken(): string | null {
  if (tabToken !== undefined) return tabToken
  try {
    return localStorage.getItem('access_token')
  } catch {
    return null
  }
}

export function setAccessToken(token: string | null) {
  try {
    if (token === null) localStorage.removeItem('access_token')
    else localStorage.setItem('access_token', token)
    tabToken = undefined
  } catch {
    // Storage can be blocked or full. Keep the session usable within this tab.
    tabToken = token
  }
  window.dispatchEvent(new Event('gradchoice-session'))
}

function subscribe(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener('gradchoice-session', listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener('gradchoice-session', listener)
  }
}

export function useLoggedIn() {
  return Boolean(useSyncExternalStore(subscribe, getAccessToken))
}
