import { ExternalLink } from 'lucide-react'

/** Shown on every demo event and sample price, so nothing invented looks real. */
export function DemoBadge({ label = 'Demo event' }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
      {label}
    </span>
  )
}

export function SourceLink({ url, checkedAt }: { url: string; checkedAt: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs text-muted underline-offset-2 hover:text-white hover:underline"
    >
      Source, checked {checkedAt} <ExternalLink className="size-3" aria-hidden />
    </a>
  )
}
