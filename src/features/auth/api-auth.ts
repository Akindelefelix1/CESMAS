export type ApiUser = { id: string; email: string; name: string; role: string }
export type AuthResponse = { accessToken: string; refreshToken: string; user: ApiUser }

const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:3000/api/v1'
const storageKey = 'cesmas.auth.v1'

export function getApiAuth(): AuthResponse | null {
  try { const raw = localStorage.getItem(storageKey); return raw ? JSON.parse(raw) as AuthResponse : null } catch { return null }
}
export function saveApiAuth(auth: AuthResponse): void {
  localStorage.setItem(storageKey, JSON.stringify(auth))
  window.dispatchEvent(new Event('cesmas-auth-change'))
}
export function clearApiAuth(): void {
  localStorage.removeItem(storageKey)
  window.dispatchEvent(new Event('cesmas-auth-change'))
}

export async function signIn(email: string, password: string): Promise<AuthResponse> {
  const response = await fetch(`${apiBase}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
  const result = await response.json().catch(() => null) as (AuthResponse & { message?: string | string[] }) | null
  if (!response.ok) {
    const message = Array.isArray(result?.message) ? result.message.join(', ') : result?.message
    throw new Error(message ?? (response.status === 401 ? 'Email or password is incorrect. If you just registered, verify the administrator email first.' : 'Unable to sign in. Please try again.'))
  }
  if (!result?.accessToken || !result.refreshToken || !result.user) throw new Error('The server response did not include a valid administrator session.')
  const auth = result as AuthResponse
  saveApiAuth(auth)
  return auth
}
export async function signOut(): Promise<void> {
  const auth = getApiAuth()
  if (auth) await fetch(`${apiBase}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${auth.accessToken}` } }).catch(() => undefined)
  clearApiAuth()
}
