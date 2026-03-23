import { useState } from 'react'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency, formatPct } from '../../utils/format'
import { Loader2 } from 'lucide-react'

function Slider({ label, value, min, max, step, unit, onChange }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <span className="text-white text-xs">{label}</span>
        <span className="text-gold-400 font-bold text-sm">{value}{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-navy-700 rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gold-500 [&::-webkit-slider-thumb]:cursor-pointer"
        style={{ background: `linear-gradient(to right, #C9A84C ${((value-min)/(max-min))*100}%, #1E3A5F ${((value-min)/(max-min))*100}%)` }}
      />
      <div className="flex justify-between text-[10px] text-gray-600"><span>{min}{unit}</span><span>{max}{unit}</span></div>
    </div>
  )
}

export default function DcfModel() {
  const { financials, loadingFinancials } = useModel()
  const [wacc, setWacc]       = useState(12)
  const [gTerminal, setG]     = useState(3)
  const [capexPct, setCapex]  = useState(3)
  const [years, setYears]     = useState(5)
  const [growthRate, setGrowth] = useState(8)

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const ebit    = n(IS.utilidad_operativa)
  const ebitda  = n(IS.ebitda)
  const ventas  = n(IS.ventas_netas)
  const ebt     = n(IS.utilidad_antes_impuestos)
  const ni      = n(IS.utilidad_neta)
  const ta      = n(BS.total_activo)
  const tp      = n(BS.total_pasivo)
  const pat     = n(BS.total_patrimonio)
  const deudaFin = n(BS.obligaciones_financieras_cp) + n(BS.obligaciones_financieras_lp)
  const taxRate = ebt > 0 ? Math.max(0, (ebt - ni) / ebt) : 0.295
  const da      = ebitda > ebit ? ebitda - ebit : 0
  const wc      = n(BS.activo_corriente) - n(BS.pasivo_corriente)

  // Base FCF
  const nopat0  = ebit * (1 - taxRate)
  const capex0  = ventas * capexPct / 100
  const fcf0    = nopat0 + da - capex0  // ΔWC assumed 0

  // Projection
  const projections = Array.from({ length: years }, (_, i) => {
    const t    = i + 1
    const g    = Math.pow(1 + growthRate / 100, t)
    const fcf  = fcf0 * g
    const pv   = fcf / Math.pow(1 + wacc / 100, t)
    return { year: latestYear + t, fcf: Math.round(fcf), pv: Math.round(pv), g }
  })

  const pvFCF     = projections.reduce((s, p) => s + p.pv, 0)
  const lastFCF   = projections[projections.length - 1]?.fcf || fcf0
  const termVal   = wacc > gTerminal
    ? lastFCF * (1 + gTerminal / 100) / ((wacc - gTerminal) / 100)
    : 0
  const pvTV      = termVal / Math.pow(1 + wacc / 100, years)
  const ev        = pvFCF + pvTV
  const equityVal = ev - deudaFin
  const impliedEvEbitda = ebitda > 0 ? ev / ebitda : 0

  // Sensitivity: EV at different WACC × g combinations
  const waccRange = [wacc - 2, wacc - 1, wacc, wacc + 1, wacc + 2]
  const gRange    = [gTerminal - 1, gTerminal, gTerminal + 1]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Inputs */}
        <div className="gs-card p-5 space-y-4">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Supuestos DCF</div>
          <Slider label="WACC" value={wacc} min={6} max={20} step={0.5} unit="%" onChange={setWacc} />
          <Slider label="Tasa de Crecimiento FCF" value={growthRate} min={-5} max={25} step={0.5} unit="%" onChange={setGrowth} />
          <Slider label="Tasa de Crecimiento Terminal (g)" value={gTerminal} min={0} max={6} step={0.25} unit="%" onChange={setG} />
          <Slider label="CAPEX como % de Ventas" value={capexPct} min={0} max={15} step={0.5} unit="%" onChange={setCapex} />
          <Slider label="Años de proyección" value={years} min={3} max={10} step={1} unit=" años" onChange={setYears} />
          <div className="p-3 bg-navy-900 rounded-lg border border-navy-700 space-y-1">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">FCF Base ({latestYear})</div>
            {[
              { label: 'NOPAT', value: formatCurrency(nopat0) },
              { label: '(+) D&A', value: formatCurrency(da) },
              { label: `(−) CAPEX (${capexPct}%)`, value: formatCurrency(capex0) },
              { label: 'FCF Base', value: formatCurrency(fcf0) },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-gray-500 text-[10px]">{label}</span>
                <span className="text-gray-300 text-[10px] font-mono">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="space-y-3">
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Valoración DCF</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'PV FCFs', value: formatCurrency(pvFCF), sub: `${years} años` },
                { label: 'PV Valor Terminal', value: formatCurrency(pvTV), sub: `g=${gTerminal}%` },
                { label: 'Enterprise Value', value: formatCurrency(ev), sub: 'EV total', highlight: true },
                { label: '(−) Deuda Financiera', value: formatCurrency(deudaFin), sub: '' },
                { label: 'Equity Value', value: formatCurrency(equityVal), sub: 'Valor del equity', highlight: equityVal > 0 },
                { label: 'EV / EBITDA implícito', value: `${impliedEvEbitda.toFixed(1)}x`, sub: 'Múltiplo implícito' },
              ].map(({ label, value, sub, highlight }) => (
                <div key={label} className={`p-3 rounded-lg ${highlight ? 'bg-gold-500/10 border border-gold-500/30' : 'bg-navy-800 border border-navy-700'}`}>
                  <div className="text-gray-400 text-[10px]">{label}</div>
                  <div className={`font-bold text-sm font-mono mt-0.5 ${highlight ? 'text-gold-400' : 'text-white'}`}>{value}</div>
                  {sub && <div className="text-gray-500 text-[10px]">{sub}</div>}
                </div>
              ))}
            </div>
          </div>

          {/* FCF table */}
          <div className="gs-card p-4">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-2">Proyección FCF</div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-navy-700">
                  <th className="text-left text-gray-400 py-1">Año</th>
                  <th className="text-right text-gray-400 py-1">FCF</th>
                  <th className="text-right text-gray-400 py-1">PV (FCF)</th>
                </tr>
              </thead>
              <tbody>
                {projections.map(p => (
                  <tr key={p.year} className="border-b border-navy-800">
                    <td className="text-gray-300 py-1">{p.year}</td>
                    <td className="text-right font-mono text-gray-200 py-1">{formatCurrency(p.fcf)}</td>
                    <td className="text-right font-mono text-gray-400 py-1">{formatCurrency(p.pv)}</td>
                  </tr>
                ))}
                <tr className="border-t border-navy-600">
                  <td className="text-gray-300 py-1">Terminal</td>
                  <td className="text-right font-mono text-gray-200 py-1">{formatCurrency(termVal)}</td>
                  <td className="text-right font-mono text-gold-400 py-1 font-semibold">{formatCurrency(pvTV)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Sensitivity table */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">
          Sensibilidad EV — WACC × g Terminal (S/ millones)
        </div>
        <div className="overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gray-400 py-2 pr-4">WACC \ g</th>
                {gRange.map(g => <th key={g} className="text-right text-gold-400 py-2 px-3">{g.toFixed(1)}%</th>)}
              </tr>
            </thead>
            <tbody>
              {waccRange.map(w => (
                <tr key={w} className="border-b border-navy-800">
                  <td className={`py-1.5 pr-4 font-semibold ${w === wacc ? 'text-gold-400' : 'text-gray-400'}`}>{w.toFixed(1)}%</td>
                  {gRange.map(g => {
                    if (w <= g) return <td key={g} className="text-right text-gray-600 px-3 py-1.5 text-[10px]">N/A</td>
                    const tv = lastFCF * (1 + g/100) / ((w - g) / 100)
                    const pvt = tv / Math.pow(1 + w/100, years)
                    const evS = (pvFCF + pvt) / 1000000
                    const highlight = w === wacc && g === gTerminal
                    return (
                      <td key={g} className={`text-right font-mono px-3 py-1.5 ${highlight ? 'text-gold-400 font-bold' : 'text-gray-300'}`}>
                        {evS.toFixed(1)}M
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 text-[10px] mt-2">FCF = NOPAT + D&A − CAPEX. Valor Terminal = Gordon Growth. No constituye un pronóstico financiero formal.</p>
      </div>
    </div>
  )
}
