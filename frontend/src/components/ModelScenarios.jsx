import { useState } from 'react'
import { useModel, getLatestData } from '../contexts/ModelContext'
import { formatCurrency } from '../utils/format'

function normCDF(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x))
  const d = 0.3989422820 * Math.exp(-x * x / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.7814779 + t * (-1.8212560 + t * 1.3302744))))
  return x > 0 ? 1 - p : p
}

function Slider({ label, desc, value, min, max, step = 1, unit = '%', onChange }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-white text-sm font-medium">{label}</div>
          {desc && <div className="text-gray-500 text-xs">{desc}</div>}
        </div>
        <div className="text-gold-400 font-bold min-w-[60px] text-right">{value}{unit}</div>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4
          [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:bg-gold-500 [&::-webkit-slider-thumb]:cursor-pointer"
        style={{ background: `linear-gradient(to right,#C9A84C ${((value - min) / (max - min)) * 100}%,#1E3A5F ${((value - min) / (max - min)) * 100}%)` }}
      />
      <div className="flex justify-between text-[10px] text-gray-600">
        <span>{min}{unit}</span><span>{max}{unit}</span>
      </div>
    </div>
  )
}

function KpiCard({ label, value, sub, ok }) {
  return (
    <div className={`rounded-lg p-4 border ${ok === true ? 'bg-emerald-500/10 border-emerald-600/30' : ok === false ? 'bg-red-500/10 border-red-600/30' : 'bg-navy-800 border-navy-600'}`}>
      <div className="text-gray-400 text-xs uppercase tracking-wide mb-1">{label}</div>
      <div className={`text-xl font-bold ${ok === true ? 'text-emerald-400' : ok === false ? 'text-red-400' : 'text-gold-400'}`}>{value}</div>
      {sub && <div className="text-gray-500 text-[10px] mt-1">{sub}</div>}
    </div>
  )
}

function Shell({ title, desc, sliders, results }) {
  return (
    <div className="space-y-4">
      <div className="gs-card p-4">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-0.5">{title}</div>
        <p className="text-gray-400 text-sm">{desc}</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="gs-card p-6 space-y-5">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold border-b border-navy-700 pb-2">
            Parámetros del Escenario
          </div>
          {sliders}
        </div>
        <div className="space-y-4">{results}</div>
      </div>
    </div>
  )
}

// ── 1. DCF ────────────────────────────────────────────────────────────────────
function DCFScenario({ IS, BS, latestYear }) {
  const ebitda = Number(IS.ebitda || 0)
  const ebit   = Number(IS.utilidad_operativa || 0)
  const ventas = Number(IS.ventas_netas || 0)
  const tIR    = Number(IS.utilidad_antes_impuestos || 0) > 0 ? Number(IS.impuesto_renta || 0) / Number(IS.utilidad_antes_impuestos) : 0.295
  const deuda  = Number(BS.obligaciones_financieras_cp || 0) + Number(BS.obligaciones_financieras_lp || 0)
  const caja   = Number(BS.caja_y_equivalentes || 0)
  const pat    = Number(BS.total_patrimonio || 1)

  const [wacc, setWacc] = useState(12)
  const [growth, setGrowth] = useState(8)
  const [tg, setTg] = useState(3)
  const [years, setYears] = useState(5)
  const [capex, setCapex] = useState(3)
  const [dwc, setDwc] = useState(2)

  const da = Math.max(ebitda - ebit, 0)
  const nopat0 = ebit * (1 - tIR)
  const fcf0 = nopat0 + da - ventas * capex / 100 - ventas * dwc / 100

  const g = growth / 100, w = wacc / 100, tgr = tg / 100
  let pvFCFs = 0, fcfN = fcf0
  for (let t = 1; t <= years; t++) { fcfN = fcf0 * Math.pow(1 + g, t); pvFCFs += fcfN / Math.pow(1 + w, t) }
  const tv = w > tgr ? fcfN * (1 + tgr) / (w - tgr) : 0
  const pvTV = tv / Math.pow(1 + w, years)
  const ev = pvFCFs + pvTV
  const eq = ev - deuda + caja

  // Sensitivity table helpers
  function calcSens(w_pct, g_pct) {
    const gv = g_pct / 100, wv = w_pct / 100, tgv = tg / 100
    let pvs = 0, fn = fcf0
    for (let t = 1; t <= years; t++) { fn = fcf0 * Math.pow(1 + gv, t); pvs += fn / Math.pow(1 + wv, t) }
    const tvv = wv > tgv ? fn * (1 + tgv) / (wv - tgv) : 0
    return pvs + tvv / Math.pow(1 + wv, years) - deuda + caja
  }
  const fM = v => Math.abs(v) >= 1e9 ? `${(v/1e9).toFixed(1)}B` : Math.abs(v) >= 1e6 ? `${(v/1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${(v/1e3).toFixed(0)}K` : v.toFixed(0)
  const wRows = [wacc - 4, wacc - 2, wacc, wacc + 2, wacc + 4].filter(v => v > 0)
  const gCols = [growth - 6, growth - 3, growth, growth + 3, growth + 6]

  return (
    <Shell
      title="DCF — Flujos de Caja Descontados"
      desc={`Valoración por descuento de FCF libre con terminal value. Año base: ${latestYear}`}
      sliders={<>
        <Slider label="WACC" desc="Costo promedio ponderado de capital" value={wacc} min={6} max={25} step={0.5} onChange={setWacc} />
        <Slider label="Crecimiento de Ventas" value={growth} min={-5} max={30} step={0.5} onChange={setGrowth} />
        <Slider label="Crecimiento Terminal (perpetuidad)" value={tg} min={0} max={6} step={0.5} onChange={setTg} />
        <Slider label="Horizonte de proyección" value={years} min={3} max={10} step={1} unit=" años" onChange={setYears} />
        <Slider label="CAPEX % Ventas" value={capex} min={0} max={15} step={0.5} onChange={setCapex} />
        <Slider label="Δ Capital de Trabajo % Ventas" value={dwc} min={0} max={10} step={0.5} onChange={setDwc} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="Enterprise Value" value={formatCurrency(ev)} ok={ev > 0} />
          <KpiCard label="Equity Value" value={formatCurrency(eq)} ok={eq > 0} />
          <KpiCard label="EV / EBITDA implícito" value={ebitda > 0 ? `${(ev / ebitda).toFixed(1)}x` : '—'} ok={ev / ebitda > 4 && ev / ebitda < 20} />
          <KpiCard label="Prima vs. Patrimonio" value={pat > 0 ? `${((eq - pat) / pat * 100).toFixed(1)}%` : '—'} ok={(eq - pat) > 0} />
        </div>
        <div className="gs-card p-4 space-y-1.5 text-xs">
          <div className="text-gold-400 font-semibold uppercase tracking-wider mb-2">Descomposición del Valor</div>
          {[
            { l: 'PV Flujos explícitos', v: pvFCFs },
            { l: `PV Terminal Value (${tg}% perpetuidad)`, v: pvTV },
            { l: 'Enterprise Value', v: ev, bold: true },
            { l: '(−) Deuda Financiera Neta', v: -(deuda - caja) },
            { l: 'Equity Value', v: eq, bold: true },
          ].map(({ l, v, bold }) => (
            <div key={l} className={`flex justify-between ${bold ? 'border-t border-navy-600 pt-1 font-semibold text-white' : 'text-gray-400'}`}>
              <span>{l}</span><span className={v >= 0 ? 'text-emerald-400' : 'text-red-400'}>{formatCurrency(v)}</span>
            </div>
          ))}
        </div>
        {/* Sensitivity Table */}
        <div className="gs-card p-4 col-span-2">
          <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-3">
            Sensibilidad Equity Value — WACC × Crecimiento
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-gray-500 text-left p-1.5 font-normal">WACC ↓ / g →</th>
                  {gCols.map(gc => (
                    <th key={gc} className={`p-1.5 text-center font-semibold ${gc === growth ? 'text-gold-400' : 'text-gray-500'}`}>
                      {gc}%
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {wRows.map(wr => (
                  <tr key={wr} className="border-t border-navy-700">
                    <td className={`p-1.5 font-semibold ${wr === wacc ? 'text-gold-400' : 'text-gray-500'}`}>{wr}%</td>
                    {gCols.map(gc => {
                      const val = calcSens(wr, gc)
                      const isBase = wr === wacc && gc === growth
                      return (
                        <td key={gc} className={`p-1.5 text-center rounded transition-colors ${
                          isBase ? 'bg-gold-500/20 text-gold-400 font-bold ring-1 ring-gold-500/40' :
                          val > eq * 1.1 ? 'text-emerald-400' : val < eq * 0.9 ? 'text-red-400' : 'text-gray-300'
                        }`}>
                          {fM(val)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-gray-600 text-[10px] mt-2">Valores en la misma unidad que los estados financieros. Base resaltado en dorado.</div>
        </div>
      </>}
    />
  )
}

// ── 2. COMPS ──────────────────────────────────────────────────────────────────
function CompsScenario({ IS, BS }) {
  const ebitda  = Number(IS.ebitda || 0)
  const ventas  = Number(IS.ventas_netas || 0)
  const utilNet = Number(IS.utilidad_neta || 0)
  const deuda   = Number(BS.obligaciones_financieras_cp || 0) + Number(BS.obligaciones_financieras_lp || 0)
  const caja    = Number(BS.caja_y_equivalentes || 0)

  const [m1, setM1] = useState(8)
  const [m2, setM2] = useState(1.5)
  const [m3, setM3] = useState(15)
  const [prem, setPrem] = useState(0)

  const adj = 1 + prem / 100
  const ev1 = ebitda * m1 * adj, eq1 = ev1 - deuda + caja
  const ev2 = ventas  * m2 * adj, eq2 = ev2 - deuda + caja
  const eq3 = utilNet * m3 * adj
  const blended = (eq1 + eq2 + eq3) / 3

  return (
    <Shell
      title="COMPS — Valoración por Múltiplos de Mercado"
      desc="Ajusta los múltiplos según el sector comparable y obtén el equity value bajo cada método."
      sliders={<>
        <Slider label="EV / EBITDA" desc="Múltiplo de empresa comparable" value={m1} min={3} max={20} step={0.5} unit="x" onChange={setM1} />
        <Slider label="EV / Revenue" desc="Múltiplo sobre ventas netas" value={m2} min={0.3} max={5} step={0.1} unit="x" onChange={setM2} />
        <Slider label="P / E (Precio / Utilidad)" desc="Múltiplo sobre utilidad neta" value={m3} min={5} max={40} step={0.5} unit="x" onChange={setM3} />
        <Slider label="Prima / Descuento" desc="Ajuste sobre múltiplos base" value={prem} min={-30} max={50} step={1} onChange={setPrem} />
      </>}
      results={<>
        <div className="grid grid-cols-1 gap-3">
          <KpiCard label="Equity Value (EV/EBITDA)" value={formatCurrency(eq1)} sub={`EV: ${formatCurrency(ev1)}`} ok={eq1 > 0} />
          <KpiCard label="Equity Value (EV/Revenue)" value={formatCurrency(eq2)} sub={`EV: ${formatCurrency(ev2)}`} ok={eq2 > 0} />
          <KpiCard label="Equity Value (P/E)" value={formatCurrency(eq3)} ok={eq3 > 0} />
          <KpiCard label="Valor Blended (promedio)" value={formatCurrency(blended)} ok={blended > 0} />
        </div>
      </>}
    />
  )
}

// ── 3. LBO ────────────────────────────────────────────────────────────────────
function LBOScenario({ IS, BS }) {
  const ebitda = Number(IS.ebitda || 0)
  const fcfBase = Number(IS.utilidad_neta || 0) * 0.8

  const [entryMult, setEntryMult] = useState(7)
  const [debtPct, setDebtPct] = useState(60)
  const [exitMult, setExitMult] = useState(8)
  const [holdYrs, setHoldYrs] = useState(5)
  const [growthR, setGrowthR] = useState(8)
  const [intRate, setIntRate] = useState(8)

  const entryEV  = ebitda * entryMult
  const entryEq  = entryEV * (1 - debtPct / 100)
  let debt = entryEV * debtPct / 100
  let ebitda_t = ebitda
  for (let t = 1; t <= holdYrs; t++) {
    ebitda_t *= (1 + growthR / 100)
    const fcf_t = fcfBase * Math.pow(1 + growthR / 100, t)
    debt = Math.max(debt - Math.max(fcf_t - debt * intRate / 100, 0), 0)
  }
  const exitEV = ebitda_t * exitMult
  const exitEq = Math.max(exitEV - debt, 0)
  const moic   = entryEq > 0 ? exitEq / entryEq : 0
  const irr    = holdYrs > 0 ? (Math.pow(moic, 1 / holdYrs) - 1) * 100 : 0

  return (
    <Shell
      title="LBO — Leveraged Buyout"
      desc="Modela la estructura de deuda, proyección EBITDA y retorno al sponsor (MOIC / IRR)."
      sliders={<>
        <Slider label="Múltiplo de Entrada" desc="EV / EBITDA de compra" value={entryMult} min={3} max={15} step={0.5} unit="x" onChange={setEntryMult} />
        <Slider label="% Deuda en la Estructura" value={debtPct} min={30} max={80} step={1} onChange={setDebtPct} />
        <Slider label="Múltiplo de Salida" desc="EV / EBITDA de venta" value={exitMult} min={4} max={18} step={0.5} unit="x" onChange={setExitMult} />
        <Slider label="Años de Tenencia" value={holdYrs} min={2} max={10} step={1} unit=" años" onChange={setHoldYrs} />
        <Slider label="Crecimiento EBITDA" value={growthR} min={0} max={25} step={1} onChange={setGrowthR} />
        <Slider label="Tasa de Interés Deuda" value={intRate} min={4} max={18} step={0.5} onChange={setIntRate} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="EV de Entrada"    value={formatCurrency(entryEV)} />
          <KpiCard label="Equity Invertido" value={formatCurrency(entryEq)} />
          <KpiCard label="EV de Salida"     value={formatCurrency(exitEV)} />
          <KpiCard label="Equity de Salida" value={formatCurrency(exitEq)} ok={exitEq > entryEq} />
          <KpiCard label="MOIC" value={`${moic.toFixed(2)}x`} ok={moic >= 2} sub="Objetivo mín. 2.0x" />
          <KpiCard label="IRR Estimado"     value={`${irr.toFixed(1)}%`}    ok={irr >= 20} sub="Objetivo mín. 20%" />
        </div>
      </>}
    />
  )
}

// ── 4. Monte Carlo ────────────────────────────────────────────────────────────
function MonteCarloScenario({ IS, latestYear }) {
  const ventas = Number(IS.ventas_netas || 0)

  const [meanG, setMeanG]   = useState(8)
  const [vol, setVol]       = useState(20)
  const [hor, setHor]       = useState(3)
  const [conf, setConf]     = useState(90)

  const mu = meanG / 100, sigma = vol / 100, T = hor
  const lnMean = mu * T - (sigma * sigma * T) / 2
  const lnStd  = sigma * Math.sqrt(T)
  const z = conf === 99 ? 2.326 : conf === 95 ? 1.645 : 1.282

  const p10 = ventas * Math.exp(lnMean - 1.282 * lnStd)
  const p50 = ventas * Math.exp(lnMean)
  const p90 = ventas * Math.exp(lnMean + 1.282 * lnStd)
  const pMin = ventas * Math.exp(lnMean - z * lnStd)
  const probPos = normCDF(lnMean / lnStd) * 100

  return (
    <Shell
      title="Monte Carlo — Simulación Probabilística"
      desc={`Distribución lognormal de ventas proyectadas. Año base: ${latestYear}. Ventas base: ${formatCurrency(ventas)}`}
      sliders={<>
        <Slider label="Crecimiento Medio" desc="Tasa anual esperada" value={meanG} min={-10} max={40} step={0.5} onChange={setMeanG} />
        <Slider label="Volatilidad Anual" desc="Desviación estándar de retornos" value={vol} min={5} max={60} step={1} onChange={setVol} />
        <Slider label="Horizonte" value={hor} min={1} max={10} step={1} unit=" años" onChange={setHor} />
        <Slider label="Nivel de Confianza" value={conf} min={80} max={99} step={5} onChange={setConf} />
      </>}
      results={<>
        <div className="grid grid-cols-1 gap-3">
          <KpiCard label="Ventas P10 (pesimista)" value={formatCurrency(p10)} ok={false} />
          <KpiCard label="Ventas P50 (mediana)"   value={formatCurrency(p50)} />
          <KpiCard label="Ventas P90 (optimista)" value={formatCurrency(p90)} ok={true} />
          <KpiCard label={`Mínimo con ${conf}% confianza`} value={formatCurrency(pMin)} ok={pMin > ventas} />
          <KpiCard label="Prob. crecimiento positivo" value={`${probPos.toFixed(1)}%`} ok={probPos > 60} />
        </div>
      </>}
    />
  )
}

// ── 5. Black-Scholes / Merton ──────────────────────────────────────────────────
function BlackScholesScenario({ IS, BS, latestYear }) {
  const V0  = Number(BS.total_activo || 0)
  const D   = Number(BS.total_pasivo || 0)

  const [vol,  setVol]  = useState(35)
  const [rf,   setRf]   = useState(5)
  const [T,    setT]    = useState(1)
  const [adj,  setAdj]  = useState(0)

  const V = V0 * (1 + adj / 100)
  const sigma = vol / 100, r = rf / 100

  if (V <= 0 || D <= 0) return (
    <div className="gs-card p-8 text-center text-gray-400">Datos de balance insuficientes para el modelo de Merton.</div>
  )

  const d1 = (Math.log(V / D) + (r + sigma * sigma / 2) * T) / (sigma * Math.sqrt(T))
  const d2 = d1 - sigma * Math.sqrt(T)
  const eq  = V * normCDF(d1) - D * Math.exp(-r * T) * normCDF(d2)
  const pd  = (1 - normCDF(d2)) * 100

  return (
    <Shell
      title="Black-Scholes / Merton — Equity como Opción"
      desc={`Equity = call sobre activos (V=${formatCurrency(V0)}), Strike = deuda total (D=${formatCurrency(D)}). Año: ${latestYear}`}
      sliders={<>
        <Slider label="Volatilidad de Activos" desc="Dispersión del valor de activos" value={vol}  min={10} max={80} step={1}   onChange={setVol} />
        <Slider label="Tasa Libre de Riesgo"                                           value={rf}   min={1}  max={15} step={0.25} onChange={setRf} />
        <Slider label="Madurez de Deuda"                                               value={T}    min={0.5} max={10} step={0.5} unit=" años" onChange={setT} />
        <Slider label="Ajuste Valor Activos"   desc="+/- sobre total activos"          value={adj}  min={-30} max={50} step={1} onChange={setAdj} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="Valor Activos (V)"    value={formatCurrency(V)} />
          <KpiCard label="Deuda / Strike (D)"   value={formatCurrency(D)} />
          <KpiCard label="d1"                   value={d1.toFixed(4)} />
          <KpiCard label="d2 (Distance to Default)" value={d2.toFixed(4)} ok={d2 > 1} />
          <KpiCard label="Equity Value (opción)" value={formatCurrency(eq)} ok={eq > 0} />
          <KpiCard label="Probabilidad de Default" value={`${pd.toFixed(2)}%`} ok={pd < 10}
            sub={pd < 5 ? 'Bajo riesgo' : pd < 20 ? 'Riesgo moderado' : 'Alto riesgo'} />
        </div>
      </>}
    />
  )
}

// ── 6. CAPM / Fama-French ─────────────────────────────────────────────────────
function CAPMScenario({ IS, BS }) {
  const utilNet = Number(IS.utilidad_neta || 0)
  const pat     = Number(BS.total_patrimonio || 1)
  const roe     = pat > 0 ? utilNet / pat * 100 : 0

  const [rf,   setRf]   = useState(5)
  const [rm,   setRm]   = useState(12)
  const [beta, setBeta] = useState(1.0)
  const [smb,  setSmb]  = useState(2.0)
  const [hml,  setHml]  = useState(1.5)
  const [embi, setEmbi] = useState(170) // Peru EMBI+ in bps (~170bps)

  const ke       = rf + beta * (rm - rf)
  const ke_ff    = ke + smb + hml
  const ke_peru  = (rf + embi / 100) + beta * (rm - rf)  // CAPM + Peru country risk
  const erp      = rm - rf
  const alphaC   = roe - ke
  const alphaF   = roe - ke_ff
  const alphaPe  = roe - ke_peru

  return (
    <Shell
      title="CAPM / Fama-French — Costo del Equity"
      desc={`ROE actual: ${roe.toFixed(1)}%. Si ROE > Ke la empresa crea valor para el accionista.`}
      sliders={<>
        <Slider label="Tasa Libre de Riesgo (Rf)" desc="Bonos soberanos 10Y" value={rf}   min={1}   max={12}  step={0.25} onChange={setRf} />
        <Slider label="Retorno de Mercado (Rm)"   desc="Rendimiento esperado"  value={rm}   min={6}   max={25}  step={0.25} onChange={setRm} />
        <Slider label="Beta (β)"                  desc="Riesgo sistémico"      value={beta} min={0.3} max={2.5} step={0.1}  unit=""    onChange={setBeta} />
        <Slider label="Prima de Tamaño (SMB)"     desc="Fama-French factor"    value={smb}  min={0}   max={5}   step={0.25} onChange={setSmb} />
        <Slider label="Prima de Valor (HML)"      desc="Fama-French factor"    value={hml}  min={0}   max={5}   step={0.25} onChange={setHml} />
        <Slider label="Peru EMBI+ (riesgo país)" desc="Prima soberana Perú en bps" value={embi} min={0} max={500} step={5} unit="bps" onChange={setEmbi} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="Prima de Riesgo (ERP)"   value={`${erp.toFixed(2)}%`} />
          <KpiCard label="Ke CAPM (EE.UU.)"        value={`${ke.toFixed(2)}%`} />
          <KpiCard label="Ke Fama-French"           value={`${ke_ff.toFixed(2)}%`} />
          <KpiCard label="Ke Perú (+ EMBI)"         value={`${ke_peru.toFixed(2)}%`}
            sub={`EMBI: ${embi}bps = +${(embi/100).toFixed(2)}%`} />
          <KpiCard label="ROE Actual"               value={`${roe.toFixed(2)}%`} ok={roe > ke_peru} />
          <KpiCard label="Alpha vs CAPM"            value={`${alphaC > 0 ? '+' : ''}${alphaC.toFixed(2)}%`} ok={alphaC > 0} sub="ROE − Ke CAPM" />
          <KpiCard label="Alpha vs Fama-French"     value={`${alphaF > 0 ? '+' : ''}${alphaF.toFixed(2)}%`} ok={alphaF > 0} sub="ROE − Ke FF3" />
          <KpiCard label="Alpha vs Ke Perú"         value={`${alphaPe > 0 ? '+' : ''}${alphaPe.toFixed(2)}%`} ok={alphaPe > 0} sub="ROE − Ke Perú" />
        </div>
        <div className="gs-card p-4 text-xs space-y-2">
          <div className="text-gold-400 font-semibold uppercase tracking-wider mb-1">Fórmula CAPM + Riesgo País</div>
          <div className="text-gray-400">
            Ke<sub>Perú</sub> = (Rf<sub>US</sub> + EMBI) + β × (Rm − Rf)
          </div>
          <div className="text-gray-300 font-mono text-[11px] bg-navy-800 rounded px-3 py-2">
            = ({rf}% + {(embi/100).toFixed(2)}%) + {beta} × ({rm}% − {rf}%) = <span className="text-gold-400 font-bold">{ke_peru.toFixed(2)}%</span>
          </div>
          <div className="text-gray-500 text-[10px]">
            El EMBI+ (Emerging Markets Bond Index) captura el riesgo soberano adicional de invertir en Perú vs. EE.UU. Valor histórico ~170bps.
          </div>
        </div>
      </>}
    />
  )
}

// ── 7. GS PWM — P&L Waterfall ─────────────────────────────────────────────────
function GSPWMScenario({ IS, BS, latestYear }) {
  const bV  = Number(IS.ventas_netas || 0)
  const bC  = Number(IS.costo_ventas || 0)
  const bG  = Number(IS.gastos_administrativos || 0) + Number(IS.gastos_ventas || 0)
  const bEB = Number(IS.ebitda || 0)
  const bEI = Number(IS.utilidad_operativa || 0)
  const bGF = Number(IS.gastos_financieros || 0)
  const bET = Number(IS.utilidad_antes_impuestos || 0)
  const bIR = Number(IS.impuesto_renta || 0)
  const bUN = Number(IS.utilidad_neta || 0)
  const bD  = Number(BS.obligaciones_financieras_cp || 0) + Number(BS.obligaciones_financieras_lp || 0)
  const bP  = Number(BS.total_patrimonio || 1)
  const bDA = Math.max(bEB - bEI, 0)
  const tIR = bET > 0 ? bIR / bET : 0.295
  const tIn = bD  > 0 ? bGF / bD  : 0.08

  const [cv, setCv] = useState(10)
  const [rc, setRc] = useState(5)
  const [cp, setCp] = useState(3)
  const [dm, setDm] = useState(1.5)

  const g   = 1 + cv / 100
  const pV  = bV * g
  const pC  = bC * (1 - rc / 100) * g
  const pUB = pV - pC
  const pG  = bG * g * 0.98
  const pEB = pUB - pG
  const pCX = pV * cp / 100
  const pDA = bDA + pCX / 10
  const pEI = pEB - pDA
  const pD  = Math.min(bD + pCX * 0.6, bP * dm)
  const pGF = pD * tIn
  const pET = pEI - pGF
  const pIR = pET > 0 ? pET * tIR : 0
  const pUN = pET - pIR

  return (
    <Shell
      title="GS Private Wealth — Escenario P&L"
      desc={`Proyección del estado de resultados con parámetros ajustables. Año base: ${latestYear}`}
      sliders={<>
        <Slider label="Crecimiento de Ventas"        value={cv} min={-20} max={50} step={1}   onChange={setCv} />
        <Slider label="Reducción de Costos"          value={rc} min={0}   max={30} step={0.5} onChange={setRc} />
        <Slider label="CAPEX % Ventas"               value={cp} min={0}   max={20} step={0.5} onChange={setCp} />
        <Slider label="Ratio Deuda / Patrimonio Máx" value={dm} min={0.1} max={5}  step={0.1} unit="x" onChange={setDm} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="Ventas"       value={formatCurrency(pV)}  ok={pV > bV}  sub={`Base: ${formatCurrency(bV)}`} />
          <KpiCard label="EBITDA"       value={formatCurrency(pEB)} ok={pEB > bEB} sub={`Base: ${formatCurrency(bEB)}`} />
          <KpiCard label="Utilidad Neta" value={formatCurrency(pUN)} ok={pUN > bUN} sub={`Base: ${formatCurrency(bUN)}`} />
          <KpiCard label="ROE Proyectado" value={`${(pUN / bP * 100).toFixed(1)}%`} ok={pUN / bP > bUN / bP} />
        </div>
        <div className="gs-card p-4 space-y-1 text-xs">
          {[
            { l: 'Ventas Netas',         v: pV,  bold: false },
            { l: '(−) Costo de Ventas',  v: -pC },
            { l: 'Utilidad Bruta',       v: pUB, bold: true },
            { l: '(−) Gastos Operativos',v: -pG },
            { l: 'EBITDA',               v: pEB, bold: true },
            { l: '(−) D&A',              v: -pDA },
            { l: 'EBIT',                 v: pEI, bold: true },
            { l: '(−) Gastos Financieros',v:-pGF },
            { l: 'EBT',                  v: pET, bold: true },
            { l: '(−) Impuesto Renta',   v: -pIR },
            { l: 'Utilidad Neta',        v: pUN, bold: true },
          ].map(({ l, v, bold }) => (
            <div key={l} className={`flex justify-between ${bold ? 'border-t border-navy-600 pt-1 font-semibold text-white' : 'text-gray-400'}`}>
              <span>{l}</span><span className={v >= 0 ? 'text-emerald-400' : 'text-red-400'}>{formatCurrency(Math.abs(v))}</span>
            </div>
          ))}
        </div>
      </>}
    />
  )
}

// ── 8. DuPont ─────────────────────────────────────────────────────────────────
function DupontScenario({ IS, BS }) {
  const ventas  = Number(IS.ventas_netas || 0)
  const utilNet = Number(IS.utilidad_neta || 0)
  const ebt     = Number(IS.utilidad_antes_impuestos || 0)
  const ebit    = Number(IS.utilidad_operativa || 0)
  const activos = Number(BS.total_activo || 0)
  const pat     = Number(BS.total_patrimonio || 1)

  const tax  = ebt  > 0 ? utilNet / ebt  : 0.705
  const int  = ebit > 0 ? ebt     / ebit : 1
  const bNM  = ventas  > 0 ? ebit   / ventas  : 0
  const bAT  = activos > 0 ? ventas / activos : 0
  const bLev = pat     > 0 ? activos / pat    : 1

  const [mAdj, setMAdj] = useState(0)
  const [aAdj, setAAdj] = useState(0)
  const [lAdj, setLAdj] = useState(0)

  const pNM  = bNM  * (1 + mAdj / 100)
  const pAT  = bAT  * (1 + aAdj / 100)
  const pLev = bLev * (1 + lAdj / 100)

  const baseROE = tax * int * bNM * bAT * bLev * 100
  const projROE = tax * int * pNM * pAT * pLev * 100

  return (
    <Shell
      title="DuPont — Descomposición ROE 5 Factores"
      desc="¿Qué palanca tiene mayor impacto en el ROE? Ajusta cada factor para ver la sensibilidad."
      sliders={<>
        <Slider label="Ajuste Margen Operativo"      desc={`Base: ${(bNM * 100).toFixed(1)}%`}  value={mAdj} min={-50} max={100} step={1} onChange={setMAdj} />
        <Slider label="Ajuste Rotación de Activos"   desc={`Base: ${bAT.toFixed(2)}x`}           value={aAdj} min={-50} max={100} step={1} onChange={setAAdj} />
        <Slider label="Ajuste Multiplicador Patrimonio" desc={`Base: ${bLev.toFixed(2)}x`}       value={lAdj} min={-50} max={100} step={1} onChange={setLAdj} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="Tax Burden (UN/EBT)"   value={`${(tax * 100).toFixed(1)}%`} />
          <KpiCard label="Interest Burden"       value={`${(int * 100).toFixed(1)}%`} />
          <KpiCard label="Margen Operativo (proj)" value={`${(pNM * 100).toFixed(1)}%`} ok={pNM > bNM} />
          <KpiCard label="Rotación Activos (proj)" value={`${pAT.toFixed(2)}x`}        ok={pAT > bAT} />
          <KpiCard label="ROE Base"              value={`${baseROE.toFixed(1)}%`} />
          <KpiCard label="ROE Proyectado"        value={`${projROE.toFixed(1)}%`} ok={projROE > baseROE}
            sub={`Δ ${projROE - baseROE > 0 ? '+' : ''}${(projROE - baseROE).toFixed(1)}pp`} />
        </div>
      </>}
    />
  )
}

// ── 9. EVA ────────────────────────────────────────────────────────────────────
function EVAScenario({ IS, BS }) {
  const ebit    = Number(IS.utilidad_operativa || 0)
  const activos = Number(BS.total_activo || 0)
  const pc      = Number(BS.total_pasivo_corriente || 0)
  const ebt     = Number(IS.utilidad_antes_impuestos || 0)
  const ir      = Number(IS.impuesto_renta || 0)
  const tax     = ebt > 0 ? ir / ebt : 0.295

  const [wacc, setWacc]   = useState(12)
  const [rAdj, setRAdj]   = useState(0)
  const [icG,  setIcG]    = useState(5)

  const ic      = activos - pc * 0.5
  const nopat   = ebit * (1 - tax)
  const baseROIC = ic > 0 ? nopat / ic * 100 : 0
  const projROIC = baseROIC + rAdj
  const projIC   = ic * (1 + icG / 100)
  const eva      = (projROIC / 100 - wacc / 100) * projIC
  const spread   = projROIC - wacc

  return (
    <Shell
      title="EVA — Economic Value Added"
      desc={`El EVA mide si la empresa crea o destruye valor. ROIC base: ${baseROIC.toFixed(1)}% vs WACC ajustable.`}
      sliders={<>
        <Slider label="WACC" desc="Costo promedio ponderado de capital" value={wacc} min={6}   max={25} step={0.5} onChange={setWacc} />
        <Slider label="Mejora ROIC"                desc={`Base: ${baseROIC.toFixed(1)}%`} value={rAdj} min={-10} max={20} step={0.5} onChange={setRAdj} />
        <Slider label="Crecimiento Capital Invertido"                                     value={icG}  min={-10} max={30} step={1}   onChange={setIcG} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="Capital Invertido"   value={formatCurrency(projIC)} />
          <KpiCard label="NOPAT Proyectado"    value={formatCurrency(projROIC / 100 * projIC)} ok={projROIC > wacc} />
          <KpiCard label="ROIC Proyectado"     value={`${projROIC.toFixed(1)}%`} ok={projROIC > wacc} />
          <KpiCard label="WACC"                value={`${wacc.toFixed(1)}%`} />
          <KpiCard label="Spread (ROIC − WACC)" value={`${spread > 0 ? '+' : ''}${spread.toFixed(1)}%`} ok={spread > 0}
            sub={spread > 0 ? 'Crea valor' : 'Destruye valor'} />
          <KpiCard label="EVA" value={formatCurrency(eva)} ok={eva > 0}
            sub={eva > 0 ? '✓ Crea valor' : '✗ Destruye valor'} />
        </div>
      </>}
    />
  )
}

// ── 10. Altman ────────────────────────────────────────────────────────────────
function AltmanScenario({ IS, BS }) {
  const ventas  = Number(IS.ventas_netas || 0)
  const ebit    = Number(IS.utilidad_operativa || 0)
  const activos = Number(BS.total_activo || 0)
  const pasivos = Number(BS.total_pasivo || 0)
  const pat     = Number(BS.total_patrimonio || 0)
  const ac      = Number(BS.total_activo_corriente || 0)
  const pc      = Number(BS.total_pasivo_corriente || 0)
  const capSoc  = Number(BS.capital_social || 0)

  const bX1 = activos > 0 ? (ac - pc) / activos : 0
  const bX2 = activos > 0 ? (pat - capSoc) / activos : 0
  const bX3 = activos > 0 ? ebit / activos : 0
  const bX4 = pasivos > 0 ? pat / pasivos  : 0
  const bX5 = activos > 0 ? ventas / activos : 0

  const [aX1, setAX1] = useState(0)
  const [aX3, setAX3] = useState(0)
  const [aX4, setAX4] = useState(0)
  const [aX5, setAX5] = useState(0)

  const x1 = bX1 + aX1 / 100
  const x2 = bX2
  const x3 = bX3 + aX3 / 100
  const x4 = bX4 + aX4 / 10
  const x5 = bX5 + aX5 / 10
  const z  = 0.717 * x1 + 0.847 * x2 + 3.107 * x3 + 0.420 * x4 + 0.998 * x5
  const zone = z > 2.9 ? { label: 'ZONA SEGURA', color: 'text-emerald-400' }
             : z > 1.23 ? { label: 'ZONA GRIS',   color: 'text-yellow-400' }
             :             { label: 'ZONA PELIGRO', color: 'text-red-400'   }

  return (
    <Shell
      title="Altman Z-Score — Sensibilidad de Riesgo de Quiebra"
      desc="Ajusta los factores para analizar en qué zona cae la empresa bajo distintos escenarios."
      sliders={<>
        <Slider label="Δ Capital de Trabajo / Activos (X1)" desc={`Base X1: ${bX1.toFixed(3)}`} value={aX1} min={-20} max={20} step={0.5} onChange={setAX1} />
        <Slider label="Δ EBIT / Activos (X3)"               desc={`Base X3: ${bX3.toFixed(3)}`} value={aX3} min={-10} max={15} step={0.5} onChange={setAX3} />
        <Slider label="Δ Patrimonio / Pasivos (X4)"         desc={`Base X4: ${bX4.toFixed(3)}`} value={aX4} min={-2}  max={5}  step={0.1} unit="" onChange={setAX4} />
        <Slider label="Δ Ventas / Activos (X5)"             desc={`Base X5: ${bX5.toFixed(3)}`} value={aX5} min={-2}  max={3}  step={0.1} unit="" onChange={setAX5} />
      </>}
      results={<>
        <div className="gs-card p-5 text-center mb-3">
          <div className="text-gray-400 text-xs uppercase tracking-wider mb-2">Altman Z-Score</div>
          <div className={`text-6xl font-bold ${zone.color}`}>{z.toFixed(2)}</div>
          <div className={`text-lg font-semibold mt-2 ${zone.color}`}>{zone.label}</div>
          <div className="text-gray-500 text-xs mt-1">Safe &gt; 2.9 · Grey 1.23–2.9 · Distress &lt; 1.23</div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {[['X1 WC/Activos', x1], ['X2 Ut.Ret./Activos', x2], ['X3 EBIT/Activos', x3], ['X4 Pat/Pasivos', x4], ['X5 Ventas/Activos', x5]].map(([l, v]) => (
            <div key={l} className="bg-navy-800 border border-navy-600 rounded p-2">
              <div className="text-gray-500 text-[10px]">{l}</div>
              <div className="text-white font-semibold">{Number(v).toFixed(3)}</div>
            </div>
          ))}
        </div>
      </>}
    />
  )
}

// ── 11. BSC ───────────────────────────────────────────────────────────────────
function BSCScenario({ IS, BS }) {
  const ventas  = Number(IS.ventas_netas || 0)
  const utilNet = Number(IS.utilidad_neta || 0)
  const mn      = ventas > 0 ? utilNet / ventas * 100 : 0

  const [sf, setSf] = useState(Math.min(Math.max(Math.round(mn * 5), 30), 85))
  const [sc, setSc] = useState(70)
  const [sp, setSp] = useState(75)
  const [sl, setSl] = useState(65)

  const total = sf * 0.35 + sc * 0.25 + sp * 0.25 + sl * 0.15
  const zone  = total >= 75 ? 'EXCELENTE' : total >= 60 ? 'BUENO' : total >= 45 ? 'REGULAR' : 'CRÍTICO'
  const perspectives = [
    { name: 'Financiera',                  w: '35%', s: sf, set: setSf, c: 'text-gold-400'    },
    { name: 'Clientes',                    w: '25%', s: sc, set: setSc, c: 'text-blue-400'    },
    { name: 'Procesos Internos',           w: '25%', s: sp, set: setSp, c: 'text-purple-400'  },
    { name: 'Aprendizaje & Crecimiento',   w: '15%', s: sl, set: setSl, c: 'text-emerald-400' },
  ]

  return (
    <div className="space-y-4">
      <div className="gs-card p-4">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Balanced Scorecard — KPIs Estratégicos</div>
        <p className="text-gray-400 text-sm">Evalúa las 4 perspectivas y obtén el score BSC ponderado.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          {perspectives.map(({ name, w, s, set, c }) => (
            <div key={name} className="gs-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div><div className={`font-semibold text-sm ${c}`}>{name}</div><div className="text-gray-500 text-xs">Peso: {w}</div></div>
                <div className={`text-2xl font-bold ${c}`}>{s}</div>
              </div>
              <input type="range" min={0} max={100} value={s} onChange={e => set(parseInt(e.target.value))}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gold-500 [&::-webkit-slider-thumb]:cursor-pointer"
                style={{ background: `linear-gradient(to right,#C9A84C ${s}%,#1E3A5F ${s}%)` }}
              />
              <div className="h-1 bg-navy-700 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${s >= 75 ? 'bg-emerald-500' : s >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${s}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <div className="gs-card p-5 text-center">
            <div className="text-gray-400 text-xs uppercase tracking-wider mb-2">BSC Score Ponderado</div>
            <div className={`text-6xl font-bold ${total >= 75 ? 'text-emerald-400' : total >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>{total.toFixed(0)}</div>
            <div className={`text-lg font-semibold mt-2 ${total >= 75 ? 'text-emerald-400' : total >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>{zone}</div>
          </div>
          <div className="gs-card p-4 space-y-2">
            {perspectives.map(({ name, w, s, c }) => (
              <div key={name} className="flex items-center gap-3">
                <div className="text-gray-400 text-xs flex-1">{name} <span className="text-gray-600">({w})</span></div>
                <div className="w-20 h-1.5 bg-navy-700 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${s >= 75 ? 'bg-emerald-500' : s >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${s}%` }} />
                </div>
                <div className={`text-xs font-semibold w-8 text-right ${c}`}>{s}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── 12. Precedent Transactions ────────────────────────────────────────────────
function PrecedentScenario({ IS, BS }) {
  const ebitda = Number(IS.ebitda || 0)
  const deuda  = Number(BS.obligaciones_financieras_cp || 0) + Number(BS.obligaciones_financieras_lp || 0)
  const caja   = Number(BS.caja_y_equivalentes || 0)

  const [mMed, setMMed] = useState(9)
  const [mHigh, setMHigh] = useState(12)
  const [prem, setPrem]   = useState(25)
  const [syn,  setSyn]    = useState(3)

  const synVal     = ebitda * syn / 100 * mMed
  const ev_med     = ebitda * mMed
  const ev_high    = ebitda * mHigh
  const ev_ctrl    = ev_med  * (1 + prem / 100)
  const ev_syn     = ev_ctrl + synVal

  const eq = (ev) => ev - deuda + caja

  return (
    <Shell
      title="Precedent Transactions — Múltiplos M&A"
      desc="Valoración por transacciones comparables. Incluye prima de control y sinergias potenciales."
      sliders={<>
        <Slider label="Múltiplo Mediano"             desc="EV/EBITDA transacciones sector"      value={mMed}  min={4}  max={18} step={0.5} unit="x" onChange={setMMed} />
        <Slider label="Múltiplo Alto"                desc="EV/EBITDA percentil 75"              value={mHigh} min={5}  max={25} step={0.5} unit="x" onChange={setMHigh} />
        <Slider label="Prima de Control"             desc="Premium sobre precio de mercado"     value={prem}  min={10} max={60} step={1}   onChange={setPrem} />
        <Slider label="Sinergias (% EBITDA adicional)" desc="EBITDA incremental post-integración" value={syn} min={0}  max={20} step={0.5} onChange={setSyn} />
      </>}
      results={<>
        <div className="grid grid-cols-1 gap-3">
          <KpiCard label="Equity (Múltiplo Mediano)"   value={formatCurrency(eq(ev_med))}  sub={`EV: ${formatCurrency(ev_med)}`}  ok={eq(ev_med) > 0} />
          <KpiCard label="Equity (Múltiplo Alto)"      value={formatCurrency(eq(ev_high))} sub={`EV: ${formatCurrency(ev_high)}`} ok={eq(ev_high) > 0} />
          <KpiCard label={`Con Prima de Control (+${prem}%)`} value={formatCurrency(eq(ev_ctrl))} sub={`EV: ${formatCurrency(ev_ctrl)}`} ok={eq(ev_ctrl) > 0} />
          <KpiCard label={`Con Sinergias (+${syn}% EBITDA)`}  value={formatCurrency(eq(ev_syn))}  sub={`EV: ${formatCurrency(ev_syn)}`}  ok={eq(ev_syn) > 0} />
        </div>
      </>}
    />
  )
}

// ── 13. VaR / CVaR ────────────────────────────────────────────────────────────
function VARScenario({ BS }) {
  const activos = Number(BS.total_activo || 0)

  const [pv,   setPv]   = useState(Math.max(Math.round(activos / 1000000), 1))
  const [vol,  setVol]  = useState(25)
  const [conf, setConf] = useState(95)
  const [hor,  setHor]  = useState(1)

  const PV    = pv * 1000000
  const sigma = vol / 100
  const z     = conf === 99 ? 2.326 : conf === 95 ? 1.645 : 1.282
  const dVol  = sigma / Math.sqrt(252)
  const hVol  = dVol * Math.sqrt(hor)
  const varAbs  = PV * z * hVol
  const phiZ    = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI)
  const alpha   = (100 - conf) / 100
  const cvarAbs = PV * (phiZ / alpha) * hVol

  return (
    <Shell
      title="Value at Risk / CVaR — Cuantificación del Riesgo"
      desc="Paramétrico. VaR = pérdida máxima esperada con el nivel de confianza dado."
      sliders={<>
        <Slider label="Valor del Portafolio" desc="Millones de soles" value={pv}   min={0.1} max={Math.max(pv * 3, 10)} step={0.1} unit="M" onChange={setPv} />
        <Slider label="Volatilidad Anual"    desc="Desviación std de retornos"     value={vol}  min={5}  max={80} step={1}   onChange={setVol} />
        <Slider label="Nivel de Confianza"                                         value={conf} min={90} max={99} step={1}   onChange={setConf} />
        <Slider label="Horizonte Temporal"                                         value={hor}  min={1}  max={252} step={1}  unit=" días" onChange={setHor} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label={`VaR ${conf}% (${hor}d)`}     value={formatCurrency(varAbs)}  ok={false} sub={`${(z * hVol * 100).toFixed(2)}% del portafolio`} />
          <KpiCard label={`CVaR ${conf}% (tail risk)`}  value={formatCurrency(cvarAbs)} ok={false} sub={`${(phiZ / alpha * hVol * 100).toFixed(2)}% del portafolio`} />
          <KpiCard label="Volatilidad Diaria"           value={`${(dVol * 100).toFixed(3)}%`} />
          <KpiCard label={`Volatilidad ${hor}d`}        value={`${(hVol * 100).toFixed(2)}%`} />
        </div>
        <div className="gs-card p-4 text-sm text-gray-300 leading-relaxed">
          Con nivel de confianza <span className="text-white font-semibold">{conf}%</span>, la pérdida máxima
          en <span className="text-white font-semibold">{hor} día(s)</span> es{' '}
          <span className="text-gold-400 font-semibold">{formatCurrency(varAbs)}</span>.
          El CVaR (<span className="text-gold-400 font-semibold">{formatCurrency(cvarAbs)}</span>) es la
          pérdida media en los peores {100 - conf}% de escenarios.
        </div>
      </>}
    />
  )
}

// ── 14. Markowitz ─────────────────────────────────────────────────────────────
function MarkowitzScenario({ IS, BS }) {
  const activos = Number(BS.total_activo || 0)
  const ebit    = Number(IS.utilidad_operativa || 0)
  const roa     = activos > 0 ? ebit / activos * 100 : 10

  const [w1, setW1] = useState(60)
  const [r1, setR1] = useState(Math.max(Math.round(roa), 2))
  const [s1, setS1] = useState(30)
  const [r2, setR2] = useState(4)
  const [s2, setS2] = useState(5)
  const [co, setCo] = useState(-10)

  const w2   = 100 - w1
  const rho  = co / 100
  const rp   = (w1 / 100) * r1 + (w2 / 100) * r2
  const varP = (w1/100)*(w1/100)*s1*s1 + (w2/100)*(w2/100)*s2*s2 + 2*(w1/100)*(w2/100)*rho*s1*s2
  const sigP = Math.sqrt(varP)
  const rf   = 5
  const sharpe = sigP > 0 ? (rp - rf) / sigP : 0

  return (
    <Shell
      title="Markowitz MPT — Portafolio Eficiente 2 Activos"
      desc="Negocio operativo vs. activos líquidos. Beneficio de diversificación según correlación."
      sliders={<>
        <Slider label="Peso Negocio Operativo"    desc={`vs. ${100-w1}% activos líquidos`} value={w1} min={10} max={90} step={1}    onChange={setW1} />
        <Slider label="Retorno Esperado Negocio"  desc="ROA / ROIC estimado"               value={r1} min={1}  max={40} step={0.5}  onChange={setR1} />
        <Slider label="Volatilidad Negocio"       desc="Riesgo del negocio"                value={s1} min={5}  max={70} step={1}    onChange={setS1} />
        <Slider label="Retorno Activos Líquidos"  desc="Renta fija / equivalentes"         value={r2} min={1}  max={15} step={0.25} onChange={setR2} />
        <Slider label="Volatilidad Activos Líquidos"                                       value={s2} min={1}  max={20} step={0.5}  onChange={setS2} />
        <Slider label="Correlación ρ entre activos"                                        value={co} min={-100} max={100} step={5}  onChange={setCo} />
      </>}
      results={<>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard label="Retorno del Portafolio"    value={`${rp.toFixed(2)}%`}    ok={rp > rf} />
          <KpiCard label="Volatilidad del Portafolio" value={`${sigP.toFixed(2)}%`} ok={sigP < s1}
            sub={co < 0 ? 'Diversificación activa' : 'Sin efecto diversificación'} />
          <KpiCard label="Sharpe Ratio" value={sharpe.toFixed(3)} ok={sharpe > 1} sub="(Rp − Rf) / σp" />
          <KpiCard label="Correlación ρ" value={`${co}%`} ok={co < 0}
            sub={co < 0 ? 'Anti-correlados ✓' : 'Sin beneficio diversificación'} />
        </div>
      </>}
    />
  )
}

// ── Model info cards ──────────────────────────────────────────────────────────
const MODEL_INFO = {
  dcf: {
    category: 'Valoración',
    what: 'Descuenta los flujos de caja libre esperados al presente usando el WACC como tasa de descuento, más un valor terminal que captura la perpetuidad del negocio.',
    when: 'Valoración de empresas con flujos predecibles, fusiones & adquisiciones, decisiones de inversión de largo plazo.',
    inputs: ['WACC (costo de capital)', 'Tasa de crecimiento de ventas', 'Crecimiento terminal (g)', 'CAPEX y variación de capital de trabajo'],
    outputs: ['Enterprise Value (EV)', 'Equity Value', 'EV/EBITDA implícito', 'Prima/descuento vs. patrimonio contable'],
  },
  comps: {
    category: 'Valoración relativa',
    what: 'Estima el valor de la empresa comparándola con pares de mercado usando múltiplos como EV/EBITDA, EV/Revenue y P/E. Es el método más usado por bancos de inversión.',
    when: 'Benchmarking de valor frente al sector, IPOs, procesos de venta, due diligence.',
    inputs: ['Múltiplo EV/EBITDA del sector', 'Múltiplo EV/Revenue', 'Múltiplo P/E', 'Prima o descuento de control'],
    outputs: ['Equity Value bajo 3 métodos', 'Valor blended (promedio)', 'Enterprise Value implícito'],
  },
  lbo: {
    category: 'Adquisiciones',
    what: 'Modela la adquisición de una empresa financiada mayoritariamente con deuda (leverage). El retorno al sponsor de private equity se mide con MOIC (múltiplo sobre el capital invertido) e IRR.',
    when: 'Private equity, management buyouts (MBO), adquisiciones de empresas maduras con flujo de caja estable.',
    inputs: ['Múltiplo de entrada (EV/EBITDA)', '% de deuda en la estructura', 'Múltiplo de salida', 'Años de tenencia', 'Tasa de interés'],
    outputs: ['MOIC (Money-on-Investment Multiple)', 'IRR estimado', 'EV de entrada y salida', 'Equity invertido vs. recuperado'],
  },
  montecarlo: {
    category: 'Riesgo & Simulación',
    what: 'Simula miles de escenarios futuros usando distribución lognormal para modelar la incertidumbre en el crecimiento de ventas. Muestra la distribución de resultados posibles.',
    when: 'Análisis de riesgo, planificación de escenarios, stress testing, evaluación de proyectos con alta incertidumbre.',
    inputs: ['Crecimiento medio esperado', 'Volatilidad anual', 'Horizonte temporal', 'Nivel de confianza'],
    outputs: ['Ventas P10/P50/P90', 'Ventas mínimas con X% confianza', 'Probabilidad de crecimiento positivo'],
  },
  blackscholes: {
    category: 'Opciones & Crédito',
    what: 'Modelo de Merton: trata el equity como una opción call sobre los activos de la empresa. La deuda es el precio de ejercicio (strike). Permite medir la probabilidad implícita de default.',
    when: 'Análisis de riesgo crediticio, pricing de deuda corporativa, evaluación de solvencia, distress analysis.',
    inputs: ['Volatilidad de los activos', 'Tasa libre de riesgo', 'Madurez de la deuda', 'Valor de activos vs. deuda'],
    outputs: ['Equity Value (opción)', 'd1 y d2', 'Probabilidad de default', 'Distance to Default'],
  },
  capm: {
    category: 'Costo de Capital',
    what: 'Determina la tasa de retorno requerida por los accionistas según el riesgo sistémico (beta). El modelo Fama-French agrega primas por tamaño (SMB) y valor (HML).',
    when: 'Calcular el costo del equity para el WACC en un DCF, evaluar si el ROE compensa el riesgo del accionista, comparar alpha generado.',
    inputs: ['Tasa libre de riesgo (Rf)', 'Retorno esperado del mercado (Rm)', 'Beta (β)', 'Factores SMB y HML de Fama-French'],
    outputs: ['Ke CAPM y Ke Fama-French', 'Prima de riesgo equity (ERP)', 'Alpha generado vs. ROE actual'],
  },
  gspwm: {
    category: 'Diagnóstico Integral',
    what: 'Metodología Goldman Sachs Private Wealth Management: proyecta el estado de resultados completo (waterfall P&L) ajustando los principales palancas operativas del negocio.',
    when: 'Planificación financiera, presupuesto, análisis de sensibilidad operativa, reuniones con directorio.',
    inputs: ['Crecimiento de ventas', 'Reducción de costos', 'CAPEX como % de ventas', 'Límite deuda/patrimonio'],
    outputs: ['P&L proyectado completo', 'EBITDA, EBIT, EBT, Utilidad Neta', 'ROE proyectado'],
  },
  dupont: {
    category: 'Rentabilidad',
    what: 'Descompone el ROE en 5 factores: Tax Burden × Interest Burden × Margen Operativo × Rotación de Activos × Multiplicador de Patrimonio. Identifica cuál palanca tiene mayor impacto.',
    when: 'Diagnóstico de rentabilidad, comparación histórica, identificar dónde mejorar el ROE de forma más eficiente.',
    inputs: ['Ajuste al margen operativo', 'Ajuste a la rotación de activos', 'Ajuste al multiplicador de patrimonio'],
    outputs: ['ROE descompuesto (5 factores)', 'ROE base vs. proyectado', 'Impacto por palanca'],
  },
  eva: {
    category: 'Creación de Valor',
    what: 'El EVA (Economic Value Added) mide si la empresa genera retornos por encima del costo del capital. EVA = (ROIC − WACC) × Capital Invertido. Si es positivo, crea valor; si es negativo, lo destruye.',
    when: 'Evaluación de gestión, compensación por desempeño, decisiones de asignación de capital, análisis de creación de valor real.',
    inputs: ['WACC', 'Mejora en ROIC', 'Crecimiento del capital invertido'],
    outputs: ['NOPAT', 'Spread ROIC − WACC', 'EVA (valor creado o destruido)', 'Capital Invertido proyectado'],
  },
  altman: {
    category: 'Riesgo de Quiebra',
    what: 'El Z-Score de Altman combina 5 ratios financieros para predecir la probabilidad de quiebra. Zona Segura > 2.9, Zona Gris 1.23–2.9, Zona de Peligro < 1.23.',
    when: 'Evaluación crediticia, análisis de contrapartes, monitoreo de señales de alerta temprana, due diligence.',
    inputs: ['Variación en X1 (capital de trabajo/activos)', 'X3 (EBIT/activos)', 'X4 (patrimonio/pasivos)', 'X5 (ventas/activos)'],
    outputs: ['Z-Score resultante', 'Zona de riesgo (Segura/Gris/Peligro)', 'Valores de cada factor X1–X5'],
  },
  bsc: {
    category: 'Estrategia',
    what: 'El Balanced Scorecard de Kaplan & Norton evalúa el desempeño desde 4 perspectivas: Financiera, Clientes, Procesos Internos, y Aprendizaje & Crecimiento. Da un score estratégico integral.',
    when: 'Evaluación de desempeño estratégico, alineación organizacional, reportes a directorio, gestión por objetivos (OKRs).',
    inputs: ['Score perspectiva Financiera (35%)', 'Score Clientes (25%)', 'Score Procesos (25%)', 'Score Aprendizaje (15%)'],
    outputs: ['BSC Score ponderado', 'Clasificación: Excelente / Bueno / Regular / Crítico'],
  },
  precedent: {
    category: 'Valoración M&A',
    what: 'Valora la empresa usando múltiplos de transacciones M&A históricas comparables, incorporando prima de control (la diferencia entre precio de adquisición y valor de mercado) y sinergias post-integración.',
    when: 'Procesos de M&A, valoración para venta de empresa, negociación de precio, análisis de atractivo para compradores estratégicos.',
    inputs: ['Múltiplo EV/EBITDA mediano y alto', 'Prima de control', 'Sinergias como % de EBITDA adicional'],
    outputs: ['Equity Value bajo 4 escenarios', 'EV implícito por escenario'],
  },
  var: {
    category: 'Riesgo de Mercado',
    what: 'El VaR (Value at Risk) cuantifica la pérdida máxima esperada con un nivel de confianza dado en un horizonte temporal. El CVaR (Conditional VaR) mide la pérdida media en los peores escenarios.',
    when: 'Gestión de riesgo financiero, regulación bancaria (Basilea), límites de riesgo, reporte a comités de riesgo.',
    inputs: ['Valor del portafolio', 'Volatilidad anual', 'Nivel de confianza (90/95/99%)', 'Horizonte temporal (días)'],
    outputs: ['VaR absoluto y porcentual', 'CVaR (tail risk)', 'Volatilidad diaria y por horizonte'],
  },
  markowitz: {
    category: 'Portafolio',
    what: 'La Teoría Moderna de Portafolios de Markowitz optimiza la relación riesgo-retorno. La diversificación reduce el riesgo total cuando los activos tienen correlación baja o negativa.',
    when: 'Asignación de capital entre unidades de negocio, decisiones de inversión, análisis de diversificación, optimización de portafolio.',
    inputs: ['Pesos en negocio operativo vs. activos líquidos', 'Retorno y volatilidad de cada activo', 'Correlación entre activos'],
    outputs: ['Retorno del portafolio', 'Volatilidad del portafolio', 'Sharpe Ratio', 'Beneficio de diversificación'],
  },
}

function ModelInfoCard({ modelId }) {
  const info = MODEL_INFO[modelId]
  if (!info) return null
  return (
    <div className="gs-card p-5 border-l-4 border-gold-500">
      <div className="flex items-start gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-3">
            <span className="bg-gold-500/20 border border-gold-500/30 text-gold-400 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
              {info.category}
            </span>
          </div>
          <p className="text-gray-300 text-sm leading-relaxed">{info.what}</p>
          <p className="text-gray-500 text-xs"><span className="text-gold-400/70 font-semibold">Cuándo usarlo:</span> {info.when}</p>
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div>
              <div className="text-gold-400/70 text-[10px] font-semibold uppercase tracking-wider mb-1.5">Inputs principales</div>
              <ul className="space-y-0.5">
                {info.inputs.map(i => <li key={i} className="text-gray-400 text-xs flex items-start gap-1.5"><span className="text-gold-500/50 mt-0.5">·</span>{i}</li>)}
              </ul>
            </div>
            <div>
              <div className="text-gold-400/70 text-[10px] font-semibold uppercase tracking-wider mb-1.5">Outputs clave</div>
              <ul className="space-y-0.5">
                {info.outputs.map(o => <li key={o} className="text-gray-400 text-xs flex items-start gap-1.5"><span className="text-emerald-500/50 mt-0.5">→</span>{o}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Router ────────────────────────────────────────────────────────────────────
const MAP = {
  dcf: DCFScenario, comps: CompsScenario, lbo: LBOScenario,
  montecarlo: MonteCarloScenario, blackscholes: BlackScholesScenario,
  capm: CAPMScenario, gspwm: GSPWMScenario, dupont: DupontScenario,
  eva: EVAScenario, altman: AltmanScenario, bsc: BSCScenario,
  precedent: PrecedentScenario, var: VARScenario, markowitz: MarkowitzScenario,
}

export { ModelInfoCard, MODEL_INFO }

export default function ModelScenarios({ modelIdOverride } = {}) {
  const { selectedModel, financials } = useModel()
  const effectiveModel = modelIdOverride || selectedModel
  const { latestYear, IS, BS } = getLatestData(financials)

  if (!financials) return (
    <div className="gs-card p-8 text-center text-gray-400">
      Carga los estados financieros primero para usar los escenarios.
    </div>
  )

  const Comp = MAP[effectiveModel]
  if (!Comp) return null
  return (
    <div className="space-y-4">
      <ModelInfoCard modelId={effectiveModel} />
      <Comp IS={IS} BS={BS} latestYear={latestYear} />
    </div>
  )
}
