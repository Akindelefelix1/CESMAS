import { useState } from 'react'
import { BellOff, CheckCircle2, GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { unsubscribeLoginAlerts } from './api-auth'
import '../admissions/applicant-access.css'

export function LoginAlertUnsubscribePage() {
  const token = new URLSearchParams(window.location.search).get('token') ?? ''
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  const disableAlerts = async () => {
    setBusy(true)
    setError('')
    try {
      await unsubscribeLoginAlerts(token)
      setDone(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update your notification settings.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="public-access">
    <header className="public-access-header"><Link className="public-access-brand" to="/"><span><GraduationCap size={19}/></span><b>cephas <small>HIGHERED</small></b></Link><span>ACCOUNT NOTIFICATIONS</span></header>
    <div className="public-access-content">
      <section className="public-message-card login-alert-unsubscribe-card">
        <span className="public-state-icon">{done ? <CheckCircle2 size={20}/> : <BellOff size={20}/>}</span>
        <h1>{done ? 'Login alerts turned off' : 'Turn off login email alerts?'}</h1>
        <p>{done ? 'You will no longer receive an email each time your CESMAS account signs in. You can turn alerts back on in Profile settings.' : 'Confirm to stop receiving a security email every time your CESMAS administrator account signs in.'}</p>
        {error && <div className="public-form-error" role="alert">{error}</div>}
        {!done && <button className="button primary public-submit" type="button" disabled={busy || !token} onClick={disableAlerts}>{busy ? 'Updating settings…' : 'Turn off login alerts'}</button>}
        {!token && !done && <p className="public-form-error" role="alert">This link is missing its security token. Open the latest login alert email and try again.</p>}
        <p className="public-form-footnote"><Link to="/institution/login">Return to institution sign in</Link></p>
      </section>
    </div>
  </main>
}
