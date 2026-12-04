import { useMemo, useState } from 'react'
import { BookOpen, ExternalLink, FileText, Link2, Plus, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { getAcademicStructure } from '@/features/academics/academic-structure'
import './library-page.css'

type Resource = { id: string; title: string; url: string; programme: string; type: 'Link' | 'Document'; description: string; date: string }
const storageKey = 'cesmas.library-resources.v1'
const seed: Resource[] = [
  { id: 'LIB-8042', title: 'Introduction to Algorithms', url: 'https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/', programme: 'Computer Science', type: 'Link', description: 'Reference text for algorithm design and analysis.', date: '28 Nov 2026' },
  { id: 'LIB-7321', title: 'Principles of Economics', url: 'https://www.cengage.com/c/principles-of-economics-9e-mankiw/', programme: 'Business Administration', type: 'Link', description: 'Core reading for economics and business courses.', date: '26 Nov 2026' },
  { id: 'LIB-6140', title: 'Community Health Practice', url: 'https://www.who.int/health-topics/primary-health-care', programme: 'Nursing Science', type: 'Link', description: 'Guidance and resources for community health practice.', date: '24 Nov 2026' },
]
function readResources(): Resource[] { try { const saved = localStorage.getItem(storageKey); return saved ? JSON.parse(saved) as Resource[] : seed } catch { return seed } }

export default function LibraryPage() {
  const [resources, setResources] = useState<Resource[]>(readResources)
  const programmes = getAcademicStructure().programmes
  const [query, setQuery] = useState('')
  const [programmeFilter, setProgrammeFilter] = useState('All programmes')
  const [dialog, setDialog] = useState(false)
  const dialogRef = useDialogAccessibility(dialog, () => setDialog(false))
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [programme, setProgramme] = useState(programmes[0]?.name ?? '')
  const [description, setDescription] = useState('')
  const visible = useMemo(() => resources.filter((item) => `${item.title} ${item.description} ${item.programme}`.toLowerCase().includes(query.toLowerCase())).filter((item) => programmeFilter === 'All programmes' || item.programme === programmeFilter), [resources, query, programmeFilter])
  const save = () => {
    let parsed: URL
    try { parsed = new URL(url.trim()); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error() } catch { toast.error('Enter a valid http or https link.'); return }
    if (title.trim().length < 2 || !programme || !programmes.some((item) => item.name === programme)) { toast.error(programmes.length ? 'Enter a title and choose a created programme.' : 'Create a programme before adding a resource.'); return }
    const next = [{ id: `LIB-${String(Date.now()).slice(-6)}`, title: title.trim(), url: parsed.toString(), programme, type: 'Link' as const, description: description.trim(), date: new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()) }, ...resources]
    setResources(next); localStorage.setItem(storageKey, JSON.stringify(next)); setDialog(false); setTitle(''); setUrl(''); setDescription(''); toast.success('Resource added to the e-library')
  }
  const remove = (id: string) => { const next = resources.filter((item) => item.id !== id); setResources(next); localStorage.setItem(storageKey, JSON.stringify(next)); toast.success('Resource removed') }
  return <div className="page library-page">
    <PageHeading eyebrow="INSTITUTION · LEARNING RESOURCES" title="E-Library" description="A shared collection of digital readings, references and learning links, organized by programme." actions={<button className="button primary" onClick={() => { if (!programmes.length) { toast.error('Create a programme in Academic structure before adding resources.'); return } const firstProgramme = programmes[0]; if (!firstProgramme) { toast.error('Create a programme in Academic structure before adding resources.'); return } setProgramme(firstProgramme.name); setDialog(true) }}><Plus size={16}/> Add resource</button>} />
    <section className="library-summary"><div className="library-summary-icon"><BookOpen size={21}/></div><div><span>Curated for your programmes</span><b>{resources.length} resources</b><small>{new Set(resources.map((item) => item.programme)).size} programmes represented</small></div><div className="library-summary-stat"><b>{resources.filter((item) => item.type === 'Link').length}</b><span>online links</span></div></section>
    <section className="card library-catalogue"><div className="library-catalogue-head"><div><h2>Resource collection</h2><p>Find recommended material for your programme.</p></div><div className="library-controls"><label className="searchbox"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search resources"/></label><select className="select-small" value={programmeFilter} onChange={(event) => setProgrammeFilter(event.target.value)} aria-label="Filter by programme"><option>All programmes</option>{[...new Set([...programmes.map((item) => item.name), ...resources.map((item) => item.programme)])].sort().map((name) => <option key={name}>{name}</option>)}</select></div></div>
      {visible.length ? <div className="library-resource-grid">{visible.map((item) => <article className="library-resource" key={item.id}><div className="library-resource-top"><span className="library-resource-icon"><Link2 size={17}/></span><span className="library-resource-type">{item.type}</span><button className="icon-button danger-icon" aria-label={`Remove ${item.title}`} onClick={() => remove(item.id)}><Trash2 size={15}/></button></div><span className="library-resource-programme">{item.programme}</span><h3>{item.title}</h3><p>{item.description || 'Shared learning resource.'}</p><div className="library-resource-footer"><small><FileText size={13}/>{item.date}</small><a href={item.url} target="_blank" rel="noreferrer">Open resource <ExternalLink size={14}/></a></div></article>)}</div> : <div className="library-empty"><BookOpen size={24}/><b>{programmes.length ? 'No matching resources' : 'Start with your programmes'}</b><p>{programmes.length ? 'Try a different search or programme filter, or add a new resource.' : 'Resources are linked to created programmes. Set up a programme in Academic structure, then add its learning links here.'}</p></div>}
    </section>
    {dialog && <div className="modal-backdrop" onClick={() => setDialog(false)}><section ref={dialogRef} className="modal library-dialog" role="dialog" aria-modal="true" aria-labelledby="library-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="library-dialog-title">Add a learning resource</h2><p>Share a link with students in a created programme.</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setDialog(false)}><X size={18}/></button></div><label className="form-label">Resource title<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Introduction to data science"/></label><label className="form-label">Resource link<input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.edu/resource"/></label><label className="form-label">Programme<select required value={programme} onChange={(event) => setProgramme(event.target.value)}>{programmes.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label><label className="form-label">Description <span className="library-optional">Optional</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What will students find here?" rows={3}/></label><div className="modal-actions"><button className="button secondary" onClick={() => setDialog(false)}>Cancel</button><button className="button primary" onClick={save}><Plus size={15}/> Add resource</button></div></section></div>}
  </div>
}
