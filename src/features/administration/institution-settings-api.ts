import { authenticatedRequest } from '@/features/auth/api-auth'

export const institutionBrandingChangedEvent = 'cesmas:institution-branding-changed'

export type InstitutionSettings = {
  institution: string
  academicSession: string
  currency: 'NGN' | 'GHS' | 'KES'
  timezone: string
  auditRetentionDays: number
}

async function read(response: Response, fallback: string): Promise<InstitutionSettings> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string | string[] } | null
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message
    throw new Error(message || fallback)
  }
  return await response.json() as InstitutionSettings
}

export async function loadInstitutionSettings(): Promise<InstitutionSettings> {
  return read(await authenticatedRequest('/auth/institution-settings'), 'Could not load institution settings.')
}

export async function saveInstitutionSettings(settings: InstitutionSettings): Promise<InstitutionSettings> {
  const saved = await read(await authenticatedRequest('/auth/institution-settings', { method: 'PATCH', body: JSON.stringify(settings) }), 'Could not save institution settings.')
  window.dispatchEvent(new Event(institutionBrandingChangedEvent))
  return saved
}
