const STORAGE_KEY = 'mini-ghl-theme'

export function resolveTheme(saved, systemPrefersDark = false) {
  if (saved === 'dark' || saved === 'light') return saved
  return systemPrefersDark ? 'dark' : 'light'
}

export function getInitialTheme() {
  let saved = null
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
  }
  let systemPrefersDark = false
  try {
    systemPrefersDark = typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
  }
  return resolveTheme(saved, systemPrefersDark)
}

export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light'
  try {
    const root = document.documentElement
    if (next === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
  }
  return next
}

export function toggleTheme(current) {
  return applyTheme(current === 'dark' ? 'light' : 'dark')
}
