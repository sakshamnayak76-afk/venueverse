import { useCallback, useEffect, useState } from 'react'
import { getJSON } from './api'

type Result<T> = { key: string; data: T | null; error: Error | null }

/**
 * Fetch `/api/v1{path}`, and again whenever `path` changes.
 * - While a new path loads, the previous data stays visible (no flicker when filtering).
 * - `refreshMs` re-fetches on a timer (used for live seat availability).
 * - `reload()` re-fetches now.
 */
export function useApi<T>(path: string | null, refreshMs?: number) {
  const [result, setResult] = useState<Result<T> | null>(null)
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    if (path === null) return
    const ctrl = new AbortController()
    getJSON<T>(path, ctrl.signal)
      .then((data) => setResult({ key: path, data, error: null }))
      .catch((error: Error) => {
        if (!ctrl.signal.aborted) setResult({ key: path, data: null, error })
      })
    return () => ctrl.abort()
  }, [path, tick])

  useEffect(() => {
    if (!refreshMs || path === null) return
    const t = setInterval(reload, refreshMs)
    return () => clearInterval(t)
  }, [refreshMs, path, reload])

  const current = result?.key === path
  return {
    data: result?.data ?? null,
    error: current ? (result?.error ?? null) : null,
    loading: path !== null && !current,
    reload,
  }
}
