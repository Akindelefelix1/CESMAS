import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, ChevronLeft, ChevronRight, Mail, MessageSquare, RefreshCw, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { createAnnouncement, loadAnnouncementOptions, loadAnnouncements, retryFailedAnnouncementEmails, type Announcement, type AnnouncementOptions } from './announcements-api'
import './communication-page.css'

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
  const [activeTab, setActiveTab] = useState<'new' | 'history'>('new')
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null)
  const requestVersion = useRef(0)
  const detailDialogRef = useDialogAccessibility(Boolean(selectedAnnouncement), () => setSelectedAnnouncement(null))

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
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!options.canCreate) return
    const currentTab = event.currentTarget.id === 'announcement-tab-new' ? 'new' : 'history'
    const nextTab = event.key === 'Home' ? 'new' : event.key === 'End' ? 'history' : event.key === 'ArrowRight' ? (currentTab === 'new' ? 'history' : 'new') : event.key === 'ArrowLeft' ? (currentTab === 'history' ? 'new' : 'history') : null
    if (!nextTab) return
    event.preventDefault()
    setActiveTab(nextTab)
    document.getElementById(`announcement-tab-${nextTab}`)?.focus()
  }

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
      setSelectedAnnouncement((current) => current?.id === updated.id ? updated : current)
      toast.success(updated.emailFailed ? `${updated.emailFailed} email deliveries still need attention.` : 'Failed email deliveries have been sent.')
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not retry failed emails.') }
    finally { setRetryingId('') }
  }

  const visibleTab = options.canCreate ? activeTab : 'history'
  return <div className="page" aria-busy={loading}>
    <PageHeading eyebrow="INSTITUTION · ANNOUNCEMENTS" title="Announcements" description="Share campus notices with the right audience and track delivery."/>
    {loadError && <div className="card" role="alert" style={{ padding: 16, marginBottom: 16 }}><b>Could not load announcement data</b><p>{loadError}</p><button className="button secondary small" onClick={() => void refresh()}>Try again</button></div>}
    <div className="announcement-tabs" role="tablist" aria-label="Announcement workspace">
      {options.canCreate && <button type="button" role="tab" id="announcement-tab-new" aria-selected={visibleTab === 'new'} aria-controls="announcement-panel-new" className={visibleTab === 'new' ? 'active' : ''} onKeyDown={handleTabKeyDown} onClick={() => setActiveTab('new')}>New announcement</button>}
      <button type="button" role="tab" id="announcement-tab-history" aria-selected={visibleTab === 'history'} aria-controls="announcement-panel-history" className={visibleTab === 'history' ? 'active' : ''} onKeyDown={handleTabKeyDown} onClick={() => setActiveTab('history')}>History <span>{total}</span></button>
    </div>
    <div id="announcement-panel-new" role="tabpanel" aria-labelledby="announcement-tab-new" className="module-layout" hidden={visibleTab !== 'new'}>
      {options.canCreate && <form className="card announcement-compose" onSubmit={(event) => void send(event)}>
        <div className="card-head"><div><h2>New announcement</h2><p>State what is happening, who it affects and what recipients should do.</p></div><MessageSquare size={20}/></div>
        <label className="form-label">Subject<input maxLength={160} required value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Action required: submit course registration by Friday"/></label>
        <label className="form-label">Message<textarea rows={7} maxLength={10000} required value={body} onChange={(event) => setBody(event.target.value)} placeholder="Include the key details, deadline, location or link, and the next step for recipients."/></label>
        <label className="form-label">Audience<select required value={audience} onChange={(event) => setAudience(event.target.value)}>{options.audiences.map((item) => <option key={item}>{item}</option>)}</select></label>
        {audience === 'Selected department' && <label className="form-label">Department<select required value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">Choose department</option>{options.departments.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label>}
        <label className="form-label">Delivery channel<select required value={channel} onChange={(event) => setChannel(event.target.value)}>{options.channels.map((item) => <option key={item}>{channelLabel(item)}</option>)}</select></label>
        <div className="announcement-compose-actions"><button className="button primary" type="submit" disabled={busy || loading || !options.channels.length}><Send size={15}/>{busy ? 'Sending...' : 'Send announcement'}</button></div>
      </form>}
      <aside className="card module-aside"><div className="aside-badge"><Bell size={16}/></div><h3>Delivery preview</h3><p><b>To:</b> {recipients}</p><p><b>Via:</b> {channel || 'No channel available'}</p><p>In-app announcements are delivered to the selected audience. Email is available when the institution email service is configured.</p></aside>
    </div>
    <section id="announcement-panel-history" role="tabpanel" aria-labelledby="announcement-tab-history" className="card announcement-history" hidden={visibleTab !== 'history'}>
      <div className="card-head"><div><h2>Announcement history</h2><p>{loading ? 'Loading announcements...' : `${total} ${total === 1 ? 'announcement' : 'announcements'} available`}</p></div><button className="button secondary small" type="button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
      {loading && !items.length ? <p role="status">Loading announcement history…</p> : !items.length ? <p className="announcement-empty">No announcements have been sent yet.</p> : items.map((item) => <button key={item.id} type="button" className="announcement-summary" onClick={() => setSelectedAnnouncement(item)} aria-label={`View announcement: ${item.subject}`}>
        <span className="announcement-summary-top"><b>{item.subject}</b><span className={`badge ${item.status === 'SENT' ? 'success' : item.status === 'FAILED' || item.status === 'PARTIAL' ? 'pending' : 'neutral'}`}>{item.status.toLowerCase()}</span></span>
        <span className="announcement-summary-bottom"><span>{item.body.replace(/\s+/g, ' ').trim()}</span><time>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt))}</time></span>
      </button>)}
      <div className="pagination"><span>Showing {total ? (page - 1) * announcementPageSize + 1 : 0}-{Math.min(page * announcementPageSize, total)} of {total} announcements</span><div><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {selectedAnnouncement && <div className="modal-backdrop" onClick={() => setSelectedAnnouncement(null)}><section ref={detailDialogRef as React.RefObject<HTMLElement>} className="modal announcement-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="announcement-detail-title" onClick={(event) => event.stopPropagation()}>
      <div className="modal-head"><div><span className="eyebrow">ANNOUNCEMENT DETAILS</span><h2 id="announcement-detail-title">{selectedAnnouncement.subject}</h2><p>{new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' }).format(new Date(selectedAnnouncement.createdAt))}</p></div><button className="icon-button" type="button" aria-label="Close announcement details" onClick={() => setSelectedAnnouncement(null)}><X size={18}/></button></div>
      <div className="announcement-detail-body">{selectedAnnouncement.body}</div>
      <div className="announcement-meta"><span>{selectedAnnouncement.audience}{selectedAnnouncement.department ? ` · ${selectedAnnouncement.department}` : ''}</span><span>{channelLabel(selectedAnnouncement.channel)}</span><span>{selectedAnnouncement.recipientCount} {selectedAnnouncement.recipientCount === 1 ? 'recipient' : 'recipients'}</span></div>
      <div className="announcement-delivery"><Mail size={14}/><span>Email delivered <b>{selectedAnnouncement.emailDelivered}</b></span>{selectedAnnouncement.emailFailed > 0 && <span className="delivery-failed">Failed <b>{selectedAnnouncement.emailFailed}</b></span>}{selectedAnnouncement.inAppDelivered > 0 && <span>In-app delivered <b>{selectedAnnouncement.inAppDelivered}</b></span>}</div>
      <div className="announcement-detail-actions">{options.canCreate && selectedAnnouncement.emailFailed > 0 && <button className="button secondary" type="button" onClick={() => void retry(selectedAnnouncement)} disabled={retryingId === selectedAnnouncement.id}>{retryingId === selectedAnnouncement.id ? 'Retrying…' : 'Retry failed email deliveries'}</button>}<button className="button primary" type="button" onClick={() => setSelectedAnnouncement(null)}>Done</button></div>
    </section></div>}
  </div>
}
