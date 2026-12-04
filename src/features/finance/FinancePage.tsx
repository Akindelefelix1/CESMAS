import { useEffect, useMemo, useState } from 'react'
import { Activity, Bell, Check, ChevronLeft, ChevronRight, CreditCard, Download, Eye, Filter, Plus, Search, Wallet, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { students } from '@/mocks/data'
import type { Student } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { financeTransactionsStorageKey, getFinanceTransactions, getPaymentReminders, paymentRemindersStorageKey, saveFinanceTransactions, savePaymentReminders, type FinanceTransaction, type PaymentReminder } from './finance-store'
import './finance-page.css'

type FinanceTab = 'Student accounts' | 'Transactions & invoices'
const pageSize = 6
const money = (value: number) => `₦${value.toLocaleString('en-NG')}`

function FinanceMetric({ title, value, detail, icon, tone }: { title: string; value: string; detail: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span>{detail}</span></div></div>
}

export default function FinancePage() {
  const [records, setRecords] = useState<FinanceTransaction[]>(getFinanceTransactions)
  const [reminders, setReminders] = useState<PaymentReminder[]>(getPaymentReminders)
  const [tab, setTab] = useState<FinanceTab>('Student accounts')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [owingOnly, setOwingOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [invoiceOpen, setInvoiceOpen] = useState(false)
  const [studentName, setStudentName] = useState('')
  const [purpose, setPurpose] = useState('Tuition fee')
  const [amount, setAmount] = useState('')
  const [reminderStudent, setReminderStudent] = useState<Student | null>(null)
  const [reminderEmail, setReminderEmail] = useState('')
  const [detailStudent, setDetailStudent] = useState<Student | null>(null)
  const navigate = useNavigate()
  const dialogRef = useDialogAccessibility(invoiceOpen || reminderStudent !== null || detailStudent !== null, () => { setInvoiceOpen(false); setReminderStudent(null); setDetailStudent(null) })

  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === financeTransactionsStorageKey || event.key === null) setRecords(getFinanceTransactions())
      if (event.key === paymentRemindersStorageKey || event.key === null) setReminders(getPaymentReminders())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  const accounts = useMemo(() => students.map((student) => {
    const history = records.filter((record) => record.studentId === student.id || record.id === student.id)
    const paid = history.filter((record) => record.status === 'Successful').reduce((total, record) => total + record.amount, 0)
    const pendingInvoice = history.filter((record) => record.status === 'Pending' && record.id?.startsWith('INV-')).reduce((total, record) => total + record.amount, 0)
    const lastReminder = reminders.find((reminder) => reminder.studentId === student.id)
    return { student, history, paid, balance: student.balance + pendingInvoice, lastReminder }
  }), [records, reminders])

  const visibleAccounts = accounts.filter(({ student, balance }) =>
    (!owingOnly || balance > 0)
    && `${student.name} ${student.id} ${student.programme} ${student.level}`.toLowerCase().includes(query.trim().toLowerCase()))
  const visibleTransactions = records.filter((record) =>
    `${record.name} ${record.id ?? ''} ${record.studentId ?? ''} ${record.purpose}`.toLowerCase().includes(query.trim().toLowerCase())
    && (status === 'All statuses' || record.status === status))
  const pages = Math.max(1, Math.ceil((tab === 'Student accounts' ? visibleAccounts.length : visibleTransactions.length) / pageSize))
  const visibleAccountsPage = visibleAccounts.slice((page - 1) * pageSize, page * pageSize)
  const visibleTransactionsPage = visibleTransactions.slice((page - 1) * pageSize, page * pageSize)
  const totalOutstanding = accounts.reduce((total, account) => total + account.balance, 0)
  const studentsOwing = accounts.filter((account) => account.balance > 0).length
  const totalCollected = records.filter((record) => record.status === 'Successful').reduce((total, record) => total + record.amount, 0)

  const switchTab = (next: FinanceTab) => { setTab(next); setQuery(''); setPage(1); setStatus('All statuses') }
  const exportCsv = () => {
    const rows = tab === 'Student accounts'
      ? [['Student ID', 'Student', 'Programme', 'Level', 'Paid (NGN)', 'Outstanding (NGN)', 'Last reminder'], ...visibleAccounts.map(({ student, paid, balance, lastReminder }) => [student.id, student.name, student.programme, student.level, String(paid), String(balance), lastReminder?.preparedAt ?? ''])]
      : [['Student', 'Student ID', 'Payment for', 'Amount (NGN)', 'Status', 'Time'], ...visibleTransactions.map((record) => [record.name, record.studentId ?? '', record.purpose, String(record.amount), record.status, record.time])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = tab === 'Student accounts' ? 'student-account-balances.csv' : 'finance-transactions.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Finance report downloaded')
  }

  const createInvoice = () => {
    const value = Number(amount)
    if (studentName.trim().length < 3) { toast.error('Enter a student name'); return }
    if (!Number.isFinite(value) || value <= 0) { toast.error('Enter a valid invoice amount'); return }
    const linkedStudent = students.find((item) => item.name.trim().toLowerCase() === studentName.trim().toLowerCase())
    const invoice: FinanceTransaction = { id: `INV-${String(Date.now()).slice(-6)}`, ...(linkedStudent ? { studentId: linkedStudent.id } : {}), name: studentName.trim(), purpose, amount: value, time: 'Just now', status: 'Pending' }
    const next = [invoice, ...records]
    saveFinanceTransactions(next); setRecords(next); setStudentName(''); setPurpose('Tuition fee'); setAmount(''); setInvoiceOpen(false); setQuery(''); setPage(1)
    toast.success('Invoice added to pending transactions')
  }

  const markInvoiceReceived = (invoice: FinanceTransaction) => {
    if (!invoice.id?.startsWith('INV-') || invoice.status !== 'Pending') return
    const next = records.map((record) => record.id === invoice.id ? { ...record, status: 'Successful', time: 'Received just now' } : record)
    saveFinanceTransactions(next); setRecords(next)
    toast.success('Invoice marked as paid', { description: `${invoice.name} · ${money(invoice.amount)}` })
  }

  const openReminder = (student: Student) => {
    const history = records.find((record) => (record.studentId === student.id || record.id === student.id) && record.email)?.email ?? reminders.find((reminder) => reminder.studentId === student.id)?.email ?? ''
    setReminderStudent(student); setReminderEmail(history)
  }

  const sendReminder = () => {
    if (!reminderStudent || !reminderEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reminderEmail.trim())) { toast.error('Enter a valid student email address'); return }
    const balance = accounts.find((item) => item.student.id === reminderStudent.id)?.balance ?? reminderStudent.balance
    const subject = encodeURIComponent('Outstanding student account balance')
    const body = encodeURIComponent(`Dear ${reminderStudent.name},\n\nOur records show an outstanding balance of ${money(balance)} for your ${reminderStudent.programme} account. Please sign in to the student portal or contact the Finance Office if you have already paid.\n\nRegards,\nCephas University Finance Office`)
    const reminder: PaymentReminder = { id: `REM-${Date.now()}`, studentId: reminderStudent.id, studentName: reminderStudent.name, email: reminderEmail.trim(), amount: balance, preparedAt: new Date().toISOString() }
    const next = [reminder, ...reminders]
    savePaymentReminders(next); setReminders(next)
    window.location.href = `mailto:${encodeURIComponent(reminderEmail.trim())}?subject=${subject}&body=${body}`
    setReminderStudent(null)
    toast.success('Payment reminder opened in your email app')
  }

  const openTransaction = (record: FinanceTransaction, index: number) => {
    const routeId = (record.id ?? `${record.name}-${index}`).replaceAll('/', '-')
    navigate(`/finance/transaction/${routeId}`, { state: { transaction: record } })
  }

  return <div className="page finance-page">
    <PageHeading eyebrow="INSTITUTION" title="Finance" description="Review student account balances, payment history and outstanding fees. Send reminders for unpaid balances." actions={<><button className="button secondary" onClick={exportCsv}><Download size={15}/> Export</button><button className="button primary" onClick={() => setInvoiceOpen(true)}><Plus size={16}/> Create invoice</button></>}/>
    <section className="metric-grid"><FinanceMetric title="Outstanding fees" value={money(totalOutstanding)} detail={`${studentsOwing} students have a balance due`} icon={<CreditCard size={17}/>} tone="amber"/><FinanceMetric title="Collected payments" value={money(totalCollected)} detail="Successful payment records" icon={<Wallet size={17}/>} tone="green"/><FinanceMetric title="Students with balances" value={String(studentsOwing)} detail={`of ${students.length} student accounts`} icon={<Activity size={17}/>} tone="blue"/><FinanceMetric title="Pending payments" value={String(records.filter((record) => record.status === 'Pending').length)} detail="Invoices and payments awaiting confirmation" icon={<Check size={17}/>} tone="purple"/></section>
    <section className="card finance-ledger">
      <div className="finance-tabs" role="tablist" aria-label="Finance records">{(['Student accounts', 'Transactions & invoices'] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => switchTab(item)}>{item}</button>)}</div>
      <div className="card-head"><div><h2>{tab}</h2><p>{tab === 'Student accounts' ? 'Amounts owed, collected payments, account details and reminder history.' : 'Review payments and invoices recorded for student accounts.'}</p></div><button className="button secondary small" onClick={() => { setQuery(''); setOwingOnly(false); setStatus('All statuses'); setPage(1) }}><Filter size={14}/> Clear filters</button></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label={tab === 'Student accounts' ? 'Search student accounts' : 'Search payments'} placeholder={tab === 'Student accounts' ? 'Search student, ID or programme' : 'Search student, ID or payment'} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label>{tab === 'Student accounts' ? <label className="finance-overdue-toggle"><input type="checkbox" checked={owingOnly} onChange={(event) => { setOwingOnly(event.target.checked); setPage(1) }}/> Owing a balance only</label> : <select className="select-small" aria-label="Filter payments by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option>All statuses</option><option>Successful</option><option>Pending</option></select>}</div>
      {tab === 'Student accounts' ? <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>PROGRAMME / LEVEL</th><th>PAYMENTS RECEIVED</th><th>AMOUNT OWED</th><th>ACCOUNT</th><th>LAST REMINDER</th><th>ACTIONS</th></tr></thead><tbody>{visibleAccountsPage.map(({ student, history, paid, balance, lastReminder }) => <tr key={student.id}><td><b>{student.name}</b><small>{student.id}</small></td><td>{student.programme}<small>{student.level}</small></td><td>{money(paid)}<small>{history.length} payment record{history.length === 1 ? '' : 's'}</small></td><td className={balance > 0 ? 'finance-amount-due' : 'amount'}>{money(balance)}{balance > 0 && <small>Outstanding</small>}</td><td><span className={`badge ${balance > 0 ? 'pending' : 'success'}`}>{balance > 0 ? 'Payment due' : 'Clear'}</span></td><td>{lastReminder ? <><b>{new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(lastReminder.preparedAt))}</b><small>{lastReminder.email}</small></> : <span className="muted">No reminder recorded</span>}</td><td><div className="row-actions"><button className="icon-button" aria-label={`View payment details for ${student.name}`} onClick={() => setDetailStudent(student)}><Eye size={15}/></button>{balance > 0 && <button className="button secondary small" onClick={() => openReminder(student)}><Bell size={13}/> Remind</button>}</div></td></tr>)}</tbody></table>{visibleAccounts.length === 0 && <div className="empty">No student accounts match these filters.</div>}</div> : <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>PAYMENT FOR</th><th>AMOUNT</th><th>STATUS</th><th>TIME</th><th>ACTION</th></tr></thead><tbody>{visibleTransactionsPage.map((record, index) => <tr key={`${record.id ?? record.name}-${index}`}><td><b>{record.name}</b></td><td>{record.studentId ?? record.id ?? 'Not linked'}</td><td>{record.purpose}</td><td className="amount">{money(record.amount)}</td><td><span className={`badge ${record.status === 'Successful' ? 'success' : 'pending'}`}>{record.status}</span></td><td className="muted">{record.time}</td><td className="row-actions"><button className="icon-button" aria-label={`View transaction for ${record.name}`} onClick={() => openTransaction(record, index)}><Eye size={15}/></button>{record.id?.startsWith('INV-') && record.status === 'Pending' && <button className="button secondary small" onClick={() => markInvoiceReceived(record)}>Mark received</button>}</td></tr>)}</tbody></table>{visibleTransactions.length === 0 && <div className="empty">No payments match these filters.</div>}</div>}
      <div className="pagination"><span>Showing {tab === 'Student accounts' ? visibleAccountsPage.length ? (page - 1) * pageSize + 1 : 0 : visibleTransactionsPage.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, tab === 'Student accounts' ? visibleAccounts.length : visibleTransactions.length)} of {tab === 'Student accounts' ? visibleAccounts.length : visibleTransactions.length} records</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pages} onClick={() => setPage((current) => Math.min(pages, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {invoiceOpen && <div className="modal-backdrop" onClick={() => setInvoiceOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="invoice-dialog-title">Create invoice</h2><p>Creates a local invoice record. No payment is processed.</p></div><button className="icon-button" onClick={() => setInvoiceOpen(false)} aria-label="Close dialog"><X size={18}/></button></div><label className="form-label">Student name<input autoFocus value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder="e.g. Amara Okafor"/></label><label className="form-label">Invoice for<select value={purpose} onChange={(event) => setPurpose(event.target.value)}><option>Tuition fee</option><option>Acceptance fee</option><option>Accommodation</option><option>Examination fee</option></select></label><label className="form-label">Amount (₦)<input type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="e.g. 250000"/></label><div className="modal-actions"><button className="button secondary" onClick={() => setInvoiceOpen(false)}>Cancel</button><button className="button primary" onClick={createInvoice}>Add invoice</button></div></section></div>}
    {reminderStudent && <div className="modal-backdrop" onClick={() => setReminderStudent(null)}><section ref={dialogRef} className="modal finance-reminder-dialog" role="dialog" aria-modal="true" aria-labelledby="reminder-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="reminder-dialog-title">Payment reminder</h2><p>{reminderStudent.name} · {reminderStudent.id}</p></div><button className="icon-button" onClick={() => setReminderStudent(null)} aria-label="Close reminder"><X size={18}/></button></div><div className="finance-reminder-balance"><span>Outstanding balance</span><b>{money(accounts.find((item) => item.student.id === reminderStudent.id)?.balance ?? reminderStudent.balance)}</b></div><label className="form-label">Student email<input autoFocus type="email" value={reminderEmail} onChange={(event) => setReminderEmail(event.target.value)} placeholder="student@institution.edu.ng"/></label><p className="finance-reminder-note">This opens a prefilled reminder in the institution's email app. Confirm the address and send it there.</p><div className="modal-actions"><button className="button secondary" onClick={() => setReminderStudent(null)}>Cancel</button><button className="button primary" onClick={sendReminder}><Bell size={14}/> Send reminder</button></div></section></div>}
    {detailStudent && <div className="modal-backdrop" onClick={() => setDetailStudent(null)}><section ref={dialogRef} className="modal finance-account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="account-dialog-title">Student payment account</h2><p>{detailStudent.name} · {detailStudent.id}</p></div><button className="icon-button" onClick={() => setDetailStudent(null)} aria-label="Close student payment account"><X size={18}/></button></div><dl className="finance-account-details"><div><dt>Programme</dt><dd>{detailStudent.programme}</dd></div><div><dt>Level</dt><dd>{detailStudent.level}</dd></div><div><dt>Student status</dt><dd>{detailStudent.status}</dd></div><div><dt>Outstanding balance</dt><dd>{money(accounts.find((item) => item.student.id === detailStudent.id)?.balance ?? detailStudent.balance)}</dd></div></dl><h3>Payment records</h3><div className="finance-account-history">{accounts.find((item) => item.student.id === detailStudent.id)?.history.length ? accounts.find((item) => item.student.id === detailStudent.id)?.history.map((record) => <div key={record.id}><span><b>{record.purpose}</b><small>{record.time} · {record.id}</small></span><span><b>{money(record.amount)}</b><small>{record.status}</small></span></div>) : <p>No payment records have been linked to this student.</p>}</div></section></div>}
  </div>
}
