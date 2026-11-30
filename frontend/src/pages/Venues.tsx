import { Box } from 'lucide-react'
import { SourceLink } from '../components/Badges'
import { ErrorNote, Loading } from '../components/Feedback'
import type { Venue } from '../lib/api'
import { formatNumber } from '../lib/format'
import { useApi } from '../lib/useApi'

const kindLabel = { cricket: 'Cricket', football: 'Football', multi: 'Multi-purpose', indoor: 'Indoor arena' }

export default function Venues() {
  const { data: venues, error, loading } = useApi<Venue[]>('/venues')
  if (error) return <ErrorNote error={error} />
  if (loading || !venues) return <Loading />

  return (
    <div>
      <h1 className="text-3xl font-bold">Venues</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Real Indian stadiums and arenas. Each figure links to its source; details a source does not publish are left blank, never guessed.
      </p>
      <div className="mt-8 overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-panel text-muted">
            <tr>
              <th className="px-4 py-3 font-normal">Venue</th>
              <th className="px-4 py-3 font-normal">City</th>
              <th className="px-4 py-3 font-normal">Type</th>
              <th className="px-4 py-3 text-right font-normal">Capacity</th>
              <th className="px-4 py-3 font-normal">Source</th>
            </tr>
          </thead>
          <tbody>
            {venues.map((v) => (
              <tr key={v.id} className="border-t border-line">
                <td className="px-4 py-3 font-medium">
                  {v.name}
                  {v.hasLayout && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-court/15 px-2 py-0.5 text-xs text-court"><Box className="size-3" aria-hidden /> 3D</span>}
                </td>
                <td className="px-4 py-3 text-muted">{v.city}, {v.state}</td>
                <td className="px-4 py-3 text-muted">{kindLabel[v.kind]}</td>
                <td className="px-4 py-3 text-right" title={v.capacityNote ?? undefined}>{formatNumber(v.capacity)}{v.capacityNote && ' *'}</td>
                <td className="px-4 py-3"><SourceLink url={v.sourceUrl} checkedAt={v.checkedAt} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">* Sources disagree or add a condition; hover the number for the note.</p>
    </div>
  )
}
