import { useState } from 'react'
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from 'recharts'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency, formatPct } from '../../utils/format'
import { Loader2 } from 'lucide-react'

export default function MarkowitzModel() {
  const { financials, loadingFinancials } = useModel()
  const [mixServices, setMix] = useState(20) // % of revenue from services

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, allYears, allIS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const validYears = allYears.filter(y => n(allIS[String(y)]?.ventas_netas) > 0).sort()

  // Historical EBITDA margins for "productos" line
  const productMargins = validYears.map(y => {
    const v = n(allIS[String(y)]?.ventas_netas)
    const e = n(allIS[String(y)]?.ebitda)
    return v > 0 ? e / v : 0
  })

  // Services margins assumed higher but more volatile (input-based)
  const serviceMargin  = 0.45 // 45% EBITDA margin typical for services
  const serviceVol     = 0.15  // higher volatility (new business)

  const mean = arr => arr.reduce((a, b) => a+b, 0) / arr.length
  const std  = arr => {
    const m = mean(arr)
    return Math.sqrt(arr.reduce((a, b) => a + (b-m)*(b-m), 0) / Math.max(arr.length-1, 1))
  }

  const muP    = mean(productMargins)     // Expected return productos
  const sigmaP = std(productMargins)      // Std productos
  const muS    = serviceMargin            // Expected return servicios
  const sigmaS = serviceVol               // Std servicios
  const corr   = -0.1                     // Low correlation (diversification benefit)
  const covPS  = corr * sigmaP * sigmaS

  // Portfolio stats at different mixes
  const portfolioPoints = Array.from({ length: 21 }, (_, i) => {
    const ws = i / 20  // weight services
    const wp = 1 - ws
    const rp = wp * muP + ws * muS
    const sp = Math.sqrt(wp*wp * sigmaP*sigmaP + ws*ws * sigmaS*sigmaS + 2*wp*ws*covPS)
    return { ws: ws * 100, wp: wp * 100, ret: rp * 100, risk: sp * 100, sharpe: rp / Math.max(sp, 0.001) }
  })

  const current = portfolioPoints[0]  // 100% products
  const selected = portfolioPoints[Math.round(mixServices / 5)]  // at selected mix
  const optimal = portfolioPoints.reduce((best, p) => p.sharpe > best.sharpe ? p : best, portfolioPoints[0])

  // Standalone assets
  const assetP = { name: '100% Productos', ret: muP * 100, risk: sigmaP * 100 }
  const assetS = { name: '100% Servicios', ret: muS * 100, risk: sigmaS * 100 }

  const baseVentas = n(IS.ventas_netas)
  const baseEBITDA = n(IS.ebitda)

  // Impact on actual EBITDA
  const projVentasServ = baseVentas * mixServices / 100
  const projVentasProd = baseVentas * (1 - mixServices / 100)
  const projEBITDAProd = projVentasProd * muP
  const projEBITDAServ = projVentasServ * serviceMargin
  const projEBITDA     = projEBITDAProd + projEBITDAServ

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Mix selector + portfolio stats */}
        <div className="gs-card p-5 space-y-4">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Diversificación de Ingresos — Markowitz MPT</div>
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-white text-xs">Mix Servicios (% ingresos)</span>
              <span className="text-gold-400 font-bold text-sm">{mixServices}%</span>
            </div>
            <input type="range" min={0} max={100} step={5} value={mixServices}
              onChange={e => setMix(parseInt(e.target.value))}
              className="w-full h-1.5 bg-navy-700 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gold-500 [&::-webkit-slider-thumb]:cursor-pointer"
              style={{ background: `linear-gradient(to right, #C9A84C ${mixServices}%, #1E3A5F ${mixServices}%)` }}
            />
            <div className="flex justify-between text-[10px] text-gray-600"><span>100% Productos</span><span>100% Servicios</span></div>
          </div>

          <div className="p-3 bg-navy-900 rounded-lg border border-navy-700 space-y-1">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">Supuestos de los activos</div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Activo', prodVal: 'Productos', servVal: 'Servicios' },
                { label: 'Retorno (μ)', prodVal: `${(muP*100).toFixed(1)}%`, servVal: `${(muS*100).toFixed(1)}%` },
                { label: 'Riesgo (σ)', prodVal: `${(sigmaP*100).toFixed(1)}%`, servVal: `${(sigmaS*100).toFixed(1)}%` },
                { label: 'Correlación', prodVal: '', servVal: `${corr}` },
              ].slice(1).map(({ label, prodVal, servVal }) => (
                <div key={label} className="col-span-3 flex justify-between">
                  <span className="text-gray-500 text-[10px]">{label}</span>
                  <span className="text-gray-300 text-[10px] font-mono">{prodVal} / {servVal}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {[
              { label: 'Mix seleccionado', data: selected, color: '#C9A84C' },
              { label: 'Portafolio actual (solo productos)', data: current, color: '#3a6094' },
              { label: 'Mix óptimo (máx Sharpe)', data: optimal, color: '#10b981' },
            ].map(({ label, data, color }) => (
              <div key={label} className="p-3 rounded-lg border" style={{ background: `${color}10`, borderColor: `${color}30` }}>
                <div className="text-[10px] font-semibold mb-1" style={{ color }}>{label} ({data.ws.toFixed(0)}% servicios)</div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div><div className="text-gray-500 text-[10px]">Retorno</div><div className="font-mono font-semibold text-xs" style={{ color }}>{data.ret.toFixed(1)}%</div></div>
                  <div><div className="text-gray-500 text-[10px]">Riesgo</div><div className="font-mono font-semibold text-xs" style={{ color }}>{data.risk.toFixed(1)}%</div></div>
                  <div><div className="text-gray-500 text-[10px]">Sharpe</div><div className="font-mono font-semibold text-xs" style={{ color }}>{data.sharpe.toFixed(2)}</div></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Efficient frontier */}
        <div className="gs-card p-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Frontera Eficiente</div>
          <ResponsiveContainer width="100%" height={220}>
            <ScatterChart margin={{ top: 10, right: 15, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
              <XAxis dataKey="risk" name="Riesgo (σ)" tickFormatter={v => `${v.toFixed(0)}%`} tick={{ fill: '#9ca3af', fontSize: 9 }} label={{ value: 'Riesgo (σ)', fill: '#9ca3af', fontSize: 9, position: 'insideBottom', offset: -5 }} />
              <YAxis dataKey="ret"  name="Retorno (μ)" tickFormatter={v => `${v.toFixed(0)}%`} tick={{ fill: '#9ca3af', fontSize: 9 }} label={{ value: 'Retorno (μ)', fill: '#9ca3af', fontSize: 9, angle: -90, position: 'insideLeft' }} />
              <Tooltip
                contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }}
                formatter={(v, n) => [`${Number(v).toFixed(1)}%`, n === 'risk' ? 'Riesgo σ' : 'Retorno μ']}
                labelFormatter={() => ''}
              />
              <Scatter data={portfolioPoints} fill="#3a6094" r={3} />
              <ReferenceDot x={selected.risk} y={selected.ret} r={6} fill="#C9A84C" stroke="#C9A84C" />
              <ReferenceDot x={optimal.risk}  y={optimal.ret}  r={6} fill="#10b981" stroke="#10b981" />
              <ReferenceDot x={assetP.risk}   y={assetP.ret}   r={5} fill="#6366f1" stroke="#6366f1" />
              <ReferenceDot x={assetS.risk}   y={assetS.ret}   r={5} fill="#f59e0b" stroke="#f59e0b" />
            </ScatterChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-3 justify-center text-[10px] text-gray-400 mt-1">
            <span><span className="text-[#C9A84C]">●</span> Mix seleccionado</span>
            <span><span className="text-[#10b981]">●</span> Óptimo Sharpe</span>
            <span><span className="text-[#6366f1]">●</span> 100% Productos</span>
            <span><span className="text-[#f59e0b]">●</span> 100% Servicios</span>
          </div>

          {/* EBITDA impact */}
          <div className="mt-3 p-3 bg-navy-900 rounded-lg border border-navy-700">
            <div className="text-gold-400 text-[10px] font-semibold mb-2">Impacto en EBITDA ({latestYear + 1}) con mix {mixServices}% servicios</div>
            {[
              { label: 'EBITDA Productos', value: formatCurrency(projEBITDAProd), color: '#6366f1' },
              { label: 'EBITDA Servicios', value: formatCurrency(projEBITDAServ), color: '#f59e0b' },
              { label: 'EBITDA Total',     value: formatCurrency(projEBITDA),     color: '#10b981' },
              { label: 'EBITDA Actual',    value: formatCurrency(baseEBITDA),     color: '#9ca3af' },
            ].map(({ label, value, color }) => (
              <div key={label} className="flex justify-between">
                <span className="text-gray-500 text-[10px]">{label}</span>
                <span className="text-[10px] font-mono font-semibold" style={{ color }}>{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="gs-card p-4">
        <p className="text-gray-600 text-[10px]">
          Markowitz MPT aplicado a diversificación de líneas de negocio. Retornos = margen EBITDA por segmento. Riesgo = volatilidad del margen.
          La correlación negativa entre productos y servicios crea beneficio de diversificación. Márgenes de servicios son supuestos del analista.
        </p>
      </div>
    </div>
  )
}
