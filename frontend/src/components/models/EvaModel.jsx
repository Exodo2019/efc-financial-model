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

export default function EvaModel() {
  const { financials, loadingFinancials } = useModel()
  const [wacc, setWacc] = useState(12)

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS, allYears, allIS, allBS } = getLatestData(financials)
  const n = v => Number(v || 0)

  function computeEva(is_, bs_, waccRate) {
    const ebit     = n(is_.utilidad_operativa)
    const ebt      = n(is_.utilidad_antes_impuestos)
    const ni       = n(is_.utilidad_neta)
    const ta       = n(bs_.total_activo)
    const pc       = n(bs_.pasivo_corriente)
    const obFcp    = n(bs_.obligaciones_financieras_cp)
    const taxRate  = ebt > 0 ? Math.max(0, (ebt - ni) / ebt) : 0.295
    const nopat    = ebit * (1 - taxRate)
    // Invested Capital = Total Assets − non-interest-bearing current liabilities
    const nibcl    = Math.max(0, pc - obFcp)
    const ic       = ta - nibcl
    const waccCharge = ic * (waccRate / 100)
    const eva      = nopat - waccCharge
    return { nopat, ic, waccCharge, eva, taxRate, ebit, ta }
  }

  const r = computeEva(IS, BS, wacc)

  const history = allYears
    .filter(y => n(allIS[String(y)]?.utilidad_operativa) !== 0)
    .map(y => {
      const ev = computeEva(allIS[String(y)], allBS[String(y)], wacc)
      return { year: y, ...ev }
    })

  const evaColor = r.eva > 0 ? '#10b981' : '#ef4444'

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Inputs */}
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-4">Supuesto WACC</div>
          <Slider label="WACC" value={wacc} min={6} max={25} step={0.5} unit="%" onChange={setWacc} />
          <div className="mt-4 p-3 rounded-lg bg-navy-900 border border-navy-700 space-y-1">
            <div className="text-[10px] text-gold-400 font-semibold mb-2">Cálculo EVA</div>
            {[
              { label: 'EBIT', value: formatCurrency(r.ebit) },
              { label: `(−) Impuestos (${(r.taxRate*100).toFixed(1)}%)`, value: formatCurrency(r.ebit * r.taxRate) },
              { label: 'NOPAT', value: formatCurrency(r.nopat) },
              { label: 'Capital Invertido (IC)', value: formatCurrency(r.ic) },
              { label: `(−) Cargo WACC (${wacc}%)`, value: formatCurrency(r.waccCharge) },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-gray-500 text-[10px]">{label}</span>
                <span className="text-gray-300 text-[10px] font-mono">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* EVA Result */}
        <div className="gs-card p-5 flex flex-col items-center justify-center">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-4">EVA {latestYear}</div>
          <div className="text-5xl font-bold font-mono" style={{ color: evaColor }}>
            {r.eva >= 0 ? '+' : ''}{formatCurrency(r.eva)}
          </div>
          <div className="mt-3 text-center">
            <div className={`text-sm font-semibold ${r.eva > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {r.eva > 0 ? '✓ Valor Económico CREADO' : '✗ Valor Económico DESTRUIDO'}
            </div>
            <div className="text-gray-400 text-xs mt-1">
              NOPAT {formatCurrency(r.nopat)} vs cargo WACC {formatCurrency(r.waccCharge)}
            </div>
          </div>
          <div className="mt-4 w-full grid grid-cols-2 gap-2">
            <div className="text-center">
              <div className="text-gray-400 text-[10px]">NOPAT</div>
              <div className="text-white font-semibold text-sm">{formatCurrency(r.nopat)}</div>
            </div>
            <div className="text-center">
              <div className="text-gray-400 text-[10px]">Capital Invertido</div>
              <div className="text-white font-semibold text-sm">{formatCurrency(r.ic)}</div>
            </div>
            <div className="text-center">
              <div className="text-gray-400 text-[10px]">ROIC</div>
              <div className="text-white font-semibold text-sm">{formatPct(r.ic > 0 ? r.nopat/r.ic*100 : 0, 1)}</div>
            </div>
            <div className="text-center">
              <div className="text-gray-400 text-[10px]">WACC</div>
              <div className="text-white font-semibold text-sm">{wacc}%</div>
            </div>
          </div>
        </div>

        {/* Historical EVA */}
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">EVA Histórico (WACC {wacc}%)</div>
          <div className="space-y-3">
            {history.map(h => {
              const c = h.eva > 0 ? '#10b981' : '#ef4444'
              const maxAbs = Math.max(...history.map(x => Math.abs(x.eva)), 1)
              const barPct = Math.abs(h.eva) / maxAbs * 100
              return (
                <div key={h.year}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-400">{h.year}</span>
                    <span className="font-bold font-mono" style={{ color: c }}>
                      {h.eva >= 0 ? '+' : ''}{formatCurrency(h.eva)}
                    </span>
                  </div>
                  <div className="h-2 bg-navy-700 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${barPct}%`, background: c }} />
                  </div>
                </div>
              )
            })}
          </div>
          <p className="text-gray-600 text-[10px] mt-3 pt-2 border-t border-navy-700">
            EVA = NOPAT − (WACC × Capital Invertido). Varía el WACC con el slider para ver sensibilidad.
          </p>
        </div>
      </div>
    </div>
  )
}
