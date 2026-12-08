export type ApiUser = { id: string; email: string; name: string; role: string }
export type AuthResponse = { accessToken: string; refreshToken: string; user: ApiUser }
export type ApiProfile = { id: string; email: string; name: string; role: string; institutionName: string; loginEmailAlerts: boolean }
type ApiError = { message?: string | string[] }

export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? (import.meta.env.DEV ? '/api/v1' : 'http://localhost:3000/api/v1')
const storageKey = 'cesmas.auth.v1'
const sessionStorageKey = 'cesmas.auth.session.v1'

export async function fetchApi(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${apiBaseUrl}${path}`, init)
  } catch {
    throw new Error(`Cannot reach the CESMAS API at ${apiBaseUrl}. Start CESMAS-BE with "npm run start:dev" and try again.`)
  }
}

export function getApiAuth(): AuthResponse | null {
  try {
    const raw = sessionStorage.getItem(sessionStorageKey) ?? localStorage.getItem(storageKey)
    return raw ? JSON.parse(raw) as AuthResponse : null
  } catch { return null }
}
export function saveApiAuth(auth: AuthResponse, rememberMe?: boolean): void {
  const persist = rememberMe ?? localStorage.getItem(storageKey) !== null
  localStorage.removeItem(storageKey)
  sessionStorage.removeItem(sessionStorageKey)
  if (persist) localStorage.setItem(storageKey, JSON.stringify(auth))
  else sessionStorage.setItem(sessionStorageKey, JSON.stringify(auth))
  window.dispatchEvent(new Event('cesmas-auth-change'))
}
export function clearApiAuth(): void {
  localStorage.removeItem(storageKey)
  sessionStorage.removeItem(sessionStorageKey)
  localStorage.removeItem('cesmas.academic-structure.v1')
  localStorage.removeItem('cesmas.tutor-assignments.v1')
  window.dispatchEvent(new Event('cesmas-academic-structure-change'))
  window.dispatchEvent(new Event('cesmas-auth-change'))
}

async function responseError(response: Response, notFoundMessage?: string): Promise<Error> {
  const result = await response.json().catch(() => null) as ApiError | null
  const message = Array.isArray(result?.message) ? result.message.join(', ') : result?.message
  return new Error(message ?? (response.status === 404 && notFoundMessage ? notFoundMessage : `Request failed (${response.status}).`))
}

export async function authenticatedRequest(path: string, init: RequestInit = {}): Promise<Response> {
  let auth = getApiAuth()
  if (!auth) throw new Error('Sign in to your institution account to continue.')
  const send = (token: string) => fetchApi(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers, Authorization: `Bearer ${token}` },
  })
  let response = await send(auth.accessToken)
  if (response.status === 401 && auth.refreshToken) {
    const refreshResponse = await fetchApi('/auth/refresh', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: auth.refreshToken }),
    })
    if (refreshResponse.ok) {
      auth = await refreshResponse.json() as AuthResponse
      saveApiAuth(auth)
      response = await send(auth.accessToken)
    } else {
      clearApiAuth()
      throw new Error('Your session expired. Sign in again to continue.')
    }
  }
  return response
}

export async function getApiProfile(): Promise<ApiProfile> {
  const response = await authenticatedRequest('/auth/profile')
  if (!response.ok) throw await responseError(response, 'The connected backend is missing the profile endpoint. Deploy the latest CESMAS-BE before using Profile settings.')
  return await response.json() as ApiProfile
}

export async function updateApiProfile(input: Pick<ApiProfile, 'name' | 'loginEmailAlerts'>): Promise<ApiProfile> {
  const response = await authenticatedRequest('/auth/profile', { method: 'PATCH', body: JSON.stringify(input) })
  if (!response.ok) throw await responseError(response, 'The connected backend is missing profile updates. Deploy the latest CESMAS-BE before saving these changes.')
  const profile = await response.json() as ApiProfile
  const auth = getApiAuth()
  if (auth) saveApiAuth({ ...auth, user: { ...auth.user, name: profile.name, email: profile.email, role: profile.role } })
  return profile
}

export async function unsubscribeLoginAlerts(token: string): Promise<void> {
  const response = await fetchApi('/auth/login-alerts/unsubscribe', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
  })
  if (!response.ok) throw await responseError(response)
}

export async function signIn(email: string, password: string, rememberMe = false): Promise<AuthResponse> {
  const response = await fetchApi('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, rememberMe }),
  })
  const result = await response.json().catch(() => null) as (AuthResponse & { message?: string | string[] }) | null
  if (!response.ok) {
    const message = Array.isArray(result?.message) ? result.message.join(', ') : result?.message
    throw new Error(message ?? (response.status === 401 ? 'Email or password is incorrect. If you just registered, verify the administrator email first.' : 'Unable to sign in. Please try again.'))
  }
  if (!result?.accessToken || !result.refreshToken || !result.user) throw new Error('The server response did not include a valid administrator session.')
  const auth = result as AuthResponse
  saveApiAuth(auth, rememberMe)
  return auth
}
export async function signOut(): Promise<void> {
  const auth = getApiAuth()
  if (auth) await fetchApi('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${auth.accessToken}` } }).catch(() => undefined)
  clearApiAuth()
}
