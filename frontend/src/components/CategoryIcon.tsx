import { Goal, Medal, Music, Trophy } from 'lucide-react'
import type { CategorySlug } from '../data/types'

const icons = { cricket: Trophy, football: Goal, concert: Music, indoor: Medal }

export default function CategoryIcon({ slug, className }: { slug: CategorySlug; className?: string }) {
  const Icon = icons[slug]
  return <Icon className={className} aria-hidden />
}
