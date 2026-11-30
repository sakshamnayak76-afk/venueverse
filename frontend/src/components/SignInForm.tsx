import { useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'

/** Development sign-in: name + email, no password. Replaced by Supabase login at deployment. */
export default function SignInForm({ onDone, compact = false }: { onDone?: () => void; compact?: boolean }) {
  const { signIn } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(name, email)
      onDone?.()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const input = 'w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm'
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm">
        <span className="text-muted">Name</span>
        <input required value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} autoComplete="name" />
      </label>
      <label className="block text-sm">
        <span className="text-muted">Email</span>
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1`} autoComplete="email" />
      </label>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-ink hover:brightness-110 disabled:opacity-60">
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      {!compact && <p className="text-xs text-muted">Development sign-in: no password. Real login (Supabase) is added at deployment.</p>}
    </form>
  )
}
