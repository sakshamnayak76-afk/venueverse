import type { Venue } from './types'

// Real Indian venues. Every number below comes from the linked source, read on checkedAt.
// Blank fields mean the source did not publish that detail; the UI shows "Not published".
const CHECKED = '2026-11-30'
const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`

export const venues: Venue[] = [
  // ---- Cricket ----
  {
    id: 'narendra-modi-stadium', name: 'Narendra Modi Stadium', city: 'Ahmedabad', state: 'Gujarat',
    kind: 'cricket', capacity: 132000, capacityNote: 'Architects cite 110,000',
    playingArea: 'Oval, 160 m × 140 m', ends: ['Adani Pavilion End', 'Jio End'],
    hospitality: '76 corporate boxes (25 people each)', operator: 'Gujarat Cricket Association',
    sourceUrl: wiki('Narendra_Modi_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'eden-gardens', name: 'Eden Gardens', city: 'Kolkata', state: 'West Bengal',
    kind: 'cricket', capacity: 68000,
    playingArea: 'Circular; square boundaries 66–68 m, straight 76–78 m',
    ends: ['High Court End', 'Pavilion End'], operator: 'Cricket Association of Bengal',
    sourceUrl: wiki('Eden_Gardens'), checkedAt: CHECKED,
  },
  {
    id: 'arun-jaitley-stadium', name: 'Arun Jaitley Stadium', city: 'Delhi', state: 'Delhi',
    kind: 'cricket', capacity: 41000, operator: 'Delhi & District Cricket Association',
    sourceUrl: wiki('Arun_Jaitley_Cricket_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'm-chinnaswamy-stadium', name: 'M. Chinnaswamy Stadium', city: 'Bengaluru', state: 'Karnataka',
    kind: 'cricket', capacity: 40000, ends: ['Anil Kumble End', 'Rahul Dravid End'],
    operator: 'Karnataka State Cricket Association',
    sourceUrl: wiki('M._Chinnaswamy_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'rajiv-gandhi-stadium', name: 'Rajiv Gandhi Intl. Cricket Stadium', city: 'Hyderabad', state: 'Telangana',
    kind: 'cricket', capacity: 39200, capacityNote: 'Match capacity; design capacity 55,000',
    ends: ['Pavilion End', 'North End'], operator: 'Hyderabad Cricket Association',
    sourceUrl: wiki('Rajiv_Gandhi_International_Cricket_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'ma-chidambaram-stadium', name: 'M. A. Chidambaram Stadium', city: 'Chennai', state: 'Tamil Nadu',
    kind: 'cricket', capacity: 38200, ends: ['Anna Pavilion End', 'V. Pattabhiraman Gate End'],
    operator: 'Tamil Nadu Cricket Association',
    sourceUrl: wiki('M._A._Chidambaram_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'wankhede-stadium', name: 'Wankhede Stadium', city: 'Mumbai', state: 'Maharashtra',
    kind: 'cricket', capacity: 33108, ends: ['Tata End', 'Garware Pavilion End'],
    operator: 'Mumbai Cricket Association',
    sourceUrl: wiki('Wankhede_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'sawai-mansingh-stadium', name: 'Sawai Mansingh Stadium', city: 'Jaipur', state: 'Rajasthan',
    kind: 'cricket', capacity: 30000, capacityNote: 'Source says "about 30,000"',
    ends: ['Van Vihar Colony End', 'Garh Ganesh Temple End'], operator: 'Rajasthan Cricket Association',
    sourceUrl: wiki('Sawai_Mansingh_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'hpca-stadium', name: 'HPCA Stadium', city: 'Dharamshala', state: 'Himachal Pradesh',
    kind: 'cricket', capacity: 21200, capacityNote: '1,457 m above sea level',
    ends: ['River End', 'College End'], operator: 'Himachal Pradesh Cricket Association',
    sourceUrl: wiki('Himachal_Pradesh_Cricket_Association_Stadium'), checkedAt: CHECKED,
  },
  // ---- Football ----
  {
    id: 'salt-lake-stadium', name: 'Salt Lake Stadium (VYBK)', city: 'Kolkata', state: 'West Bengal',
    kind: 'football', capacity: 68000, capacityNote: '66,687 for FIFA events',
    playingArea: 'Main arena 105 m × 70 m', hospitality: '240-seat VIP box on tier 2',
    operator: 'Govt of West Bengal', sourceUrl: wiki('Salt_Lake_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'jln-stadium-delhi', name: 'Jawaharlal Nehru Stadium', city: 'New Delhi', state: 'Delhi',
    kind: 'multi', capacity: 60254, playingArea: 'Pitch 106 m × 68 m; 10-lane athletics track',
    operator: 'Sports Authority of India',
    sourceUrl: wiki('Jawaharlal_Nehru_Stadium,_Delhi'), checkedAt: CHECKED,
  },
  {
    id: 'jln-stadium-kochi', name: 'Jawaharlal Nehru Stadium (Kaloor)', city: 'Kochi', state: 'Kerala',
    kind: 'football', capacity: 50000, hospitality: 'Executive suites',
    operator: 'Kerala Cricket Association (lease)',
    sourceUrl: wiki('Jawaharlal_Nehru_Stadium,_Kochi'), checkedAt: CHECKED,
  },
  {
    id: 'fatorda-stadium', name: 'Fatorda Stadium', city: 'Margao', state: 'Goa',
    kind: 'football', capacity: 19000, capacityNote: 'One section of the source says 20,000',
    playingArea: '105 m × 68 m', hospitality: 'VIP lounge, corporate boxes',
    operator: 'Sports Authority of Goa', sourceUrl: wiki('Fatorda_Stadium'), checkedAt: CHECKED,
  },
  // ---- Multi-purpose and indoor ----
  {
    id: 'dy-patil-stadium', name: 'DY Patil Stadium', city: 'Navi Mumbai', state: 'Maharashtra',
    kind: 'multi', capacity: 45300, ends: ['Media End', 'Pavilion End'],
    hospitality: '60 corporate boxes on the upper level', operator: 'DY Patil Sports Academy',
    sourceUrl: wiki('DY_Patil_Stadium'), checkedAt: CHECKED,
  },
  {
    id: 'indira-gandhi-arena', name: 'Indira Gandhi Arena', city: 'New Delhi', state: 'Delhi',
    kind: 'indoor', capacity: 14348, capacityNote: 'Infobox says 14,349',
    operator: 'Sports Authority of India', sourceUrl: wiki('Indira_Gandhi_Arena'), checkedAt: CHECKED,
  },
  {
    id: 'jn-indoor-stadium-chennai', name: 'Jawaharlal Nehru Indoor Stadium', city: 'Chennai', state: 'Tamil Nadu',
    kind: 'indoor', capacity: 8000, operator: 'Not stated in source',
    sourceUrl: wiki('Jawaharlal_Nehru_Stadium,_Chennai'), checkedAt: CHECKED,
  },
]

export const venueById = Object.fromEntries(venues.map((v) => [v.id, v]))
export const cities = [...new Set(venues.map((v) => v.city))].sort()
