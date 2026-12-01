// Shape of /public/venues/<venueId>.layout.json, written by venues/generators/bowl.py.

export type Ring = { tier: string; level: number; a: number; b: number; y: number; depth: number }

export type Section = {
  id: string
  name: string
  level: number
  tier: string // matches an event price tier name, e.g. "Lower"
  premium?: boolean // courtside, pavilion, corporate boxes: drawn in orange
  standing?: boolean // concert standing zone: sold as entry, not by seat
  seatCount: number
  center?: [number, number, number]
  camera?: { position: [number, number, number]; target: [number, number, number] }
}

/** [sectionIndex, rowLabel, seatNumber, x, y, z, yaw] */
export type SeatTuple = [number, string, number, number, number, number, number]

export type VenueLayout = {
  venueId: string
  name: string
  sourceType: 'derived'
  capacity: number
  capacitySource: string
  seatTotal: number
  field: {
    kind?: 'basketball' | 'cricket' | 'football' | 'kabaddi' | 'concert'
    name: string
    length: number
    width: number
    apron: number
    source: string
    focus?: [number, number] // what spectators look at: field centre, or the stage
    track?: boolean // athletics track around the pitch
  }
  shapePower: number
  rings: Ring[]
  sections: Section[]
  seats: SeatTuple[]
  notes: string
}

export type SeatStatus = 'available' | 'booked'

export type SeatInfo = {
  index: number
  id: string
  section: Section
  row: string
  number: number
  position: [number, number, number]
  yaw: number
}
