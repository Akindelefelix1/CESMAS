export type ApiUser = { id: string; email: string; name: string; role: string }
export type AuthResponse = { accessToken: string; refreshToken: string; sessionExpiresAt?: string; institutionId?: string; user: ApiUser }
export type ApiProfile = { id: string; email: string; name: string; role: string; institutionName: string; loginEmailAlerts: boolean }
type ApiError = { message?: string | string[] }

export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? (import.meta.env.DEV ? '/api/v1' : 'http://localhost:3000/api/v1')
const storageKey = 'cesmas.auth.v1'
const sessionStorageKey = 'cesmas.auth.session.v1'
const lastInstitutionKey = 'cesmas.last-institution-id.v1'
const responseCache = new Map<string, { response: Response; expiresAt: number; pathname: string }>()
const maxCachedResponses = 160
let activeMutations = 0
let responseCacheEpoch = 0

export function sessionExpiryFromRefreshToken(token: string): string {
  try {
    const part = token.split('.')[1]
    if (!part) throw new Error('Missing token claims')
    const claims = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='))) as { iat?: number; exp?: number; sessionExpiresAt?: number }
    const issuedSessionExpiry = typeof claims.sessionExpiresAt === 'number' ? claims.sessionExpiresAt : typeof claims.iat === 'number' ? (claims.iat + 24 * 60 * 60) * 1000 : Date.now() + 24 * 60 * 60_000
    const tokenExpiry = typeof claims.exp === 'number' ? claims.exp * 1000 : issuedSessionExpiry
    return new Date(Math.min(issuedSessionExpiry, tokenExpiry)).toISOString()
  } catch { return new Date(Date.now() + 24 * 60 * 60_000).toISOString() }
}

function setMutationProgress(delta: 1 | -1) {
  activeMutations = Math.max(0, activeMutations + delta)
  window.dispatchEvent(new CustomEvent('cesmas:mutation-state', { detail: { active: activeMutations > 0 } }))
}

function requestCacheKey(userId: string, path: string) { return `${userId}:${path}` }

function cacheDuration(path: string): number {
  const pathname = path.split('?')[0] ?? path
  if (pathname.startsWith('/calendar')) return 10_000
  if (pathname.startsWith('/announcements')) return 10_000
  if (pathname.includes('/search') || pathname.includes('/pending-count')) return 10_000
  if (pathname.endsWith('/academic-structure') || pathname.endsWith('/institution-roles')) return 5 * 60_000
  if (pathname === '/reports/analytics' || pathname === '/admissions/summary') return 5 * 60_000
  if (pathname === '/finance' || pathname === '/admissions') return 30_000
  if (pathname.includes('/role-permissions') || pathname.includes('/access-policy')) return 60_000
  return 5 * 60_000
}

function skipMemoryCache(pathname: string) {
  return pathname === '/auth/audit-log' || pathname.includes('/document')
}

function invalidateResponseCache(path: string) {
  responseCacheEpoch += 1
  const segments = path.split('?')[0]?.split('/').filter(Boolean) ?? []
  if (!segments.length) { responseCache.clear(); return }
  const resourcePrefix = `/${segments[0]}`
  const invalidatedPrefixes = new Set([resourcePrefix])
  if (resourcePrefix === '/admissions') invalidatedPrefixes.add('/students')
  if (resourcePrefix === '/registration') invalidatedPrefixes.add('/grading')
  if (resourcePrefix === '/calendar') invalidatedPrefixes.add('/announcements')
  if (resourcePrefix === '/auth') {
    invalidatedPrefixes.add('/admissions')
    invalidatedPrefixes.add('/students')
    invalidatedPrefixes.add('/registration')
    invalidatedPrefixes.add('/grading')
    invalidatedPrefixes.add('/reports')
  }
  if (['/finance', '/students', '/admissions', '/registration', '/grading', '/calendar', '/attendance', '/deferments', '/counselling', '/library', '/communication', '/announcements'].includes(resourcePrefix)) invalidatedPrefixes.add('/reports')
  if (resourcePrefix === '/students') invalidatedPrefixes.add('/finance')
  for (const [key, entry] of responseCache) {
    if ([...invalidatedPrefixes].some((prefix) => entry.pathname === prefix || entry.pathname.startsWith(`${prefix}/`))) responseCache.delete(key)
  }
}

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
    if (!raw) return null
    const auth = JSON.parse(raw) as AuthResponse
    if (!auth.sessionExpiresAt) {
      auth.sessionExpiresAt = sessionExpiryFromRefreshToken(auth.refreshToken)
      if (Date.parse(auth.sessionExpiresAt) <= Date.now()) { clearApiAuth(); return null }
      localStorage.setItem(storageKey, JSON.stringify(auth))
      sessionStorage.removeItem(sessionStorageKey)
    } else if (!Number.isFinite(Date.parse(auth.sessionExpiresAt)) || Date.parse(auth.sessionExpiresAt) <= Date.now()) {
      clearApiAuth()
      return null
    }
    return auth
  } catch { return null }
}
export function saveApiAuth(auth: AuthResponse): void {
  const previousUserId = getApiAuth()?.user.id
  const sessionExpiresAt = auth.sessionExpiresAt && Date.parse(auth.sessionExpiresAt) > Date.now() ? auth.sessionExpiresAt : sessionExpiryFromRefreshToken(auth.refreshToken)
  const session = { ...auth, sessionExpiresAt }
  localStorage.removeItem(storageKey)
  sessionStorage.removeItem(sessionStorageKey)
  localStorage.setItem(storageKey, JSON.stringify(session))
  if (session.institutionId) localStorage.setItem(lastInstitutionKey, session.institutionId)
  if (previousUserId && previousUserId !== session.user.id) { responseCacheEpoch += 1; responseCache.clear() }
  window.dispatchEvent(new Event('cesmas-auth-change'))
}
export function clearApiAuth(): void {
  responseCacheEpoch += 1
  responseCache.clear()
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
  const method = (init.method ?? 'GET').toUpperCase()
  const pathname = path.split('?')[0] ?? path
  const cacheKey = requestCacheKey(auth.user.id, path)
  const forceNetwork = init.cache === 'reload' || init.cache === 'no-store' || init.cache === 'no-cache'
  const cacheEpoch = responseCacheEpoch
  if (method === 'GET' && !forceNetwork && !skipMemoryCache(pathname)) {
    const cached = responseCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now()) return cached.response.clone()
    if (cached) responseCache.delete(cacheKey)
  }
  const isMutation = method !== 'GET'
  if (isMutation) setMutationProgress(1)
  try {
  const send = (token: string) => {
    const headers = new Headers(init.headers)
    if (!(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    if (init.body instanceof FormData) headers.delete('Content-Type')
    headers.set('Authorization', `Bearer ${token}`)
    return fetchApi(path, { ...init, headers })
  }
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
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  const isJsonResponse = contentType.includes('application/json') || contentType.includes('+json')
  if (method === 'GET' && response.ok && isJsonResponse && !skipMemoryCache(pathname) && init.cache !== 'no-store' && responseCacheEpoch === cacheEpoch && getApiAuth()?.user.id === auth.user.id) {
    const serverTtl = Number(response.headers.get('x-cesmas-cache-ttl'))
    const cacheControl = response.headers.get('cache-control')?.toLowerCase() ?? ''
    // This cache stays in memory, is isolated by user ID, and is cleared on sign-out.
    // HTTP no-store still prevents browser/proxy persistence; it does not disable this app-session cache.
    const allowMemoryCache = !cacheControl.includes('no-store') || Number.isFinite(serverTtl) && serverTtl > 0 || cacheControl.includes('private')
    if (allowMemoryCache) responseCache.set(cacheKey, { response: response.clone(), expiresAt: Date.now() + Math.min(Number.isFinite(serverTtl) && serverTtl > 0 ? serverTtl * 1000 : cacheDuration(path), 5 * 60_000), pathname })
    while (responseCache.size > maxCachedResponses) {
      const oldest = responseCache.keys().next().value
      if (oldest === undefined) break
      responseCache.delete(oldest)
    }
  } else if (method !== 'GET') {
    if (response.ok) invalidateResponseCache(path)
    window.dispatchEvent(new Event('cesmas:api-mutation-complete'))
  }
  return response
  } finally {
    if (isMutation) setMutationProgress(-1)
  }
}

export async function getApiProfile(): Promise<ApiProfile> {
  const response = await authenticatedRequest('/auth/profile')
  if (!response.ok) throw await responseError(response, 'The connected backend is missing the profile endpoint. Deploy the latest CESMAS-BE before using Profile settings.')
  return await response.json() as ApiProfile
}

export async function updateApiProfile(input: Partial<Pick<ApiProfile, 'name' | 'loginEmailAlerts'>>): Promise<ApiProfile> {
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

export async function signIn(email: string, password: string): Promise<AuthResponse> {
  const response = await fetchApi('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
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

export function getLastInstitutionId(): string | undefined {
  try { return getApiAuth()?.institutionId ?? localStorage.getItem(lastInstitutionKey) ?? undefined } catch { return undefined }
}

export async function requestInstitutionPasswordReset(email: string, institutionId?: string): Promise<void> {
  const response = await fetchApi('/auth/password/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, ...(institutionId ? { institutionId } : {}) }) })
  if (!response.ok) throw await responseError(response)
}

export async function resetInstitutionPassword(email: string, code: string, password: string, institutionId?: string): Promise<void> {
  const response = await fetchApi('/auth/password/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code, password, ...(institutionId ? { institutionId } : {}) }) })
  if (!response.ok) throw await responseError(response)
}

export async function signOut(): Promise<void> {
  const auth = getApiAuth()
  if (auth) await fetchApi('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${auth.accessToken}` } }).catch(() => undefined)
  clearApiAuth()
}
