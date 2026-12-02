const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export function getToken(): string | null {
  return localStorage.getItem('maintainiq_access_token')
}

export function setToken(token: string) {
  localStorage.setItem('maintainiq_access_token', token)
}

export function clearToken() {
  localStorage.removeItem('maintainiq_access_token')
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (response.status === 401) {
    clearToken()
    window.dispatchEvent(new Event('maintainiq:unauthorized'))
  }

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.detail ?? `Request failed (${response.status})`)
  }
  return payload as T
}
