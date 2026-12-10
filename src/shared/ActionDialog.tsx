import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import './action-dialog.css'

export type ActionDialogItem = {
  label: string
  icon: ReactNode
  onSelect: () => void
  destructive?: boolean
  disabled?: boolean
}

export default function ActionDialog({ open, title, description, actions, onClose }: { open: boolean; title: string; description?: string | undefined; actions: ActionDialogItem[]; onClose: () => void }) {
  const dialogRef = useDialogAccessibility(open, onClose)
  if (!open) return null
  return <div className="modal-backdrop action-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={dialogRef} className="modal action-dialog" role="dialog" aria-modal="true" aria-labelledby="action-dialog-title" aria-describedby={description ? 'action-dialog-description' : undefined} tabIndex={-1}>
      <div className="modal-head"><div><h2 id="action-dialog-title">{title}</h2>{description && <p id="action-dialog-description">{description}</p>}</div><button type="button" className="icon-button" aria-label="Close actions" onClick={onClose}><X size={17}/></button></div>
      <div className="action-dialog-options">{actions.map((action) => <button key={action.label} type="button" disabled={action.disabled} className={action.destructive ? 'destructive' : ''} onClick={() => { onClose(); action.onSelect() }}>{action.icon}<span>{action.label}</span></button>)}</div>
    </section>
  </div>
}
