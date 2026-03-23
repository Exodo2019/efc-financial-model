import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency, formatRatio } from '../../utils/format'
import { Loader2 } from 'lucide-react'

function ZoneBar({ score }) {
  const pct = Math.min(Math.max(score, 0), 5) / 5 * 100
  const color = score > 2.9 ? '#10b981' : score > 1.23 ? '#f59e0b' : '#ef4444'
  const zone  = score > 2.9 ? 'ZONA SEGURA' : score > 1.23 ? 'ZONA GRIS' : 'ZONA PELIGRO'
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <span className="text-xs text-gray-400">Z' Score</span>
        <span className="font-bold text-2xl" style={{ color }}>{score.toFixed(2)}</span>
      </div>
      <div className="h-3 bg-navy-700 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="flex justify-between text-[10px] text-gray-600">
        <span className="text-red-400">Peligro &lt;1.23</span>
        <span className="text-amber-400">Gris 1.23–2.9</span>
        <span className="text-emerald-400">Seguro &gt;2.9</span>
      </div>
      <div className="text-center">
        <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: `${color}20`, color }}>{zone}</span>
      </div>
    </div>
  )
}

export default function AltmanModel() {
  const { financials, loadingFinancials } = useModel()

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros. Carga los EEFF primero.</div>

  const { latestYear, IS, BS, allYears, allIS, allBS } = getLatestData(financials)
  const n = v => Number(v || 0)

  // Compute Z' (Altman private-company model)
  function computeZ(is_, bs_) {
    const ta  = n(bs_.total_activo)
    if (!ta) return null
    const wc  = n(bs_.activo_corriente) - n(bs_.pasivo_corriente)
    const re  = n(is_.utilidad_neta)          // proxy for retained earnings (latest year)
    const ebit = n(is_.utilidad_operativa)
    const bve  = n(bs_.total_patrimonio)
    const td   = n(bs_.total_pasivo)
    const sales = n(is_.ventas_netas)
    const X1 = wc   / ta
    const X2 = re   / ta
    const X3 = ebit / ta
    const X4 = td > 0 ? bve / td : 0
    const X5 = sales / ta
    return { Z: 0.717*X1 + 0.847*X2 + 3.107*X3 + 0.420*X4 + 0.998*X5, X1, X2, X3, X4, X5 }
  }

  const result = computeZ(IS, BS)
  if (!result) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Datos insuficientes para calcular Z-Score.</div>

  const { Z, X1, X2, X3, X4, X5 } = result

  const factors = [
    { label: 'X1 — Capital de Trabajo / Activos Totales', value: X1, weight: 0.717, formula: '(Activo Cte − Pasivo Cte) / Total Activos', desc: 'Liquidez operativa' },
    { label: 'X2 — Utilidad Neta / Activos Totales',     value: X2, weight: 0.847, formula: 'Utilidad Neta / Total Activos (proxy RE)',   desc: 'Rentabilidad acumulada' },
    { label: 'X3 — EBIT / Activos Totales',              value: X3, weight: 3.107, formula: 'Utilidad Operativa / Total Activos',          desc: 'Productividad de activos' },
    { label: 'X4 — Patrimonio / Pasivo Total',           value: X4, weight: 0.420, formula: 'Patrimonio Neto / Pasivo Total',              desc: 'Respaldo de equity' },
    { label: 'X5 — Ventas / Activos Totales',            value: X5, weight: 0.998, formula: 'Ventas Netas / Total Activos',               desc: 'Eficiencia de activos' },
  ]

  // Historical Z scores
  const history = allYears
    .filter(y => {
      const bs = allBS[String(y)]; const is_ = allIS[String(y)]
      return n(bs?.total_activo) > 0 && n(is_?.ventas_netas) > 0
    })
    .map(y => {
      const r = computeZ(allIS[String(y)], allBS[String(y)])
      return { year: y, Z: r?.Z }
    })
    .filter(h => h.Z !== null)

  const zColor = Z > 2.9 ? '#10b981' : Z > 1.23 ? '#f59e0b' : '#ef4444'

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Z Score */}
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-4">Altman Z' Score — {latestYear}</div>
          <ZoneBar score={Z} />
        </div>

        {/* Key metrics */}
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Datos Base</div>
          <div className="space-y-2">
            {[
              { label: 'Total Activos', value: formatCurrency(n(BS.total_activo)) },
              { label: 'Capital de Trabajo', value: formatCurrency(n(BS.activo_corriente) - n(BS.pasivo_corriente)) },
              { label: 'EBIT', value: formatCurrency(n(IS.utilidad_operativa)) },
              { label: 'Patrimonio Neto', value: formatCurrency(n(BS.total_patrimonio)) },
              { label: 'Ventas Netas', value: formatCurrency(n(IS.ventas_netas)) },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-gray-500 text-xs">{label}</span>
                <span className="text-gray-200 text-xs font-mono">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Historical trend */}
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Evolución Z' Score</div>
          <div className="space-y-2">
            {history.map(({ year, Z: z }) => {
              const c = z > 2.9 ? '#10b981' : z > 1.23 ? '#f59e0b' : '#ef4444'
              const pct = Math.min(z / 5 * 100, 100)
              return (
                <div key={year}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-400">{year}</span>
                    <span className="font-bold font-mono" style={{ color: c }}>{z.toFixed(2)}</span>
                  </div>
                  <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: c }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Factor decomposition */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Descomposición Z' = 0.717·X1 + 0.847·X2 + 3.107·X3 + 0.420·X4 + 0.998·X5</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gold-400 py-2 pr-4 font-semibold">Factor</th>
                <th className="text-right text-gold-400 py-2 px-3 font-semibold">Valor</th>
                <th className="text-right text-gold-400 py-2 px-3 font-semibold">Peso</th>
                <th className="text-right text-gold-400 py-2 pl-3 font-semibold">Contribución</th>
                <th className="text-left text-gold-400 py-2 pl-4 font-semibold">Fórmula</th>
              </tr>
            </thead>
            <tbody>
              {factors.map(({ label, value, weight, formula }) => (
                <tr key={label} className="border-b border-navy-800">
                  <td className="text-gray-300 py-2 pr-4">{label}</td>
                  <td className="text-right font-mono text-gray-200 py-2 px-3">{value.toFixed(4)}</td>
                  <td className="text-right font-mono text-gray-400 py-2 px-3">{weight}</td>
                  <td className="text-right font-mono font-semibold py-2 pl-3" style={{ color: zColor }}>{(value * weight).toFixed(4)}</td>
                  <td className="text-gray-500 py-2 pl-4">{formula}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-navy-600">
                <td colSpan={3} className="text-white font-bold py-2 pr-4">Z' Total</td>
                <td className="text-right font-bold font-mono text-xl py-2 pl-3" style={{ color: zColor }}>{Z.toFixed(4)}</td>
                <td className="text-gray-400 py-2 pl-4 text-[10px]">
                  Z' &gt; 2.9 Seguro · 1.23–2.9 Gris · &lt;1.23 Peligro
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 text-[10px] mt-3 border-t border-navy-700 pt-2">
          Modelo Altman Z' para empresas privadas (1983). X2 utiliza Utilidad Neta como proxy de Utilidades Retenidas al no disponer del dato contable desagregado.
        </p>
      </div>
    </div>
  )
}
