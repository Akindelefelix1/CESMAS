import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, BellRing, Building2, Check, LoaderCircle, LockKeyhole, RefreshCw, Save, ShieldCheck, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { getApiProfile, updateApiProfile, type ApiProfile } from './api-auth'
import { StudentProfileChangeForm } from './StudentProfileChangeForm'
import './profile-settings.css'

export function ProfileSettingsPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<ApiProfile | null>(null)
  const [name, setName] = useState('')
  const [loginEmailAlerts, setLoginEmailAlerts] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadProfile = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await getApiProfile()
      setProfile(result)
      setName(result.name)
      setLoginEmailAlerts(result.loginEmailAlerts)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load your profile.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    getApiProfile().then((result) => {
      if (!active) return
      setProfile(result)
      setName(result.name)
      setLoginEmailAlerts(result.loginEmailAlerts)
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not load your profile.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const updated = await updateApiProfile({ name: name.trim(), loginEmailAlerts })
      setProfile(updated)
      setName(updated.name)
      setLoginEmailAlerts(updated.loginEmailAlerts)
      setNotice('Your profile settings have been saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your profile settings.')
    } finally {
      setSaving(false)
    }
  }

  const initials = (profile?.name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  if (!loading && profile?.role === 'Student') return <div className="student-profile-settings">
    <section className="card profile-alerts-card student-login-alert-settings">
      <div className="profile-section-heading"><span className="profile-section-icon blue"><BellRing size={17}/></span><div><h2>Sign-in email alerts</h2><p>Choose whether CESMAS emails you after each successful sign-in.</p></div></div>
      {error && <div className="profile-page-alert error" role="alert"><ShieldCheck size={16}/><span>{error}</span><button type="button" onClick={() => void loadProfile()} aria-label="Retry loading sign-in alerts"><RefreshCw size={14}/> Retry</button></div>}
      {notice && <div className="profile-page-alert success" role="status"><Check size={16}/>{notice}</div>}
      <label className="profile-alert-setting"><span className="profile-alert-icon"><BellRing size={17}/></span><span className="profile-alert-copy"><b>Email me whenever my account signs in</b><small>{loginEmailAlerts ? 'Alerts are on. You can turn them off here at any time.' : 'Alerts are off. Turn them on only if you want an email after each sign-in.'}</small></span><input type="checkbox" checked={loginEmailAlerts} disabled={loading || saving || !profile} onChange={(event) => setLoginEmailAlerts(event.target.checked)} aria-label="Email me whenever my account signs in"/></label>
      <div className={`profile-alert-state ${loginEmailAlerts ? 'on' : 'off'}`}><span/><b>{loginEmailAlerts ? 'Email notifications enabled' : 'Email notifications disabled'}</b></div>
      <div className="student-alert-actions"><span>Changes apply to your next sign-in.</span><button className="button primary" type="button" disabled={loading || saving || !profile} onClick={() => { setError(''); setNotice(''); setSaving(true); void updateApiProfile({ loginEmailAlerts }).then((updated) => { setProfile(updated); setLoginEmailAlerts(updated.loginEmailAlerts); setNotice('Your sign-in email preference has been saved.') }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not save your preference.')).finally(() => setSaving(false)) }}><Save size={14}/>{saving ? 'Saving…' : 'Save preference'}</button></div>
    </section>
    <StudentProfileChangeForm/>
  </div>

  return <div className="page profile-settings-page" aria-busy={loading}>
    <div className="profile-settings-topline"><Link className="profile-settings-back" to="/"><ArrowLeft size={15}/> Dashboard</Link><span>ACCOUNT · PROFILE SETTINGS</span></div>
    <header className="profile-page-heading"><div><span className="profile-settings-eyebrow">ACCOUNT MANAGEMENT</span><h1>Profile settings</h1><p>Keep your account details and sign-in notifications up to date.</p></div></header>

    {error && <div className="profile-page-alert error" role="alert"><ShieldCheck size={17}/><span>{error}</span>{!loading && <button type="button" onClick={() => void loadProfile()} aria-label="Retry loading profile"><RefreshCw size={15}/> Retry</button>}</div>}
    {notice && <div className="profile-page-alert success" role="status"><Check size={17}/>{notice}</div>}

    {loading ? <section className="profile-page-loading card"><LoaderCircle size={20}/> Loading your account settings…</section> : profile ? <form className="profile-settings-content" onSubmit={submit}>
      <section className="card profile-identity-card">
        <div className="profile-identity-avatar">{initials || <UserRound size={22}/>}</div>
        <div className="profile-identity-copy"><span>{profile.role.toUpperCase()} ACCOUNT</span><h2>{profile.name}</h2><p>{profile.email}</p></div>
        <span className="profile-verified-badge"><ShieldCheck size={14}/> Active account</span>
      </section>

      <div className="profile-settings-columns">
        <section className="card profile-detail-card">
          <div className="profile-section-heading"><span className="profile-section-icon"><UserRound size={17}/></span><div><h2>Personal information</h2><p>These details identify you in the institution workspace.</p></div></div>
          <label className="profile-page-field">Full name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name"/></label>
          <label className="profile-page-field">Sign-in email<input value={profile.email} readOnly/><small>Contact your system administrator to change your sign-in email.</small></label>
          <div className="profile-info-grid"><div><span>Institution</span><b><Building2 size={14}/>{profile.institutionName}</b></div><div><span>Account role</span><b><LockKeyhole size={14}/>{profile.role}</b></div></div>
        </section>

        <section className="card profile-alerts-card">
          <div className="profile-section-heading"><span className="profile-section-icon blue"><BellRing size={17}/></span><div><h2>Sign-in email alerts</h2><p>Get a security email every time your account signs in.</p></div></div>
          <label className="profile-alert-setting">
            <span className="profile-alert-icon"><BellRing size={17}/></span>
            <span className="profile-alert-copy"><b>Email me whenever my account signs in</b><small>{loginEmailAlerts ? 'Alerts are on. Each email includes the sign-in time and a secure opt-out link.' : 'Alerts are off. You can turn them back on here at any time.'}</small></span>
            <input type="checkbox" checked={loginEmailAlerts} onChange={(event) => setLoginEmailAlerts(event.target.checked)} aria-label="Email me whenever my account signs in"/>
          </label>
          <div className={`profile-alert-state ${loginEmailAlerts ? 'on' : 'off'}`}><span/><b>{loginEmailAlerts ? 'Email notifications enabled' : 'Email notifications disabled'}</b></div>
          <p className="profile-alert-footnote">This preference applies to successful sign-ins, including the first sign-in after verifying your institution email.</p>
        </section>
      </div>

      <div className="profile-settings-savebar"><span>Changes are saved to your account.</span><div><button className="button secondary" type="button" onClick={() => navigate('/')}>Cancel</button><button className="button primary" type="submit" disabled={saving || !name.trim()}><Save size={14}/>{saving ? 'Saving…' : 'Save changes'}</button></div></div>
    </form> : <section className="card profile-settings-empty"><b>Profile details are unavailable.</b><p>Sign in again and retry loading this page.</p><Link className="button primary" to="/institution/login">Institution sign in</Link></section>}
  </div>
}
