import type { Role } from '@/types'

export type GradebookRecord = { studentId: string; courseId: string; academicSession: string; semester: string; scores: Record<string, number>; updatedAt: string; updatedBy: string }
export type ResultApproval = { role: Role; approvedBy: string; approvedAt: string }
export type ResultApprovalStatus = 'Draft' | 'Awaiting approval setup' | 'Pending approval' | 'Approved'
export type ManagedGradebookRecord = GradebookRecord & { studentName?: string; approvalStatus?: ResultApprovalStatus; approvalPolicy?: Role[]; approvals?: ResultApproval[] }
export const gradebookStorageKey = 'cesmas.gradebook.v1'
export const gradebookChangedEvent = 'cesmas:gradebook-changed'
export const resultApprovalPolicyStorageKey = 'cesmas.result-approval-policy.v1'
export const resultApprovalPolicyChangedEvent = 'cesmas:result-approval-policy-changed'
export const resultApprovalRoles: Role[] = ['Lecturer', 'HOD', 'Dean', 'Registrar', 'Institution Administrator']

export function getResultApprovalPolicy(): Role[] {
  try {
    const saved = localStorage.getItem(resultApprovalPolicyStorageKey)
    if (!saved) return []
    const parsed: unknown = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed.filter((role): role is Role => resultApprovalRoles.includes(role as Role)) : []
  } catch { return [] }
}

export function saveResultApprovalPolicy(policy: Role[]): void {
  localStorage.setItem(resultApprovalPolicyStorageKey, JSON.stringify(policy))
  window.dispatchEvent(new Event(resultApprovalPolicyChangedEvent))
}

export function getGradebookRecords(): ManagedGradebookRecord[] {
  try { const saved = localStorage.getItem(gradebookStorageKey); const parsed: unknown = saved ? JSON.parse(saved) : []; return Array.isArray(parsed) ? parsed as GradebookRecord[] : [] } catch { return [] }
}
export function saveGradebookRecords(records: ManagedGradebookRecord[]): void {
  localStorage.setItem(gradebookStorageKey, JSON.stringify(records))
  window.dispatchEvent(new Event(gradebookChangedEvent))
}
