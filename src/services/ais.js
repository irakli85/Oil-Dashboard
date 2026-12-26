import { getAdminAuthHeaders } from './adminAuth.js'
import { subscribeToOpenWaters } from './openWaters.js'

const AIS_API_BASE_URL = import.meta.env?.DEV
  ? ''
  : (import.meta.env?.VITE_AIS_API_URL || 'https://oil-dashboard-ais.onrender.com').replace(/\/$/, '')
const VESSEL_DISMISS_URL = `${AIS_API_BASE_URL}/api/ais/vessels/dismiss`
const DISMISSED_VESSELS_URL = `${AIS_API_BASE_URL}/api/ais/dismissed`
let dismissedIdentifiers = new Set()
const locallyDismissedIdentifiers = new Set()

function getVesselIdentity(vessel) {
  const imo = String(vessel.imo ?? '').trim()
  if (imo) return `imo:${imo}`

  const mmsi = String(vessel.mmsi ?? '').trim()
  if (mmsi) return `mmsi:${mmsi}`

  const shipName = String(vessel.shipName ?? '').trim().replace(/\s+/g, ' ').toUpperCase()
  return shipName ? `name:${shipName}` : null
}

function deduplicateVessels(vessels) {
  const uniqueVessels = new Map()

  for (const vessel of vessels) {
    const identity = getVesselIdentity(vessel)
    if (!identity) continue

    const current = uniqueVessels.get(identity)
    if (!current) {
      uniqueVessels.set(identity, vessel)
      continue
    }

    const currentName = String(current.shipName ?? '').trim()
    const vesselName = String(vessel.shipName ?? '').trim()
    const currentHasName = currentName && currentName.toUpperCase() !== 'UNKNOWN VESSEL'
    const vesselHasName = vesselName && vesselName.toUpperCase() !== 'UNKNOWN VESSEL'
    const currentLastSeen = Date.parse(current.lastSeen || '') || 0
    const vesselLastSeen = Date.parse(vessel.lastSeen || '') || 0
    const latestVessel = vesselLastSeen > currentLastSeen ? vessel : current

    uniqueVessels.set(identity, {
      ...current,
      ...vessel,
      ...latestVessel,
      mmsi: latestVessel.mmsi ?? current.mmsi ?? vessel.mmsi,
      imo: latestVessel.imo ?? current.imo ?? vessel.imo,
      shipType: latestVessel.shipType ?? current.shipType ?? vessel.shipType,
      shipName: (vesselHasName && (!currentHasName || vesselLastSeen >= currentLastSeen))
        ? vesselName
        : currentHasName ? currentName : vesselName || currentName,
    })
  }

  return [...uniqueVessels.values()]
}

function vesselIdentifiers(vessel) {
  const mmsi = String(vessel.mmsi ?? '').trim()
  const name = String(vessel.shipName ?? '').trim().replace(/\s+/g, ' ').toUpperCase()
  return [
    ...(mmsi ? [`mmsi:${mmsi}`] : []),
    ...(name && name !== 'UNKNOWN VESSEL' ? [`name:${name}`] : []),
  ]
}

export async function dismissBatumiVessel(vessel) {
  const response = await fetch(VESSEL_DISMISS_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    },
    body: JSON.stringify({ mmsi: vessel.mmsi, shipName: vessel.shipName }),
  })

  if (!response.ok) {
    throw new Error('Failed to save vessel dismissal')
  }
  vesselIdentifiers(vessel).forEach((identifier) => {
    dismissedIdentifiers.add(identifier)
    locallyDismissedIdentifiers.add(identifier)
  })
}

export function subscribeToBatumiVessels(radiusKm = 20, onUpdate, onError) {
  let cancelled = false
  let timer
  let exclusionsReady = false
  let streamAvailable = false
  let latestVessels = []
  const publish = () => {
    if (!cancelled && exclusionsReady && streamAvailable) {
      onUpdate(deduplicateVessels(latestVessels.filter((vessel) =>
        !vesselIdentifiers(vessel).some((identifier) => dismissedIdentifiers.has(identifier))
      )))
    }
  }
  const refreshDismissals = async () => {
    try {
      const response = await fetch(DISMISSED_VESSELS_URL, { headers: { Accept: 'application/json' } })
      if (!response.ok) throw new Error('Vessel exclusions are unavailable')
      const data = await response.json()
      if (!Array.isArray(data.identifiers) || data.identifiers.some((id) => typeof id !== 'string')) {
        throw new Error('Invalid vessel exclusions response')
      }
      if (cancelled) return
      dismissedIdentifiers = new Set([...data.identifiers, ...locallyDismissedIdentifiers])
      exclusionsReady = true
      publish()
    } catch (error) {
      exclusionsReady = false
      if (!cancelled && onError) onError(new Error('Vessel exclusions are unavailable', { cause: error }))
    }
    if (!cancelled) timer = setTimeout(refreshDismissals, 20_000)
  }

  const stream = subscribeToOpenWaters(radiusKm, (vessels) => {
    streamAvailable = true
    latestVessels = vessels
    publish()
  }, (error) => {
    streamAvailable = false
    onError?.(error)
  })
  refreshDismissals()
  return {
    close() {
      cancelled = true
      clearTimeout(timer)
      stream.close()
    },
  }
}
