import { useEffect, useState, type FormEvent } from 'react'
import { BellRing, Building2, LoaderCircle, X } from 'lucide-react'
import { getApiProfile, updateApiProfile, type ApiProfile } from './api-auth'
import './profile-settings.css'

export function ProfileSettingsDialog({ onClose }: { onClose: () => void }) {
  const [profile, setProfile] = useState<ApiProfile | null>(null)
  const [name, setName] = useState('')
  const [loginEmailAlerts, setLoginEmailAlerts] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    getApiProfile().then((result) => {
      if (!active) return
      setProfile(result)
      setName(result.name)
      setLoginEmailAlerts(result.loginEmailAlerts)
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not load your profile.')
    }).finally(() => { if (active) setLoading(false) })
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

  return <div className="modal-backdrop profile-settings-backdrop" onClick={onClose}>
    <section className="modal profile-settings-modal" role="dialog" aria-modal="true" aria-labelledby="profile-settings-title" onClick={(event) => event.stopPropagation()}>
      <div className="modal-head">
        <div><span className="profile-settings-eyebrow">ACCOUNT</span><h2 id="profile-settings-title">Profile settings</h2><p>Manage your administrator details and sign-in email alerts.</p></div>
        <button className="icon-button" type="button" aria-label="Close profile settings" onClick={onClose}><X size={18}/></button>
      </div>
      {loading ? <div className="profile-settings-loading"><LoaderCircle size={18}/> Loading profile…</div> : profile ? <form onSubmit={submit}>
        <div className="profile-settings-fields">
          <label className="profile-settings-field">Full name<input required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name"/></label>
          <label className="profile-settings-field">Email address<input value={profile.email} readOnly aria-describedby="profile-email-note"/><small id="profile-email-note">Contact support to change your sign-in email.</small></label>
        </div>
        <div className="profile-settings-identity"><Building2 size={16}/><span><b>{profile.institutionName}</b><small>{profile.role}</small></span></div>
        <label className="profile-alert-setting">
          <span className="profile-alert-icon"><BellRing size={17}/></span>
          <span className="profile-alert-copy"><b>Email me whenever my account signs in</b><small>Alerts include the sign-in time and a secure link to turn them off.</small></span>
          <input type="checkbox" checked={loginEmailAlerts} onChange={(event) => setLoginEmailAlerts(event.target.checked)} aria-label="Email me whenever my account signs in"/>
        </label>
        {error && <p className="profile-settings-error" role="alert">{error}</p>}
        {notice && <p className="profile-settings-success" role="status">{notice}</p>}
        <div className="modal-actions"><button className="button secondary" type="button" onClick={onClose}>Close</button><button className="button primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
      </form> : <><p className="profile-settings-error" role="alert">{error || 'Your profile could not be loaded.'}</p><div className="modal-actions"><button className="button secondary" type="button" onClick={onClose}>Close</button></div></>}
    </section>
  </div>
}
