const POSITION_TYPES = new Set([
  'PositionReport',
  'StandardClassBPositionReport',
  'ExtendedClassBPositionReport',
  'LongRangeAisBroadcastMessage',
])
const MAX_AGE_MS = 30 * 60 * 1000
const PORT_LAT = 41.6494
const PORT_LON = 41.6594

function distanceKm(lat, lon) {
  const radians = (value) => value * Math.PI / 180
  const dLat = radians(lat - PORT_LAT)
  const dLon = radians(lon - PORT_LON)
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(PORT_LAT)) * Math.cos(radians(lat)) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function createOpenWatersStore(radiusKm) {
  const records = new Map()

  function update(event, now = Date.now()) {
    if (event.type !== 'event' || event.source !== 'aishub' ||
      !Number.isInteger(event.mmsi) || event.mmsi <= 0) return

    const time = Date.parse(event.time)
    if (!Number.isFinite(time) || time > now + 60_000) return

    const current = records.get(event.mmsi) || {}
    const message = event.message || {}
    if (POSITION_TYPES.has(event.msg_type)) {
      if (time < now - MAX_AGE_MS || !Number.isFinite(event.lat) || !Number.isFinite(event.lon) ||
        Math.abs(event.lat) > 90 || Math.abs(event.lon) > 180 ||
        time <= (current.positionTime ?? 0)) return

      records.set(event.mmsi, {
        ...current,
        positionTime: time,
        latitude: event.lat,
        longitude: event.lon,
        distanceKm: distanceKm(event.lat, event.lon),
        sog: Number.isFinite(message.Sog) ? message.Sog : null,
        cog: Number.isFinite(message.Cog) ? message.Cog : null,
      })
    } else if (event.msg_type === 'ShipStaticData' && time >= (current.staticTime ?? 0)) {
      const name = typeof message.Name === 'string' ? message.Name.trim() : ''
      records.set(event.mmsi, {
        ...current,
        staticTime: time,
        staticReceivedAt: now,
        ...(name ? { shipName: name } : {}),
        ...(message.ImoNumber > 0 ? { imo: message.ImoNumber } : {}),
        ...(message.Type > 0 ? { shipType: message.Type } : {}),
      })
    }
  }

  function vessels(now = Date.now()) {
    const result = []
    for (const [mmsi, record] of records) {
      if (record.positionTime && record.positionTime < now - MAX_AGE_MS) {
        delete record.positionTime
        delete record.latitude
        delete record.longitude
        delete record.distanceKm
        delete record.sog
        delete record.cog
      }
      if (!record.positionTime && (record.staticReceivedAt ?? 0) < now - MAX_AGE_MS) {
        records.delete(mmsi)
        continue
      }
      if (!record.positionTime || record.distanceKm > radiusKm) continue
      result.push({
        mmsi,
        imo: record.imo ?? null,
        shipName: record.shipName || 'Unknown vessel',
        shipType: record.shipType ?? null,
        latitude: record.latitude,
        longitude: record.longitude,
        sog: record.sog,
        cog: record.cog,
        distanceKm: Number(record.distanceKm.toFixed(2)),
        lastSeen: new Date(record.positionTime).toISOString(),
        source: 'aishub',
      })
    }
    return result
  }

  return { update, vessels }
}

export function subscribeToOpenWaters(radiusKm, onUpdate, onError) {
  const store = createOpenWatersStore(radiusKm)
  let socket
  let reconnectTimer
  let updateTimer
  let closed = false
  let retryMs = 1000

  const publish = () => {
    updateTimer = null
    if (socket?.readyState === WebSocket.OPEN) onUpdate(store.vessels())
  }
  const scheduleUpdate = () => {
    if (!updateTimer) updateTimer = setTimeout(publish, 200)
  }
  const pruneTimer = setInterval(publish, 60_000)

  function connect() {
    socket = new WebSocket('wss://ais.openwaters.io/v1/stream')
    socket.onopen = () => {
      socket.send(JSON.stringify({
        type: 'subscribe',
        bbox: [[41.2, 41.2, 42.1, 42.1]],
        snapshot: true,
      }))
    }
    socket.onmessage = ({ data }) => {
      try {
        const event = JSON.parse(data)
        if (event.type === 'error') {
          onError?.(new Error(`Open Waters: ${event.error || 'subscription rejected'}`))
          socket.close()
        } else if (event.type === 'event') {
          retryMs = 1000
          store.update(event)
          scheduleUpdate()
        }
      } catch (error) {
        onError?.(error)
      }
    }
    socket.onerror = () => onError?.(new Error('Open Waters connection failed'))
    socket.onclose = () => {
      if (closed) return
      onError?.(new Error('Open Waters connection closed'))
      reconnectTimer = setTimeout(connect, retryMs)
      retryMs = Math.min(retryMs * 2, 30_000)
    }
  }

  connect()
  return {
    close() {
      closed = true
      clearInterval(pruneTimer)
      clearTimeout(updateTimer)
      clearTimeout(reconnectTimer)
      socket?.close()
    },
  }
}
