import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Download, ExternalLink, FileText, FileUp, Link2, Plus, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { getApiAuth } from '@/features/auth/api-auth'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { createLibraryResource, deleteLibraryResource, downloadLibraryResource, importLegacyLibraryResources, loadLibrary, uploadLibraryResource, type LibraryResource, type LibraryResponse } from './library-api'
import './library-page.css'

const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
const legacyStorageKey = 'cesmas.library-resources.v1'
const demoResourceIds = new Set(['LIB-8042', 'LIB-7321', 'LIB-6140'])
type LegacyResource = { id: string; title: string; url: string; programme: string; description: string }

function readLegacyResources(): LegacyResource[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(legacyStorageKey) ?? '[]')
    if (!Array.isArray(value)) return []
    return value.flatMap((item): LegacyResource[] => {
      if (!item || typeof item !== 'object') return []
      const row = item as Record<string, unknown>
      if (typeof row.id !== 'string' || demoResourceIds.has(row.id) || typeof row.title !== 'string' || typeof row.url !== 'string' || typeof row.programme !== 'string') return []
      return [{ id: row.id, title: row.title, url: row.url, programme: row.programme, description: typeof row.description === 'string' ? row.description : '' }]
    })
  } catch { return [] }
}

export default function LibraryPage({ role }: { role: Role }) {
  const userId = getApiAuth()?.user.id ?? ''
  const [storedData, setStoredData] = useState<LibraryResponse | null>(null)
  const [loadedUserId, setLoadedUserId] = useState('')
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [programmeFilter, setProgrammeFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [legacyResources, setLegacyResources] = useState<LegacyResource[]>(() => readLegacyResources())
  const [dialog, setDialog] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<LibraryResource | null>(null)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [resourceKind, setResourceKind] = useState<'link' | 'file'>('link')
  const [file, setFile] = useState<File | null>(null)
  const [programme, setProgramme] = useState('')
  const [description, setDescription] = useState('')
  const requestVersion = useRef(0)
  const dialogRef = useDialogAccessibility(dialog, () => !saving && setDialog(false))
  const deleteDialogRef = useDialogAccessibility(Boolean(deleteTarget), () => !saving && setDeleteTarget(null))

  const refresh = useCallback(async (requestedPage = page) => {
    const version = ++requestVersion.current
    setLoading(true)
    setLoadError('')
    try {
      const result = await loadLibrary({ page: requestedPage, search: query, programme: programmeFilter })
      if (version !== requestVersion.current) return
      if (requestedPage > Math.max(1, result.totalPages)) { setPage(Math.max(1, result.totalPages)); return }
      setStoredData(result)
      setLoadedUserId(`${userId}:${role}`)
    } catch (error) {
      if (version === requestVersion.current) { setStoredData(null); setLoadedUserId(`${userId}:${role}`); setLoadError(error instanceof Error ? error.message : 'Could not load e-library resources.') }
    } finally {
      if (version === requestVersion.current) setLoading(false)
    }
  }, [page, programmeFilter, query, role, userId])

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(page) }, query ? 250 : 0)
    return () => { window.clearTimeout(timer); requestVersion.current += 1 }
  }, [refresh, page, query])

  const context = `${userId}:${role}`
  const data = loadedUserId === context ? storedData : null
  const isLoading = loading || loadedUserId !== context
  const resources = data?.resources ?? []
  const programmes = data?.programmes ?? []
  const canCreate = data?.permissions.canCreate ?? false
  const canDelete = data?.permissions.canDelete ?? false

  const openCreate = () => {
    if (!canCreate) return
    if (!programmes.length) { toast.error('Create a programme in Academic structure before adding resources.'); return }
    setTitle(''); setUrl(''); setFile(null); setResourceKind('link'); setDescription(''); setProgramme(programmes[0] ?? ''); setDialog(true)
  }

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    let parsed: URL | null = null
    if (resourceKind === 'link') {
      try {
        parsed = new URL(url.trim())
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error()
      } catch { toast.error('Enter a valid http or https link.'); return }
    } else if (!file) { toast.error('Choose a file to upload.'); return }
    if (title.trim().length < 2 || title.trim().length > 180 || !programmes.includes(programme)) { toast.error('Enter a title and choose a current institution programme.'); return }
    setSaving(true)
    try {
      if (resourceKind === 'file' && file) await uploadLibraryResource({ title: title.trim(), programme, description: description.trim(), file })
      else if (parsed) await createLibraryResource({ title: title.trim(), url: parsed.toString(), programme, description: description.trim() })
      setDialog(false); setPage(1); toast.success('Resource added to the e-library')
      await refresh(1)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not add the resource.') }
    finally { setSaving(false) }
  }

  const remove = async () => {
    if (!deleteTarget || !canDelete) return
    setSaving(true)
    try {
      await deleteLibraryResource(deleteTarget.id)
      setDeleteTarget(null); toast.success('Resource removed from the e-library'); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not remove the resource.') }
    finally { setSaving(false) }
  }

  const importLegacy = async () => {
    if (!canCreate || saving) return
    const supported = legacyResources.filter((item) => programmes.includes(item.programme))
    if (!supported.length) { toast.error('Saved resources need a programme that exists in this institution.'); return }
    setSaving(true)
    try {
      let imported = 0
      let skipped = 0
      for (let offset = 0; offset < supported.length; offset += 100) {
        const batch = supported.slice(offset, offset + 100)
        const result = await importLegacyLibraryResources(batch.map(({ id, ...item }) => ({ ...item, sourceId: id })))
        imported += result.imported
        skipped += result.skipped
      }
      const sent = new Set(supported.map((item) => item.id))
      const remaining = legacyResources.filter((item) => !sent.has(item.id))
      try { if (remaining.length) localStorage.setItem(legacyStorageKey, JSON.stringify(remaining)); else localStorage.removeItem(legacyStorageKey) } catch { /* Import is committed on the server. */ }
      setLegacyResources(remaining)
      toast.success(`${imported} resource${imported === 1 ? '' : 's'} imported${skipped ? `; ${skipped} already existed` : ''}.`)
      await refresh(1)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not import saved resources.') }
    finally { setSaving(false) }
  }

  return <div className="page library-page" aria-busy={isLoading}>
    <PageHeading eyebrow="INSTITUTION · LEARNING RESOURCES" title="E-Library" description="A shared collection of digital readings, references and learning links, organized by programme." actions={canCreate ? <div className="library-actions">{legacyResources.length > 0 && <button className="button secondary" disabled={isLoading || saving} onClick={() => void importLegacy()}>Import saved ({legacyResources.length})</button>}<button className="button primary" disabled={isLoading || saving} onClick={openCreate}><Plus size={16}/> Add resource</button></div> : undefined}/>
    {loadError && <div className="library-error" role="alert"><span>{loadError}</span><button className="button secondary small" onClick={() => void refresh()}>Try again</button></div>}
    <section className="library-summary" aria-busy={isLoading}><div className="library-summary-icon"><BookOpen size={21}/></div><div><span>Curated for your programmes</span><b>{data?.summary.total ?? '—'} resources</b><small>{data?.summary.programmes ?? '—'} programmes represented</small></div><div className="library-summary-stat"><b>{data?.summary.links ?? '—'}</b><span>online links</span></div></section>
    <section className="card library-catalogue" aria-busy={isLoading}><div className="library-catalogue-head"><div><h2>Resource collection</h2><p>Find recommended material for your programme.</p></div><div className="library-controls"><label className="searchbox"><Search size={16}/><input aria-label="Search library resources" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search resources"/></label><select className="select-small" value={programmeFilter} onChange={(event) => { setProgrammeFilter(event.target.value); setPage(1) }} aria-label="Filter by programme"><option value="">All programmes</option>{programmes.map((name) => <option key={name}>{name}</option>)}</select></div></div>
      {isLoading && !data ? <div className="library-empty" role="status">Loading e-library resources…</div> : resources.length ? <><div className="library-resource-grid">{resources.map((item) => <article className="library-resource" key={item.id}><div className="library-resource-top"><span className="library-resource-icon">{item.type === 'Document' ? <FileText size={17}/> : <Link2 size={17}/>}</span><span className="library-resource-type">{item.type}</span>{canDelete && <button className="icon-button danger-icon" aria-label={`Remove ${item.title}`} disabled={saving} onClick={() => setDeleteTarget(item)}><Trash2 size={15}/></button>}</div><span className="library-resource-programme">{item.programme}</span><h3>{item.title}</h3><p>{item.description || 'Shared learning resource.'}</p><div className="library-resource-footer"><small><FileText size={13}/>{dateLabel(item.createdAt)}</small>{item.type === 'Document' ? <button className="library-resource-open" onClick={() => void downloadLibraryResource(item.id, item.fileName || item.title).catch((error) => toast.error(error instanceof Error ? error.message : 'Could not download the resource.'))}><Download size={14}/> Download file</button> : <a href={item.url} target="_blank" rel="noopener noreferrer">Open resource <ExternalLink size={14}/></a>}</div></article>)}</div><div className="pagination"><span>Showing {(page - 1) * (data?.pageSize ?? 24) + 1}–{Math.min(page * (data?.pageSize ?? 24), data?.total ?? 0)} of {data?.total ?? 0} resources</span><div><button className="button secondary small" disabled={page <= 1 || isLoading || saving} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button><button className="button secondary small" disabled={page >= (data?.totalPages ?? 1) || isLoading || saving} onClick={() => setPage((current) => Math.min(data?.totalPages ?? 1, current + 1))}>Next</button></div></div></> : <div className="library-empty"><BookOpen size={24}/><b>{loadError ? 'Resources unavailable' : programmes.length ? query || programmeFilter ? 'No matching resources' : 'No resources yet' : 'Start with your programmes'}</b><p>{loadError ? 'Try again when your connection is restored.' : programmes.length ? 'Try a different search or programme filter, or add a new resource.' : 'Resources are linked to institution programmes. Set up programmes in Academic structure, then add learning links here.'}</p></div>}
    </section>
    {dialog && <div className="modal-backdrop" onClick={() => !saving && setDialog(false)}><form ref={dialogRef as React.RefObject<HTMLFormElement>} className="modal library-dialog" role="dialog" aria-modal="true" aria-labelledby="library-dialog-title" onSubmit={(event) => void save(event)} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="library-dialog-title">Add a learning resource</h2><p>Share a link or upload a file for students in a programme.</p></div><button type="button" className="icon-button" aria-label="Close dialog" disabled={saving} onClick={() => setDialog(false)}><X size={18}/></button></div><label className="form-label">Resource title<input autoFocus required minLength={2} maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Introduction to data science"/></label><fieldset className="library-kind"><legend>Resource type</legend><label><input type="radio" name="resource-kind" checked={resourceKind === 'link'} onChange={() => setResourceKind('link')}/> Link</label><label><input type="radio" name="resource-kind" checked={resourceKind === 'file'} onChange={() => setResourceKind('file')}/> Upload a file</label></fieldset>{resourceKind === 'link' ? <label className="form-label">Resource link<input required type="url" maxLength={2048} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.edu/resource"/></label> : <label className="form-label">File <span className="library-optional">PDF, images, Office or text · up to 20 MB</span><span className="library-file-picker"><FileUp size={17}/><input required type="file" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.txt,.doc,.docx,.ppt,.pptx,.xls,.xlsx" onChange={(event) => setFile(event.target.files?.[0] ?? null)}/></span>{file && <small className="library-file-name">{file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB</small>}</label>}<label className="form-label">Programme<select required value={programme} onChange={(event) => setProgramme(event.target.value)}>{programmes.map((name) => <option key={name} value={name}>{name}</option>)}</select></label><label className="form-label">Description <span className="library-optional">Optional</span><textarea maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What will students find here?" rows={3}/></label><div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={() => setDialog(false)}>Cancel</button><button type="submit" className="button primary" disabled={saving}>{saving ? 'Adding…' : <><Plus size={15}/> Add resource</>}</button></div></form></div>}
    {deleteTarget && <div className="modal-backdrop" onClick={() => !saving && setDeleteTarget(null)}><section ref={deleteDialogRef} className="modal library-dialog" role="alertdialog" aria-modal="true" aria-labelledby="library-delete-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="library-delete-title">Remove resource?</h2><p>{deleteTarget.title} will be removed from the institution catalogue.</p></div><button type="button" className="icon-button" aria-label="Close confirmation" disabled={saving} onClick={() => setDeleteTarget(null)}><X size={18}/></button></div><div className="modal-actions"><button className="button secondary" disabled={saving} onClick={() => setDeleteTarget(null)}>Keep resource</button><button className="button danger" disabled={saving} onClick={() => void remove()}>{saving ? 'Removing…' : 'Remove resource'}</button></div></section></div>}
  </div>
}
