import { useState } from 'react'
import { ArrowDownToLine, ArrowRight, GraduationCap, Plus, ShieldCheck, Wallet, X } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'

type Activity = { title: string; date: string; amount: number; status: 'Completed' | 'Under review' }
type Dialog = 'contribute' | 'withdraw' | 'apply' | 'plan' | null

function today() {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())
}

export default function CephasSavePage() {
  const navigate = useNavigate()
  const [balance, setBalance] = useState(482_000)
  const [goal] = useState(950_000)
  const [contribution, setContribution] = useState(25_000)
  const [amount, setAmount] = useState('')
  const [dialog, setDialog] = useState<Dialog>(null)
  const dialogRef = useDialogAccessibility(dialog !== null, () => setDialog(null))
  const [recurring, setRecurring] = useState(true)
  const [history, setHistory] = useState<Activity[]>([
    { title: 'Monthly contribution', date: '28 Nov 2026', amount: 25_000, status: 'Completed' },
    { title: 'Family contribution', date: '14 Nov 2026', amount: 50_000, status: 'Completed' },
    { title: 'Monthly contribution', date: '28 Oct 2026', amount: 25_000, status: 'Completed' },
  ])

  const exportHistory = () => {
    const rows = [['Activity', 'Date', 'Amount (NGN)', 'Status'], ...history.map((item) => [item.title, item.date, String(item.amount), item.status])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'cephassave-statement.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Savings statement downloaded')
  }

  const submit = () => {
    if (dialog === 'plan') {
      const newContribution = Number(amount)
      if (!Number.isFinite(newContribution) || newContribution < 1_000) { toast.error('Enter an amount of at least 1,000'); return }
      setContribution(newContribution); setAmount(''); setDialog(null); toast.success('Monthly contribution updated'); return
    }
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) { toast.error('Enter a valid amount'); return }
    if ((dialog === 'contribute' || dialog === 'withdraw') && value < 1_000) { toast.error('Enter an amount of at least ₦1,000'); return }
    if ((dialog === 'withdraw' || dialog === 'apply') && value > balance) { toast.error('Amount exceeds your available savings balance'); return }

    if (dialog === 'contribute') {
      setBalance((current) => current + value)
      setHistory((current) => [{ title: 'Savings contribution', date: today(), amount: value, status: 'Completed' }, ...current])
      toast.success('Contribution added to your demo wallet')
    } else if (dialog === 'apply') {
      setBalance((current) => current - value)
      setHistory((current) => [{ title: 'Applied to tuition', date: today(), amount: -value, status: 'Completed' }, ...current])
      toast.success('Savings applied to the sample tuition balance')
    } else if (dialog === 'withdraw') {
      setHistory((current) => [{ title: 'Withdrawal request', date: today(), amount: -value, status: 'Under review' }, ...current])
      toast.success('Withdrawal request submitted for review')
    }
    setAmount(''); setDialog(null)
  }

  const dialogTitle = dialog === 'contribute' ? 'Add to your savings' : dialog === 'withdraw' ? 'Request a withdrawal' : dialog === 'apply' ? 'Apply savings to tuition' : 'Edit contribution plan'
  const amountLabel = dialog === 'plan' ? 'Monthly contribution (NGN)' : 'Amount (NGN)'
  const amountMinimum = dialog === 'apply' ? 1 : 1000

  return <div className="page">
    <PageHeading eyebrow="STUDENT SERVICES" title="CephasSave" description="Build a tuition fund at your own pace. All transactions here are simulations." actions={<><button className="button secondary" onClick={exportHistory}><ArrowDownToLine size={15}/> Statement</button><button className="button secondary" onClick={() => navigate('/finance')}>View finance <ArrowRight size={14}/></button></>} />
    <div className="save-layout">
      <section className="card save-balance"><div className="save-balance-head"><span className="save-wallet-icon"><Wallet size={18}/></span><span className="badge success">Active plan</span></div><p>Available savings balance</p><h2>₦{balance.toLocaleString('en-NG')}</h2><div className="save-goal-row"><span>Tuition goal</span><b>₦{goal.toLocaleString('en-NG')}</b></div><div className="save-progress"><i style={{ width: `${Math.min(100, Math.round(balance / goal * 100))}%` }}/></div><small>{Math.min(100, Math.round(balance / goal * 100))}% of goal · Target 30 June 2027</small><div className="save-actions"><button className="button primary" onClick={() => setDialog('contribute')}><Plus size={15}/> Add savings</button><button className="button secondary" onClick={() => setDialog('apply')}><GraduationCap size={15}/> Apply to tuition</button></div></section>
      <section className="card recurring-card"><div className="card-head"><div><h2>Contribution plan</h2><p>Recurring contributions for your tuition goal</p></div><label className="toggle"><input type="checkbox" checked={recurring} onChange={(event) => { setRecurring(event.target.checked); toast.success(event.target.checked ? 'Recurring plan enabled in this demo' : 'Recurring plan paused in this demo') }}/><span/></label></div><div className="recurring-amount">₦{contribution.toLocaleString('en-NG')} <small>/ month</small></div><div className="recurring-meta"><span>Next contribution</span><b>28 December 2026</b></div><div className="recurring-meta"><span>Funding source</span><b>Demo wallet ending ·· 08</b></div><button className="text-link" onClick={() => { setAmount(String(contribution)); setDialog('plan') }}>Edit contribution plan <ArrowRight size={14}/></button><button className="text-link withdraw-link" onClick={() => { setAmount(''); setDialog('withdraw') }}>Request withdrawal <ArrowRight size={14}/></button></section>
    </div>
    <section className="card directory save-history"><div className="directory-head"><div><h2>Contribution history</h2><p>Simulated activity for your savings plan</p></div><button className="button secondary" onClick={exportHistory}><ArrowDownToLine size={14}/> Export CSV</button></div><div className="table-scroll"><table><thead><tr><th>ACTIVITY</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>{history.map((item, index) => <tr key={`${item.title}-${index}`}><td><b>{item.title}</b><small>CephasSave · Demo transaction</small></td><td>{item.date}</td><td className={item.amount < 0 ? 'negative-amount' : 'amount'}>{item.amount < 0 ? '−' : ''}₦{Math.abs(item.amount).toLocaleString('en-NG')}</td><td><span className={`badge ${item.status === 'Completed' ? 'success' : 'pending'}`}>{item.status}</span></td></tr>)}</tbody></table></div></section>
    {dialog && <div className="modal-backdrop" onClick={() => setDialog(null)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="save-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="save-dialog-title">{dialogTitle}</h2><p>{dialog === 'withdraw' ? 'The request stays pending until reviewed; your available balance is unchanged.' : dialog === 'apply' ? `Available balance: ₦${balance.toLocaleString('en-NG')}. This is a local tuition simulation.` : dialog === 'plan' ? 'Update your recurring monthly contribution.' : 'This is a simulated contribution. No real money will move.'}</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setDialog(null)}><X size={18}/></button></div><label className="form-label">{amountLabel}<input autoFocus type="number" min={amountMinimum} max={dialog === 'withdraw' || dialog === 'apply' ? balance : undefined} step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={'e.g. 25000'}/></label><p className="demo-note"><ShieldCheck size={15}/> Demo mode · Changes stay in this browser session.</p><div className="modal-actions"><button className="button secondary" onClick={() => setDialog(null)}>Cancel</button><button className="button primary" onClick={submit}>{dialog === 'withdraw' ? 'Request withdrawal' : dialog === 'apply' ? 'Apply to tuition' : dialog === 'plan' ? 'Save changes' : 'Add contribution'}</button></div></section></div>}
  </div>
}
