import { authenticatedRequest } from '@/features/auth/api-auth'

export type Announcement = {
  id: string
  subject: string
  body: string
  audience: string
  department: string | null
  channel: string
  status: 'SENDING' | 'SENT' | 'PARTIAL' | 'FAILED'
  createdBy: string
  createdAt: string
  recipientCount: number
  inAppDelivered: number
  emailDelivered: number
  emailFailed: number
}
export type AnnouncementOptions = { audiences: string[]; channels: string[]; departments: { id: string; name: string }[]; canCreate: boolean }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const result = await response.json().catch(() => null) as (T & { message?: string | string[] }) | null
  if (!response.ok) throw new Error(Array.isArray(result?.message) ? result.message.join(', ') : result?.message ?? `${fallback} (${response.status})`)
  if (!result) throw new Error(`${fallback}: the server returned an empty response.`)
  return result
}

export async function loadAnnouncementOptions(): Promise<AnnouncementOptions> {
  return read(await authenticatedRequest('/announcements/options'), 'Could not load announcement options')
}
export async function loadAnnouncements(): Promise<Announcement[]> {
  return (await read<{ announcements: Announcement[] }>(await authenticatedRequest('/announcements'), 'Could not load announcements')).announcements
}
export async function createAnnouncement(input: { subject: string; body: string; audience: string; department?: string; channel: string }): Promise<Announcement> {
  return (await read<{ announcement: Announcement }>(await authenticatedRequest('/announcements', { method: 'POST', body: JSON.stringify(input) }), 'Could not send announcement')).announcement
}
export async function retryFailedAnnouncementEmails(id: string): Promise<Announcement> {
  return (await read<{ announcement: Announcement }>(await authenticatedRequest(`/announcements/${encodeURIComponent(id)}/retry-failed`, { method: 'POST' }), 'Could not retry announcement email')).announcement
}
