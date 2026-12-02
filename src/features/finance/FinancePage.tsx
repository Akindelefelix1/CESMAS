import { useMemo, useState } from 'react'
import { Activity, Check, ChevronLeft, ChevronRight, CreditCard, Download, Eye, Filter, Plus, Search, Wallet, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { transactions as initialTransactions } from '@/mocks/data'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'

type FinanceTransaction = typeof initialTransactions[number] & { id?: string }

function FinanceMetric({ title, value, change, detail, icon, tone }: { title: string; value: string; change: string; detail: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span className="positive">{change}</span><span>{detail}</span></div></div>
}

export default function FinancePage() {
  const pageSize = 5
  const [records, setRecords] = useState<FinanceTransaction[]>(initialTransactions)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [invoiceOpen, setInvoiceOpen] = useState(false)
  const [student, setStudent] = useState('')
  const [purpose, setPurpose] = useState('Tuition fee')
  const [amount, setAmount] = useState('')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()
  const dialogRef = useDialogAccessibility(invoiceOpen, () => setInvoiceOpen(false))

  const filtered = useMemo(() => records.filter((record) =>
    `${record.name} ${record.id ?? ''} ${record.purpose}`.toLowerCase().includes(query.trim().toLowerCase())
    && (status === 'All statuses' || record.status === status)), [records, query, status])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)

  const exportCsv = () => {
    const rows = [['Student', 'ID', 'Payment for', 'Amount (NGN)', 'Status', 'Time'], ...filtered.map((record) => [record.name, record.id ?? '', record.purpose, String(record.amount), record.status, record.time])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'finance-transactions.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Finance report downloaded')
  }

  const createInvoice = () => {
    const value = Number(amount)
    if (student.trim().length < 3) { toast.error('Enter a student name'); return }
    if (!Number.isFinite(value) || value <= 0) { toast.error('Enter a valid invoice amount'); return }
    setRecords((current) => [{ id: `INV-${String(Date.now()).slice(-6)}`, name: student.trim(), purpose, amount: value, time: 'Just now', status: 'Pending' }, ...current])
    setStudent(''); setPurpose('Tuition fee'); setAmount(''); setStatus('All statuses'); setQuery(''); setPage(1); setInvoiceOpen(false)
    toast.success('Sample invoice added to pending transactions')
  }

  return <div className="page">
    <PageHeading eyebrow="INSTITUTION" title="Finance" description="Monitor fee collection, payments and outstanding balances." actions={<><button className="button secondary" onClick={exportCsv}><Download size={15}/> Export</button><button className="button primary" onClick={() => setInvoiceOpen(true)}><Plus size={16}/> Create invoice</button></>} />
    <section className="metric-grid"><FinanceMetric title="Collected this session" value="₦842.6m" change="↑ 6.8%" detail="vs last session" icon={<Wallet size={17}/>} tone="green"/><FinanceMetric title="Outstanding fees" value="₦364.2m" change="↓ 2.1%" detail="across 6,214 students" icon={<CreditCard size={17}/>} tone="amber"/><FinanceMetric title="Transactions" value="12,840" change="↑ 11.2%" detail="this semester" icon={<Activity size={17}/>} tone="blue"/><FinanceMetric title="Reconciliation" value="98.4%" change="↑ 1.4%" detail="matched payments" icon={<Check size={17}/>} tone="purple"/></section>
    <section className="card transactions-card full-transactions"><div className="card-head"><div><h2>Transactions & invoices</h2><p>Recent tuition, levies and application payments · sample data</p></div><button className="button secondary" onClick={() => { setQuery(''); setStatus('All statuses'); setPage(1) }}><Filter size={15}/> Clear filters</button></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search payments" placeholder="Search student, ID or payment" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter payments by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option>All statuses</option><option>Successful</option><option>Pending</option></select></div>
      <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>PAYMENT FOR</th><th>AMOUNT</th><th>STATUS</th><th>TIME</th><th>ACTION</th></tr></thead><tbody>{visible.map((record, index) => <tr key={`${record.id ?? record.name}-${index}`}><td><b>{record.name}</b><small>{record.id ?? 'Sample payment'}</small></td><td>{record.purpose}</td><td className="amount">₦{record.amount.toLocaleString('en-NG')}</td><td><span className={`badge ${record.status === 'Successful' ? 'success' : 'pending'}`}>{record.status}</span></td><td className="muted">{record.time}</td><td><button className="icon-button" aria-label={`View transaction for ${record.name}`} onClick={() => navigate(`/finance/transaction/${(record.id ?? record.name.replaceAll(' ', '-')).replaceAll('/', '-')}`, { state: { transaction: record } })}><Eye size={15}/></button></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty">No payments match these filters.</div>}</div>
      <div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0}&#8211;{Math.min(page * pageSize, filtered.length)} of {filtered.length} transactions</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {invoiceOpen && <div className="modal-backdrop" onClick={() => setInvoiceOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="invoice-dialog-title">Create invoice</h2><p>Creates a local sample invoice. No payment is processed.</p></div><button className="icon-button" onClick={() => setInvoiceOpen(false)} aria-label="Close dialog"><X size={18}/></button></div><label className="form-label">Student name<input autoFocus value={student} onChange={(event) => setStudent(event.target.value)} placeholder="e.g. Amara Okafor"/></label><label className="form-label">Invoice for<select value={purpose} onChange={(event) => setPurpose(event.target.value)}><option>Tuition fee</option><option>Acceptance fee</option><option>Accommodation</option><option>Examination fee</option></select></label><label className="form-label">Amount (₦)<input type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="e.g. 250000"/></label><div className="modal-actions"><button className="button secondary" onClick={() => setInvoiceOpen(false)}>Cancel</button><button className="button primary" onClick={createInvoice}>Add invoice</button></div></section></div>}
  </div>
}
