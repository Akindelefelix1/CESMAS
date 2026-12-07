export type ApiUser = { id: string; email: string; name: string; role: string }
export type AuthResponse = { accessToken: string; refreshToken: string; user: ApiUser }

const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:3000/api/v1'
const storageKey = 'cesmas.auth.v1'

export function getApiAuth(): AuthResponse | null {
  try { const raw = localStorage.getItem(storageKey); return raw ? JSON.parse(raw) as AuthResponse : null } catch { return null }
}
export function saveApiAuth(auth: AuthResponse): void { localStorage.setItem(storageKey, JSON.stringify(auth)) }
export function clearApiAuth(): void { localStorage.removeItem(storageKey) }

export async function signIn(email: string, password: string): Promise<AuthResponse> {
  const response = await fetch(`${apiBase}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
  if (!response.ok) throw new Error('Email or password is incorrect.')
  const auth = await response.json() as AuthResponse
  saveApiAuth(auth)
  return auth
}
export async function signOut(): Promise<void> {
  const auth = getApiAuth()
  if (auth) await fetch(`${apiBase}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${auth.accessToken}` } }).catch(() => undefined)
  clearApiAuth()
}
