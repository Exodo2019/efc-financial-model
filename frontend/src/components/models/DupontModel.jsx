import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatPct, formatRatio } from '../../utils/format'
import { Loader2 } from 'lucide-react'

function Factor({ label, value, formula, color = '#C9A84C' }) {
  return (
    <div className="gs-card p-4 text-center">
      <div className="text-gray-400 text-[10px] uppercase tracking-wide mb-1">{label}</div>
      <div className="font-bold text-xl font-mono" style={{ color }}>{value}</div>
      <div className="text-gray-600 text-[10px] mt-1">{formula}</div>
    </div>
  )
}

export default function DupontModel() {
  const { financials, loadingFinancials } = useModel()
  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS, allYears, allIS, allBS } = getLatestData(financials)
  const n = v => Number(v || 0)

  function computeDupont(is_, bs_) {
    const ni    = n(is_.utilidad_neta)
    const ebt   = n(is_.utilidad_antes_impuestos) || n(is_.utilidad_neta) / 0.7
    const ebit  = n(is_.utilidad_operativa)
    const sales = n(is_.ventas_netas)
    const ta    = n(bs_.total_activo)
    const eq    = n(bs_.total_patrimonio) || 1
    if (!sales || !ta || !eq) return null
    return {
      taxBurden:       ebt  > 0 ? ni   / ebt  : 0,   // Net Income / EBT
      interestBurden:  ebit > 0 ? ebt  / ebit : 0,   // EBT / EBIT
      ebitMargin:      sales> 0 ? ebit / sales: 0,   // EBIT / Sales
      assetTurnover:   ta   > 0 ? sales/ ta   : 0,   // Sales / Assets
      equityMultiplier:eq   > 0 ? ta   / eq   : 0,   // Assets / Equity
      roe: eq > 0 ? ni / eq : 0,
    }
  }

  const d = computeDupont(IS, BS)
  if (!d) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Datos insuficientes para DuPont.</div>

  const roe3 = d.ebitMargin * d.assetTurnover * d.equityMultiplier
  const roe5 = d.taxBurden * d.interestBurden * d.ebitMargin * d.assetTurnover * d.equityMultiplier

  const history = allYears
    .filter(y => n(allBS[String(y)]?.total_activo) > 0 && n(allIS[String(y)]?.ventas_netas) > 0)
    .map(y => {
      const r = computeDupont(allIS[String(y)], allBS[String(y)])
      return r ? { year: y, ...r } : null
    })
    .filter(Boolean)

  return (
    <div className="space-y-4">
      {/* 5-Factor cards */}
      <div className="gs-card p-4">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">
          DuPont 5 Factores — {latestYear} · ROE = F1 × F2 × F3 × F4 × F5
        </div>
        <div className="grid grid-cols-5 gap-2 items-center">
          <Factor label="F1 — Carga Fiscal" value={formatPct(d.taxBurden * 100, 1)} formula="Utilidad Neta / EBT" color="#C9A84C" />
          <div className="text-center text-gold-500 text-xl font-bold">×</div>
          <Factor label="F2 — Carga Intereses" value={formatPct(d.interestBurden * 100, 1)} formula="EBT / EBIT" color="#3a6094" />
          <div className="text-center text-gold-500 text-xl font-bold">×</div>
          <Factor label="F3 — Margen EBIT" value={formatPct(d.ebitMargin * 100, 1)} formula="EBIT / Ventas" color="#10b981" />
        </div>
        <div className="flex justify-center items-center gap-2 mt-2">
          <div className="text-center text-gold-500 text-xl font-bold">×</div>
        </div>
        <div className="grid grid-cols-5 gap-2 items-center mt-2">
          <Factor label="F4 — Rotación Activos" value={formatRatio(d.assetTurnover)} formula="Ventas / Activos Totales" color="#f59e0b" />
          <div className="text-center text-gold-500 text-xl font-bold">×</div>
          <Factor label="F5 — Multiplicador Equity" value={formatRatio(d.equityMultiplier)} formula="Activos / Patrimonio" color="#6366f1" />
          <div className="text-center text-gold-500 text-xl font-bold">=</div>
          <div className="gs-card p-4 text-center border-2 border-gold-500/40">
            <div className="text-gray-400 text-[10px] uppercase tracking-wide mb-1">ROE (5F)</div>
            <div className={`font-bold text-2xl ${roe5 > 0.1 ? 'text-emerald-400' : roe5 > 0 ? 'text-amber-400' : 'text-red-400'}`}>
              {formatPct(roe5 * 100, 1)}
            </div>
            <div className="text-gray-600 text-[10px] mt-1">NI / Patrimonio</div>
          </div>
        </div>
      </div>

      {/* DuPont decomposition detail + historical */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Descomposición ROE</div>
          <div className="space-y-3">
            {[
              { label: 'ROE 3F (Margen × Rotación × Apalancamiento)', value: roe3, pct: true },
              { label: 'ROE 5F (completo)', value: roe5, pct: true },
              { label: 'ROE directo (UN / Patrimonio)',               value: d.roe, pct: true },
              { label: 'Margen Neto',       value: n(IS.utilidad_neta) / (n(IS.ventas_netas) || 1), pct: true },
              { label: 'Rotación de Activos', value: d.assetTurnover, pct: false, suffix: 'x' },
              { label: 'Apalancamiento',     value: d.equityMultiplier, pct: false, suffix: 'x' },
            ].map(({ label, value, pct, suffix }) => {
              const color = value > 0.1 ? '#10b981' : value > 0 ? '#C9A84C' : '#ef4444'
              return (
                <div key={label} className="flex justify-between items-center border-b border-navy-800 pb-2">
                  <span className="text-gray-400 text-xs">{label}</span>
                  <span className="font-mono font-semibold text-sm" style={{ color }}>
                    {pct ? formatPct(value * 100, 1) : `${value.toFixed(2)}${suffix || ''}`}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Evolución ROE por Componente</div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gray-400 py-1">Año</th>
                <th className="text-right text-gray-400 py-1">Margen</th>
                <th className="text-right text-gray-400 py-1">Rotac.</th>
                <th className="text-right text-gray-400 py-1">Apalan.</th>
                <th className="text-right text-gold-400 py-1">ROE</th>
              </tr>
            </thead>
            <tbody>
              {history.map(h => {
                const c = h.roe > 0.1 ? '#10b981' : h.roe > 0 ? '#C9A84C' : '#ef4444'
                return (
                  <tr key={h.year} className="border-b border-navy-800">
                    <td className="text-gray-300 py-1.5">{h.year}</td>
                    <td className="text-right text-gray-300 font-mono py-1.5">{formatPct(h.ebitMargin * 100, 1)}</td>
                    <td className="text-right text-gray-300 font-mono py-1.5">{h.assetTurnover.toFixed(2)}x</td>
                    <td className="text-right text-gray-300 font-mono py-1.5">{h.equityMultiplier.toFixed(2)}x</td>
                    <td className="text-right font-mono font-bold py-1.5" style={{ color: c }}>{formatPct(h.roe * 100, 1)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
