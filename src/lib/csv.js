function splitLine(line, delimiter) {
  const cells = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === delimiter && !inQuotes) {
      cells.push(current)
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current)
  return cells.map((c) => c.trim())
}

function detectDelimiter(headerLine) {
  if (headerLine.includes(';')) return ';'
  if (headerLine.includes(',')) return ','
  return ';'
}

const NAME_KEYS = ['nome', 'name', 'contato', 'cliente']
const PHONE_KEYS = ['telefone', 'phone', 'whatsapp', 'celular', 'numero', 'número']
const INTEREST_KEYS = ['interesse', 'interest', 'servico', 'serviço', 'assunto']

function findColumn(header, keys) {
  return header.findIndex((h) => keys.includes(h.toLowerCase()))
}

export function parseContactsCSV(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '').trim()
  if (!raw) return []

  const lines = raw.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []

  const delimiter = detectDelimiter(lines[0])
  const header = splitLine(lines[0], delimiter).map((h) => h.toLowerCase())
  const nameIdx = findColumn(header, NAME_KEYS)
  const phoneIdx = findColumn(header, PHONE_KEYS)
  const interestIdx = findColumn(header, INTEREST_KEYS)

  const rows = []
  for (let i = 1; i < lines.length; i++) {
    const cells = splitLine(lines[i], delimiter)
    const name = nameIdx >= 0 ? String(cells[nameIdx] || '').trim() : ''
    const phone = phoneIdx >= 0 ? String(cells[phoneIdx] || '').trim() : ''
    if (!name) continue
    const row = { name, phone }
    if (interestIdx >= 0 && cells[interestIdx]) row.interest = String(cells[interestIdx]).trim()
    rows.push(row)
  }
  return rows
}

export function contactsToCSV(contacts = []) {
  const list = Array.isArray(contacts) ? contacts : []
  const escape = (value) => {
    const text = String(value ?? '')
    return text.includes(';') || text.includes('"') || text.includes('\n')
      ? `"${text.replace(/"/g, '""')}"`
      : text
  }
  const header = 'nome;telefone;status'
  const lines = list.map((c) => `${escape(c.name)};${escape(c.phone)};${escape(c.status || '')}`)
  return [header, ...lines].join('\n')
}
