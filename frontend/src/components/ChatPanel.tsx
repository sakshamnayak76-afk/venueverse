import { Bot, Send, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { postJSON } from '../lib/api'
import { formatDate, formatINR } from '../lib/format'

type Recommendation = {
  eventId: string
  eventTitle: string
  venueName: string
  city: string
  startsAt: string
  tier: string
  sectionId: string | null
  sectionName: string | null
  pricePaise: number
  totalPaise: number
  quantity: number
  viewScore: number | null
  why: string
}
type Reply = { message: string; recommendations: Recommendation[]; mode: 'llm' | 'rules' }
type Turn = { role: 'user' | 'assistant'; text: string; recs?: Recommendation[]; mode?: Reply['mode'] }

const EXAMPLES = [
  '2 tickets for basketball in Chennai, budget ₹2,000, good view',
  'Cheapest cricket in Kolkata',
  'Football this season, 3 of us, under ₹1,500',
]

/** Floating "Ask AI" assistant. On an event page it searches that event first. */
export default function ChatPanel() {
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const end = useRef<HTMLDivElement>(null)
  const eventId = pathname.match(/^\/events\/([^/]+)$/)?.[1] ?? null

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns])

  const ask = async (message: string) => {
    if (!message.trim() || busy) return
    setTurns((t) => [...t, { role: 'user', text: message }])
    setText('')
    setBusy(true)
    try {
      const r = await postJSON<Reply>('/agent/chat', { message, eventId })
      setTurns((t) => [...t, { role: 'assistant', text: r.message, recs: r.recommendations, mode: r.mode }])
    } catch (err) {
      setTurns((t) => [...t, { role: 'assistant', text: (err as Error).message }])
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(text)
  }

  const show = (r: Recommendation) => {
    navigate(`/events/${r.eventId}${r.sectionId ? `?focus=${r.sectionId}` : ''}`)
  }

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-ink shadow-lg hover:brightness-110"
      >
        <Sparkles className="size-4" aria-hidden /> Ask AI for seats
      </button>
    )

  return (
    <section className="no-print fixed bottom-5 right-5 z-40 flex h-[560px] max-h-[80vh] w-[380px] max-w-[calc(100vw-2.5rem)] flex-col rounded-xl border border-line bg-panel shadow-2xl" aria-label="Seat assistant">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="flex items-center gap-2 font-semibold"><Bot className="size-5 text-accent" aria-hidden /> Seat assistant</p>
        <button onClick={() => setOpen(false)} aria-label="Close" className="text-muted hover:text-white"><X className="size-4" /></button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        {turns.length === 0 && (
          <div className="space-y-2">
            <p className="text-muted">Tell me what you want to watch, where, how many seats and your budget. Every price I show comes from live availability.</p>
            {EXAMPLES.map((e) => (
              <button key={e} onClick={() => ask(e)} className="block w-full rounded-lg border border-line px-3 py-2 text-left text-muted hover:border-accent hover:text-white">{e}</button>
            ))}
          </div>
        )}
        {turns.map((t, i) =>
          t.role === 'user' ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] rounded-lg bg-accent-soft px-3 py-2">{t.text}</p>
          ) : (
            <div key={i} className="space-y-2">
              <p className="max-w-[95%] rounded-lg bg-ink px-3 py-2">{t.text}</p>
              {t.recs?.map((r) => (
                <article key={`${r.eventId}-${r.sectionId ?? r.tier}`} className="rounded-lg border border-line p-3">
                  <p className="font-semibold">{r.sectionName ?? r.tier}</p>
                  <p className="text-xs text-muted">{r.eventTitle} · {r.venueName}, {r.city} · {formatDate(r.startsAt)}</p>
                  <p className="mt-1 text-xs text-muted">{r.why}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-semibold">{formatINR(r.totalPaise)} <span className="text-xs font-normal text-muted">for {r.quantity}</span></span>
                    <button onClick={() => show(r)} className="text-xs font-semibold text-accent hover:underline">
                      {r.sectionId ? 'Show in 3D' : 'View event'}
                    </button>
                  </div>
                </article>
              ))}
              {t.mode === 'rules' && <p className="text-[11px] text-muted">Rule-based mode. Add a Groq key for AI-written replies.</p>}
            </div>
          ),
        )}
        {busy && <p className="text-muted">Checking live availability…</p>}
        <div ref={end} />
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="e.g. 2 seats, cricket in Kolkata, under ₹2,000"
          className="flex-1 rounded-lg border border-line bg-ink px-3 py-2 text-sm" aria-label="Your question" />
        <button disabled={busy || !text.trim()} className="rounded-lg bg-accent px-3 text-ink disabled:opacity-40" aria-label="Send"><Send className="size-4" /></button>
      </form>
    </section>
  )
}
