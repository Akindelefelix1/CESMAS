import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, ArrowRight, Command } from 'lucide-react'
import { loadStudents } from '@/features/students/students-api'
import { searchAdmissionApplications } from '@/features/admissions/admissions-api'
import { workspaces } from '@/mocks/modules'
import './global-search.css'

type SearchResult = { id: string; title: string; description: string; path: string; category: string }
type Props = { allowedPaths: Set<string> | null; onNavigate: (path: string) => void }

const specialPages: SearchResult[] = [
  { id: 'page-communication', title: 'Announcements', description: 'Institution notices and delivery history', path: '/communication', category: 'Page' },
  { id: 'page-ai', title: 'AI assistants', description: 'Institution AI tools', path: '/ai', category: 'Page' },
]
const noRecords: SearchResult[] = []
const staticPages: SearchResult[] = [
  { id: 'page-overview', title: 'Overview', description: 'Institution dashboard', path: '/', category: 'Page' },
  ...workspaces.map((workspace) => ({ id: `page-${workspace.path}`, title: workspace.title, description: workspace.description, path: workspace.path, category: 'Page' })),
  ...specialPages,
]

function canOpen(path: string, allowedPaths: Set<string> | null) {
  if (!allowedPaths) return true
  if (allowedPaths.has(path)) return true
  return (path.startsWith('/students/') && allowedPaths.has('/students'))
    || (path.startsWith('/admissions/application/') && allowedPaths.has('/admissions'))
    || (path.startsWith('/finance/transaction/') && allowedPaths.has('/finance'))
    || (path.startsWith('/reports/saved/') && allowedPaths.has('/reports'))
}

export function GlobalSearch({ allowedPaths, onNavigate }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [recordState, setRecordState] = useState<{ query: string; records: SearchResult[]; error: string }>({ query: '', records: [], error: '' })
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const normalized = query.trim().toLowerCase()
  const records = recordState.query === normalized ? recordState.records : noRecords
  const searchError = recordState.query === normalized ? recordState.error : ''
  const results = useMemo(() => {
    const pageResults = staticPages.filter((item) => canOpen(item.path, allowedPaths))
    const recordResults = records.filter((item) => canOpen(item.path, allowedPaths))
    const candidates = normalized.length < 2 ? pageResults : [...recordResults, ...pageResults]
    if (!normalized) return candidates.filter((item) => item.category === 'Page').slice(0, 6)
    const terms = normalized.split(/\s+/)
    return candidates.map((item) => {
      const title = item.title.toLowerCase()
      const text = `${item.title} ${item.description} ${item.category}`.toLowerCase()
      if (!terms.every((term) => text.includes(term))) return null
      const score = title === normalized ? 0 : title.startsWith(normalized) ? 1 : title.includes(normalized) ? 2 : 3
      return { ...item, score }
    }).filter((item): item is SearchResult & { score: number } => item !== null)
      .sort((a, b) => a.score - b.score || a.title.localeCompare(b.title))
      .slice(0, 8)
  }, [allowedPaths, normalized, records])

  useEffect(() => {
    if (normalized.length < 2 || !allowedPaths) return
    let alive = true
    const timer = window.setTimeout(async () => {
      const requests: Promise<SearchResult[]>[] = []
      if (allowedPaths.has('/students')) requests.push(loadStudents({ search: query, status: 'All statuses', programme: 'All programmes', page: 1, pageSize: 6 }).then(({ students }) => students.map((student) => ({ id: `student-${student.id}`, title: student.name, description: `${student.id} · ${student.programme} · ${student.level}`, path: `/students/${encodeURIComponent(student.id)}`, category: 'Student' }))))
      if (allowedPaths.has('/admissions')) requests.push(searchAdmissionApplications(query).then((applications) => applications.map((application) => ({ id: `application-${application.id}`, title: application.name, description: `${application.id} · ${application.programme} · ${application.status}`, path: `/admissions/application/${encodeURIComponent(application.id)}`, category: 'Applicant' }))))
      const outcomes = await Promise.allSettled(requests)
      if (!alive) return
      setRecordState({ query: normalized, records: outcomes.flatMap((outcome) => outcome.status === 'fulfilled' ? outcome.value : []), error: outcomes.some((outcome) => outcome.status === 'rejected') ? 'Some records could not be searched. Check your access or try again.' : '' })
    }, 220)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [allowedPaths, normalized, query])

  const selectedIndex = Math.min(activeIndex, Math.max(results.length - 1, 0))
  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => { if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false) }
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setOpen(true); requestAnimationFrame(() => inputRef.current?.focus()) }
    }
    document.addEventListener('pointerdown', closeOnOutside); document.addEventListener('keydown', focusSearch)
    return () => { document.removeEventListener('pointerdown', closeOnOutside); document.removeEventListener('keydown', focusSearch) }
  }, [])

  const selectResult = (result: SearchResult) => { setOpen(false); setQuery(''); onNavigate(result.path) }
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length) { event.preventDefault(); setActiveIndex((index) => (index + 1) % results.length) }
    else if (event.key === 'ArrowUp' && results.length) { event.preventDefault(); setActiveIndex((index) => (index - 1 + results.length) % results.length) }
    else if (event.key === 'Enter' && results.length) { event.preventDefault(); selectResult(results[selectedIndex] ?? results[0]!) }
    else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); setQuery('') }
  }

  return <div className={`global-search ${open ? 'is-open' : ''}`} ref={rootRef}>
    <button className="global-search-mobile-trigger icon-button" aria-label="Open search" onClick={() => { setOpen(true); requestAnimationFrame(() => inputRef.current?.focus()) }}><Search size={18}/></button>
    <div className="global-search-field searchbox"><Search size={16} aria-hidden="true"/><input ref={inputRef} role="combobox" aria-label="Search anything" aria-expanded={open} aria-controls="global-search-results" aria-autocomplete="list" aria-activedescendant={open && results.length ? `global-search-result-${activeIndex}` : undefined} placeholder="Search pages, students or applications…" value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); setOpen(true) }} onKeyDown={handleKeyDown}/><kbd><Command size={10}/> K</kbd></div>
    {open && <div className="global-search-results" id="global-search-results" role="listbox" aria-label="Search results">{results.length ? <>{query.trim() ? <div className="global-search-heading">SEARCH RESULTS</div> : <div className="global-search-heading">QUICK ACCESS</div>}{results.map((result, index) => <button id={`global-search-result-${index}`} key={result.id} role="option" aria-selected={selectedIndex === index} className={`global-search-result ${selectedIndex === index ? 'active' : ''}`} onMouseEnter={() => setActiveIndex(index)} onClick={() => selectResult(result)}><span className="global-search-result-copy"><b>{result.title}</b><small>{result.description}</small></span><span className="global-search-category">{result.category}</span><ArrowRight size={14}/></button>)}<div className="global-search-footer"><span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span><span><kbd>↵</kbd> to open</span><span><kbd>esc</kbd> to close</span></div></> : <div className="global-search-empty" role="status"><Search size={16}/><span><b>{searchError ? 'Search unavailable' : 'No results found'}</b><small>{searchError || (normalized.length < 2 ? 'Enter at least two characters.' : 'Try a student name, ID, application or page.')}</small></span></div>}</div>}
  </div>
}
