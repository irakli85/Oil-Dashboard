const POSITION_TYPES = new Set([
  'PositionReport',
  'StandardClassBPositionReport',
  'ExtendedClassBPositionReport',
  'LongRangeAisBroadcastMessage',
])
const MAX_AGE_MS = 30 * 60 * 1000

export function toAisEvent(event, now = Date.now()) {
  if (event?.type !== 'event' || event.source !== 'aishub' ||
    !Number.isInteger(event.mmsi) || event.mmsi <= 0 ||
    !event.message || typeof event.message !== 'object') return null

  const timestamp = Date.parse(event.time)
  if (!Number.isFinite(timestamp) || timestamp > now + 60_000) return null

  if (POSITION_TYPES.has(event.msg_type)) {
    if (timestamp < now - MAX_AGE_MS || !Number.isFinite(event.lat) || !Number.isFinite(event.lon) ||
      Math.abs(event.lat) > 90 || Math.abs(event.lon) > 180) return null
    return {
      MessageType: 'PositionReport',
      MetaData: { MMSI: event.mmsi, Latitude: event.lat, Longitude: event.lon },
      Message: { PositionReport: event.message },
      observedAt: new Date(timestamp).toISOString(),
      source: event.source,
    }
  }

  if (event.msg_type === 'ShipStaticData') {
    return {
      MessageType: 'ShipStaticData',
      MetaData: { MMSI: event.mmsi },
      Message: { ShipStaticData: event.message },
      observedAt: new Date(timestamp).toISOString(),
      source: event.source,
    }
  }

  return null
}
