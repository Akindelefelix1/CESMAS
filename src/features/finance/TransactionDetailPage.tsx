import { ArrowLeft, ArrowUpRight, Banknote, Check, ChevronRight, CircleDollarSign, Clock3, FileCheck2, Hash, ReceiptText, UserRound } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { PageHeading } from '@/shared/PageHeading'
import { getFinanceTransactions, type FinanceTransaction } from './finance-store'
import './transaction-detail.css'

type Transaction = FinanceTransaction
function routeId(transaction: Transaction) { return (transaction.id ?? transaction.name.replaceAll(' ', '-')).replaceAll('/', '-') }

export default function TransactionDetailPage() {
  const { transactionId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const routeState = location.state as { transaction?: Transaction } | null
  const transaction = routeState?.transaction ?? getFinanceTransactions().find((item) => routeId(item) === transactionId)
  if (!transaction) return <div className="page"><PageHeading eyebrow="FINANCE" title="Transaction not found" description="This transaction is not available in the current sample dataset." actions={<button className="button secondary" onClick={() => navigate('/finance')}><ArrowLeft size={15}/> Finance</button>}/></div>

  const successful = transaction.status === 'Successful'
  const reference = transaction.id ?? `PAY-${routeId(transaction).slice(-8).toUpperCase()}`
  const channel = transaction.purpose.toLowerCase().includes('application') ? 'CephasPay · Card payment' : 'CephasPay · Bank transfer'

  return <div className="page transaction-detail-page"><PageHeading eyebrow="PAYMENT RECORD" title="Transaction details" description="Payment receipt, student account and reconciliation information." actions={<button className="button secondary" onClick={() => navigate('/finance')}><ArrowLeft size={15}/> All transactions</button>}/>
    <section className="transaction-receipt-banner card"><div className="transaction-receipt-icon"><ReceiptText size={21}/></div><div className="transaction-receipt-main"><span>TRANSACTION REFERENCE</span><h2>{reference}</h2><p>{transaction.purpose}</p></div><span className={`badge ${successful ? 'success' : 'pending'}`}>{transaction.status}</span></section>
    <section className="transaction-summary-grid"><div className="card transaction-summary-card"><span>Amount paid</span><strong>₦{transaction.amount.toLocaleString('en-NG')}</strong><small>NGN · Nigerian Naira</small></div><div className="card transaction-summary-card"><span>Payment date</span><strong>{transaction.time}</strong><small>2026/2027 academic session</small></div><div className="card transaction-summary-card"><span>Payment channel</span><strong>{channel}</strong><small>Secure payment gateway</small></div></section>
    <div className="transaction-detail-layout"><section className="card transaction-info-card"><div className="transaction-section-heading"><span><UserRound size={17}/></span><div><h2>Student and payment information</h2><p>Account details linked to this transaction</p></div></div><dl className="transaction-info-grid"><div><dt>Student name</dt><dd>{transaction.name}</dd></div><div><dt>Student reference</dt><dd>{transaction.id ?? 'Not linked'}</dd></div><div><dt>Payment for</dt><dd>{transaction.purpose}</dd></div><div><dt>Payment method</dt><dd>{channel}</dd></div><div><dt>Transaction reference</dt><dd>{reference}</dd></div><div><dt>Currency</dt><dd>Nigerian Naira (NGN)</dd></div></dl><div className="transaction-breakdown"><h3>Payment breakdown</h3><div><span>{transaction.purpose}</span><b>₦{transaction.amount.toLocaleString('en-NG')}</b></div><div className="transaction-breakdown-total"><span>Total</span><b>₦{transaction.amount.toLocaleString('en-NG')}</b></div></div></section>
      <aside className="transaction-side-column"><section className="card transaction-status-card"><div className="transaction-section-heading"><span className={successful ? 'green' : 'amber'}><CircleDollarSign size={17}/></span><div><h2>Payment status</h2><p>Processing and reconciliation</p></div></div><div className="transaction-timeline"><div className="complete"><i><Check size={12}/></i><span><b>Payment initiated</b><small>{transaction.time}</small></span></div><div className={successful ? 'complete' : 'current'}><i>{successful ? <Check size={12}/> : <Clock3 size={12}/>}</i><span><b>{successful ? 'Payment confirmed' : 'Awaiting confirmation'}</b><small>{successful ? 'Gateway confirmed payment' : 'Payment is being verified'}</small></span></div><div className={successful ? 'complete' : ''}><i>{successful ? <Check size={12}/> : <Hash size={12}/>}</i><span><b>Ledger reconciliation</b><small>{successful ? 'Matched to student account' : 'Pending reconciliation'}</small></span></div></div></section><section className="card transaction-ledger-card"><div className="transaction-section-heading"><span><FileCheck2 size={17}/></span><div><h2>Ledger entry</h2><p>Finance reconciliation record</p></div></div><div className="transaction-ledger-value"><span>Account status</span><b className={successful ? 'ledger-success' : 'ledger-pending'}>{successful ? 'Reconciled' : 'Pending'}</b></div><div className="transaction-ledger-value"><span>Academic session</span><b>2026/2027</b></div><div className="transaction-ledger-value"><span>Source</span><b>Student portal</b></div></section></aside></div>
    <div className="transaction-return"><button className="text-link" onClick={() => navigate('/finance')}>Back to finance <ChevronRight size={14}/><ArrowUpRight size={13}/></button><span><Banknote size={14}/> Payment records are read-only in this preview.</span></div>
  </div>
}
