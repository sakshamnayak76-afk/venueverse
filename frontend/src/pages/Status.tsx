import { useEffect, useState } from 'react'

type Health = { status: string; database: string; version: string }

// The Phase 1 check, kept as a page: are the frontend, API and database all up?
export default function Status() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/v1/health')
      .then((r) => (r.ok ? r.json() : Promise.reject(`HTTP ${r.status}`)))
      .then(setHealth)
      .catch((e) => setError(String(e)))
  }, [])

  const rows = [
    { label: 'Frontend (React + Vite)', ok: true, detail: 'running' },
    { label: 'Backend (FastAPI)', ok: health?.status === 'ok', detail: health ? `v${health.version}` : error ?? 'checking…' },
    { label: 'Database (PostgreSQL)', ok: health?.database === 'ok', detail: health?.database ?? (error ? 'unknown' : 'checking…') },
  ]

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-3xl font-bold">System status</h1>
      <div className="mt-6 divide-y divide-line rounded-xl border border-line bg-panel">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-3 px-5 py-4">
            <span className={`size-2.5 rounded-full ${r.ok ? 'bg-emerald-400' : 'bg-red-400'}`} />
            <span className="flex-1">{r.label}</span>
            <span className="text-sm text-muted">{r.detail}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
