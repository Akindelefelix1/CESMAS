import { useCallback, useEffect, useState } from 'react'
import { Bell, Mail, MessageSquare, RefreshCw, Send } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { createAnnouncement, loadAnnouncementOptions, loadAnnouncements, retryFailedAnnouncementEmails, type Announcement, type AnnouncementOptions } from './announcements-api'

const defaultOptions: AnnouncementOptions = { audiences: [], channels: [], departments: [], canCreate: false }
const channelLabel = (value: string) => value === 'Email' ? 'Email' : value === 'Email and in-app notification' ? 'Email and in-app notification' : 'In-app notification'

export default function CommunicationPage() {
  const [items, setItems] = useState<Announcement[]>([])
  const [options, setOptions] = useState(defaultOptions)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [audience, setAudience] = useState('All students')
  const [department, setDepartment] = useState('')
  const [channel, setChannel] = useState('In-app notification')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [retryingId, setRetryingId] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [nextOptions, announcements] = await Promise.all([loadAnnouncementOptions(), loadAnnouncements()])
      setOptions(nextOptions)
      setItems(announcements)
      setAudience((current) => nextOptions.audiences.includes(current) ? current : nextOptions.audiences[0] ?? '')
      setChannel((current) => nextOptions.channels.includes(current) ? current : nextOptions.channels[0] ?? '')
      setDepartment((current) => nextOptions.departments.some((item) => item.name === current) ? current : nextOptions.departments[0]?.name ?? '')
      setLoadError('')
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load announcements.')
    } finally { setLoading(false) }
  }, [])

  // oxlint-disable-next-line react/set-state-in-effect -- Fetch response drives the initial loading and history state.
  useEffect(() => { void refresh() }, [refresh])
  const recipients = audience === 'Selected department' ? department || 'Choose a department' : audience || 'Choose an audience'

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    if (subject.trim().length < 3 || body.trim().length < 10) { toast.error('Add a subject and a detailed message of at least 10 characters.'); return }
    if (audience === 'Selected department' && !department) { toast.error('Choose a department.'); return }
    setBusy(true)
    try {
      const announcement = await createAnnouncement({ subject: subject.trim(), body: body.trim(), audience, ...(audience === 'Selected department' ? { department } : {}), channel })
      setItems((current) => [announcement, ...current.filter((item) => item.id !== announcement.id)].slice(0, 100))
      setSubject(''); setBody('')
      if (announcement.emailFailed) toast.warning(`Announcement saved; ${announcement.emailFailed} email ${announcement.emailFailed === 1 ? 'delivery failed' : 'deliveries failed'}. Retry from the history below.`)
      else toast.success(`Announcement sent to ${announcement.recipientCount} recipients.`)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not send announcement.') }
    finally { setBusy(false) }
  }

  const retry = async (item: Announcement) => {
    setRetryingId(item.id)
    try {
      const updated = await retryFailedAnnouncementEmails(item.id)
      setItems((current) => current.map((row) => row.id === updated.id ? updated : row))
      toast.success(updated.emailFailed ? `${updated.emailFailed} email deliveries still need attention.` : 'Failed email deliveries have been sent.')
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not retry failed emails.') }
    finally { setRetryingId('') }
  }

  return <div className="page">
    <PageHeading eyebrow="INSTITUTION · ANNOUNCEMENTS" title="Announcements" description="Share campus notices with the right audience and track delivery."/>
    {loadError && <div className="card" role="alert" style={{ padding: 16, marginBottom: 16 }}><b>Could not load announcement data</b><p>{loadError}</p><button className="button secondary small" onClick={() => void refresh()}>Try again</button></div>}
    <div className="module-layout">
      {options.canCreate && <form className="card" style={{ padding: 24 }} onSubmit={(event) => void send(event)}>
        <div className="card-head"><div><h2>New announcement</h2><p>State what is happening, who it affects and what recipients should do.</p></div><MessageSquare size={20}/></div>
        <label className="form-label">Subject<input maxLength={160} required value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Action required: submit course registration by Friday"/></label>
        <label className="form-label">Message<textarea rows={7} maxLength={10000} required value={body} onChange={(event) => setBody(event.target.value)} placeholder="Include the key details, deadline, location or link, and the next step for recipients."/></label>
        <label className="form-label">Audience<select required value={audience} onChange={(event) => setAudience(event.target.value)}>{options.audiences.map((item) => <option key={item}>{item}</option>)}</select></label>
        {audience === 'Selected department' && <label className="form-label">Department<select required value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">Choose department</option>{options.departments.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label>}
        <label className="form-label">Delivery channel<select required value={channel} onChange={(event) => setChannel(event.target.value)}>{options.channels.map((item) => <option key={item}>{channelLabel(item)}</option>)}</select></label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><button className="button primary" type="submit" disabled={busy || loading || !options.channels.length}><Send size={15}/>{busy ? 'Sending…' : 'Send announcement'}</button></div>
      </form>}
      <aside className="card module-aside"><div className="aside-badge"><Bell size={16}/></div><h3>Delivery preview</h3><p><b>To:</b> {recipients}</p><p><b>Via:</b> {channel || 'No channel available'}</p><p>In-app announcements are delivered to the selected audience. Email is available when the institution email service is configured.</p></aside>
    </div>
    <section className="card" style={{ padding: 24, marginTop: 20 }}>
      <div className="card-head"><div><h2>Announcement history</h2><p>{loading ? 'Loading announcements…' : `${items.length} announcement${items.length === 1 ? '' : 's'} available`}</p></div><button className="button secondary small" type="button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
      {loading && !items.length ? <p role="status">Loading announcement history…</p> : !items.length ? <p>No announcements have been sent to you yet.</p> : items.map((item) => <article key={item.id} style={{ padding: '16px 0', borderTop: '1px solid var(--line,#e7ebf0)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><b>{item.subject}</b><span className={`badge ${item.status === 'SENT' ? 'success' : item.status === 'FAILED' || item.status === 'PARTIAL' ? 'pending' : 'neutral'}`}>{item.status.toLowerCase()}</span></div>
        <p style={{ whiteSpace: 'pre-wrap' }}>{item.body}</p><small>{item.audience}{item.department ? ` · ${item.department}` : ''} · {channelLabel(item.channel)} · {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt))} · {item.recipientCount} recipients</small>
        <p><small><Mail size={13}/> Email delivered: {item.emailDelivered}{item.emailFailed ? ` · failed: ${item.emailFailed}` : ''}{item.inAppDelivered ? ` · in-app delivered: ${item.inAppDelivered}` : ''}</small></p>
        {options.canCreate && item.emailFailed > 0 && <button className="button secondary small" type="button" onClick={() => void retry(item)} disabled={retryingId === item.id}>{retryingId === item.id ? 'Retrying…' : 'Retry failed email deliveries'}</button>}
      </article>)}
    </section>
  </div>
}
