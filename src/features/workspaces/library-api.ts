import { authenticatedRequest } from '@/features/auth/api-auth'

export type LibraryResource = { id: string; title: string; url: string; programme: string; type: 'Link' | 'Document'; fileName?: string; description: string; createdAt: string; createdBy?: string }
export type LibraryResponse = {
  resources: LibraryResource[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  programmes: string[]
  summary: { total: number; links: number; programmes: number }
  permissions: { canCreate: boolean; canDelete: boolean }
}
type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadLibrary(query: { page: number; search?: string; programme?: string }): Promise<LibraryResponse> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: '24' })
  if (query.search?.trim()) params.set('search', query.search.trim())
  if (query.programme) params.set('programme', query.programme)
  return read(await authenticatedRequest(`/library?${params}`), 'Could not load e-library resources')
}

export async function createLibraryResource(input: { title: string; url: string; programme: string; description: string }): Promise<LibraryResource> {
  return read(await authenticatedRequest('/library', { method: 'POST', body: JSON.stringify(input) }), 'Could not add e-library resource')
}

export async function uploadLibraryResource(input: { title: string; programme: string; description: string; file: File }): Promise<LibraryResource> {
  const body = new FormData()
  body.set('title', input.title)
  body.set('programme', input.programme)
  body.set('description', input.description)
  body.set('file', input.file)
  return read(await authenticatedRequest('/library/upload', { method: 'POST', body }), 'Could not upload e-library resource')
}

export async function downloadLibraryResource(id: string, fileName: string): Promise<void> {
  const response = await authenticatedRequest(`/library/${encodeURIComponent(id)}/file`)
  if (!response.ok) { const data = await response.json().catch(() => null) as ApiError | null; throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `Could not download e-library resource (${response.status}).`) }
  const blobUrl = URL.createObjectURL(await response.blob())
  const anchor = document.createElement('a')
  anchor.href = blobUrl
  anchor.download = fileName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
}

export async function importLegacyLibraryResources(resources: Array<{ sourceId: string; title: string; url: string; programme: string; description: string }>): Promise<{ imported: number; skipped: number }> {
  return read(await authenticatedRequest('/library/import-legacy', { method: 'POST', body: JSON.stringify({ resources }) }), 'Could not import saved e-library resources')
}

export async function deleteLibraryResource(id: string): Promise<void> {
  await read(await authenticatedRequest(`/library/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Could not remove e-library resource')
}
