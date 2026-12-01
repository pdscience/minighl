export function shouldNotify(enabled = false, permission = 'default') {
  return Boolean(enabled) && permission === 'granted'
}

export function buildNotification(name = '', text = '', max = 120) {
  const body = String(text || '')
  const truncated = body.length > max ? `${body.slice(0, max - 3)}...` : body
  return {
    title: `Nova mensagem de ${String(name || 'contato')}`,
    body: truncated,
  }
}

export function notificationPermissionLabel(permission = 'default') {
  const labels = {
    granted: 'Ativadas',
    denied: 'Bloqueadas',
    default: 'Não solicitadas',
  }
  return labels[permission] || 'Não solicitadas'
}
