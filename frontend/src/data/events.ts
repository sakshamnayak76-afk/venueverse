import type { EventItem } from './types'

// DEMO EVENTS. These are invented for the portfolio so the booking flow has something
// to book. They are not real fixtures and their prices are samples, and the UI says so
// on every screen. Real fixtures replace them in Phase 5 (database + admin).
const rupees = (r: number) => r * 100

export const events: EventItem[] = [
  {
    id: 'demo-t20-ahmedabad', title: 'T20 Night: Ahmedabad vs Mumbai', category: 'cricket',
    venueId: 'narendra-modi-stadium', startsAt: '2027-04-04T19:30:00+05:30', sourceType: 'demo',
    description: 'Evening T20 under lights at the world’s largest cricket stadium.',
    tiers: [
      { name: 'Upper tier', pricePaise: rupees(900) },
      { name: 'Lower tier', pricePaise: rupees(2500) },
      { name: 'Pavilion', pricePaise: rupees(6000) },
      { name: 'Corporate box', pricePaise: rupees(25000) },
    ],
  },
  {
    id: 'demo-t20-kolkata', title: 'T20 Night: Kolkata vs Chennai', category: 'cricket',
    venueId: 'eden-gardens', startsAt: '2027-04-10T19:30:00+05:30', sourceType: 'demo',
    description: 'Evening T20 at Eden Gardens.',
    tiers: [
      { name: 'Upper block', pricePaise: rupees(750) },
      { name: 'Lower block', pricePaise: rupees(2200) },
      { name: 'Club house', pricePaise: rupees(9000) },
    ],
  },
  {
    id: 'demo-odi-mumbai', title: 'One-Day International: India vs Australia', category: 'cricket',
    venueId: 'wankhede-stadium', startsAt: '2027-02-14T14:00:00+05:30', sourceType: 'demo',
    description: 'Day-night ODI at Wankhede.',
    tiers: [
      { name: 'North Stand', pricePaise: rupees(1500) },
      { name: 'Sachin Tendulkar Stand', pricePaise: rupees(4500) },
      { name: 'Garware Stand', pricePaise: rupees(7000) },
    ],
  },
  {
    id: 'demo-t20-bengaluru', title: 'T20 Night: Bengaluru vs Hyderabad', category: 'cricket',
    venueId: 'm-chinnaswamy-stadium', startsAt: '2027-04-18T19:30:00+05:30', sourceType: 'demo',
    description: 'Evening T20 at a ground known for short boundaries.',
    tiers: [
      { name: 'General stand', pricePaise: rupees(2300) },
      { name: 'Premium stand', pricePaise: rupees(6000) },
      { name: 'Hospitality', pricePaise: rupees(30000) },
    ],
  },
  {
    id: 'demo-test-dharamshala', title: 'Test Match Day 1: India vs England', category: 'cricket',
    venueId: 'hpca-stadium', startsAt: '2027-03-07T09:30:00+05:30', sourceType: 'demo',
    description: 'Day 1 of a Test at one of India’s highest grounds, 1,457 m above sea level.',
    tiers: [
      { name: 'General', pricePaise: rupees(500) },
      { name: 'Premium', pricePaise: rupees(2000) },
    ],
  },
  {
    id: 'demo-football-kolkata', title: 'Kolkata Club Derby', category: 'football',
    venueId: 'salt-lake-stadium', startsAt: '2027-01-24T19:00:00+05:30', sourceType: 'demo',
    description: 'Big-city derby night at Salt Lake Stadium.',
    tiers: [
      { name: 'Gallery', pricePaise: rupees(300) },
      { name: 'Upper tier', pricePaise: rupees(600) },
      { name: 'VIP box', pricePaise: rupees(2500) },
    ],
  },
  {
    id: 'demo-football-kochi', title: 'League Match: Kochi vs Bengaluru', category: 'football',
    venueId: 'jln-stadium-kochi', startsAt: '2027-02-06T19:30:00+05:30', sourceType: 'demo',
    description: 'League football at Kaloor.',
    tiers: [
      { name: 'Gallery', pricePaise: rupees(299) },
      { name: 'Chair', pricePaise: rupees(799) },
      { name: 'VIP', pricePaise: rupees(1999) },
    ],
  },
  {
    id: 'demo-football-goa', title: 'League Match: Goa vs Mumbai', category: 'football',
    venueId: 'fatorda-stadium', startsAt: '2027-02-20T19:30:00+05:30', sourceType: 'demo',
    description: 'Seaside football at Fatorda.',
    tiers: [
      { name: 'General', pricePaise: rupees(400) },
      { name: 'Premium', pricePaise: rupees(1200) },
    ],
  },
  {
    id: 'demo-concert-navi-mumbai', title: 'Stadium Concert: Indie Night', category: 'concert',
    venueId: 'dy-patil-stadium', startsAt: '2027-01-30T18:00:00+05:30', sourceType: 'demo',
    description: 'An evening of live music, with a standing pit in front of the stage.',
    tiers: [
      { name: 'General admission', pricePaise: rupees(2500) },
      { name: 'Standing pit', pricePaise: rupees(6500) },
      { name: 'Lounge', pricePaise: rupees(15000) },
    ],
  },
  {
    id: 'demo-concert-delhi', title: 'Stadium Concert: Bollywood Live', category: 'concert',
    venueId: 'jln-stadium-delhi', startsAt: '2027-03-13T18:30:00+05:30', sourceType: 'demo',
    description: 'A large open-air show with field standing zones.',
    tiers: [
      { name: 'Stands', pricePaise: rupees(1999) },
      { name: 'Field standing', pricePaise: rupees(4999) },
      { name: 'Fan pit', pricePaise: rupees(9999) },
    ],
  },
  {
    id: 'demo-kabaddi-delhi', title: 'Kabaddi League Night', category: 'indoor',
    venueId: 'indira-gandhi-arena', startsAt: '2027-01-16T20:00:00+05:30', sourceType: 'demo',
    description: 'Indoor kabaddi in the 1982 Asian Games arena.',
    tiers: [
      { name: 'Upper ring', pricePaise: rupees(400) },
      { name: 'Lower ring', pricePaise: rupees(1200) },
      { name: 'Mat-side', pricePaise: rupees(3500) },
    ],
  },
  {
    id: 'demo-basketball-chennai', title: 'Basketball Showcase', category: 'indoor',
    venueId: 'jn-indoor-stadium-chennai', startsAt: '2027-02-27T19:00:00+05:30', sourceType: 'demo',
    description: 'Indoor basketball. This is the arena that replaces the Reel’s fictional one.',
    tiers: [
      { name: 'Upper', pricePaise: rupees(350) },
      { name: 'Lower', pricePaise: rupees(900) },
      { name: 'Courtside', pricePaise: rupees(3000) },
    ],
  },
]

export const eventById = Object.fromEntries(events.map((e) => [e.id, e]))
export const fromPricePaise = (e: EventItem) => Math.min(...e.tiers.map((t) => t.pricePaise))
