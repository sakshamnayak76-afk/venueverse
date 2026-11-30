import { useEffect, useState } from 'react'

type Health = { status: string; database: string; version: string }

export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/v1/health')
      .then((r) => (r.ok ? r.json() : Promise.reject(`HTTP ${r.status}`)))
      .then(setHealth)
      .catch((e) => setError(String(e)))
  }, [])

  return (
    <main className="page">
      <h1>VenueVerse</h1>
      <p className="tag">3D ticket booking for Indian stadiums — Phase 1 check</p>
      <section className="card">
        <Row label="Frontend (React + Vite)" ok={true} detail="running" />
        <Row
          label="Backend (FastAPI)"
          ok={health?.status === 'ok'}
          detail={health ? `v${health.version}` : error ?? 'checking…'}
        />
        <Row
          label="Database (PostgreSQL)"
          ok={health?.database === 'ok'}
          detail={health?.database ?? (error ? 'unknown' : 'checking…')}
        />
      </section>
      <p className="hint">All three green means Phase 1 is done.</p>
    </main>
  )
}

function Row({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="row">
      <span className={ok ? 'dot ok' : 'dot'} />
      <span className="label">{label}</span>
      <span className="detail">{detail}</span>
    </div>
  )
}
