import { CheckCircle2, CircleX } from 'lucide-react'

export function PasswordMatchFeedback({ password, confirmation }: { password: string; confirmation: string }) {
  if (!confirmation) return null
  const matches = password === confirmation
  return <small className={`password-match-feedback ${matches ? 'is-match' : 'is-mismatch'}`} role="status" aria-live="polite">
    {matches ? <CheckCircle2 size={13} aria-hidden="true"/> : <CircleX size={13} aria-hidden="true"/>}
    {matches ? 'Passwords match.' : 'Passwords do not match.'}
  </small>
}
