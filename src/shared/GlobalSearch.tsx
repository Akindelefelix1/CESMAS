import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, ArrowRight, Command } from 'lucide-react'
import { activities, applicants, students, transactions } from '@/mocks/data'
import { workspaces } from '@/mocks/modules'
import './global-search.css'

type SearchResult = { id: string; title: string; description: string; path: string; category: string }
type Props = { allowedPaths: Set<string> | null; onNavigate: (path: string) => void }

const pages: SearchResult[] = [
  { id: 'page-overview', title: 'Overview', description: 'Institution dashboard', path: '/', category: 'Page' },
  { id: 'page-admissions', title: 'Admissions', description: 'Applications and admission review', path: '/admissions', category: 'Page' },
  { id: 'page-students', title: 'Students', description: 'Student directory and academic records', path: '/students', category: 'Page' },
  { id: 'page-finance', title: 'Finance', description: 'Payments, invoices and fee collection', path: '/finance', category: 'Page' },
  { id: 'page-reports', title: 'Reports & analytics', description: 'Institutional reports and performance data', path: '/reports', category: 'Page' },
  { id: 'page-calendar', title: 'Academic calendar', description: 'Deadlines, examinations and events', path: '/calendar', category: 'Page' },
]
const routeSlug = (id: string) => id.replaceAll('/', '-')

function canOpen(path: string, allowedPaths: Set<string> | null) {
  if (!allowedPaths) return true
  if (allowedPaths.has(path)) return true
  return (path.startsWith('/students/') && allowedPaths.has('/students'))
    || (path.startsWith('/admissions/application/') && allowedPaths.has('/admissions'))
    || (path.startsWith('/finance/transaction/') && allowedPaths.has('/finance'))
    || (path.startsWith('/reports/saved/') && allowedPaths.has('/reports'))
}

function makeSearchIndex(): SearchResult[] {
  const workspaceRecords = workspaces.flatMap((workspace) => workspace.records.map((record) => ({
    id: `record-${workspace.path}-${record.id}`,
    title: record.name,
    description: `${workspace.title} · ${record.id} · ${record.detail} · ${record.status}`,
    path: workspace.path,
    category: workspace.entity,
  })))
  const studentRecords: SearchResult[] = students.map((student) => ({ id: `student-${student.id}`, title: student.name, description: `${student.id} · ${student.programme} · ${student.level}`, path: `/students/${routeSlug(student.id)}`, category: 'Student' }))
  const applicantRecords: SearchResult[] = applicants.map((applicant) => ({ id: `application-${applicant.id}`, title: applicant.name, description: `${applicant.id} · ${applicant.programme} · ${applicant.status}`, path: `/admissions/application/${routeSlug(applicant.id)}`, category: 'Applicant' }))
  const paymentRecords: SearchResult[] = transactions.map((transaction, index) => ({ id: `transaction-${transaction.id ?? index}`, title: transaction.name, description: `${transaction.id ?? 'Payment'} · ${transaction.purpose} · ₦${transaction.amount.toLocaleString('en-NG')} · ${transaction.status}`, path: `/finance/transaction/${routeSlug(transaction.id ?? transaction.name.replaceAll(' ', '-'))}`, category: 'Payment' }))
  const activityRecords: SearchResult[] = activities.map((activity, index) => ({ id: `activity-${index}`, title: activity.title, description: `${activity.detail} · ${activity.date}`, path: '/calendar', category: 'Calendar event' }))
  const workspacePages: SearchResult[] = workspaces.map((workspace) => ({ id: `page-${workspace.path}`, title: workspace.title, description: workspace.description, path: workspace.path, category: 'Page' }))
  const specialPages: SearchResult[] = [
    { id: 'page-communication', title: 'Communication', description: 'Announcements and institution messages', path: '/communication', category: 'Page' },
    { id: 'page-ai', title: 'AI assistants', description: 'Role-based assistant demonstrations', path: '/ai', category: 'Page' },
  ]
  return [...pages, ...workspacePages, ...specialPages, ...studentRecords, ...applicantRecords, ...paymentRecords, ...activityRecords, ...workspaceRecords]
}

const searchIndex = makeSearchIndex()

export function GlobalSearch({ allowedPaths, onNavigate }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const results = useMemo(() => {
    const permitted = searchIndex.filter((item) => canOpen(item.path, allowedPaths))
    const normalized = query.trim().toLowerCase()
    if (!normalized) return permitted.filter((item) => item.category === 'Page').slice(0, 6)
    const terms = normalized.split(/\s+/)
    return permitted.map((item) => {
      const title = item.title.toLowerCase()
      const searchText = `${item.title} ${item.description} ${item.category}`.toLowerCase()
      if (!terms.every((term) => searchText.includes(term))) return null
      const score = title === normalized ? 0 : title.startsWith(normalized) ? 1 : title.includes(normalized) ? 2 : 3
      return { ...item, score }
    }).filter((item): item is SearchResult & { score: number } => item !== null)
      .sort((a, b) => a.score - b.score || a.title.localeCompare(b.title))
      .slice(0, 8)
  }, [allowedPaths, query])

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false)
    }
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
        requestAnimationFrame(() => inputRef.current?.focus())
      }
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', focusSearch)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', focusSearch)
    }
  }, [])

  const selectResult = (result: SearchResult) => {
    setOpen(false)
    setQuery('')
    onNavigate(result.path)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length) { event.preventDefault(); setActiveIndex((index) => (index + 1) % results.length) }
    else if (event.key === 'ArrowUp' && results.length) { event.preventDefault(); setActiveIndex((index) => (index - 1 + results.length) % results.length) }
    else if (event.key === 'Enter' && results.length) { event.preventDefault(); selectResult(results[activeIndex] ?? results[0]!) }
    else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); setQuery('') }
  }

  return <div className={`global-search ${open ? 'is-open' : ''}`} ref={rootRef}>
    <button className="global-search-mobile-trigger icon-button" aria-label="Open search" onClick={() => { setOpen(true); requestAnimationFrame(() => inputRef.current?.focus()) }}><Search size={18}/></button>
    <div className="global-search-field searchbox"><Search size={16} aria-hidden="true"/><input ref={inputRef} role="combobox" aria-label="Search anything" aria-expanded={open} aria-controls="global-search-results" aria-autocomplete="list" aria-activedescendant={open && results.length ? `global-search-result-${activeIndex}` : undefined} placeholder="Search anything..." value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); setOpen(true) }} onKeyDown={handleKeyDown}/><kbd><Command size={10}/> K</kbd></div>
    {open && <div className="global-search-results" id="global-search-results" role="listbox" aria-label="Search results">{results.length ? <>{query.trim() ? <div className="global-search-heading">SEARCH RESULTS</div> : <div className="global-search-heading">QUICK ACCESS</div>}{results.map((result, index) => <button id={`global-search-result-${index}`} key={result.id} role="option" aria-selected={activeIndex === index} className={`global-search-result ${activeIndex === index ? 'active' : ''}`} onMouseEnter={() => setActiveIndex(index)} onClick={() => selectResult(result)}><span className="global-search-result-copy"><b>{result.title}</b><small>{result.description}</small></span><span className="global-search-category">{result.category}</span><ArrowRight size={14}/></button>)}<div className="global-search-footer"><span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span><span><kbd>↵</kbd> to open</span><span><kbd>esc</kbd> to close</span></div></> : <div className="global-search-empty" role="status"><Search size={16}/><span><b>No results found</b><small>Try a name, student ID, payment or workspace.</small></span></div>}</div>}
  </div>
}

