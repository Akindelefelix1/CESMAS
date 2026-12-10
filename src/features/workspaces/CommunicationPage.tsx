import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, ChevronLeft, ChevronRight, Mail, MessageSquare, RefreshCw, Send } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { createAnnouncement, loadAnnouncementOptions, loadAnnouncements, retryFailedAnnouncementEmails, type Announcement, type AnnouncementOptions } from './announcements-api'

const defaultOptions: AnnouncementOptions = { audiences: [], channels: [], departments: [], canCreate: false }
const channelLabel = (value: string) => value === 'Email' ? 'Email' : value === 'Email and in-app notification' ? 'Email and in-app notification' : 'In-app notification'
const announcementPageSize = 10

export default function CommunicationPage() {
  const [items, setItems] = useState<Announcement[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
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
  const requestVersion = useRef(0)

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current
    setLoading(true)
    try {
      const [nextOptions, result] = await Promise.all([loadAnnouncementOptions(), loadAnnouncements({ page, pageSize: announcementPageSize })])
      if (version !== requestVersion.current) return
      setOptions(nextOptions)
      setItems(result.announcements); setTotal(result.total); setTotalPages(result.totalPages)
      setAudience((current) => nextOptions.audiences.includes(current) ? current : nextOptions.audiences[0] ?? '')
      setChannel((current) => nextOptions.channels.includes(current) ? current : nextOptions.channels[0] ?? '')
      setDepartment((current) => nextOptions.departments.some((item) => item.name === current) ? current : nextOptions.departments[0]?.name ?? '')
      setLoadError('')
    } catch (error) {
      if (version === requestVersion.current) setLoadError(error instanceof Error ? error.message : 'Could not load announcements.')
    } finally { if (version === requestVersion.current) setLoading(false) }
  }, [page])

  // oxlint-disable-next-line react/set-state-in-effect -- Fetch response drives the initial loading and history state.
  useEffect(() => { void refresh(); return () => { requestVersion.current += 1 } }, [refresh])
  const recipients = audience === 'Selected department' ? department || 'Choose a department' : audience || 'Choose an audience'

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    if (subject.trim().length < 3 || body.trim().length < 10) { toast.error('Add a subject and a detailed message of at least 10 characters.'); return }
    if (audience === 'Selected department' && !department) { toast.error('Choose a department.'); return }
    setBusy(true)
    try {
      const announcement = await createAnnouncement({ subject: subject.trim(), body: body.trim(), audience, ...(audience === 'Selected department' ? { department } : {}), channel })
      if (page === 1) void refresh()
      else setPage(1)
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
    <PageHeading eyebrow="INSTITUTION Â· ANNOUNCEMENTS" title="Announcements" description="Share campus notices with the right audience and track delivery."/>
    {loadError && <div className="card" role="alert" style={{ padding: 16, marginBottom: 16 }}><b>Could not load announcement data</b><p>{loadError}</p><button className="button secondary small" onClick={() => void refresh()}>Try again</button></div>}
    <div className="module-layout">
      {options.canCreate && <form className="card" style={{ padding: 24 }} onSubmit={(event) => void send(event)}>
        <div className="card-head"><div><h2>New announcement</h2><p>State what is happening, who it affects and what recipients should do.</p></div><MessageSquare size={20}/></div>
        <label className="form-label">Subject<input maxLength={160} required value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Action required: submit course registration by Friday"/></label>
        <label className="form-label">Message<textarea rows={7} maxLength={10000} required value={body} onChange={(event) => setBody(event.target.value)} placeholder="Include the key details, deadline, location or link, and the next step for recipients."/></label>
        <label className="form-label">Audience<select required value={audience} onChange={(event) => setAudience(event.target.value)}>{options.audiences.map((item) => <option key={item}>{item}</option>)}</select></label>
        {audience === 'Selected department' && <label className="form-label">Department<select required value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">Choose department</option>{options.departments.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label>}
        <label className="form-label">Delivery channel<select required value={channel} onChange={(event) => setChannel(event.target.value)}>{options.channels.map((item) => <option key={item}>{channelLabel(item)}</option>)}</select></label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><button className="button primary" type="submit" disabled={busy || loading || !options.channels.length}><Send size={15}/>{busy ? 'Sendingâ€¦' : 'Send announcement'}</button></div>
      </form>}
      <aside className="card module-aside"><div className="aside-badge"><Bell size={16}/></div><h3>Delivery preview</h3><p><b>To:</b> {recipients}</p><p><b>Via:</b> {channel || 'No channel available'}</p><p>In-app announcements are delivered to the selected audience. Email is available when the institution email service is configured.</p></aside>
    </div>
    <section className="card" style={{ padding: 24, marginTop: 20 }}>
      <div className="card-head"><div><h2>Announcement history</h2><p>{loading ? 'Loading announcementsâ€¦' : `${total} announcement${total === 1 ? '' : 's'} available`}</p></div><button className="button secondary small" type="button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
      {loading && !items.length ? <p role="status">Loading announcement historyâ€¦</p> : !items.length ? <p>No announcements have been sent to you yet.</p> : items.map((item) => <article key={item.id} style={{ padding: '16px 0', borderTop: '1px solid var(--line,#e7ebf0)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><b>{item.subject}</b><span className={`badge ${item.status === 'SENT' ? 'success' : item.status === 'FAILED' || item.status === 'PARTIAL' ? 'pending' : 'neutral'}`}>{item.status.toLowerCase()}</span></div>
        <p style={{ whiteSpace: 'pre-wrap' }}>{item.body}</p><small>{item.audience}{item.department ? ` Â· ${item.department}` : ''} Â· {channelLabel(item.channel)} Â· {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt))} Â· {item.recipientCount} recipients</small>
        <p><small><Mail size={13}/> Email delivered: {item.emailDelivered}{item.emailFailed ? ` Â· failed: ${item.emailFailed}` : ''}{item.inAppDelivered ? ` Â· in-app delivered: ${item.inAppDelivered}` : ''}</small></p>
        {options.canCreate && item.emailFailed > 0 && <button className="button secondary small" type="button" onClick={() => void retry(item)} disabled={retryingId === item.id}>{retryingId === item.id ? 'Retryingâ€¦' : 'Retry failed email deliveries'}</button>}
      </article>)}
      <div className="pagination"><span>Showing {total ? (page - 1) * announcementPageSize + 1 : 0}â€“{Math.min(page * announcementPageSize, total)} of {total} announcements</span><div><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
  </div>
}
