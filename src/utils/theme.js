export const DEFAULT_THEME = {
  sidebarColor: '#0f172a',
  sidebarTextColor: '#ffffff',
  accentColor: '#d97706',
  cardColor: '#ffffff',
  bgColor: '#f8fafc',
  textColor: '#0f172a',
  fontFamily: 'Plus Jakarta Sans',
}

export const THEME_PRESETS = [
  {
    id: 'costmaster',
    name: 'Clásico Oscuro',
    theme: {
      sidebarColor: '#0f172a',
      sidebarTextColor: '#ffffff',
      accentColor: '#d97706',
      cardColor: '#ffffff',
      bgColor: '#f8fafc',
      textColor: '#0f172a',
      fontFamily: 'Plus Jakarta Sans',
    },
  },
  {
    id: 'tio-memos',
    name: "Tío Memo's Pizzería",
    theme: {
      sidebarColor: '#7f1d1d',
      sidebarTextColor: '#fffbeb',
      accentColor: '#dc2626',
      cardColor: '#ffffff',
      bgColor: '#fdfbf7',
      textColor: '#1e293b',
      fontFamily: 'Poppins',
    },
  },
  {
    id: 'azul-pro',
    name: 'Azul Ejecutivo',
    theme: {
      sidebarColor: '#1e293b',
      sidebarTextColor: '#ffffff',
      accentColor: '#2563eb',
      cardColor: '#ffffff',
      bgColor: '#f8fafc',
      textColor: '#0f172a',
      fontFamily: 'Inter',
    },
  },
  {
    id: 'verde-bistro',
    name: 'Verde Bistró',
    theme: {
      sidebarColor: '#064e3b',
      sidebarTextColor: '#ecfdf5',
      accentColor: '#059669',
      cardColor: '#ffffff',
      bgColor: '#f7fbf9',
      textColor: '#0f172a',
      fontFamily: 'DM Sans',
    },
  },
]

export const FONT_OPTIONS = [
  'Plus Jakarta Sans',
  'Inter',
  'Poppins',
  'Montserrat',
  'DM Sans',
  'Roboto',
  'Lato',
]

function hexToRgba(hex, alpha) {
  const clean = (hex || '').replace('#', '')
  if (clean.length !== 6) return `rgba(217, 119, 6, ${alpha})`
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/**
 * Applies custom colors and Google Font to document root CSS variables.
 */
export function applySystemTheme(rawTheme) {
  const theme = { ...DEFAULT_THEME, ...(rawTheme || {}) }
  const root = document.documentElement

  root.style.setProperty('--cmp-sidebar', theme.sidebarColor)
  root.style.setProperty('--cmp-sidebar-text', theme.sidebarTextColor)
  root.style.setProperty('--cmp-accent', theme.accentColor)
  root.style.setProperty('--cmp-accent-soft', hexToRgba(theme.accentColor, 0.14))
  root.style.setProperty('--cmp-card', theme.cardColor)
  root.style.setProperty('--cmp-bg', theme.bgColor)
  root.style.setProperty('--cmp-text', theme.textColor)
  root.style.setProperty('--cmp-font', `'${theme.fontFamily}', sans-serif`)

  if (theme.fontFamily && theme.fontFamily !== 'Plus Jakarta Sans') {
    const linkId = 'cmp-dynamic-google-font'
    let link = document.getElementById(linkId)
    if (!link) {
      link = document.createElement('link')
      link.id = linkId
      link.rel = 'stylesheet'
      document.head.appendChild(link)
    }
    const encoded = encodeURIComponent(theme.fontFamily).replace(/%20/g, '+')
    link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700;800&display=swap`
  }
}
