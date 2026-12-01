export function messagesByDay(messages = []) {
  const counts = new Map()
  for (const m of messages) {
    const day = String(m.created_at || '').slice(0, 10)
    if (!day) continue
    counts.set(day, (counts.get(day) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([day, total]) => ({ day, total }))
    .sort((a, b) => a.day.localeCompare(b.day))
}

export function messagesByRole(messages = []) {
  const result = { ai: 0, human: 0, contact: 0, system: 0, total: 0 }
  for (const m of messages) {
    const role = m.author_role
    if (Object.prototype.hasOwnProperty.call(result, role)) {
      result[role]++
    }
    result.total++
  }
  return result
}

export function averageResponseMinutes(messages = []) {
  const sorted = [...messages].sort((a, b) =>
    String(a.created_at).localeCompare(String(b.created_at)),
  )
  const times = []
  for (let i = 0; i < sorted.length - 1; i++) {
    const current = sorted[i]
    const next = sorted[i + 1]
    if (current.author_role === 'contact' && next.author_role === 'ai') {
      const diff = new Date(next.created_at) - new Date(current.created_at)
      times.push(Math.max(0, diff / 60000))
    }
  }
  if (!times.length) return 0
  return Math.round(times.reduce((a, b) => a + b, 0) / times.length)
}

export function funnelConversion(funnel = []) {
  if (!Array.isArray(funnel) || !funnel.length) return []
  const firstTotal = (funnel[0].cards || []).length
  return funnel.map((stage) => {
    const count = (stage.cards || []).length
    return {
      id: stage.id,
      title: stage.title,
      count,
      rate: firstTotal > 0 ? Math.round((count / firstTotal) * 100) : 0,
    }
  })
}

export function revenueEstimate(funnel = []) {
  let total = 0
  for (const stage of funnel) {
    for (const card of stage.cards || []) {
      const match = String(card.value || '').replace(/\./g, '').replace(',', '.').match(/[\d.]+/)
      if (match) total += Number(match[0]) || 0
    }
  }
  return total
}

export function toCSV(rows = [], columns = []) {
  if (!columns.length && rows.length) columns = Object.keys(rows[0])
  const escape = (value) => {
    const text = String(value ?? '')
    return text.includes(';') || text.includes('"') || text.includes('\n')
      ? `"${text.replace(/"/g, '""')}"`
      : text
  }
  const header = columns.join(';')
  const lines = rows.map((row) => columns.map((col) => escape(row[col])).join(';'))
  return [header, ...lines].join('\n')
}
