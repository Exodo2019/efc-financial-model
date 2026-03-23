import { useState } from 'react'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency, formatPct } from '../../utils/format'
import { Loader2 } from 'lucide-react'

// Standard normal CDF (Hart approximation)
function normCdf(x) {
  const a1 =  0.254829592, a2 = -0.284496736, a3 =  1.421413741
  const a4 = -1.453152027, a5 =  1.061405429, p  =  0.3275911
  const sign = x < 0 ? -1 : 1
  x = Math.abs(x) / Math.sqrt(2)
  const t = 1 / (1 + p * x)
  const y = 1 - (((((a5*t + a4)*t + a3)*t + a2)*t + a1)*t) * Math.exp(-x*x)
  return 0.5 * (1 + sign * y)
}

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

export default function BlackScholesModel() {
  const { financials, loadingFinancials } = useModel()
  const [sigma, setSigma] = useState(25)  // Asset volatility %
  const [T,     setT]     = useState(1)   // Debt maturity years
  const [rf,    setRf]    = useState(4.5) // Risk-free rate %

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS } = getLatestData(financials)
  const n = v => Number(v || 0)

  // Merton model: equity = call option on firm assets
  // V = firm value (≈ Total Assets), D = Total Debt (strike)
  const V  = n(BS.total_activo)          // Firm value (assets)
  const D  = n(BS.total_pasivo)          // Total debt (strike)
  const E_book = n(BS.total_patrimonio)  // Book equity

  if (!V || !D) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Datos de balance insuficientes.</div>

  const sigmaDecimal = sigma / 100
  const rDecimal     = rf    / 100

  const d1 = (Math.log(V / D) + (rDecimal + 0.5 * sigmaDecimal * sigmaDecimal) * T) / (sigmaDecimal * Math.sqrt(T))
  const d2 = d1 - sigmaDecimal * Math.sqrt(T)

  const E_merton   = V * normCdf(d1) - D * Math.exp(-rDecimal * T) * normCdf(d2)
  const D_merton   = V - E_merton
  const probDefault = normCdf(-d2)
  const distDefault = d2  // Distance to Default (DD)

  const leverage   = V > 0 ? D / V * 100 : 0
  const riskPremium = probDefault * 100

  // Greeks
  const delta = normCdf(d1)
  const gamma = Math.exp(-d1*d1 / 2) / (V * sigmaDecimal * Math.sqrt(T) * Math.sqrt(2 * Math.PI))
  const theta = -(V * Math.exp(-d1*d1/2) * sigmaDecimal) / (2 * Math.sqrt(T) * Math.sqrt(2*Math.PI))
            - rDecimal * D * Math.exp(-rDecimal * T) * normCdf(d2)
  const vega  = V * Math.sqrt(T) * Math.exp(-d1*d1/2) / Math.sqrt(2 * Math.PI)

  const colorDD = distDefault > 3 ? '#10b981' : distDefault > 1 ? '#f59e0b' : '#ef4444'
  const colorPD = probDefault < 0.05 ? '#10b981' : probDefault < 0.15 ? '#f59e0b' : '#ef4444'

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Inputs */}
        <div className="gs-card p-5 space-y-4">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Modelo Merton (Black-Scholes)</div>
          <div className="p-3 bg-navy-900 rounded-lg border border-navy-700 space-y-1">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">Inputs observados ({latestYear})</div>
            {[
              { label: 'V — Total Activos (valor firma)', value: formatCurrency(V) },
              { label: 'D — Total Pasivos (strike)', value: formatCurrency(D) },
              { label: 'Patrimonio contable', value: formatCurrency(E_book) },
              { label: 'Apalancamiento D/V', value: `${leverage.toFixed(1)}%` },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-gray-500 text-[10px]">{label}</span>
                <span className="text-gray-300 text-[10px] font-mono">{value}</span>
              </div>
            ))}
          </div>
          <Slider label="Volatilidad de Activos (σ)" value={sigma} min={5} max={80} step={1} unit="%" onChange={setSigma} />
          <Slider label="Vencimiento de Deuda (T)" value={T} min={0.25} max={5} step={0.25} unit=" años" onChange={setT} />
          <Slider label="Tasa Libre de Riesgo (Rf)" value={rf} min={1} max={10} step={0.25} unit="%" onChange={setRf} />

          <div className="p-3 bg-navy-900 rounded-lg border border-navy-700 space-y-1">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">Intermedios</div>
            {[
              { label: 'd1', value: d1.toFixed(4) },
              { label: 'd2', value: d2.toFixed(4) },
              { label: 'N(d1)', value: normCdf(d1).toFixed(4) },
              { label: 'N(d2)', value: normCdf(d2).toFixed(4) },
              { label: 'N(−d2)', value: normCdf(-d2).toFixed(4) },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-gray-500 text-[10px] font-mono">{label}</span>
                <span className="text-gray-300 text-[10px] font-mono">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="space-y-3">
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Resultados Merton</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Equity (valor opción)', value: formatCurrency(E_merton), color: '#10b981', sub: `vs ${formatCurrency(E_book)} contable` },
                { label: 'Deuda (valor mercado)', value: formatCurrency(D_merton), color: '#3a6094', sub: 'Valor de mercado deuda' },
                { label: 'Distance to Default (DD)', value: distDefault.toFixed(3), color: colorDD, sub: 'DD > 3 = bajo riesgo' },
                { label: 'Prob. Incumplimiento', value: formatPct(probDefault * 100, 2), color: colorPD, sub: 'P(default) = N(−d2)' },
              ].map(({ label, value, color, sub }) => (
                <div key={label} className="p-3 bg-navy-800 border border-navy-700 rounded-lg">
                  <div className="text-gray-400 text-[10px]">{label}</div>
                  <div className="font-bold text-sm font-mono mt-0.5" style={{ color }}>{value}</div>
                  <div className="text-gray-500 text-[10px]">{sub}</div>
                </div>
              ))}
            </div>
            <div className={`mt-3 p-3 rounded-lg text-xs ${probDefault < 0.05 ? 'bg-emerald-500/10 border border-emerald-500/20' : probDefault < 0.15 ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-red-500/10 border border-red-500/20'}`}>
              <div className="font-semibold mb-1" style={{ color: colorPD }}>
                {probDefault < 0.05 ? '✓ Riesgo de incumplimiento BAJO' : probDefault < 0.15 ? '⚠ Riesgo de incumplimiento MODERADO' : '✗ Riesgo de incumplimiento ALTO'}
              </div>
              <div className="text-gray-400">
                Probabilidad de default en {T} año{T !== 1 ? 's' : ''}: {formatPct(probDefault * 100, 2)}.
                Distance to Default: {distDefault.toFixed(2)} σ del nivel de insolvencia.
              </div>
            </div>
          </div>

          {/* Greeks */}
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Greeks del Equity (Opción Call)</div>
            <table className="w-full text-xs">
              <tbody>
                {[
                  { greek: 'Δ Delta', value: delta.toFixed(4), desc: 'Sensibilidad equity al valor de activos' },
                  { greek: 'Γ Gamma', value: (gamma * 1000).toFixed(4), desc: 'Curvatura (×1000)' },
                  { greek: 'Θ Theta', value: (theta / 365).toFixed(2), desc: 'Decaimiento diario (S/)' },
                  { greek: 'ν Vega',  value: (vega / 100).toFixed(2), desc: 'Sensibilidad a σ (+1pp)' },
                ].map(({ greek, value, desc }) => (
                  <tr key={greek} className="border-b border-navy-800">
                    <td className="text-gold-400 font-mono py-1.5 pr-3 font-semibold">{greek}</td>
                    <td className="text-white font-mono py-1.5 pr-3">{value}</td>
                    <td className="text-gray-500 py-1.5">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="gs-card p-4">
        <p className="text-gray-600 text-[10px]">
          Modelo de Merton (1974): equity = max(V−D, 0) — opción call europea sobre activos de la firma con strike = valor de la deuda.
          Supone valor de activos sigue proceso log-normal con volatilidad σ constante. La volatilidad es el parámetro clave de incertidumbre.
        </p>
      </div>
    </div>
  )
}
