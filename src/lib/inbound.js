const MAX_SEEN = 500

export function restoreInbound(saved = {}) {
  const source = saved && typeof saved === 'object' ? saved : {}
  const seen = Array.isArray(source.seen)
    ? source.seen.map((id) => String(id)).filter(Boolean).slice(-MAX_SEEN)
    : []
  const parsed = Number(source.lastTs)
  const lastTs = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0
  return { seen, lastTs }
}

export function nextInbound(state, message) {
  const current = restoreInbound(state)
  const id = String(message?.id || '')
  if (!id || current.seen.includes(id)) return { state: current, ingest: false }
  const timestamp = Number(message?.timestamp)
  const lastTs = Number.isFinite(timestamp) && timestamp > current.lastTs
    ? Math.floor(timestamp)
    : current.lastTs
  return {
    state: {
      seen: [...current.seen, id].slice(-MAX_SEEN),
      lastTs,
    },
    ingest: true,
  }
}
