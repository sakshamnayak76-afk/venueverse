import { useEffect, useState } from 'react'

/** Counts down to `expiresAt` and calls onExpire once when it reaches zero. */
export default function HoldTimer({ expiresAt, onExpire }: { expiresAt: string; onExpire: () => void }) {
  const end = new Date(expiresAt).getTime()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const left = Math.max(0, Math.round((end - now) / 1000))
  useEffect(() => {
    if (left === 0) onExpire()
  }, [left, onExpire])

  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  return (
    <span className={`font-mono font-semibold tabular-nums ${left < 60 ? 'text-red-300' : 'text-accent'}`} aria-live="polite">
      {mm}:{ss}
    </span>
  )
}
