export function sanitizeAccount(account) {
  const copy = JSON.parse(JSON.stringify(account))
  if (copy.reactivation) copy.reactivation.running = false
  return copy
}

export function mergeRemoteAccounts(localAccounts, remoteRows, orgRoles, activeAccountId) {
  const rows = Array.isArray(remoteRows) ? remoteRows : []
  const locals = Array.isArray(localAccounts) ? localAccounts : []
  if (!rows.length) {
    return { accounts: locals, activeAccountId, emptyIds: [] }
  }
  const byId = new Map(locals.map((account) => [account.id, account]))
  const roles = orgRoles || {}
  const restrictToMemberships = Object.keys(roles).length > 0
  const accounts = []
  const emptyIds = []
  for (const row of rows) {
    if (restrictToMemberships && !roles[row.id]) continue
    const remote = row.data && Object.keys(row.data).length ? row.data : null
    if (!remote) {
      const local = byId.get(row.id)
      if (local) {
        accounts.push(local)
        emptyIds.push(row.id)
      }
      continue
    }
    accounts.push({ ...remote, id: row.id, name: row.name || remote.name })
  }
  const nextActiveId = accounts.some((account) => account.id === activeAccountId)
    ? activeAccountId
    : (accounts[0]?.id ?? activeAccountId)
  return { accounts, activeAccountId: nextActiveId, emptyIds }
}

export async function insertCampaignRun(client, payload) {
  const { data, error } = await client.from('campaign_runs').insert(payload)
  return { ok: !error, error: error ? error.message : null }
}

export async function insertMessage(client, payload) {
  const { data, error } = await client.from('messages').insert(payload)
  return { ok: !error, error: error ? error.message : null }
}

export async function insertAuditLog(client, payload) {
  const { data, error } = await client.from('audit_log').insert(payload)
  return { ok: !error, error: error ? error.message : null }
}

export function buildOrganizationRows(accounts, orgRoles, now) {
  const roles = orgRoles || {}
  const list = Array.isArray(accounts) ? accounts : []
  return list
    .filter((account) => roles[account.id] === 'admin')
    .map((account) => ({
      id: account.id,
      name: account.name,
      slug: account.id,
      niche: account.niche,
      brand_color: account.brand,
      data: sanitizeAccount(account),
      updated_at: now,
    }))
}
