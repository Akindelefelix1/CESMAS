import { transactions as sampleTransactions } from '@/mocks/data'

export type FinanceTransaction = typeof sampleTransactions[number] & { id?: string; studentId?: string; email?: string }
export type PaymentReminder = { id: string; studentId: string; studentName: string; email: string; amount: number; preparedAt: string }

export const financeTransactionsStorageKey = 'cesmas.finance-transactions.v1'
export const paymentRemindersStorageKey = 'cesmas.finance-reminders.v1'

function readArray<T>(key: string, fallback: T[]): T[] {
  try {
    const saved = localStorage.getItem(key)
    if (!saved) return fallback
    const parsed: unknown = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed as T[] : fallback
  } catch { return fallback }
}

export function getFinanceTransactions(): FinanceTransaction[] {
  return readArray<FinanceTransaction>(financeTransactionsStorageKey, sampleTransactions.map((item) => ({ ...item, studentId: item.id })))
}

export function saveFinanceTransactions(records: FinanceTransaction[]): void {
  localStorage.setItem(financeTransactionsStorageKey, JSON.stringify(records))
}

export function getPaymentReminders(): PaymentReminder[] {
  return readArray<PaymentReminder>(paymentRemindersStorageKey, [])
}

export function savePaymentReminders(reminders: PaymentReminder[]): void {
  localStorage.setItem(paymentRemindersStorageKey, JSON.stringify(reminders))
}
