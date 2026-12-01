// Seat colours and the selection limit. Seat status itself now comes from the API
// (GET /api/v1/events/{id}/availability).
export const MAX_SELECTION = 6

export const COLORS = {
  available: '#2f6fed',
  premium: '#f08a3c', // courtside / premium seats, like the orange suites in the Reel
  booked: '#262d40',
  selected: '#ffd166',
  standing: '#22b8a6', // concert standing zones (entry tickets)
}
