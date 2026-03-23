import { useState, useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency } from '../../utils/format'
import { Loader2, Play } from 'lucide-react'

function normalRandom(mean, std) {
  // Box-Muller transform
  let u, v
  do { u = Math.random() } while (u === 0)
  do { v = Math.random() } while (v === 0)
  return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

function buildHistogram(values, bins = 20) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const width = (max - min) / bins
  const hist = Array.from({ length: bins }, (_, i) => ({
    x: min + i * width + width / 2,
    count: 0,
  }))
  values.forEach(v => {
    const idx = Math.min(Math.floor((v - min) / width), bins - 1)
    hist[idx].count++
  })
  return hist
}

export default function MonteCarloModel() {
  const { financials, loadingFinancials } = useModel()
  const [simCount]   = useState(1000)
  const [seed, setSeed] = useState(0)

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS, allYears, allIS } = getLatestData(financials)
  const n = v => Number(v || 0)

  // Compute historical stats from multi-year data
  const validYears = allYears.filter(y => n(allIS[String(y)]?.ventas_netas) > 0).sort()

  const growthRates = validYears.slice(1).map((y, i) => {
    const prev = n(allIS[String(validYears[i])]?.ventas_netas)
    const curr = n(allIS[String(y)]?.ventas_netas)
    return prev > 0 ? (curr - prev) / prev : 0
  })

  const margins = validYears.map(y => {
    const v = n(allIS[String(y)]?.ventas_netas)
    const e = n(allIS[String(y)]?.ebitda)
    return v > 0 ? e / v : 0
  })

  const meanG  = growthRates.length ? growthRates.reduce((a,b) => a+b, 0) / growthRates.length : 0.08
  const stdG   = growthRates.length > 1 ? Math.sqrt(growthRates.map(g => (g-meanG)*(g-meanG)).reduce((a,b)=>a+b,0) / (growthRates.length-1)) : 0.1
  const meanM  = margins.length ? margins.reduce((a,b) => a+b, 0) / margins.length : 0.15
  const stdM   = margins.length > 1 ? Math.sqrt(margins.map(m => (m-meanM)*(m-meanM)).reduce((a,b)=>a+b,0) / (margins.length-1)) : 0.05

  const baseVentas = n(IS.ventas_netas)
  const baseEBITDA = n(IS.ebitda)

  // Run simulation
  const simResults = useMemo(() => {
    if (!baseVentas) return []
    return Array.from({ length: simCount }, () => {
      const g = normalRandom(meanG, Math.max(stdG, 0.03))
      const m = normalRandom(meanM, Math.max(stdM, 0.02))
      const ventas = baseVentas * (1 + g)
      const ebitda = ventas * Math.max(m, -0.5)
      return { ventas, ebitda, g, m }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, baseVentas, meanG, stdG, meanM, stdM, simCount])

  if (!baseVentas) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos de ventas base.</div>

  const ebitdaValues = simResults.map(r => r.ebitda).sort((a,b) => a-b)
  const p10  = ebitdaValues[Math.floor(simCount * 0.10)]
  const p50  = ebitdaValues[Math.floor(simCount * 0.50)]
  const p90  = ebitdaValues[Math.floor(simCount * 0.90)]
  const mean = ebitdaValues.reduce((a,b) => a+b, 0) / simCount
  const probNeg = simResults.filter(r => r.ebitda < 0).length / simCount * 100
  const histogram = buildHistogram(ebitdaValues, 25)

  return (
    <div className="space-y-4">
      {/* Stats header */}
      <div className="gs-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Monte Carlo — {simCount.toLocaleString()} simulaciones · EBITDA proyectado</div>
            <div className="text-gray-400 text-xs mt-0.5">
              Crec. ventas: μ={formatCurrency(meanG*100, 1)}% σ={Math.abs(stdG*100).toFixed(1)}% · Margen EBITDA: μ={(meanM*100).toFixed(1)}% σ={(stdM*100).toFixed(1)}%
            </div>
          </div>
          <button onClick={() => setSeed(s => s+1)} className="gs-btn-secondary flex items-center gap-2 text-xs">
            <Play size={12} /> Re-simular
          </button>
        </div>
        <div className="grid grid-cols-5 gap-3">
          {[
            { label: 'P10 (Pesimista)', value: formatCurrency(p10), color: '#ef4444' },
            { label: 'P50 (Mediana)', value: formatCurrency(p50), color: '#C9A84C' },
            { label: 'Media', value: formatCurrency(mean), color: '#3a6094' },
            { label: 'P90 (Optimista)', value: formatCurrency(p90), color: '#10b981' },
            { label: 'P(EBITDA < 0)', value: `${probNeg.toFixed(1)}%`, color: probNeg > 10 ? '#ef4444' : '#10b981' },
          ].map(({ label, value, color }) => (
            <div key={label} className="text-center p-3 bg-navy-800 border border-navy-700 rounded-lg">
              <div className="text-gray-400 text-[10px] mb-1">{label}</div>
              <div className="font-bold text-sm font-mono" style={{ color }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Histogram */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Distribución EBITDA — {latestYear + 1}</div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={histogram} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
            <XAxis
              dataKey="x"
              tick={{ fill: '#9ca3af', fontSize: 10 }}
              tickFormatter={v => `${(v/1000000).toFixed(1)}M`}
            />
            <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} />
            <Tooltip
              contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }}
              formatter={(v, n) => [v, 'Frecuencia']}
              labelFormatter={v => `EBITDA ≈ ${formatCurrency(v)}`}
            />
            <ReferenceLine x={p10}   stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'P10', fill: '#ef4444', fontSize: 9 }} />
            <ReferenceLine x={p50}   stroke="#C9A84C" strokeDasharray="3 3" label={{ value: 'P50', fill: '#C9A84C', fontSize: 9 }} />
            <ReferenceLine x={p90}   stroke="#10b981" strokeDasharray="3 3" label={{ value: 'P90', fill: '#10b981', fontSize: 9 }} />
            <ReferenceLine x={baseEBITDA} stroke="#6366f1" strokeWidth={2} label={{ value: 'Base', fill: '#6366f1', fontSize: 9 }} />
            <Bar dataKey="count" fill="#3a6094" radius={[2,2,0,0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="flex flex-wrap gap-3 justify-center mt-2 text-[10px] text-gray-400">
          <span><span className="text-red-400">P10</span> = Escenario pesimista (10% de probabilidad de ser peor)</span>
          <span><span className="text-gold-400">P50</span> = Escenario mediano</span>
          <span><span className="text-emerald-400">P90</span> = Escenario optimista</span>
          <span><span className="text-indigo-400">Base</span> = EBITDA histórico {latestYear}</span>
        </div>
      </div>

      {/* Historical stats table */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Parámetros Históricos Observados</div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-gray-400 text-xs mb-2">Tasas de crecimiento de ventas YoY</div>
            <table className="w-full text-xs">
              <tbody>
                {validYears.slice(1).map((y, i) => {
                  const g = growthRates[i]
                  return (
                    <tr key={y} className="border-b border-navy-800">
                      <td className="text-gray-400 py-1">{validYears[i]} → {y}</td>
                      <td className={`text-right font-mono py-1 ${g >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {g >= 0 ? '+' : ''}{(g*100).toFixed(1)}%
                      </td>
                    </tr>
                  )
                })}
                <tr className="border-t border-navy-600">
                  <td className="text-white font-semibold py-1">Media / σ</td>
                  <td className="text-right font-mono text-gold-400 py-1">{(meanG*100).toFixed(1)}% / {(stdG*100).toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div>
            <div className="text-gray-400 text-xs mb-2">Márgenes EBITDA históricos</div>
            <table className="w-full text-xs">
              <tbody>
                {validYears.map((y, i) => (
                  <tr key={y} className="border-b border-navy-800">
                    <td className="text-gray-400 py-1">{y}</td>
                    <td className={`text-right font-mono py-1 ${margins[i] >= 0.1 ? 'text-emerald-400' : margins[i] >= 0 ? 'text-amber-400' : 'text-red-400'}`}>
                      {(margins[i]*100).toFixed(1)}%
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-navy-600">
                  <td className="text-white font-semibold py-1">Media / σ</td>
                  <td className="text-right font-mono text-gold-400 py-1">{(meanM*100).toFixed(1)}% / {(stdM*100).toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
