export function sanitizeAccount(account) {
  const copy = JSON.parse(JSON.stringify(account))
  if (copy.reactivation) copy.reactivation.running = false
  return copy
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
