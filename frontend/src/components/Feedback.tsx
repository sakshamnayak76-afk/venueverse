/** Shared loading and error states for pages that read from the API. */
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <p className="py-16 text-center text-sm text-muted">{label}</p>
}

export function ErrorNote({ error }: { error: Error }) {
  return (
    <div className="mx-auto my-12 max-w-md rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-sm">
      <p className="font-semibold text-red-300">Could not load data from the API.</p>
      <p className="mt-1 text-muted">{error.message}</p>
      <p className="mt-3 text-muted">Is the backend running? Check http://localhost:8000/docs</p>
    </div>
  )
}
