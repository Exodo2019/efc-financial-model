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

function computeIRR(cashflows, guess = 0.2) {
  // Newton-Raphson IRR
  let rate = guess
  for (let i = 0; i < 100; i++) {
    let npv = 0, deriv = 0
    cashflows.forEach((cf, t) => {
      npv   += cf / Math.pow(1 + rate, t)
      deriv -= t * cf / Math.pow(1 + rate, t + 1)
    })
    if (Math.abs(deriv) < 1e-10) break
    const newRate = rate - npv / deriv
    if (Math.abs(newRate - rate) < 1e-8) { rate = newRate; break }
    rate = newRate
  }
  return rate
}

export default function LboModel() {
  const { financials, loadingFinancials } = useModel()
  const [entryMultiple, setEntry] = useState(6.0)
  const [leverage,      setLev]   = useState(60)    // Debt % of EV
  const [exitMultiple,  setExit]  = useState(7.0)
  const [holdYears,     setHold]  = useState(5)
  const [interestRate,  setInt]   = useState(8)
  const [ebitdaGrowth,  setGrowth]= useState(5)

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const ebitda   = n(IS.ebitda)
  const ebit     = n(IS.utilidad_operativa)
  const ebt      = n(IS.utilidad_antes_impuestos)
  const ni       = n(IS.utilidad_neta)
  const da       = ebitda > ebit ? ebitda - ebit : 0
  const taxRate  = ebt > 0 ? Math.max(0, (ebt - ni) / ebt) : 0.295

  if (!ebitda) return <div className="gs-card p-6 text-gray-400 text-sm text-center">EBITDA requerido para el modelo LBO.</div>

  const entryEV     = ebitda * entryMultiple
  const entryDebt   = entryEV * leverage / 100
  const entryEquity = entryEV - entryDebt

  // Debt paydown: annual FCF used to pay debt principal (simplified)
  let debtBalance = entryDebt
  const schedule = []
  for (let t = 1; t <= holdYears; t++) {
    const ebitdaT   = ebitda * Math.pow(1 + ebitdaGrowth / 100, t)
    const intExp    = debtBalance * interestRate / 100
    const ebitT     = ebitdaT - da
    const ebtT      = ebitT - intExp
    const niT       = ebtT > 0 ? ebtT * (1 - taxRate) : 0
    const fcfT      = niT + da                      // simplified
    const debtRepay = Math.min(Math.max(fcfT, 0), debtBalance)
    debtBalance     = debtBalance - debtRepay
    schedule.push({ year: latestYear + t, ebitda: Math.round(ebitdaT), interest: Math.round(intExp), ni: Math.round(niT), fcf: Math.round(fcfT), debtRepay: Math.round(debtRepay), debtBalance: Math.round(debtBalance) })
  }

  const exitEBITDA  = ebitda * Math.pow(1 + ebitdaGrowth / 100, holdYears)
  const exitEV      = exitEBITDA * exitMultiple
  const exitEquity  = Math.max(exitEV - debtBalance, 0)
  const moic        = entryEquity > 0 ? exitEquity / entryEquity : 0
  const cashflows   = [-entryEquity, ...schedule.slice(0, holdYears - 1).map(() => 0), exitEquity]
  const irr         = entryEquity > 0 ? computeIRR(cashflows) * 100 : 0

  const irrColor = irr > 25 ? '#10b981' : irr > 15 ? '#C9A84C' : '#ef4444'
  const moicColor = moic > 3 ? '#10b981' : moic > 2 ? '#C9A84C' : '#ef4444'

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Inputs */}
        <div className="gs-card p-5 space-y-4">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Estructura LBO</div>
          <Slider label="Múltiplo de Entrada (EV/EBITDA)" value={entryMultiple} min={3} max={12} step={0.5} unit="x" onChange={setEntry} />
          <Slider label="Palanca Deuda (% del EV)"        value={leverage}      min={20} max={80} step={5}   unit="%" onChange={setLev} />
          <Slider label="Tasa de Interés Deuda"           value={interestRate}  min={4}  max={15} step={0.25} unit="%" onChange={setInt} />
          <Slider label="Crecimiento EBITDA Anual"        value={ebitdaGrowth}  min={0}  max={20} step={0.5}  unit="%" onChange={setGrowth} />
          <Slider label="Múltiplo de Salida (EV/EBITDA)"  value={exitMultiple}  min={3}  max={14} step={0.5}  unit="x" onChange={setExit} />
          <Slider label="Período de Tenencia"             value={holdYears}     min={3}  max={7}  step={1}    unit=" años" onChange={setHold} />

          <div className="p-3 bg-navy-900 rounded-lg border border-navy-700 space-y-1">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">EBITDA Base ({latestYear})</div>
            {[
              { label: 'EBITDA', value: formatCurrency(ebitda) },
              { label: 'D&A implícita', value: formatCurrency(da) },
              { label: 'Tasa IR efectiva', value: `${(taxRate*100).toFixed(1)}%` },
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
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Returns del Fondo</div>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-4 rounded-lg bg-navy-800 border border-navy-700 text-center">
                <div className="text-gray-400 text-[10px] mb-1">IRR</div>
                <div className="font-bold text-3xl" style={{ color: irrColor }}>{irr.toFixed(1)}%</div>
                <div className="text-gray-500 text-[10px] mt-1">{irr > 25 ? 'Excelente' : irr > 15 ? 'Bueno' : 'Bajo'}</div>
              </div>
              <div className="p-4 rounded-lg bg-navy-800 border border-navy-700 text-center">
                <div className="text-gray-400 text-[10px] mb-1">MOIC</div>
                <div className="font-bold text-3xl" style={{ color: moicColor }}>{moic.toFixed(2)}x</div>
                <div className="text-gray-500 text-[10px] mt-1">{moic > 3 ? 'Excelente (>3x)' : moic > 2 ? 'Objetivo (2-3x)' : 'Por debajo'}</div>
              </div>
            </div>
            <div className="space-y-1">
              {[
                { label: 'Enterprise Value entrada',    value: formatCurrency(entryEV) },
                { label: 'Deuda entrada',               value: formatCurrency(entryDebt) },
                { label: 'Equity entrada',              value: formatCurrency(entryEquity) },
                { label: 'EBITDA salida',               value: formatCurrency(exitEBITDA) },
                { label: 'Enterprise Value salida',     value: formatCurrency(exitEV) },
                { label: 'Deuda residual (salida)',     value: formatCurrency(debtBalance) },
                { label: 'Equity salida',               value: formatCurrency(exitEquity) },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between border-b border-navy-800 pb-1">
                  <span className="text-gray-400 text-xs">{label}</span>
                  <span className="text-white text-xs font-mono font-semibold">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Debt paydown schedule */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Plan de Amortización de Deuda</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gray-400 py-2">Año</th>
                <th className="text-right text-gray-400 py-2">EBITDA</th>
                <th className="text-right text-gray-400 py-2">Intereses</th>
                <th className="text-right text-gray-400 py-2">Utilidad Neta</th>
                <th className="text-right text-gray-400 py-2">FCF</th>
                <th className="text-right text-gray-400 py-2">Amort. Deuda</th>
                <th className="text-right text-gold-400 py-2">Saldo Deuda</th>
              </tr>
            </thead>
            <tbody>
              {schedule.map(row => (
                <tr key={row.year} className="border-b border-navy-800">
                  <td className="text-gray-300 py-1.5">{row.year}</td>
                  <td className="text-right text-gray-200 font-mono py-1.5">{formatCurrency(row.ebitda)}</td>
                  <td className="text-right text-red-400 font-mono py-1.5">{formatCurrency(row.interest)}</td>
                  <td className={`text-right font-mono py-1.5 ${row.ni >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatCurrency(row.ni)}</td>
                  <td className="text-right text-gray-200 font-mono py-1.5">{formatCurrency(row.fcf)}</td>
                  <td className="text-right text-emerald-400 font-mono py-1.5">{formatCurrency(row.debtRepay)}</td>
                  <td className="text-right text-gold-400 font-mono font-semibold py-1.5">{formatCurrency(row.debtBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-gray-600 text-[10px] mt-2">
          IRR calculado asumiendo equity desembolsado en Year 0 y recuperado en Year {holdYears} (equity + gain). FCF = Utilidad Neta + D&A. Amortización = min(FCF, Saldo Deuda).
        </p>
      </div>
    </div>
  )
}
