import { authenticatedRequest } from '@/features/auth/api-auth'

export type InstitutionSettings = {
  institution: string
  academicSession: string
  currency: 'NGN' | 'GHS' | 'KES'
  timezone: string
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
  return read(await authenticatedRequest('/auth/institution-settings', { method: 'PATCH', body: JSON.stringify(settings) }), 'Could not save institution settings.')
}
