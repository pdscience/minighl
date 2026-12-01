export function googleCalendarUrl({ title = '', description = '', start = '', end = '' } = {}) {
  const params = new URLSearchParams()
  params.set('action', 'TEMPLATE')
  params.set('text', String(title || 'Atendimento'))
  if (start) {
    const dates = end ? `${start}/${end}` : start
    params.set('dates', dates)
  }
  if (description) params.set('details', String(description))
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function googleReviewUrl(placeUrl = '', name = '') {
  const url = String(placeUrl || '').trim()
  if (url.startsWith('https://www.google.') || url.startsWith('https://maps.app.')) {
    return url
  }
  const query = encodeURIComponent(String(name || 'empresa'))
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}

function emvField(id, value) {
  const v = String(value)
  const len = String(v.length).padStart(2, '0')
  return `${id}${len}${v}`
}

function crc16(payload) {
  let crc = 0xFFFF
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function pixPayload({ key = '', amount = 0, name = '', city = '' } = {}) {
  const cleanKey = String(key || '').trim()
  if (!cleanKey) return ''
  const merchantName = String(name || 'Recebedor').slice(0, 25)
  const merchantCity = String(city || 'Sao Paulo').slice(0, 15)

  let payload = ''
  payload += emvField('00', '01')
  payload += emvField('26', emvField('00', 'BR.GOV.BCB.PIX') + emvField('01', cleanKey))
  payload += emvField('52', '0000')
  payload += emvField('53', '986')
  const value = Number(amount)
  if (value > 0) payload += emvField('54', value.toFixed(2))
  payload += emvField('58', 'BR')
  payload += emvField('59', merchantName)
  payload += emvField('60', merchantCity)
  payload += emvField('62', emvField('05', '***'))
  payload += '6304'
  payload += crc16(payload)
  return payload
}

export function emailCampaignPayload({ to = [], subject = '', body = '' } = {}) {
  const recipients = (Array.isArray(to) ? to : []).filter(Boolean)
  if (!recipients.length) return null
  return {
    to: recipients,
    subject: String(subject || ''),
    body: String(body || ''),
  }
}
