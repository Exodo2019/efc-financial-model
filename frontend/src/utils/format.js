export function formatCurrency(val, currency = 'S/') {
  if (val == null || isNaN(val)) return `${currency} 0`
  const n = parseFloat(val)
  if (Math.abs(n) >= 1_000_000) return `${currency} ${(n / 1_000_000).toFixed(2)}M`
  if (Math.abs(n) >= 1_000) return `${currency} ${(n / 1_000).toFixed(1)}K`
  return `${currency} ${n.toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

export function formatPct(val, decimals = 1) {
  if (val == null || isNaN(val) || !isFinite(val)) return '0.0%'
  return `${parseFloat(val).toFixed(decimals)}%`
}

export function formatRatio(val, decimals = 2) {
  if (val == null || isNaN(val) || !isFinite(val)) return '0.00x'
  return `${parseFloat(val).toFixed(decimals)}x`
}

export function formatNumber(val, decimals = 0) {
  if (val == null || isNaN(val) || !isFinite(val)) return '0'
  return parseFloat(val).toLocaleString('es-PE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

export function scoreToColor(score) {
  if (score >= 80) return '#10b981' // green
  if (score >= 65) return '#C9A84C' // gold
  if (score >= 50) return '#f59e0b' // amber
  if (score >= 35) return '#f97316' // orange
  return '#ef4444' // red
}

export function scoreToLabel(score) {
  if (score >= 85) return { label: 'EXCELENTE', color: 'text-emerald-400', bg: 'bg-emerald-500/20' }
  if (score >= 70) return { label: 'BUENO', color: 'text-gold-400', bg: 'bg-gold-500/20' }
  if (score >= 55) return { label: 'REGULAR', color: 'text-yellow-400', bg: 'bg-yellow-500/20' }
  if (score >= 40) return { label: 'DEFICIENTE', color: 'text-orange-400', bg: 'bg-orange-500/20' }
  return { label: 'CRÍTICO', color: 'text-red-400', bg: 'bg-red-500/20' }
}
