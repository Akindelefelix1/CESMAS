import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, Bell, Check, ChevronLeft, ChevronRight, CreditCard, Download, Ellipsis, Eye, Filter, Plus, Search, Wallet, X, ReceiptText } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import ActionDialog from '@/shared/ActionDialog'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { createFinanceInvoice, loadFinanceAccounts, loadFinanceDashboard, loadFinanceLedgerPrefix, recordFinancePayment, type FinanceAccount, type FinanceDashboard, type FinanceInvoice, type FinanceTransaction } from './finance-api'
import './finance-page.css'

type FinanceTab = 'Student accounts' | 'Transactions & invoices'
type Row = { kind: 'transaction'; id: string; studentName: string; studentId: string | null; purpose: string; amount: number; currency: string; status: string; time: string; receiptAvailable: boolean; reference: string } | { kind: 'invoice'; id: string; studentName: string; studentId: string; purpose: string; amount: number; currency: string; status: string; time: string; receiptAvailable: false; reference: string; balance: number }
const pageSize = 10
const money = (value: number, currency = 'NGN') => new Intl.NumberFormat('en-NG', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const currencyLabel = (currency = 'NGN') => currency === 'NGN' ? String.fromCharCode(0x20a6) : currency
function FinanceMetric({ title, value, detail, icon, tone }: { title: string; value: string; detail: string; icon: React.ReactNode; tone: string }) { return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span>{detail}</span></div></div> }

export default function FinancePage() {
  const [summary, setSummary] = useState<FinanceDashboard | null>(null)
  const [accounts, setAccounts] = useState<FinanceAccount[]>([])
  const [accountTotal, setAccountTotal] = useState(0)
  const [accountPages, setAccountPages] = useState(1)
  const [ledgerTotal, setLedgerTotal] = useState(0)
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([])
  const [invoices, setInvoices] = useState<FinanceInvoice[]>([])
  const [tab, setTab] = useState<FinanceTab>('Student accounts')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [owingOnly, setOwingOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const requestVersion = useRef(0)
  const [saving, setSaving] = useState(false)
  const [invoiceOpen, setInvoiceOpen] = useState(false)
  const [paymentAccount, setPaymentAccount] = useState<FinanceAccount | null>(null)
  const [paymentInvoice, setPaymentInvoice] = useState<FinanceInvoice | null>(null)
  const [detailAccount, setDetailAccount] = useState<FinanceAccount | null>(null)
  const [actionAccount, setActionAccount] = useState<FinanceAccount | null>(null)
  const [studentNumber, setStudentNumber] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [invoiceStudentOptions, setInvoiceStudentOptions] = useState<FinanceAccount[]>([])
  const [purpose, setPurpose] = useState('Tuition fee')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [method, setMethod] = useState('CASH')
  const [providerReference, setProviderReference] = useState('')
  const [receivedAt, setReceivedAt] = useState('')
  const [notes, setNotes] = useState('')
  const navigate = useNavigate()
  const dialogRef = useDialogAccessibility(invoiceOpen || paymentAccount !== null || paymentInvoice !== null || detailAccount !== null, () => { setInvoiceOpen(false); setPaymentAccount(null); setPaymentInvoice(null); setDetailAccount(null) })

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current
    setLoading(true); setLoadError('')
    try {
      const [metrics, accountResult, ledger] = await Promise.all([
        loadFinanceDashboard(),
        loadFinanceAccounts({ search: query, owingOnly, page, pageSize }),
        tab === 'Transactions & invoices' ? loadFinanceLedgerPrefix({ search: query, status, limit: page * pageSize }) : Promise.resolve({ transactions: [], invoices: [], total: 0 }),
      ])
      if (version !== requestVersion.current) return
      setSummary(metrics); setAccounts(accountResult.accounts); setAccountTotal(accountResult.total); setAccountPages(Math.max(1, accountResult.totalPages)); setTransactions(ledger.transactions); setInvoices(ledger.invoices); setLedgerTotal(ledger.total)
    } catch (error) { if (version === requestVersion.current) setLoadError(error instanceof Error ? error.message : 'Could not load finance records.') }
    finally { if (version === requestVersion.current) setLoading(false) }
  }, [query, owingOnly, page, status, tab])
  useEffect(() => { void refresh(); return () => { requestVersion.current += 1 } }, [refresh])
  useEffect(() => {
    if (!invoiceOpen) return
    let active = true
    const timer = window.setTimeout(() => { void loadFinanceAccounts({ search: studentSearch, page: 1, pageSize: 50 }).then((result) => { if (active) setInvoiceStudentOptions(result.accounts) }).catch(() => { if (active) setInvoiceStudentOptions([]) }) }, 200)
    return () => { active = false; window.clearTimeout(timer) }
  }, [invoiceOpen, studentSearch])

  const rows = useMemo<Row[]>(() => [
    ...transactions.map((item) => ({ kind: 'transaction' as const, id: item.id, studentName: item.name, studentId: item.studentId, purpose: item.purpose, amount: item.amount, currency: item.currency, status: item.status, time: item.time, receiptAvailable: item.receiptAvailable, reference: item.reference })),
    ...invoices.filter((item) => item.status !== 'PAID' && item.status !== 'VOID').map((item) => ({ kind: 'invoice' as const, id: item.id, studentName: item.studentName, studentId: item.studentId, purpose: `${item.purpose} · ${item.invoiceNumber}`, amount: item.amount, balance: item.balance, currency: item.currency, status: item.status === 'PARTIALLY_PAID' ? 'Partially paid' : 'Invoice open', time: item.createdAt, receiptAvailable: false as const, reference: item.invoiceNumber })),
  ].sort((a, b) => b.time.localeCompare(a.time)), [transactions, invoices])
  const visibleRows = rows
  const pages = Math.max(1, Math.ceil(ledgerTotal / pageSize))
  const visibleRowsPage = visibleRows.slice((page - 1) * pageSize, page * pageSize)
  const accountRows = accounts
  const exportCsv = () => {
    const data = tab === 'Student accounts' ? [['Student ID', 'Student', 'Email', 'Programme', 'Level', 'Paid', 'Outstanding'], ...accountRows.map((item) => [item.studentId, item.name, item.email, item.programme, item.level ?? 'Professional programme', String(item.paid), String(item.balance)])] : [['Type', 'Reference', 'Student', 'Student ID', 'Purpose', 'Amount', 'Currency', 'Status', 'Time'], ...visibleRows.map((item) => [item.kind, item.reference, item.studentName, item.studentId ?? '', item.purpose, String(item.amount), item.currency, item.status, item.time])]
    const csv = data.map((row) => row.map((cell) => { const safe = /^[\t\r ]*[=+@-]/.test(cell) ? `'${cell}` : cell; return `"${safe.replaceAll('"', '""')}"` }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'finance-records.csv'; link.click(); URL.revokeObjectURL(url); toast.success('Finance records downloaded')
  }
  const openPayment = (account: FinanceAccount, invoice?: FinanceInvoice) => { setPaymentAccount(account); setPaymentInvoice(invoice ?? null); setMethod('CASH'); setProviderReference(''); setReceivedAt(''); setNotes(''); setPurpose(invoice?.purpose ?? 'Tuition fee'); setAmount(invoice ? String(invoice.balance) : '') }
  const payInvoice = async (invoiceId: string) => {
    const invoice = invoices.find((item) => item.id === invoiceId)
    if (!invoice) return
    try {
      const result = await loadFinanceAccounts({ search: invoice.studentId, page: 1, pageSize: 100 })
      const account = result.accounts.find((item) => item.studentId === invoice.studentId)
      if (!account) throw new Error('Could not find the invoice student account. Refresh and try again.')
      openPayment(account, invoice)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not open payment entry.') }
  }
  const submitInvoice = async () => {
    const value = Number(amount)
    if (!studentNumber || purpose.trim().length < 2 || !Number.isFinite(value) || value <= 0) { toast.error('Choose a student, purpose, and valid amount.'); return }
    setSaving(true)
    try { await createFinanceInvoice({ studentNumber, purpose: purpose.trim(), description: description.trim() || purpose.trim(), amount: value, dueDate: dueDate || undefined }); window.dispatchEvent(new Event('cesmas-finance-changed')); toast.success('Invoice created and added to the student balance.'); setInvoiceOpen(false); setAmount(''); setDescription(''); setDueDate(''); await refresh() }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not create invoice.') }
    finally { setSaving(false) }
  }
  const submitPayment = async () => {
    if (!paymentAccount) return
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) { toast.error('Enter a valid payment amount.'); return }
    setSaving(true)
    try {
      const result = await recordFinancePayment({ studentNumber: paymentAccount.studentId, invoiceId: paymentInvoice?.id, purpose: purpose.trim() || paymentInvoice?.purpose || 'Student account payment', amount: value, method, providerReference: providerReference.trim() || undefined, receivedAt: receivedAt ? new Date(receivedAt).toISOString() : undefined, notes: notes.trim() || undefined, currency: paymentInvoice?.currency ?? paymentAccount.currency })
      window.dispatchEvent(new Event('cesmas-finance-changed')); toast.success('Payment recorded and receipt issued.', { description: result.receipt?.receiptNumber }); setPaymentAccount(null); setPaymentInvoice(null); navigate(`/finance/transaction/${result.id}`); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not record payment.') }
    finally { setSaving(false) }
  }
  const sendReminder = (account: FinanceAccount) => {
    if (!account.email) { toast.error('This student has no email address on record.'); return }
    const subject = encodeURIComponent('Outstanding student account balance')
    const body = encodeURIComponent(`Dear ${account.name},\n\nOur records show an outstanding balance of ${money(account.balance, account.currency)} for your ${account.programme} account. Please contact the Finance Office if you have already paid.\n\nRegards,\nFinance Office`)
    window.location.href = `mailto:${encodeURIComponent(account.email)}?subject=${subject}&body=${body}`
  }
  const switchTab = (next: FinanceTab) => { setTab(next); setQuery(''); setPage(1); setStatus('All statuses') }

  return <div className="page finance-page" aria-busy={loading}><ActionDialog open={Boolean(actionAccount)} title="Student account actions" description={actionAccount ? `${actionAccount.name} · ${actionAccount.studentId}` : undefined} onClose={() => setActionAccount(null)} actions={actionAccount ? [{ label: 'View account details', icon: <Eye size={15}/>, onSelect: () => setDetailAccount(actionAccount) }, ...(actionAccount.balance > 0 ? [{ label: 'Send payment reminder', icon: <Bell size={15}/>, onSelect: () => void sendReminder(actionAccount) }, { label: 'Record payment', icon: <ReceiptText size={15}/>, onSelect: () => openPayment(actionAccount) }] : [])] : []}/>
    <PageHeading eyebrow="INSTITUTION" title="Finance" description="Review student account balances, invoices and verified payment records." actions={<><button className="button secondary" onClick={exportCsv}><Download size={15}/> Export</button><button className="button primary" onClick={() => { setQuery(''); setPage(1); setStudentNumber(''); setStudentSearch(''); setInvoiceOpen(true) }}><Plus size={16}/> Create invoice</button></>}/>
    <section className="metric-grid"><FinanceMetric title="Outstanding fees" value={money(summary?.outstanding ?? 0, summary?.currency)} detail={`${summary?.studentsWithBalances ?? 0} students have a balance due`} icon={<CreditCard size={17}/>} tone="amber"/><FinanceMetric title="Collected payments" value={money(summary?.collected ?? 0, summary?.currency)} detail={`${summary?.successfulPayments ?? 0} confirmed records`} icon={<Wallet size={17}/>} tone="green"/><FinanceMetric title="Students with balances" value={String(summary?.studentsWithBalances ?? 0)} detail={`of ${summary?.studentCount ?? 0} student accounts`} icon={<Activity size={17}/>} tone="blue"/><FinanceMetric title="Pending payments" value={String(summary?.pendingPayments ?? 0)} detail="Unconfirmed transactions and open invoices" icon={<Check size={17}/>} tone="purple"/></section>
    <section className="card finance-ledger"><div className="finance-tabs" role="tablist" aria-label="Finance records">{(['Student accounts', 'Transactions & invoices'] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => switchTab(item)}>{item}</button>)}</div>
      <div className="card-head"><div><h2>{tab}</h2><p>{tab === 'Student accounts' ? 'Live account balances, payment totals and student contact details.' : 'Verified receipts, recorded payments and invoices awaiting payment.'}</p></div><button className="button secondary small" onClick={() => { setQuery(''); setOwingOnly(false); setStatus('All statuses'); setPage(1) }}><Filter size={14}/> Clear filters</button></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search finance records" placeholder={tab === 'Student accounts' ? 'Search student, ID or programme' : 'Search student, reference or payment'} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label>{tab === 'Student accounts' ? <label className="finance-overdue-toggle"><input type="checkbox" checked={owingOnly} onChange={(event) => { setOwingOnly(event.target.checked); setPage(1) }}/> Owing a balance only</label> : <select className="select-small" aria-label="Filter transactions by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option>All statuses</option><option>Successful</option><option>Pending</option><option>Failed</option><option>Refunded</option><option>Invoice open</option><option>Partially paid</option></select>}</div>
      {loadError && <div className="empty" role="alert">{loadError} <button className="text-link" onClick={() => void refresh()}>Try again</button></div>}
      {loading && !loadError ? <div className="empty">Loading finance records…</div> : tab === 'Student accounts' ? <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>PROGRAMME / LEVEL</th><th>PAYMENTS RECEIVED</th><th>AMOUNT OWED</th><th>ACCOUNT</th><th>ACTIONS</th></tr></thead><tbody>{accountRows.map((account) => <tr key={account.id}><td><b>{account.name}</b><small>{account.studentId} · {account.email}</small></td><td>{account.programme}<small>{account.level ?? 'Professional programme'}</small></td><td>{money(account.paid, account.currency)}<small>{account.paymentCount} confirmed payment{account.paymentCount === 1 ? '' : 's'}</small></td><td className={account.balance > 0 ? 'finance-amount-due' : 'amount'}>{money(account.balance, account.currency)}{account.balance > 0 && <small>Outstanding</small>}</td><td><span className={`badge ${account.balance > 0 ? 'pending' : 'success'}`}>{account.balance > 0 ? 'Payment due' : 'Clear'}</span></td><td><button className="button secondary small" aria-label={`Actions for ${account.name}`} onClick={() => setActionAccount(account)}><Ellipsis size={14}/> Actions</button></td></tr>)}</tbody></table>{!accountRows.length && !loadError && <div className="empty">No student accounts match these filters.</div>}</div> : <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>REFERENCE</th><th>PAYMENT FOR</th><th>AMOUNT</th><th>STATUS</th><th>TIME</th><th>ACTION</th></tr></thead><tbody>{visibleRowsPage.map((row) => <tr key={`${row.kind}-${row.id}`}><td><b>{row.studentName}</b><small>{row.studentId ?? 'Applicant account'}</small></td><td>{row.reference}</td><td>{row.purpose}</td><td className="amount">{money(row.kind === 'invoice' ? row.balance : row.amount, row.currency)}{row.kind === 'invoice' && <small>remaining of {money(row.amount, row.currency)}</small>}</td><td><span className={`badge ${row.status === 'Successful' ? 'success' : 'pending'}`}>{row.status}</span></td><td className="muted">{new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(row.time))}</td><td className="row-actions">{row.kind === 'invoice' ? <button className="button secondary small" onClick={() => void payInvoice(row.id)}>Record payment</button> : <>{row.receiptAvailable && <button className="button secondary small" onClick={() => navigate(`/finance/transaction/${row.id}`)}><ReceiptText size={14}/> Receipt</button>}<button className="icon-button" aria-label={`View transaction ${row.reference}`} onClick={() => navigate(`/finance/transaction/${row.id}`)}><Eye size={15}/></button></>}</td></tr>)}</tbody></table>{!visibleRowsPage.length && !loadError && <div className="empty">No payments or invoices match these filters.</div>}</div>}
      <div className="pagination"><span>Page {page} of {tab === 'Student accounts' ? accountPages : pages} · {tab === 'Student accounts' ? accountTotal : ledgerTotal} records</span><div><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={loading || (tab === 'Student accounts' ? page >= accountPages : page >= pages)} onClick={() => setPage((current) => current + 1)}>Next <ChevronRight size={15}/></button></div></div>
    </section>

    {invoiceOpen && <div className="modal-backdrop" onClick={() => setInvoiceOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="invoice-dialog-title">Create student invoice</h2><p>Creates a durable invoice and adds the amount to the student balance.</p></div><button className="icon-button" onClick={() => setInvoiceOpen(false)} aria-label="Close dialog"><X size={18}/></button></div><label className="form-label">Find student<input autoFocus value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search name, student number or email"/></label><label className="form-label">Student<select value={studentNumber} onChange={(event) => setStudentNumber(event.target.value)}><option value="">Choose a student</option>{invoiceStudentOptions.map((item) => <option key={item.id} value={item.studentId}>{item.name} · {item.studentId}</option>)}</select></label><label className="form-label">Invoice for<select value={purpose} onChange={(event) => setPurpose(event.target.value)}><option>Tuition fee</option><option>Acceptance fee</option><option>Accommodation</option><option>Examination fee</option><option>Other fee</option></select></label><label className="form-label">Description<input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Fee details shown on the receipt"/></label><label className="form-label">Amount ({currencyLabel(summary?.currency)})<input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="e.g. 250000"/></label><label className="form-label">Due date<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)}/></label><div className="modal-actions"><button className="button secondary" onClick={() => setInvoiceOpen(false)}>Cancel</button><button className="button primary" disabled={saving} onClick={() => void submitInvoice()}>{saving ? 'Saving…' : 'Create invoice'}</button></div></section></div>}
    {(paymentAccount || paymentInvoice) && paymentAccount && <div className="modal-backdrop" onClick={() => { setPaymentAccount(null); setPaymentInvoice(null) }}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="payment-dialog-title">Record received payment</h2><p>{paymentAccount.name} · {paymentAccount.studentId}{paymentInvoice ? ` · ${paymentInvoice.invoiceNumber}` : ''}</p></div><button className="icon-button" onClick={() => { setPaymentAccount(null); setPaymentInvoice(null) }} aria-label="Close dialog"><X size={18}/></button></div><p className="finance-reminder-balance"><span>{paymentInvoice ? 'Invoice balance' : 'Student outstanding balance'}</span><b>{money(paymentInvoice?.balance ?? paymentAccount.balance)}</b></p><label className="form-label">Payment purpose<input value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={120}/></label><label className="form-label">Amount received ({currencyLabel(paymentAccount.currency)})<input type="number" min="0.01" step="0.01" max={paymentInvoice?.balance ?? paymentAccount.balance} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Enter amount received"/></label><label className="form-label">Payment method<select value={method} onChange={(event) => setMethod(event.target.value)}><option value="CASH">Cash</option><option value="BANK_TRANSFER">Bank transfer</option><option value="POS">POS</option><option value="CHEQUE">Cheque</option><option value="MOBILE_MONEY">Mobile money</option><option value="OTHER">Other</option></select></label><label className="form-label">Bank / provider reference<input value={providerReference} onChange={(event) => setProviderReference(event.target.value)} placeholder="Optional reference, cheque or POS receipt number" maxLength={120}/></label><label className="form-label">Received at<input type="datetime-local" value={receivedAt} onChange={(event) => setReceivedAt(event.target.value)}/></label><label className="form-label">Notes<input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional reconciliation notes" maxLength={1000}/></label><p className="finance-reminder-note">Saving creates an immutable payment record and numbered receipt; the student balance and linked invoice are updated together.</p><div className="modal-actions"><button className="button secondary" onClick={() => { setPaymentAccount(null); setPaymentInvoice(null) }}>Cancel</button><button className="button primary" disabled={saving} onClick={() => void submitPayment()}>{saving ? 'Saving…' : 'Record payment & issue receipt'}</button></div></section></div>}
    {detailAccount && <div className="modal-backdrop" onClick={() => setDetailAccount(null)}><section ref={dialogRef} className="modal finance-account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="account-dialog-title">Student payment account</h2><p>{detailAccount.name} · {detailAccount.studentId}</p></div><button className="icon-button" onClick={() => setDetailAccount(null)} aria-label="Close student payment account"><X size={18}/></button></div><dl className="finance-account-details"><div><dt>Email</dt><dd>{detailAccount.email}</dd></div><div><dt>Programme / level</dt><dd>{detailAccount.programme} · {detailAccount.level ?? 'Professional programme'}</dd></div><div><dt>Student status</dt><dd>{detailAccount.status}</dd></div><div><dt>Payments received</dt><dd>{money(detailAccount.paid)} · {detailAccount.paymentCount} records</dd></div><div><dt>Outstanding balance</dt><dd>{money(detailAccount.balance)}</dd></div></dl><h3>Latest receipts</h3><div className="finance-account-history">{transactions.filter((item) => item.studentId === detailAccount.studentId && item.receiptAvailable).slice(0, 10).map((item) => <div key={item.id}><span><b>{item.purpose}</b><small>{item.time} · {item.receiptNumber}</small></span><span><b>{money(item.amount, item.currency)}</b><button className="text-link" onClick={() => navigate(`/finance/transaction/${item.id}`)}>View receipt</button></span></div>)}{!transactions.some((item) => item.studentId === detailAccount.studentId && item.receiptAvailable) && <p>No confirmed payment receipts are linked to this student yet.</p>}</div></section></div>}
  </div>
}

