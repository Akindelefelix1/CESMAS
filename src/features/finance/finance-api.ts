import { authenticatedRequest } from '@/features/auth/api-auth'

export type FinanceAccount = { id: string; studentId: string; name: string; email: string; phone: string | null; programme: string; level: string | null; status: string; balance: number; paid: number; paymentCount: number; currency: string; lastPaymentAt: string | null }
export type FinanceTransaction = { id: string; studentId: string | null; name: string; email: string | null; purpose: string; amount: number; currency: string; status: string; time: string; reference: string; receiptNumber: string | null; provider: string; method: string; invoiceNumber: string | null; receiptAvailable: boolean; academicSession: string | null }
export type FinanceInvoice = { id: string; invoiceNumber: string; studentId: string; studentName: string; email: string; purpose: string; description: string; amount: number; paidAmount: number; balance: number; currency: string; status: string; dueDate: string | null; academicSession: string | null; createdAt: string }
export type FinanceDashboard = { outstanding: number; collected: number; currency: string; studentsWithBalances: number; studentCount: number; pendingPayments: number; successfulPayments: number }
export type FinanceReceipt = { schemaVersion: number; receiptNumber: string; transactionReference: string; status: string; issuedAt: string; receivedAt: string; timezone: string; institution: { name: string; legalName: string | null; registrationNumber: string | null; email: string | null; phone: string | null; website: string | null; address: string }; payer: { studentNumber?: string; applicationNumber?: string; name: string; email: string; phone: string | null; programme: string; level?: string } | null; payment: { description: string; amount: number; currency: string; method: string; provider: string; providerReference: string; providerTransactionId?: string; academicSession: string | null; notes: string | null }; invoice: { number: string; description: string; total: number; paidToDate: number; remaining: number; dueDate: string | null } | null; totals: { subtotal: number; discount: number; tax: number; fees: number; total: number; amountReceived: number; balanceDueAfterPayment: number | null }; capturedBy: string }

type ApiError = { message?: string | string[] }
async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}
function params(query: Record<string, string | number | boolean | undefined>) {
  const result = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => { if (value !== undefined && value !== '') result.set(key, String(value)) })
  return result.toString()
}
export const loadFinanceDashboard = async () => read<FinanceDashboard>(await authenticatedRequest('/finance'), 'Could not load finance summary')
export const loadFinanceAccounts = async (query: Record<string, string | number | boolean | undefined> = {}) => read<{ accounts: FinanceAccount[]; total: number; page: number; pageSize: number; totalPages: number }>(await authenticatedRequest(`/finance/accounts?${params({ page: 1, pageSize: 100, ...query })}`), 'Could not load student accounts')
export const loadFinanceTransactions = async (query: Record<string, string | number | undefined> = {}) => read<{ transactions: FinanceTransaction[]; total: number; page: number; pageSize: number; totalPages: number }>(await authenticatedRequest(`/finance/transactions?${params({ page: 1, pageSize: 100, ...query })}`), 'Could not load transactions')
export const loadFinanceInvoices = async (query: Record<string, string | number | undefined> = {}) => read<{ invoices: FinanceInvoice[]; total: number; page: number; pageSize: number; totalPages: number }>(await authenticatedRequest(`/finance/invoices?${params({ page: 1, pageSize: 100, ...query })}`), 'Could not load invoices')

type FinancePage<T> = { items: T[]; total: number }
type FinancePageResponse<T> = { items: T[]; total: number; totalPages: number }
async function loadFinancePrefix<T>(load: (query: Record<string, string | number | undefined>) => Promise<FinancePageResponse<T>>, limit: number): Promise<FinancePage<T>> {
  const pageSize = Math.min(100, Math.max(1, limit))
  const first = await load({ page: 1, pageSize })
  const items = [...first.items]
  const pagesNeeded = Math.min(first.totalPages, Math.ceil(limit / pageSize))
  for (let page = 2; page <= pagesNeeded; page += 1) {
    const result = await load({ page, pageSize })
    items.push(...result.items)
  }
  return { items: items.slice(0, limit), total: first.total }
}

export async function loadFinanceLedgerPrefix(query: { search: string; status: string; limit: number }) {
  const paymentStatuses = ['Successful', 'Pending', 'Failed', 'Refunded']
  const invoiceStatuses = ['Invoice open', 'Partially paid']
  const paymentStatus = paymentStatuses.includes(query.status) ? query.status.toUpperCase() : undefined
  const invoiceStatus = query.status === 'Invoice open' ? 'OPEN' : query.status === 'Partially paid' ? 'PARTIALLY_PAID' : undefined
  const includePayments = !invoiceStatuses.includes(query.status)
  const includeInvoices = !paymentStatuses.includes(query.status)
  const [payments, invoices] = await Promise.all([
    includePayments ? loadFinancePrefix<FinanceTransaction>(async (filters) => { const result = await loadFinanceTransactions({ ...filters, search: query.search, status: paymentStatus }); return { items: result.transactions, total: result.total, totalPages: result.totalPages } }, query.limit) : Promise.resolve({ items: [], total: 0 }),
    includeInvoices ? loadFinancePrefix<FinanceInvoice>(async (filters) => { const result = await loadFinanceInvoices({ ...filters, search: query.search, status: invoiceStatus }); return { items: result.invoices, total: result.total, totalPages: result.totalPages } }, query.limit) : Promise.resolve({ items: [], total: 0 }),
  ])
  return { transactions: payments.items, invoices: invoices.items, total: payments.total + invoices.total }
}
export const createFinanceInvoice = async (input: Record<string, unknown>) => read<FinanceInvoice>(await authenticatedRequest('/finance/invoices', { method: 'POST', body: JSON.stringify(input) }), 'Could not create invoice')
export const recordFinancePayment = async (input: Record<string, unknown>) => read<{ id: string; receipt: FinanceReceipt }>(await authenticatedRequest('/finance/payments/manual', { method: 'POST', body: JSON.stringify(input) }), 'Could not record payment')
export const loadFinanceTransaction = async (id: string) => read<FinanceTransaction & { receipt: FinanceReceipt | null; notes: string | null; createdAt: string; capturedBy: { name: string; email: string } | null }>(await authenticatedRequest(`/finance/transactions/${encodeURIComponent(id)}`), 'Could not load transaction')
export const loadFinanceReceipt = async (id: string) => read<FinanceReceipt>(await authenticatedRequest(`/finance/transactions/${encodeURIComponent(id)}/receipt`), 'Could not load receipt')
