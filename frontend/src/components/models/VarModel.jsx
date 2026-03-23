import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency, formatPct } from '../../utils/format'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { Loader2 } from 'lucide-react'

// Standard normal inverse CDF (approximation)
function normInv(p) {
  // Abramowitz & Stegun rational approximation
  const a = [0,-3.969683028665376e+01, 2.209460984245205e+02,-2.759285104469687e+02,
              1.383577518672690e+02,-3.066479806614716e+01, 2.506628277459239e+00]
  const b = [-5.447609879822406e+01, 1.615858368580409e+02,-1.556989798598866e+02,
              6.680131188771972e+01,-1.328068155288572e+01]
  const c = [-7.784894002430293e-03,-3.223964580411365e-01,-2.400758277161838e+00,
              -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00]
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00]
  const plo = 0.02425, phi = 1 - 0.02425
  let q, r
  if (p < plo) {
    q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)
  } else if (p <= phi) {
    q = p - 0.5; r = q*q
    return (((((a[1]*r+a[2])*r+a[3])*r+a[4])*r+a[5])*r+a[6])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1)
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p))
    return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)
  }
}

export default function VarModel() {
  const { financials, loadingFinancials } = useModel()
  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, allYears, allIS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const validYears = allYears.filter(y => n(allIS[String(y)]?.ventas_netas) > 0).sort()

  if (validYears.length < 2) return (
    <div className="gs-card p-6 text-gray-400 text-sm text-center">Se necesitan al menos 2 años de datos para calcular VaR.</div>
  )

  // Compute year-over-year % changes for ventas and ebitda
  const returns = validYears.slice(1).map((y, i) => {
    const prevV  = n(allIS[String(validYears[i])]?.ventas_netas)
    const currV  = n(allIS[String(y)]?.ventas_netas)
    const prevE  = n(allIS[String(validYears[i])]?.ebitda)
    const currE  = n(allIS[String(y)]?.ebitda)
    const prevNI = n(allIS[String(validYears[i])]?.utilidad_neta)
    const currNI = n(allIS[String(y)]?.utilidad_neta)
    return {
      from: validYears[i], to: y,
      dVentas: prevV > 0 ? (currV - prevV) / prevV : 0,
      dEBITDA: prevE > 0 ? (currE - prevE) / Math.abs(prevE) : 0,
      dNI:     prevNI !== 0 ? (currNI - prevNI) / Math.abs(prevNI) : 0,
    }
  })

  function stats(arr) {
    const m = arr.reduce((a, b) => a + b, 0) / arr.length
    const v = arr.reduce((a, b) => a + (b - m) * (b - m), 0) / Math.max(arr.length - 1, 1)
    const s = Math.sqrt(v)
    return { mean: m, std: s }
  }

  const baseVentas = n(IS.ventas_netas)
  const baseEBITDA = n(IS.ebitda)
  const baseNI     = n(IS.utilidad_neta)

  const ventasReturns  = returns.map(r => r.dVentas)
  const ebitdaReturns  = returns.map(r => r.dEBITDA)
  const niReturns      = returns.map(r => r.dNI)

  function computeVaR(base, returnsArr) {
    const { mean, std } = stats(returnsArr)
    if (!std || !base) return null
    const var95  = base * normInv(0.05) * std  // 1-tail 95%
    const var99  = base * normInv(0.01) * std
    // CVaR: expected loss beyond VaR (parametric)
    const nInv05 = normInv(0.05)
    const cvar95 = base * std * Math.exp(-nInv05*nInv05 / 2) / (Math.sqrt(2*Math.PI) * 0.05) * (-1)
    return {
      mean, std,
      var95: Math.min(var95, 0),
      var99: Math.min(var99, 0),
      cvar95: Math.min(-cvar95, 0),
    }
  }

  const varVentas = computeVaR(baseVentas, ventasReturns)
  const varEBITDA = computeVaR(baseEBITDA, ebitdaReturns)
  const varNI     = computeVaR(baseNI, niReturns)

  // Histogram of ventas returns
  const histBins = 6
  const minR = Math.min(...ventasReturns)
  const maxR = Math.max(...ventasReturns)
  const binW = (maxR - minR) / histBins || 0.1
  const histogram = Array.from({ length: histBins }, (_, i) => ({
    label: `${((minR + i * binW) * 100).toFixed(0)}%`,
    count: ventasReturns.filter(r => r >= minR + i*binW && r < minR + (i+1)*binW).length,
  }))

  return (
    <div className="space-y-4">
      {/* VaR Summary */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Value at Risk / CVaR — Basado en volatilidad histórica</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gray-400 py-2">Métrica</th>
                <th className="text-right text-gray-400 py-2">Base ({latestYear})</th>
                <th className="text-right text-gray-400 py-2">Volatilidad (σ)</th>
                <th className="text-right text-amber-400 py-2">VaR 95%</th>
                <th className="text-right text-red-400 py-2">VaR 99%</th>
                <th className="text-right text-red-500 py-2">CVaR 95%</th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: 'Ventas Netas', base: baseVentas, v: varVentas },
                { label: 'EBITDA',       base: baseEBITDA, v: varEBITDA },
                { label: 'Utilidad Neta', base: baseNI,   v: varNI },
              ].map(({ label, base, v }) => (
                <tr key={label} className="border-b border-navy-800">
                  <td className="text-gray-300 py-2">{label}</td>
                  <td className="text-right font-mono text-gray-200 py-2">{formatCurrency(base)}</td>
                  <td className="text-right font-mono text-amber-300 py-2">{v ? formatPct(v.std * 100, 1) : 'N/A'}</td>
                  <td className="text-right font-mono text-amber-400 py-2">{v && v.var95 ? formatCurrency(v.var95) : 'N/A'}</td>
                  <td className="text-right font-mono text-red-400 py-2">{v && v.var99 ? formatCurrency(v.var99) : 'N/A'}</td>
                  <td className="text-right font-mono text-red-500 py-2">{v && v.cvar95 ? formatCurrency(v.cvar95) : 'N/A'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-3">
          {[
            { label: 'VaR 95% Ventas', desc: '5% probabilidad de caída mayor a este monto en 1 año', value: varVentas?.var95, color: '#f59e0b' },
            { label: 'VaR 99% EBITDA',  desc: '1% probabilidad de pérdida mayor',                   value: varEBITDA?.var99, color: '#ef4444' },
            { label: 'CVaR 95% Ventas', desc: 'Pérdida esperada en el 5% peor escenario',            value: varVentas?.cvar95, color: '#dc2626' },
          ].map(({ label, desc, value, color }) => (
            <div key={label} className="p-3 bg-navy-800 border border-navy-700 rounded-lg">
              <div className="text-gray-400 text-[10px]">{label}</div>
              <div className="font-bold text-sm font-mono mt-1" style={{ color }}>{value ? formatCurrency(value) : 'N/A'}</div>
              <div className="text-gray-500 text-[10px] mt-1">{desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Historical returns table */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Variaciones YoY Históricas</div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gray-400 py-1">Período</th>
                <th className="text-right text-gray-400 py-1">Ventas</th>
                <th className="text-right text-gray-400 py-1">EBITDA</th>
                <th className="text-right text-gray-400 py-1">Ut. Neta</th>
              </tr>
            </thead>
            <tbody>
              {returns.map(r => (
                <tr key={r.to} className="border-b border-navy-800">
                  <td className="text-gray-300 py-1.5">{r.from}→{r.to}</td>
                  {[r.dVentas, r.dEBITDA, r.dNI].map((v, i) => (
                    <td key={i} className={`text-right font-mono py-1.5 ${v >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {v >= 0 ? '+' : ''}{formatPct(v * 100, 1)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Distribución Cambios Ventas</div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={histogram} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
              <XAxis dataKey="label" tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} />
              <Tooltip contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F' }} />
              <Bar dataKey="count" fill="#3a6094" radius={[2,2,0,0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-gray-600 text-[10px] mt-2">
            VaR paramétrico asume distribución normal. Con pocos años de datos, los resultados deben interpretarse como indicativos.
          </p>
        </div>
      </div>
    </div>
  )
}
