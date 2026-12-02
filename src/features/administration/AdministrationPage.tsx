import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Eye, Plus, Search, ShieldCheck, Settings2, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { roles as availableRoles } from '@/mocks/data'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'

type AdminTab = 'Users' | 'Roles & permissions' | 'Settings' | 'Audit log'
type Account = { id: string; name: string; email: string; role: Role; status: 'Active' | 'Disabled' }
type Permission = 'View' | 'Create' | 'Approve' | 'Export'

const permissionNames: Permission[] = ['View', 'Create', 'Approve', 'Export']
const accessAreas = ['Students', 'Academics', 'Finance', 'Reports'] as const
const startUsers: Account[] = [
  { id: 'USR-001', name: 'Adesuwa Okonkwo', email: 'adesuwa.okonkwo@cephas.edu.ng', role: 'Institution Administrator', status: 'Active' },
  { id: 'USR-002', name: 'Chika Eze', email: 'chika.eze@cephas.edu.ng', role: 'Registrar', status: 'Active' },
  { id: 'USR-003', name: 'Amina Yusuf', email: 'amina.yusuf@cephas.edu.ng', role: 'Finance Officer', status: 'Active' },
  { id: 'USR-004', name: 'Tunde Adebayo', email: 'tunde.adebayo@cephas.edu.ng', role: 'Lecturer', status: 'Disabled' },
]
const initialAudit = [
  { actor: 'Adesuwa Okonkwo', action: 'Changed role permissions', target: 'Finance Officer · Finance', time: '1 Dec 2026, 10:42 AM', outcome: 'Success' },
  { actor: 'Chika Eze', action: 'Approved result batch', target: 'RES-301 · CSC 301', time: '1 Dec 2026, 9:18 AM', outcome: 'Success' },
  { actor: 'Amina Yusuf', action: 'Exported payment report', target: 'Finance · November 2026', time: '30 Nov 2026, 4:06 PM', outcome: 'Success' },
  { actor: 'System', action: 'Failed sign-in attempt', target: 'ICT Administrator', time: '30 Nov 2026, 3:54 PM', outcome: 'Blocked' },
]

export default function AdministrationPage() {
  const pageSize = 5
  const [tab, setTab] = useState<AdminTab>('Users')
  const [accounts, setAccounts] = useState(startUsers)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [viewingAccount, setViewingAccount] = useState<Account | null>(null)
  const [role, setRole] = useState<Role>('Finance Officer')
  const [settings, setSettings] = useState({ institution: 'Cephas University', session: '2026/2027', currency: 'NGN (₦)', timezone: 'Africa/Lagos' })
  const [savedSettings, setSavedSettings] = useState(settings)
  const [audit, setAudit] = useState(initialAudit)
  const [auditFilter, setAuditFilter] = useState('All events')
  const [addOpen, setAddOpen] = useState(false)
  const dialogRef = useDialogAccessibility(addOpen || viewingAccount !== null, () => { setAddOpen(false); setViewingAccount(null) })
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState<Role>('Lecturer')
  const [permissions, setPermissions] = useState<Record<string, Record<string, Record<Permission, boolean>>>>(() => Object.fromEntries(availableRoles.map((item) => [item, Object.fromEntries(accessAreas.map((area) => [area, { View: true, Create: ['Institution Administrator', 'Registrar', 'ICT Administrator'].includes(item), Approve: ['Institution Administrator', 'Registrar'].includes(item), Export: ['Institution Administrator', 'Finance Officer', 'Registrar'].includes(item) }]))])))

  const visibleAccounts = useMemo(() => accounts.filter((account) => `${account.name} ${account.email} ${account.role}`.toLowerCase().includes(query.trim().toLowerCase())), [accounts, query])
  const visibleAudit = useMemo(() => audit.filter((event) => auditFilter === 'All events' || event.outcome === auditFilter).filter((event) => `${event.actor} ${event.action} ${event.target}`.toLowerCase().includes(query.trim().toLowerCase())), [audit, auditFilter, query])
  const pageCount = Math.max(1, Math.ceil((tab === 'Users' ? visibleAccounts.length : visibleAudit.length) / pageSize))
  const visibleAccountsPage = visibleAccounts.slice((page - 1) * pageSize, page * pageSize)
  const visibleAuditPage = visibleAudit.slice((page - 1) * pageSize, page * pageSize)

  const logEvent = (action: string, target: string) => setAudit((current) => [{ actor: 'Adesuwa Okonkwo', action, target, time: `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`, outcome: 'Success' }, ...current])
  const downloadCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url)
    toast.success('CSV downloaded')
  }
  const addUser = () => {
    if (name.trim().length < 3) { toast.error('Enter a full name'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast.error('Enter a valid email address'); return }
    const account: Account = { id: `USR-${String(Date.now()).slice(-5)}`, name: name.trim(), email: email.trim(), role: newRole, status: 'Active' }
    setAccounts((current) => [account, ...current]); setPage(1); logEvent('Created user account', `${account.name} · ${account.role}`)
    setName(''); setEmail(''); setAddOpen(false); toast.success('Sample user added')
  }
  const changeStatus = (account: Account) => {
    const status = account.status === 'Active' ? 'Disabled' : 'Active'
    setAccounts((current) => current.map((item) => item.id === account.id ? { ...item, status } : item))
    logEvent(`${status === 'Disabled' ? 'Disabled' : 'Enabled'} user account`, account.email)
    toast.success(`Account ${status.toLowerCase()}`)
  }
  const togglePermission = (area: string, permission: Permission) => {
    const granted = !permissions[role]?.[area]?.[permission]
    setPermissions((current) => ({ ...current, [role]: { ...(current[role] ?? {}), [area]: { ...(current[role]?.[area] ?? { View: false, Create: false, Approve: false, Export: false }), [permission]: granted } } }))
    logEvent(`${granted ? 'Granted' : 'Revoked'} ${permission.toLowerCase()} permission`, `${role} · ${area}`)
  }
  const saveSettings = () => {
    setSavedSettings(settings); logEvent('Updated institution settings', settings.institution); toast.success('Settings saved for this demo session')
  }
  const exportAudit = () => downloadCsv('audit-log.csv', [['Actor', 'Action', 'Target', 'Time', 'Outcome'], ...visibleAudit.map((event) => [event.actor, event.action, event.target, event.time, event.outcome])])

  return <div className="page">
    <PageHeading eyebrow="PLATFORM" title="Administration" description="Manage institution users, role access, settings and administrative activity." actions={tab === 'Users' ? <button className="button primary" onClick={() => setAddOpen(true)}><Plus size={16}/> Add user</button> : tab === 'Audit log' ? <button className="button secondary" onClick={exportAudit}><Download size={15}/> Export log</button> : undefined} />
    <div className="admin-tabs" role="tablist" aria-label="Administration sections">{(['Users', 'Roles & permissions', 'Settings', 'Audit log'] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => { setTab(item); setQuery(''); setPage(1) }}>{item}</button>)}</div>

    {tab === 'Users' && <section className="card directory admin-panel"><div className="directory-head"><div><h2>User management</h2><p>Manage institution accounts and assigned roles. Changes are local to this demo.</p></div><span className="badge neutral">{accounts.filter((account) => account.status === 'Active').length} active</span></div><div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search users" placeholder="Search name, email or role" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><button className="button secondary" onClick={() => downloadCsv('users.csv', [['Name', 'Email', 'Role', 'Status'], ...visibleAccounts.map((account) => [account.name, account.email, account.role, account.status])])}><Download size={15}/> Export</button></div><div className="table-scroll"><table><thead><tr><th>USER</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{visibleAccountsPage.map((account) => <tr key={account.id}><td><b>{account.name}</b><small>{account.id}</small></td><td>{account.email}</td><td><select className="select-small" aria-label={`Role for ${account.name}`} value={account.role} onChange={(event) => { const nextRole = event.target.value as Role; setAccounts((current) => current.map((item) => item.id === account.id ? { ...item, role: nextRole } : item)); logEvent('Changed user role', `${account.email} · ${nextRole}`); toast.success('User role updated') }}>{availableRoles.filter((item) => !['Applicant', 'Student', 'Parent / Sponsor', 'Alumnus'].includes(item)).map((item) => <option key={item}>{item}</option>)}</select></td><td><span className={`badge ${account.status === 'Active' ? 'success' : 'neutral'}`}>{account.status}</span></td><td><div className="row-actions"><button className="icon-button" aria-label={`View ${account.name} account`} onClick={() => setViewingAccount(account)}><Eye size={15}/></button><button className="button secondary small" onClick={() => changeStatus(account)}>{account.status === 'Active' ? 'Disable' : 'Enable'}</button></div></td></tr>)}</tbody></table>{visibleAccounts.length === 0 && <div className="empty">No users match your search.</div>}</div><div className="pagination"><span>Showing {visibleAccountsPage.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, visibleAccounts.length)} of {visibleAccounts.length} users</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div></section>}

    {tab === 'Roles & permissions' && <section className="card admin-panel"><div className="admin-section-head"><div><div className="admin-icon"><ShieldCheck size={18}/></div><h2>Role permissions</h2><p>Review and update access by role and workspace. These settings are a local preview and do not enforce authorization.</p></div><label className="form-label admin-role-select">Selected role<select className="select-small" value={role} onChange={(event) => setRole(event.target.value as Role)}>{availableRoles.filter((item) => !['Applicant', 'Student', 'Parent / Sponsor', 'Alumnus'].includes(item)).map((item) => <option key={item}>{item}</option>)}</select></label></div><div className="table-scroll"><table><thead><tr><th>WORKSPACE</th>{permissionNames.map((permission) => <th key={permission}>{permission.toUpperCase()}</th>)}</tr></thead><tbody>{accessAreas.map((area) => <tr key={area}><td><b>{area}</b></td>{permissionNames.map((permission) => <td key={permission}><input type="checkbox" aria-label={`${permission} ${area} permission for ${role}`} checked={permissions[role]?.[area]?.[permission] ?? false} onChange={() => togglePermission(area, permission)}/></td>)}</tr>)}</tbody></table></div><p className="admin-footnote"><ShieldCheck size={14}/> Role permission changes are recorded in the audit log.</p></section>}

    {tab === 'Settings' && <section className="card admin-panel settings-panel"><div className="admin-section-head"><div><div className="admin-icon"><Settings2 size={18}/></div><h2>Institution settings</h2><p>Configure the institution details used in this workspace.</p></div><span className="badge neutral">Local preview</span></div><div className="settings-grid"><label className="form-label">Institution name<input value={settings.institution} onChange={(event) => setSettings((current) => ({ ...current, institution: event.target.value }))}/></label><label className="form-label">Academic session<select value={settings.session} onChange={(event) => setSettings((current) => ({ ...current, session: event.target.value }))}><option>2026/2027</option><option>2025/2026</option><option>2027/2028</option></select></label><label className="form-label">Currency<select value={settings.currency} onChange={(event) => setSettings((current) => ({ ...current, currency: event.target.value }))}><option>NGN (₦)</option><option>GHS (₵)</option><option>KES (KSh)</option></select></label><label className="form-label">Timezone<select value={settings.timezone} onChange={(event) => setSettings((current) => ({ ...current, timezone: event.target.value }))}><option>Africa/Lagos</option><option>Africa/Accra</option><option>Africa/Nairobi</option><option>UTC</option></select></label></div><div className="settings-actions"><button className="button secondary" onClick={() => setSettings(savedSettings)}>Discard changes</button><button className="button primary" onClick={saveSettings}>Save settings</button></div></section>}

    {tab === 'Audit log' && <section className="card directory admin-panel"><div className="directory-head"><div><h2>Audit log</h2><p>Recent administrative actions and security events · sample entries</p></div><span className="badge neutral">{visibleAudit.length} events</span></div><div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search audit events" placeholder="Search actor, action or target" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter audit outcome" value={auditFilter} onChange={(event) => { setAuditFilter(event.target.value); setPage(1) }}><option>All events</option><option>Success</option><option>Blocked</option></select></div><div className="table-scroll"><table><thead><tr><th>ACTOR</th><th>EVENT</th><th>TARGET</th><th>TIME</th><th>OUTCOME</th></tr></thead><tbody>{visibleAuditPage.map((event, index) => <tr key={`${event.time}-${index}`}><td><b>{event.actor}</b></td><td>{event.action}</td><td>{event.target}</td><td>{event.time}</td><td><span className={`badge ${event.outcome === 'Success' ? 'success' : 'pending'}`}>{event.outcome}</span></td></tr>)}</tbody></table>{visibleAudit.length === 0 && <div className="empty">No audit events match these filters.</div>}</div><div className="pagination"><span>Showing {visibleAuditPage.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, visibleAudit.length)} of {visibleAudit.length} audit events</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div></section>}

    {viewingAccount && <div className="modal-backdrop" onClick={() => setViewingAccount(null)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="account-view-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="account-view-title">Institution user</h2><p>Account and access summary.</p></div><button className="icon-button" onClick={() => setViewingAccount(null)} aria-label="Close user details"><X size={18}/></button></div><dl className="record-details"><div><dt>Name</dt><dd>{viewingAccount.name}</dd></div><div><dt>User ID</dt><dd>{viewingAccount.id}</dd></div><div><dt>Email</dt><dd>{viewingAccount.email}</dd></div><div><dt>Role</dt><dd>{viewingAccount.role}</dd></div><div><dt>Status</dt><dd>{viewingAccount.status}</dd></div></dl><div className="modal-actions"><button className="button secondary" onClick={() => setViewingAccount(null)}>Close</button></div></section></div>}
    {addOpen && <div className="modal-backdrop" onClick={() => setAddOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="add-user-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="add-user-title">Add institution user</h2><p>Creates a local account preview; no invitation email is sent.</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setAddOpen(false)}><X size={18}/></button></div><label className="form-label">Full name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke"/></label><label className="form-label">Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@institution.edu.ng"/></label><label className="form-label">Role<select value={newRole} onChange={(event) => setNewRole(event.target.value as Role)}>{availableRoles.filter((item) => !['Applicant', 'Student', 'Parent / Sponsor', 'Alumnus'].includes(item)).map((item) => <option key={item}>{item}</option>)}</select></label><div className="modal-actions"><button className="button secondary" onClick={() => setAddOpen(false)}>Cancel</button><button className="button primary" onClick={addUser}>Add user</button></div></section></div>}
    <span className="admin-footer"><Users size={14}/> {savedSettings.institution} · Settings and access controls are demo-only.</span>
  </div>
}
