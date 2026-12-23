export type IndiaLocationType = 'home' | 'university' | 'hackathon'

export type CityEvent = {
  name: string
  monthYear: string // e.g., "Dec 2025" (leave blank if date not finalized)
  role: string      // e.g., "National Winner", "Jury Award", "Participant", "Mentor"
  venue?: string
}

export type IndiaLocation = {
  id: string
  city: string
  state: string
  lat: number
  lng: number
  type: IndiaLocationType
  events: CityEvent[]
}

export const KOLKATA_COORDS = { lat: 22.5726, lng: 88.3639 }

const DEG_TO_RAD = Math.PI / 180

/** Great-circle Haversine distance in km from Kolkata (base anchor). */
export function distanceFromKolkataKm(lat: number, lng: number): number {
  const dLat = (lat - KOLKATA_COORDS.lat) * DEG_TO_RAD
  const dLng = (lng - KOLKATA_COORDS.lng) * DEG_TO_RAD
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(KOLKATA_COORDS.lat * DEG_TO_RAD) * Math.cos(lat * DEG_TO_RAD) * Math.sin(dLng / 2) ** 2
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(a)))
}

/** Format lat/lng cleanly for telemetry readouts (e.g. "22.57° N, 88.36° E"). */
export function formatCoords(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lng >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lng).toFixed(2)}° ${ew}`
}

/**
 * Active personal journey network across India.
 * Uncomment any city in the 22-hub coordinate registry below and fill in its
 * `events` array to automatically add its instanced pin, arc, pulse, and card.
 */
export const INDIA_LOCATIONS: IndiaLocation[] = [
  {
    id: 'kolkata',
    city: 'Kolkata',
    state: 'West Bengal',
    lat: 22.5726,
    lng: 88.3639,
    type: 'home',
    events: [
      {
        name: 'Roots & Schooling',
        monthYear: '2010–2023',
        role: 'Home',
        venue: 'Kendriya Vidyalaya, Salt Lake',
      },
    ],
  },
  {
    id: 'chandigarh',
    city: 'Chandigarh',
    state: 'Chandigarh / Punjab',
    lat: 30.7333,
    lng: 76.7794,
    type: 'university',
    events: [
      {
        name: 'TEKATHON 5.0',
        monthYear: '',
        role: 'Winner',
        venue: 'Chandigarh University',
      },
      {
        name: 'Hack-O-Octo 3.0',
        monthYear: '',
        role: 'Jury Award Winner',
        venue: 'Chandigarh University',
      },
      {
        name: 'B.E. Computer Science & Engineering',
        monthYear: '2023–2027',
        role: 'Undergraduate',
        venue: 'Chandigarh University',
      },
    ],
  },
  {
    id: 'pune',
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lng: 73.8567,
    type: 'hackathon',
    events: [
      {
        name: 'SIH 2025 Grand Finale',
        monthYear: 'Dec 2025',
        role: 'National Winner',
        venue: 'MIT ADT University',
      },
    ],
  },

  /* ── Ready 22-City Tech Hub Coordinate Registry (uncomment & add events) ──
  {
    id: 'delhi-ncr', city: 'Delhi NCR', state: 'Delhi / NCR', lat: 28.6139, lng: 77.2090, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'bengaluru', city: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lng: 77.5946, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'mumbai', city: 'Mumbai', state: 'Maharashtra', lat: 19.0760, lng: 72.8777, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'hyderabad', city: 'Hyderabad', state: 'Telangana', lat: 17.3850, lng: 78.4867, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'chennai', city: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'kharagpur', city: 'Kharagpur', state: 'West Bengal', lat: 22.3460, lng: 87.2320, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'IIT Kharagpur' }],
  },
  {
    id: 'jaipur', city: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'ahmedabad', city: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lng: 72.5714, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'bhubaneswar', city: 'Bhubaneswar', state: 'Odisha', lat: 20.2961, lng: 85.8245, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'guwahati', city: 'Guwahati', state: 'Assam', lat: 26.1445, lng: 91.7362, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'indore', city: 'Indore', state: 'Madhya Pradesh', lat: 22.7196, lng: 75.8577, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'bhopal', city: 'Bhopal', state: 'Madhya Pradesh', lat: 23.2599, lng: 77.4126, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'kochi', city: 'Kochi', state: 'Kerala', lat: 9.9312, lng: 76.2673, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'lucknow', city: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'patna', city: 'Patna', state: 'Bihar', lat: 25.5941, lng: 85.1376, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'nagpur', city: 'Nagpur', state: 'Maharashtra', lat: 21.1458, lng: 79.0882, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'surat', city: 'Surat', state: 'Gujarat', lat: 21.1702, lng: 72.8311, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'visakhapatnam', city: 'Visakhapatnam', state: 'Andhra Pradesh', lat: 17.6868, lng: 83.2185, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'dehradun', city: 'Dehradun', state: 'Uttarakhand', lat: 30.3165, lng: 78.0322, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'ranchi', city: 'Ranchi', state: 'Jharkhand', lat: 23.3441, lng: 85.3096, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'kanpur', city: 'Kanpur', state: 'Uttar Pradesh', lat: 26.4499, lng: 80.3319, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  {
    id: 'coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', lat: 11.0168, lng: 76.9558, type: 'hackathon',
    events: [{ name: 'Hackathon Name', monthYear: 'Mon YYYY', role: 'Participant', venue: 'Venue' }],
  },
  */
]
