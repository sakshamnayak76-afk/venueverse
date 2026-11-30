import type { Category } from './types'

export const categories: Category[] = [
  { slug: 'cricket', name: 'Cricket', tagline: 'T20, ODI and Test matches' },
  { slug: 'football', name: 'Football', tagline: 'League and national team games' },
  { slug: 'concert', name: 'Concerts', tagline: 'Live music in stadiums' },
  { slug: 'indoor', name: 'Indoor sports', tagline: 'Kabaddi, basketball, boxing' },
]

export const categoryBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]))
