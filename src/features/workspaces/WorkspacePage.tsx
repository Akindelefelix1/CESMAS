import { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowRight, ChevronLeft, ChevronRight, Edit2, Ellipsis, Eye, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { PageHeading } from '../../shared/PageHeading';
import { useDialogAccessibility } from '../../lib/useDialogAccessibility';
import ActionDialog from '../../shared/ActionDialog';
import type { WorkspaceDefinition, WorkspaceRecord } from '../../mocks/modules';

interface WorkspacePageProps { definition: WorkspaceDefinition; }

export default function WorkspacePage({ definition }: WorkspacePageProps) {
  const navigate = useNavigate();
  const [records, setRecords] = useState(definition.records);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [sortBy, setSortBy] = useState<'name' | 'date'>('date');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<'create' | 'view' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<WorkspaceRecord | null>(null);
  const [actionRecord, setActionRecord] = useState<WorkspaceRecord | null>(null);
  const dialogRef = useDialogAccessibility(Boolean(dialog), () => setDialog(null));
  const [name, setName] = useState('');
  const [detail, setDetail] = useState('');
  const [nextStatus, setNextStatus] = useState(definition.statuses[0] ?? 'Draft');
  const pageSize = 3;
  const relatedPage = definition.path === '/examinations'
    ? { path: '/results', label: 'Go to results & transcripts' }
    : definition.path === '/results'
      ? { path: '/examinations', label: 'View examinations' }
      : definition.path === '/attendance'
        ? { path: '/teaching', label: 'View teaching courses' }
        : definition.path === '/teaching'
          ? { path: '/attendance', label: 'View attendance' }
          : definition.path === '/calendar'
            ? { path: '/examinations', label: 'View examination schedule' }
            : definition.path === '/library'
              ? { path: '/teaching', label: 'Open teaching courses' }
              : definition.path === '/hr' || definition.path === '/research'
                ? { path: '/reports', label: 'View institutional reports' }
          : null;
  const filtered = useMemo(() => records
    .filter((record) => `${record.id} ${record.name} ${record.detail}`.toLowerCase().includes(search.toLowerCase()))
    .filter((record) => status === 'All statuses' || record.status === status)
    .sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : b.date.localeCompare(a.date)), [records, search, status, sortBy]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => { setSelected(null); setName(''); setDetail(''); setNextStatus(definition.statuses[0] ?? 'Draft'); setDialog('create'); };
  const openEdit = (record: WorkspaceRecord) => { setSelected(record); setName(record.name); setDetail(record.detail); setNextStatus(record.status); setDialog('edit'); };
  const save = () => {
    if (name.trim().length < 3 || detail.trim().length < 3) { toast.error('Enter a name and details with at least 3 characters.'); return; }
    if (dialog === 'edit' && selected) {
      setRecords((current) => current.map((record) => record.id === selected.id ? { ...record, name: name.trim(), detail: detail.trim(), status: nextStatus } : record));
      setPage(1); toast.success(`${definition.entity} updated`);
    } else {
      setRecords((current) => [{ id: `${definition.path.slice(1, 4).toUpperCase()}-${String(Date.now()).slice(-5)}`, name: name.trim(), detail: detail.trim(), status: nextStatus, date: new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()) }, ...current]);
      setPage(1); toast.success(`${definition.entity} created`);
    }
    setDialog(null);
  };
  const remove = () => { if (!selected) return; setRecords((current) => current.filter((record) => record.id !== selected.id)); setPage(1); setDialog(null); setSelected(null); toast.success(`${definition.entity} removed`); };
  const exportCsv = () => {
    const csv = [['ID', 'Name', definition.detailLabel, 'Status', 'Updated'], ...filtered.map((record) => [record.id, record.name, record.detail, record.status, record.date])]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${definition.path.slice(1)}-records.csv`; link.click(); URL.revokeObjectURL(url);
    toast.success('CSV export downloaded');
  };

  return <div className="page">
    <ActionDialog open={Boolean(actionRecord)} title={actionRecord ? `${definition.entity} actions` : 'Record actions'} description={actionRecord?.name} onClose={() => setActionRecord(null)} actions={actionRecord ? [{ label: 'View details', icon: <Eye size={15}/>, onSelect: () => { setSelected(actionRecord); setDialog('view') } }, { label: 'Edit record', icon: <Edit2 size={15}/>, onSelect: () => openEdit(actionRecord) }, { label: 'Delete record', icon: <Trash2 size={15}/>, destructive: true, onSelect: () => { setSelected(actionRecord); setDialog('delete') } }] : []}/>
    <PageHeading eyebrow={definition.group} title={definition.title} description={definition.description} actions={<>{relatedPage && <button className="button secondary" onClick={() => navigate(relatedPage.path)}>{relatedPage.label}<ArrowRight size={14}/></button>}<button className="button secondary" onClick={exportCsv}><ArrowDownToLine size={15}/> Export</button><button className="button primary" onClick={openCreate}><Plus size={16}/> Add {definition.entity}</button></>} />
    <section className="metric-grid workspace-metrics">{definition.metrics.map((metric, index) => <div className="metric-card" key={metric.label}><div className="metric-top"><span>{metric.label}</span><i className={`metric-icon ${['blue','purple','green'][index % 3]}`}><ArrowRight size={16}/></i></div><div className="metric-value">{metric.value}</div><div className="metric-foot"><span>{metric.note}</span></div></div>)}</section>
    <section className="card directory workspace-directory"><div className="directory-head"><div><h2>{definition.title} workspace</h2><p>Manage {definition.entity} records and their current status.</p></div><button className="text-link" onClick={() => { setSearch(''); setStatus('All statuses'); setPage(1); }}>Clear filters <X size={14}/></button></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={`Search ${definition.entity}, ID or details`}/></label><select className="select-small" aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option>All statuses</option>{definition.statuses.map((item) => <option key={item}>{item}</option>)}</select><select className="select-small" aria-label="Sort records" value={sortBy} onChange={(event) => { setSortBy(event.target.value as 'name' | 'date'); setPage(1); }}><option value="date">Recently updated</option><option value="name">Name A–Z</option></select></div>
      <div className="table-scroll"><table><thead><tr><th>RECORD</th><th>{definition.detailLabel.toUpperCase()}</th><th>LAST UPDATED</th><th>STATUS</th><th aria-label="Actions"></th></tr></thead><tbody>{visible.map((record) => <tr key={record.id}><td><b>{record.name}</b><small>{record.id}</small></td><td>{record.detail}</td><td>{record.date}</td><td><select className="select-small" value={record.status} aria-label={`Change status for ${record.name}`} onChange={(event) => { setRecords((current) => current.map((item) => item.id === record.id ? { ...item, status: event.target.value } : item)); setPage(1); toast.success('Status updated'); }}>{definition.statuses.map((item) => <option key={item}>{item}</option>)}</select></td><td><button className="button secondary small" aria-label={`Actions for ${record.name}`} onClick={() => setActionRecord(record)}><Ellipsis size={14}/> Actions</button></td></tr>)}</tbody></table>{visible.length === 0 && <div className="empty">{definition.emptyText}<button className="text-link" onClick={openCreate}>Add a record <ArrowRight size={14}/></button></div>}</div>
      <div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} records</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {dialog && <div className="modal-backdrop" onClick={() => setDialog(null)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title" onClick={(event) => event.stopPropagation()}>
      <div className="modal-head"><div><h2 id="workspace-dialog-title">{dialog === 'delete' ? `Delete ${definition.entity}?` : dialog === 'view' ? `View ${definition.entity}` : dialog === 'edit' ? `Edit ${definition.entity}` : `Add ${definition.entity}`}</h2><p>{dialog === 'delete' ? 'This removes the record from the local mock workspace.' : dialog === 'view' ? 'Record details from this sample workspace.' : 'Changes are saved to this browser session only.'}</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setDialog(null)}><X size={18}/></button></div>
      {dialog === 'view' && selected ? <dl className="record-details"><div><dt>Name</dt><dd>{selected.name}</dd></div><div><dt>Record ID</dt><dd>{selected.id}</dd></div><div><dt>{definition.detailLabel}</dt><dd>{selected.detail}</dd></div><div><dt>Status</dt><dd>{selected.status}</dd></div><div><dt>Last updated</dt><dd>{selected.date}</dd></div></dl> : dialog === 'delete' ? <p className="confirm-copy">Delete <b>{selected?.name}</b>? This action cannot be undone.</p> : <><label className="form-label">Name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder={`Enter ${definition.entity} name`}/></label><label className="form-label">{definition.detailLabel}<input value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Add relevant details"/></label><label className="form-label">Status<select value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}>{definition.statuses.map((item) => <option key={item}>{item}</option>)}</select></label></>}
      <div className="modal-actions">{dialog === 'view' && selected ? <><button className="button secondary" onClick={() => setDialog(null)}>Close</button><button className="button primary" onClick={() => openEdit(selected)}>Edit record</button></> : <><button className="button secondary" onClick={() => setDialog(null)}>Cancel</button>{dialog === 'delete' ? <button className="button danger" onClick={remove}>Delete record</button> : <button className="button primary" onClick={save}>{dialog === 'edit' ? 'Save changes' : 'Create record'}</button>}</>}</div>
    </section></div>}
  </div>;
}
