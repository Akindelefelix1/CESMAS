import { useCallback, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'

type ConfirmOptions = { title: string; description: string; confirmLabel?: string; destructive?: boolean }
type PendingConfirm = ConfirmOptions & { resolve: (value: boolean) => void }

export function useConfirmDialog() {
  const [pending, setPending] = useState<PendingConfirm | null>(null)
  const request = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })), [])
  const finish = (answer: boolean) => { pending?.resolve(answer); setPending(null) }
  const dialogRef = useDialogAccessibility<HTMLElement>(Boolean(pending), () => finish(false))
  const dialog = pending ? <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) finish(false) }}><section ref={dialogRef} className="modal confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-description"><div className="modal-head"><div className="confirm-dialog-title"><span className="confirm-dialog-icon"><AlertTriangle size={18}/></span><div><h2 id="confirm-dialog-title">{pending.title}</h2><p id="confirm-dialog-description">{pending.description}</p></div></div><button type="button" className="icon-button" aria-label="Close confirmation" onClick={() => finish(false)}><X size={18}/></button></div><div className="modal-actions"><button type="button" className="button secondary" onClick={() => finish(false)}>Cancel</button><button type="button" className={`button ${pending.destructive ? 'danger' : 'primary'}`} onClick={() => finish(true)}>{pending.confirmLabel ?? 'Continue'}</button></div></section></div> : null
  return { confirm: request, dialog }
}
