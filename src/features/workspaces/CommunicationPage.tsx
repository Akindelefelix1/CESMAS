import { useState } from 'react'
import { Bell, Mail, MessageSquare, Plus, Send } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { getAcademicStructure } from '@/features/academics/academic-structure'

type Announcement = { id: string; subject: string; body: string; audience: string; channel: string; date: string }
const key = 'cesmas.announcements.v1'
const load = (): Announcement[] => { try { return JSON.parse(localStorage.getItem(key) ?? '[]') as Announcement[] } catch { return [] } }
export default function CommunicationPage() {
  const [items, setItems] = useState(load)
  const structure = getAcademicStructure()
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [audience, setAudience] = useState('All students')
  const [department, setDepartment] = useState(structure.departments[0]?.name ?? '')
  const [channel, setChannel] = useState('In-app notification')
  const recipients = audience === 'All lecturers' ? 'All lecturers' : audience === 'All students' ? 'All students' : audience === 'Selected department' ? department || 'Choose a department' : 'All staff and students'
  const send = () => {
    if (subject.trim().length < 3 || body.trim().length < 10) { toast.error('Add a clear subject and a detailed message (at least 10 characters).'); return }
    if (audience === 'Selected department' && !department) { toast.error('Choose a department.'); return }
    const next = [{ id: `ANN-${Date.now()}`, subject: subject.trim(), body: body.trim(), audience: recipients, channel, date: new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date()) }, ...items]
    setItems(next); localStorage.setItem(key, JSON.stringify(next)); setSubject(''); setBody(''); toast.success(`Announcement recorded for ${recipients}`)
  }
  return <div className="page"><PageHeading eyebrow="INSTITUTION · COMMUNICATION" title="Announcements" description="Write clear, detailed notices and direct them to the right campus audience."/>
    <div className="module-layout"><section className="card" style={{padding:24}}><div className="card-head"><div><h2>New announcement</h2><p>State what is happening, who it affects and what recipients should do.</p></div><MessageSquare size={20}/></div>
      <label className="form-label">Subject<input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Action required: submit course registration by Friday"/></label>
      <label className="form-label">Message<textarea rows={7} value={body} onChange={e=>setBody(e.target.value)} placeholder="Include the key details, deadline, location or link, and the next step for recipients."/></label>
      <label className="form-label">Audience<select value={audience} onChange={e=>setAudience(e.target.value)}><option>All students</option><option>All lecturers</option><option>All staff and students</option><option>Selected department</option></select></label>
      {audience === 'Selected department' && <label className="form-label">Department<select value={department} onChange={e=>setDepartment(e.target.value)}><option value="">Choose department</option>{structure.departments.map(d=><option key={d.id}>{d.name}</option>)}</select></label>}
      <label className="form-label">Delivery channel<select value={channel} onChange={e=>setChannel(e.target.value)}><option>Email</option><option>In-app notification</option><option>Email and in-app notification</option></select></label>
      <div style={{display:'flex',justifyContent:'flex-end',marginTop:16}}><button className="button primary" onClick={send}><Send size={15}/> Send announcement</button></div>
    </section><aside className="card module-aside"><div className="aside-badge"><Bell size={16}/></div><h3>Delivery preview</h3><p><b>To:</b> {recipients}</p><p><b>Via:</b> {channel}</p><p>Messages are recorded in this demo workspace. Connect delivery services to send real email or push notifications.</p></aside></div>
    <section className="card" style={{padding:24,marginTop:20}}><div className="card-head"><div><h2>Announcement history</h2><p>{items.length} message{items.length===1?'':'s'} recorded</p></div><span className="badge neutral"><Mail size={13}/> Local history</span></div>{items.length ? items.map(item=><article key={item.id} style={{padding:'16px 0',borderTop:'1px solid var(--line,#e7ebf0)'}}><b>{item.subject}</b><p style={{whiteSpace:'pre-wrap'}}>{item.body}</p><small>{item.audience} · {item.channel} · {item.date}</small></article>) : <p>No announcements sent yet. Compose one above to begin.</p>}</section>
  </div>
}
