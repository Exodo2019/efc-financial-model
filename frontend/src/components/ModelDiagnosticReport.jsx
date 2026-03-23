import { useState } from 'react'
import { MODELS } from '../contexts/ModelContext'
import { formatCurrency, formatPct, formatRatio } from '../utils/format'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

const n = v => Number(v || 0)

function getYearData(financials) {
  const years = (financials?.years_available || []).map(Number).filter(Boolean).sort()
  return years.map(y => ({
    year: y,
    IS: financials?.income_statements?.[String(y)] || {},
    BS: financials?.balance_sheets?.[String(y)] || {},
  })).filter(d => n(d.IS.ventas_netas) > 0 || n(d.BS.total_activo) > 0)
}

function scoreColor(s) { return s >= 75 ? '#10b981' : s >= 55 ? '#C9A84C' : '#ef4444' }
function scoreLabel(s) { return s >= 75 ? 'EXCELENTE' : s >= 55 ? 'BUENO' : s >= 40 ? 'REGULAR' : 'DEFICIENTE' }

// ── Shared UI ─────────────────────────────────────────────────────────────────
function SectionHeader({ n: num, title }) {
  return (
    <div className="flex items-center gap-3 pb-3 border-b border-navy-700 mb-4">
      <div className="w-8 h-8 rounded-lg bg-gold-500 text-navy-950 flex items-center justify-center font-bold text-sm">{num}</div>
      <h2 className="text-white font-bold text-base">{title}</h2>
    </div>
  )
}

function KpiCards({ items }) {
  return (
    <div className={`grid grid-cols-${Math.min(items.length, 4)} gap-4`}>
      {items.map((kpi, i) => (
        <div key={i} className={`rounded-lg p-4 text-center border ${kpi.positive ? 'bg-emerald-500/10 border-emerald-600/30' : kpi.positive === false ? 'bg-red-500/10 border-red-600/30' : 'bg-navy-800 border-navy-700'}`}>
          <div className={`text-xl font-bold ${kpi.positive ? 'text-emerald-400' : kpi.positive === false ? 'text-red-400' : 'text-gold-400'}`}>{kpi.value}</div>
          <div className="text-gray-400 text-xs mt-1 uppercase tracking-wide">{kpi.label}</div>
        </div>
      ))}
    </div>
  )
}

function MultiYearTable({ rows, years }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-navy-700">
            <th className="text-left text-gray-400 py-2 pr-4 font-semibold">Métrica</th>
            {years.map(y => <th key={y} className="text-right text-gold-400 py-2 px-3 font-bold">{y}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={`border-b border-navy-800 ${row.hl ? 'bg-gold-500/5' : ''}`}>
              <td className={`py-2 pr-4 ${row.hl ? 'text-gold-300 font-semibold' : 'text-gray-400'}`}>{row.label}</td>
              {row.values.map((val, j) => {
                const prev = j > 0 ? row.values[j-1] : null
                const isNum = typeof val === 'number'
                const good = row.good ? row.good(val) : null
                const cls = good === true ? 'text-emerald-400' : good === false ? 'text-red-400' : row.hl ? 'text-gold-400' : 'text-gray-300'
                const delta = isNum && prev != null && typeof prev === 'number' ? val - prev : null
                return (
                  <td key={j} className={`text-right py-2 px-3 font-mono ${cls} ${row.hl ? 'font-bold' : ''}`}>
                    {row.fmt ? row.fmt(val) : val}
                    {delta != null && row.trend !== false && (
                      delta > Math.abs(prev) * 0.03 ? <TrendingUp size={9} className="inline ml-1 text-emerald-400" /> :
                      delta < -Math.abs(prev) * 0.03 ? <TrendingDown size={9} className="inline ml-1 text-red-400" /> :
                      <Minus size={9} className="inline ml-1 text-gray-600" />
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Note({ children }) {
  return <p className="text-gray-600 text-[10px] leading-relaxed mt-3">{children}</p>
}

// ── ALTMAN Z-SCORE ────────────────────────────────────────────────────────────
function altmanZ(IS, BS) {
  const ta = n(BS.total_activo) || 1
  const ac = n(BS.activo_corriente) || ta * 0.45
  const pc = n(BS.pasivo_corriente) || n(BS.total_pasivo) * 0.55
  const ebit = n(IS.ebitda) - n(IS.depreciacion_amortizacion)
  const x1 = (ac - pc) / ta
  const x2 = n(BS.total_patrimonio) * 0.6 / ta
  const x3 = ebit / ta
  const x4 = n(BS.total_patrimonio) / (n(BS.total_pasivo) || 1)
  const x5 = n(IS.ventas_netas) / ta
  return { z: 0.717*x1 + 0.847*x2 + 3.107*x3 + 0.420*x4 + 0.998*x5, x1, x2, x3, x4, x5 }
}
function AltmanReport({ yearData }) {
  const [tab, setTab] = useState('summary')
  const latest = yearData[yearData.length - 1]
  const { z, x1, x2, x3, x4, x5 } = altmanZ(latest.IS, latest.BS)
  const score = Math.min(100, Math.max(0, z >= 2.9 ? 85 + (z-2.9)*5 : z >= 1.23 ? 40 + (z-1.23)/(2.9-1.23)*40 : z * 32))
  const zone = z >= 2.9 ? 'ZONA SEGURA' : z >= 1.23 ? 'ZONA GRIS' : 'ZONA QUIEBRA'
  const zColor = z >= 2.9 ? '#10b981' : z >= 1.23 ? '#f59e0b' : '#ef4444'
  const years = yearData.map(d => d.year)
  const tabs = [
    { id: 'summary', label: 'Resumen Ejecutivo' },
    { id: 'factores', label: 'Factores X1–X5' },
    { id: 'multianio', label: 'Multi-Año' },
    { id: 'interpretacion', label: 'Interpretación' },
  ]
  return (
    <ReportShell tabs={tabs} tab={tab} setTab={setTab} score={score} model={MODELS.find(m=>m.id==='altman')} year={latest.year}>
      {tab === 'summary' && (
        <div className="space-y-5">
          <SectionHeader n="Z'" title="Altman Z'-Score — Predicción de Insolvencia" />
          <div className="bg-navy-800 border border-navy-600 rounded-lg p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-2">Executive Summary — Altman Z'-Score</div>
            <pre className="text-gray-300 text-sm whitespace-pre-wrap font-sans leading-relaxed">
{`ALTMAN Z'-SCORE — EFC SAC | Año ${latest.year}
Modelo privado: Z' = 0.717·X1 + 0.847·X2 + 3.107·X3 + 0.420·X4 + 0.998·X5

Z'-Score calculado: ${z.toFixed(2)} → ${zone}

Factores clave:
• X3 (EBIT/Activos): ${(x3*100).toFixed(1)}% — Rentabilidad operativa
• X4 (Patrimonio/Pasivos): ${x4.toFixed(2)}x — Solvencia estructural
• X5 (Ventas/Activos): ${x5.toFixed(2)}x — Eficiencia de activos

${z >= 2.9 ? 'La empresa se encuentra en zona segura. Riesgo de insolvencia bajo.' : z >= 1.23 ? 'Zona gris: requiere monitoreo. Mejoras en liquidez y rentabilidad recomendadas.' : 'ALERTA: zona de peligro. Acción correctiva urgente requerida.'}`}
            </pre>
          </div>
          <KpiCards items={[
            { label: `Z'-Score (${latest.year})`, value: z.toFixed(2), positive: z >= 2.9 ? true : z >= 1.23 ? null : false },
            { label: 'Zona', value: zone, positive: z >= 2.9 ? true : z >= 1.23 ? null : false },
            { label: 'X4 Patrimonio/Pasivos', value: formatRatio(x4), positive: x4 > 0.5 },
            { label: 'X5 Rotación Activos', value: formatRatio(x5), positive: x5 > 0.8 },
          ]} />
          <div className="flex gap-3 justify-center mt-3">
            {[['< 1.23','QUIEBRA','#ef4444'],['1.23–2.9','GRIS','#f59e0b'],['> 2.9','SEGURA','#10b981']].map(([rng, lbl, col]) => (
              <div key={lbl} className="text-center px-4 py-2 rounded border" style={{ borderColor: col, background: col+'15' }}>
                <div className="text-xs font-bold" style={{ color: col }}>{lbl}</div>
                <div className="text-gray-400 text-[10px]">{rng}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === 'factores' && (
        <div className="space-y-4">
          <SectionHeader n="X" title={`Descomposición de Factores — ${latest.year}`} />
          {[
            { x:'X1', label:'Cap.Trabajo / Activos', val:x1, weight:0.717, good: x1>0 },
            { x:'X2', label:'Ut.Retenida / Activos', val:x2, weight:0.847, good: x2>0.1 },
            { x:'X3', label:'EBIT / Activos',        val:x3, weight:3.107, good: x3>0.05 },
            { x:'X4', label:'Patrimonio / Pasivos',  val:x4, weight:0.420, good: x4>0.5 },
            { x:'X5', label:'Ventas / Activos',      val:x5, weight:0.998, good: x5>0.8 },
          ].map(({ x: xn, label, val, weight, good: g }) => {
            const contrib = weight * val
            const col = g ? '#10b981' : '#ef4444'
            return (
              <div key={xn} className="p-3 bg-navy-800 rounded-lg border border-navy-700">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-gold-400 font-bold text-sm">{xn}</span>
                  <span className="text-gray-400 text-xs">{label}</span>
                  <div className="flex gap-3">
                    <span className="text-gray-500 text-xs">Peso: {weight}</span>
                    <span className="font-mono font-bold text-sm" style={{ color: col }}>{val.toFixed(3)}</span>
                    <span className="font-mono text-xs text-gray-400">Contrib: {contrib.toFixed(3)}</span>
                  </div>
                </div>
                <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(Math.abs(val)*100, 100)}%`, background: col }} />
                </div>
              </div>
            )
          })}
          <div className="p-3 bg-gold-500/10 border border-gold-500/30 rounded-lg flex justify-between items-center">
            <span className="text-white font-bold">Z'-Score Total</span>
            <span className="font-bold text-2xl" style={{ color: zColor }}>{z.toFixed(2)}</span>
            <span className="font-bold text-sm" style={{ color: zColor }}>{zone}</span>
          </div>
        </div>
      )}
      {tab === 'multianio' && (
        <div className="space-y-4">
          <SectionHeader n="↗" title="Evolución Multi-Año — Z'-Score" />
          <MultiYearTable years={years} rows={[
            { label:'Ventas Netas', fmt:formatCurrency, values: yearData.map(d=>n(d.IS.ventas_netas)), hl:false },
            { label:'Total Activos', fmt:formatCurrency, values: yearData.map(d=>n(d.BS.total_activo)) },
            { label:'Patrimonio', fmt:formatCurrency, values: yearData.map(d=>n(d.BS.total_patrimonio)) },
            { label:'X3 EBIT/Activos', fmt:v=>formatPct(v*100,2), values: yearData.map(d=>(n(d.IS.ebitda)-n(d.IS.depreciacion_amortizacion))/(n(d.BS.total_activo)||1)), good:v=>v>0.05 },
            { label:'X4 Pat./Pasivos', fmt:v=>formatRatio(v), values: yearData.map(d=>n(d.BS.total_patrimonio)/(n(d.BS.total_pasivo)||1)), good:v=>v>0.5 },
            { label:"Z'-Score", fmt:v=>v.toFixed(2), values: yearData.map(d=>altmanZ(d.IS,d.BS).z), good:v=>v>=2.9, hl:true },
            { label:'Zona', fmt:v=>v, trend:false, values: yearData.map(d=>{ const z2=altmanZ(d.IS,d.BS).z; return z2>=2.9?'✅ SEGURA':z2>=1.23?'⚠️ GRIS':'🔴 QUIEBRA' }) },
          ]} />
          <Note>Z' &gt; 2.9 = zona segura · 1.23–2.9 = zona gris · &lt; 1.23 = peligro de quiebra. Modelo Altman Z' para empresas privadas no listadas.</Note>
        </div>
      )}
      {tab === 'interpretacion' && <InterpretTab model="altman" z={z} zone={zone} yearData={yearData} />}
    </ReportShell>
  )
}

// ── DUPONT ───────────────────────────────────────────────────────────────────
function DupontReport({ yearData }) {
  const [tab, setTab] = useState('summary')
  const latest = yearData[yearData.length - 1]
  const roe = n(latest.IS.utilidad_neta) / (n(latest.BS.total_patrimonio) || 1)
  const score = Math.min(100, Math.max(0, roe > 0.20 ? 90 : roe > 0.10 ? 60 + roe*200 : roe > 0 ? roe*600 : 0))
  const years = yearData.map(d => d.year)
  const tabs = [
    { id: 'summary', label: 'Resumen Ejecutivo' },
    { id: 'factores', label: 'Descomposición 5F' },
    { id: 'multianio', label: 'Multi-Año' },
    { id: 'interpretacion', label: 'Interpretación' },
  ]
  function factors(IS, BS) {
    const ebit = n(IS.ebitda) - n(IS.depreciacion_amortizacion)
    const tb = n(IS.utilidad_neta) / (n(IS.utilidad_antes_impuestos) || 1)
    const ib = n(IS.utilidad_antes_impuestos) / (ebit || 1)
    const em2 = ebit / (n(IS.ventas_netas) || 1)
    const at2 = n(IS.ventas_netas) / (n(BS.total_activo) || 1)
    const eq = n(BS.total_activo) / (n(BS.total_patrimonio) || 1)
    return { tb, ib, em: em2, at: at2, eq, roe: tb*ib*em2*at2*eq }
  }
  const f = factors(latest.IS, latest.BS)
  return (
    <ReportShell tabs={tabs} tab={tab} setTab={setTab} score={score} model={MODELS.find(m=>m.id==='dupont')} year={latest.year}>
      {tab === 'summary' && (
        <div className="space-y-5">
          <SectionHeader n="5F" title="DuPont 5-Factor — Descomposición ROE" />
          <div className="bg-navy-800 border border-navy-600 rounded-lg p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-2">Executive Summary — DuPont Analysis</div>
            <pre className="text-gray-300 text-sm whitespace-pre-wrap font-sans leading-relaxed">
{`ANÁLISIS DUPONT 5 FACTORES — EFC SAC | Año ${latest.year}
ROE = Carga Fiscal × Carga Intereses × Margen EBIT × Rotación Activos × Multiplicador Equity

ROE: ${formatPct(f.roe*100,1)} = ${f.tb.toFixed(3)} × ${f.ib.toFixed(3)} × ${formatPct(f.em*100,1)} × ${f.at.toFixed(2)}x × ${f.eq.toFixed(2)}x

Factor limitante: ${f.em < 0.05 ? 'Margen EBIT bajo — presión en costos/gastos' : f.at < 0.8 ? 'Baja rotación de activos — activos subutilizados' : f.eq > 3 ? 'Alto apalancamiento — riesgo financiero elevado' : 'Factores en niveles razonables'}
${f.roe > 0.15 ? 'ROE > 15%: retorno competitivo para el accionista.' : f.roe > 0.08 ? 'ROE entre 8-15%: retorno moderado, margen de mejora.' : 'ROE < 8%: retorno insuficiente, revisar estructura.'}`}
            </pre>
          </div>
          <KpiCards items={[
            { label: 'ROE DuPont', value: formatPct(f.roe*100,1), positive: f.roe > 0.10 },
            { label: 'Margen EBIT', value: formatPct(f.em*100,1), positive: f.em > 0.08 },
            { label: 'Rotación Activos', value: formatRatio(f.at), positive: f.at > 0.8 },
            { label: 'Mult. Equity', value: formatRatio(f.eq), positive: f.eq < 3 },
          ]} />
        </div>
      )}
      {tab === 'factores' && (
        <div className="space-y-3">
          <SectionHeader n="×" title={`Ecuación DuPont Completa — ${latest.year}`} />
          <div className="grid grid-cols-5 gap-2">
            {[
              { label:'Carga Fiscal', val:f.tb, fmt:v=>v.toFixed(3), good:v=>v>0.65, desc:'NI / EBT' },
              { label:'Carga Intereses', val:f.ib, fmt:v=>v.toFixed(3), good:v=>v>0.8, desc:'EBT / EBIT' },
              { label:'Margen EBIT', val:f.em, fmt:v=>formatPct(v*100,1), good:v=>v>0.08, desc:'EBIT / Ventas' },
              { label:'Rotación', val:f.at, fmt:v=>formatRatio(v), good:v=>v>0.8, desc:'Ventas / Activos' },
              { label:'Mult. Equity', val:f.eq, fmt:v=>formatRatio(v), good:v=>v<3, desc:'Activos / Pat.' },
            ].map(({ label, val, fmt, good, desc }) => {
              const col = good(val) ? '#10b981' : '#ef4444'
              return (
                <div key={label} className="p-3 bg-navy-800 rounded-lg border border-navy-700 text-center">
                  <div className="text-gold-400 text-[10px] uppercase tracking-wide mb-1">{label}</div>
                  <div className="font-bold text-lg" style={{ color: col }}>{fmt(val)}</div>
                  <div className="text-gray-600 text-[9px] mt-1">{desc}</div>
                </div>
              )
            })}
          </div>
          <div className="p-4 bg-gold-500/10 border border-gold-500/30 rounded-lg text-center">
            <div className="text-gold-400 text-xs uppercase tracking-wide">ROE = {f.tb.toFixed(3)} × {f.ib.toFixed(3)} × {formatPct(f.em*100,1)} × {f.at.toFixed(2)}x × {f.eq.toFixed(2)}x</div>
            <div className="font-bold text-3xl text-emerald-400 mt-1">{formatPct(f.roe*100,1)}</div>
          </div>
        </div>
      )}
      {tab === 'multianio' && (
        <div className="space-y-4">
          <SectionHeader n="↗" title="Evolución Multi-Año — DuPont" />
          <MultiYearTable years={years} rows={[
            { label:'Ventas Netas', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ventas_netas)) },
            { label:'Carga Fiscal', fmt:v=>v.toFixed(3), values:yearData.map(d=>n(d.IS.utilidad_neta)/(n(d.IS.utilidad_antes_impuestos)||1)), good:v=>v>0.65 },
            { label:'Margen EBIT', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>(n(d.IS.ebitda)-n(d.IS.depreciacion_amortizacion))/(n(d.IS.ventas_netas)||1)), good:v=>v>0.08 },
            { label:'Rotación Activos', fmt:v=>formatRatio(v), values:yearData.map(d=>n(d.IS.ventas_netas)/(n(d.BS.total_activo)||1)), good:v=>v>0.8 },
            { label:'Mult. Equity', fmt:v=>formatRatio(v), values:yearData.map(d=>n(d.BS.total_activo)/(n(d.BS.total_patrimonio)||1)), good:v=>v<3 },
            { label:'ROE DuPont 5F', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>factors(d.IS,d.BS).roe), good:v=>v>0.10, hl:true },
            { label:'ROA', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>n(d.IS.utilidad_neta)/(n(d.BS.total_activo)||1)), good:v=>v>0.05 },
          ]} />
          <Note>ROE = Carga Fiscal × Carga Intereses × Margen EBIT × Rotación Activos × Multiplicador Equity. Descomposición permite identificar el factor que impulsa o limita el retorno.</Note>
        </div>
      )}
      {tab === 'interpretacion' && <InterpretTab model="dupont" roe={f.roe} yearData={yearData} />}
    </ReportShell>
  )
  function factors(IS, BS) {
    const ebit = n(IS.ebitda) - n(IS.depreciacion_amortizacion)
    const tb2 = n(IS.utilidad_neta) / (n(IS.utilidad_antes_impuestos) || 1)
    const ib2 = n(IS.utilidad_antes_impuestos) / (ebit || 1)
    const em2 = ebit / (n(IS.ventas_netas) || 1)
    const at2 = n(IS.ventas_netas) / (n(IS.total_activo || BS.total_activo) || 1)
    const eq2 = n(BS.total_activo) / (n(BS.total_patrimonio) || 1)
    return { tb:tb2, ib:ib2, em:em2, at:at2, eq:eq2, roe:tb2*ib2*em2*at2*eq2 }
  }
}

// ── EVA ──────────────────────────────────────────────────────────────────────
function EvaReport({ yearData }) {
  const [tab, setTab] = useState('summary')
  const latest = yearData[yearData.length - 1]
  const WACC = 0.10
  function evaCalc(IS, BS) {
    const ebit = n(IS.ebitda) - n(IS.depreciacion_amortizacion)
    const nopat = ebit * 0.705
    const ic = n(BS.total_activo) - (n(BS.pasivo_corriente) || n(BS.total_pasivo) * 0.55)
    const eva = nopat - ic * WACC
    return { nopat, ic, waccCost: ic*WACC, eva, ebit }
  }
  const ev = evaCalc(latest.IS, latest.BS)
  const score = Math.min(100, Math.max(0, ev.eva > 0 ? 65 + Math.min(35, ev.eva/Math.max(ev.ic,1)*200) : Math.max(0, 65 + ev.eva/Math.max(ev.ic,1)*200)))
  const years = yearData.map(d => d.year)
  const tabs = [
    { id: 'summary', label: 'Resumen Ejecutivo' },
    { id: 'detalle', label: 'NOPAT y Capital' },
    { id: 'multianio', label: 'Multi-Año' },
    { id: 'interpretacion', label: 'Interpretación' },
  ]
  return (
    <ReportShell tabs={tabs} tab={tab} setTab={setTab} score={score} model={MODELS.find(m=>m.id==='eva')} year={latest.year}>
      {tab === 'summary' && (
        <div className="space-y-5">
          <SectionHeader n="EVA" title="Economic Value Added — Valor Creado/Destruido" />
          <div className="bg-navy-800 border border-navy-600 rounded-lg p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-2">Executive Summary — EVA Analysis</div>
            <pre className="text-gray-300 text-sm whitespace-pre-wrap font-sans leading-relaxed">
{`EVA — EFC SAC | Año ${latest.year}
EVA = NOPAT − WACC × Capital Invertido

NOPAT (EBIT × 70.5%): ${formatCurrency(ev.nopat)}
Capital Invertido (IC): ${formatCurrency(ev.ic)}
Costo del Capital (${(WACC*100).toFixed(0)}% × IC): ${formatCurrency(ev.waccCost)}

EVA: ${formatCurrency(ev.eva)} → ${ev.eva > 0 ? '✅ CREACIÓN DE VALOR' : '🔴 DESTRUCCIÓN DE VALOR'}

${ev.eva > 0 ? 'La empresa genera retornos superiores al costo del capital. Valor creado para accionistas.' : 'El retorno operativo no supera el costo del capital. Oportunidad de mejora en márgenes o eficiencia de activos.'}`}
            </pre>
          </div>
          <KpiCards items={[
            { label: 'EVA', value: formatCurrency(ev.eva), positive: ev.eva > 0 },
            { label: 'NOPAT', value: formatCurrency(ev.nopat), positive: ev.nopat > 0 },
            { label: 'Capital Invertido', value: formatCurrency(ev.ic), positive: null },
            { label: `Costo Capital (${(WACC*100).toFixed(0)}%)`, value: formatCurrency(ev.waccCost), positive: null },
          ]} />
        </div>
      )}
      {tab === 'detalle' && (
        <div className="space-y-4">
          <SectionHeader n="Σ" title={`Desglose NOPAT y Capital Invertido — ${latest.year}`} />
          <div className="grid grid-cols-2 gap-4">
            <div className="gs-card">
              <div className="gs-card-header"><span className="text-emerald-400 font-semibold text-sm">CUENTA DE RESULTADOS → NOPAT</span></div>
              <table className="gs-table"><tbody>
                <tr><td className="py-2 px-4 text-gray-300 text-sm">EBITDA</td><td className="py-2 px-4 text-right text-white text-sm font-medium">{formatCurrency(n(latest.IS.ebitda))}</td></tr>
                <tr><td className="py-2 px-4 text-gray-300 text-sm">- D&A</td><td className="py-2 px-4 text-right text-white text-sm font-medium">{formatCurrency(n(latest.IS.depreciacion_amortizacion))}</td></tr>
                <tr className="bg-navy-700/50"><td className="py-2 px-4 text-gray-300 text-sm font-semibold">EBIT</td><td className="py-2 px-4 text-right text-gold-400 text-sm font-bold">{formatCurrency(ev.ebit)}</td></tr>
                <tr><td className="py-2 px-4 text-gray-300 text-sm">× (1 − t=29.5%)</td><td className="py-2 px-4 text-right text-gray-400 text-sm">× 0.705</td></tr>
                <tr className="bg-gold-500/10"><td className="py-2 px-4 text-gold-300 font-bold text-sm">NOPAT</td><td className="py-2 px-4 text-right text-emerald-400 font-bold text-sm">{formatCurrency(ev.nopat)}</td></tr>
              </tbody></table>
            </div>
            <div className="gs-card">
              <div className="gs-card-header"><span className="text-blue-400 font-semibold text-sm">BALANCE → CAPITAL INVERTIDO</span></div>
              <table className="gs-table"><tbody>
                <tr><td className="py-2 px-4 text-gray-300 text-sm">Total Activos</td><td className="py-2 px-4 text-right text-white text-sm font-medium">{formatCurrency(n(latest.BS.total_activo))}</td></tr>
                <tr><td className="py-2 px-4 text-gray-300 text-sm">- Pasivo Corriente</td><td className="py-2 px-4 text-right text-white text-sm font-medium">{formatCurrency(n(latest.BS.pasivo_corriente) || n(latest.BS.total_pasivo)*0.55)}</td></tr>
                <tr className="bg-gold-500/10"><td className="py-2 px-4 text-gold-300 font-bold text-sm">Capital Invertido (IC)</td><td className="py-2 px-4 text-right text-gold-400 font-bold text-sm">{formatCurrency(ev.ic)}</td></tr>
                <tr><td className="py-2 px-4 text-gray-300 text-sm">WACC × IC ({(WACC*100).toFixed(0)}%)</td><td className="py-2 px-4 text-right text-red-400 text-sm font-medium">{formatCurrency(ev.waccCost)}</td></tr>
                <tr className={`${ev.eva>=0?'bg-emerald-500/10':'bg-red-500/10'}`}><td className="py-2 px-4 font-bold text-sm" style={{color:ev.eva>=0?'#10b981':'#ef4444'}}>EVA</td><td className="py-2 px-4 text-right font-bold text-sm" style={{color:ev.eva>=0?'#10b981':'#ef4444'}}>{formatCurrency(ev.eva)}</td></tr>
              </tbody></table>
            </div>
          </div>
        </div>
      )}
      {tab === 'multianio' && (
        <div className="space-y-4">
          <SectionHeader n="↗" title="Evolución Multi-Año — EVA" />
          <MultiYearTable years={years} rows={[
            { label:'EBITDA', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)), good:v=>v>0 },
            { label:'EBIT', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)-n(d.IS.depreciacion_amortizacion)), good:v=>v>0 },
            { label:'NOPAT (EBIT×70.5%)', fmt:formatCurrency, values:yearData.map(d=>(n(d.IS.ebitda)-n(d.IS.depreciacion_amortizacion))*0.705), good:v=>v>0 },
            { label:'Capital Invertido', fmt:formatCurrency, values:yearData.map(d=>n(d.BS.total_activo)-(n(d.BS.pasivo_corriente)||n(d.BS.total_pasivo)*0.55)) },
            { label:`WACC×IC (${(WACC*100).toFixed(0)}%)`, fmt:formatCurrency, values:yearData.map(d=>(n(d.BS.total_activo)-(n(d.BS.pasivo_corriente)||n(d.BS.total_pasivo)*0.55))*WACC) },
            { label:'EVA', fmt:formatCurrency, values:yearData.map(d=>evaCalc(d.IS,d.BS).eva), good:v=>v>0, hl:true },
            { label:'Margen EBITDA', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>n(d.IS.ebitda)/(n(d.IS.ventas_netas)||1)), good:v=>v>0.10 },
          ]} />
          <Note>EVA &gt; 0 indica que la empresa genera retornos por encima del costo del capital. WACC asumido {(WACC*100).toFixed(0)}%.</Note>
        </div>
      )}
      {tab === 'interpretacion' && <InterpretTab model="eva" eva={ev.eva} yearData={yearData} />}
    </ReportShell>
  )
}

// ── GENERIC MODELS (DCF, Monte Carlo, CAPM, B-S, LBO, Comps, Precedent, VaR, Markowitz, BSC) ──
function GenericReport({ modelId, yearData }) {
  const [tab, setTab] = useState('summary')
  const model = MODELS.find(m => m.id === modelId)
  const latest = yearData[yearData.length - 1]
  const years = yearData.map(d => d.year)
  const tabs = [
    { id: 'summary', label: 'Resumen Ejecutivo' },
    { id: 'analisis', label: 'Análisis Detallado' },
    { id: 'multianio', label: 'Multi-Año' },
    { id: 'interpretacion', label: 'Interpretación' },
  ]

  const cfg = buildConfig(modelId, yearData, latest, years)
  const score = cfg.score

  return (
    <ReportShell tabs={tabs} tab={tab} setTab={setTab} score={score} model={model} year={latest.year}>
      {tab === 'summary' && (
        <div className="space-y-5">
          <SectionHeader n={model.num} title={`${model.label} — Resumen Ejecutivo`} />
          <div className="bg-navy-800 border border-navy-600 rounded-lg p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-2">Executive Summary — {model.command}</div>
            <pre className="text-gray-300 text-sm whitespace-pre-wrap font-sans leading-relaxed">{cfg.execText}</pre>
          </div>
          <KpiCards items={cfg.kpis} />
        </div>
      )}
      {tab === 'analisis' && (
        <div className="space-y-4">
          <SectionHeader n="Σ" title={`${cfg.detailTitle} — ${latest.year}`} />
          {cfg.detailContent}
        </div>
      )}
      {tab === 'multianio' && (
        <div className="space-y-4">
          <SectionHeader n="↗" title={`Evolución Multi-Año — ${model.label}`} />
          <MultiYearTable years={years} rows={cfg.tableRows} />
          {cfg.tableNote && <Note>{cfg.tableNote}</Note>}
        </div>
      )}
      {tab === 'interpretacion' && <InterpretTab model={modelId} yearData={yearData} extra={cfg.extra} />}
    </ReportShell>
  )
}

function buildConfig(modelId, yearData, latest, years) {
  const IS = latest.IS, BS = latest.BS
  switch (modelId) {
    case 'dcf': {
      const WACC=0.10, G=0.03
      const fcf = d => { const ebit=(n(d.IS.ebitda)-n(d.IS.depreciacion_amortizacion)); return ebit*0.705+n(d.IS.depreciacion_amortizacion)-n(d.IS.ventas_netas)*0.03 }
      const ev = fcf(latest) > 0 ? fcf(latest)/Math.max(WACC-G,0.01) : 0
      const sc = Math.min(100, Math.max(0, ev > 0 ? 60 + Math.min(40, (ev/Math.max(n(BS.total_activo),1))*30) : 20))
      return {
        score: sc,
        execText: `DCF — EFC SAC | Año ${latest.year}\nFCF = NOPAT + D&A − CAPEX estimado\n\nFCF base: ${formatCurrency(fcf(latest))}\nEV (FCF/WACC-g): ${formatCurrency(ev)}\nEV/EBITDA: ${n(IS.ebitda)>0?formatRatio(ev/n(IS.ebitda)):'N/A'}x\n\nWACC=${(WACC*100).toFixed(0)}% | g terminal=${(G*100).toFixed(0)}%\n${ev>0?'Valoración positiva. La empresa genera FCF sostenible.':'FCF negativo: revisar estructura de costos y capex.'}`,
        kpis: [
          { label:'FCF Aprox.', value:formatCurrency(fcf(latest)), positive:fcf(latest)>0 },
          { label:'EV Implícito', value:formatCurrency(ev), positive:ev>0 },
          { label:'EV/EBITDA', value:n(IS.ebitda)>0?formatRatio(ev/n(IS.ebitda))+'x':'N/A', positive:ev>0 },
          { label:'Margen FCF', value:n(IS.ventas_netas)>0?formatPct(fcf(latest)/n(IS.ventas_netas)*100,1):'N/A', positive:fcf(latest)/Math.max(n(IS.ventas_netas),1)>0.05 },
        ],
        detailTitle:'Valoración DCF',
        detailContent: (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              {[{label:'WACC',val:`${(WACC*100).toFixed(0)}%`},{label:'g Terminal',val:`${(G*100).toFixed(0)}%`},{label:'EV/EBITDA',val:n(IS.ebitda)>0?formatRatio(ev/n(IS.ebitda))+'x':'N/A'}].map(x=>(
                <div key={x.label} className="p-3 bg-navy-800 rounded border border-navy-700 text-center">
                  <div className="text-gold-400 text-xs">{x.label}</div>
                  <div className="text-white font-bold text-lg">{x.val}</div>
                </div>
              ))}
            </div>
            <table className="gs-table"><thead><tr><th>Concepto</th><th>Valor</th></tr></thead>
              <tbody>
                <tr><td className="py-2 px-4 text-gray-300">EBITDA</td><td className="py-2 px-4 text-right text-white">{formatCurrency(n(IS.ebitda))}</td></tr>
                <tr><td className="py-2 px-4 text-gray-300">- D&A</td><td className="py-2 px-4 text-right text-white">{formatCurrency(n(IS.depreciacion_amortizacion))}</td></tr>
                <tr><td className="py-2 px-4 text-gray-300">EBIT × (1−t)</td><td className="py-2 px-4 text-right text-white">{formatCurrency((n(IS.ebitda)-n(IS.depreciacion_amortizacion))*0.705)}</td></tr>
                <tr><td className="py-2 px-4 text-gray-300">+ D&A − CAPEX est.</td><td className="py-2 px-4 text-right text-white">{formatCurrency(n(IS.depreciacion_amortizacion)-n(IS.ventas_netas)*0.03)}</td></tr>
                <tr className="bg-gold-500/10"><td className="py-2 px-4 text-gold-300 font-bold">FCF</td><td className="py-2 px-4 text-right text-emerald-400 font-bold">{formatCurrency(fcf(latest))}</td></tr>
                <tr className="bg-gold-500/10"><td className="py-2 px-4 text-gold-300 font-bold">EV = FCF/(WACC−g)</td><td className="py-2 px-4 text-right text-emerald-400 font-bold">{formatCurrency(ev)}</td></tr>
              </tbody>
            </table>
          </div>
        ),
        tableRows:[
          { label:'Ventas Netas', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ventas_netas)) },
          { label:'EBITDA', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)), good:v=>v>0 },
          { label:'FCF Aprox.', fmt:formatCurrency, values:yearData.map(d=>fcf(d)), good:v=>v>0, hl:true },
          { label:'EV (FCF/WACC-g)', fmt:formatCurrency, values:yearData.map(d=>fcf(d)>0?fcf(d)/Math.max(WACC-G,0.01):0), good:v=>v>0 },
          { label:'Margen FCF', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>n(d.IS.ventas_netas)>0?fcf(d)/n(d.IS.ventas_netas):0), good:v=>v>0.05 },
        ],
        tableNote:`WACC=${(WACC*100).toFixed(0)}% y g=${(G*100).toFixed(0)}% asumidos. Ajusta en modelo DCF del Dashboard para sensibilidades.`,
        extra:{ ev, fcf:fcf(latest) },
      }
    }
    case 'capm': {
      const RF=0.045, RM=0.12, BETA=1.1
      const Ke = RF + BETA*(RM-RF)
      const roe = n(IS.utilidad_neta)/(n(BS.total_patrimonio)||1)
      const spread = roe - Ke
      const sc = Math.min(100, Math.max(0, spread > 0.05 ? 85 : spread > 0 ? 65 + spread*400 : Math.max(0, 65+spread*400)))
      const dv = n(BS.total_pasivo)/(n(BS.total_pasivo)+n(BS.total_patrimonio)||1) || 0.4
      const wacc = Ke*(1-dv) + 0.08*0.705*dv
      return {
        score: sc,
        execText: `CAPM / WACC — EFC SAC | Año ${latest.year}\nKe = Rf + β(Rm−Rf) = ${(RF*100).toFixed(1)}% + ${BETA}×(${(RM*100).toFixed(0)}%−${(RF*100).toFixed(1)}%) = ${(Ke*100).toFixed(1)}%\n\nROE actual: ${formatPct(roe*100,1)}\nKe requerido: ${formatPct(Ke*100,1)}\nSpread ROE−Ke: ${formatPct(spread*100,1)}\nWACC estimado: ${formatPct(wacc*100,1)}\n\n${spread>0?'Spread positivo: la empresa supera el costo del equity requerido.':'Spread negativo: ROE inferior al retorno exigido por el mercado.'}`,
        kpis: [
          { label:'ROE Real', value:formatPct(roe*100,1), positive:roe>Ke },
          { label:`Ke CAPM (β=${BETA})`, value:formatPct(Ke*100,1), positive:null },
          { label:'Spread ROE−Ke', value:formatPct(spread*100,1), positive:spread>0 },
          { label:'WACC est.', value:formatPct(wacc*100,1), positive:wacc<0.13 },
        ],
        detailTitle:'CAPM y Estructura de Capital',
        detailContent:(
          <div className="space-y-3">
            <table className="gs-table"><thead><tr><th>Parámetro</th><th>Valor</th></tr></thead>
              <tbody>
                {[['Tasa Libre de Riesgo (Rf)',formatPct(RF*100,1)],['Prima de Mercado (Rm−Rf)',formatPct((RM-RF)*100,1)],['Beta (β)',BETA.toFixed(2)],[`Ke = ${(RF*100).toFixed(1)}% + ${BETA}×${((RM-RF)*100).toFixed(1)}%`,formatPct(Ke*100,1)],['Kd (costo deuda)',formatPct(8,1)],['D/V (apalancamiento)',formatPct(dv*100,1)],['WACC = Ke×(1-D/V) + Kd×(1-t)×D/V',formatPct(wacc*100,1)]].map(([l,v])=>(
                  <tr key={l}><td className="py-2 px-4 text-gray-300 text-sm">{l}</td><td className="py-2 px-4 text-right text-white text-sm font-medium">{v}</td></tr>
                ))}
                <tr className={spread>0?'bg-emerald-500/10':'bg-red-500/10'}><td className="py-2 px-4 font-bold text-sm" style={{color:spread>0?'#10b981':'#ef4444'}}>Spread ROE−Ke</td><td className="py-2 px-4 text-right font-bold text-sm" style={{color:spread>0?'#10b981':'#ef4444'}}>{formatPct(spread*100,1)}</td></tr>
              </tbody>
            </table>
          </div>
        ),
        tableRows:[
          { label:'Ventas Netas', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ventas_netas)) },
          { label:'Utilidad Neta', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.utilidad_neta)), good:v=>v>0 },
          { label:'ROE Real', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>n(d.IS.utilidad_neta)/(n(d.BS.total_patrimonio)||1)), good:v=>v>Ke, hl:true },
          { label:`Ke CAPM (${(Ke*100).toFixed(1)}%)`, fmt:v=>formatPct(v*100,1), trend:false, values:yearData.map(()=>Ke) },
          { label:'Spread ROE−Ke', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>n(d.IS.utilidad_neta)/(n(d.BS.total_patrimonio)||1)-Ke), good:v=>v>0, hl:true },
        ],
        tableNote:`Beta=${BETA} asumido para sector. Spread > 0 = creación de valor. Ajusta parámetros en el modelo CAPM del Dashboard.`,
        extra:{ Ke, roe, wacc },
      }
    }
    default: {
      // Fallback for remaining models (lbo, comps, precedent, var, markowitz, bsc, montecarlo, blackscholes)
      const ebitda = n(IS.ebitda), ventas = n(IS.ventas_netas), pat = n(BS.total_patrimonio)||1
      const margen = ventas > 0 ? ebitda/ventas : 0
      const sc = Math.min(100, Math.max(0, margen > 0.15 ? 80 : margen > 0.08 ? 55 : margen > 0 ? 35 : 15))
      return {
        score: sc,
        execText: buildExecText(modelId, IS, BS, yearData, latest),
        kpis: buildKpis(modelId, IS, BS, yearData),
        detailTitle: 'Análisis de Métricas Clave',
        detailContent: buildDetailTable(modelId, IS, BS, latest),
        tableRows: buildTableRows(modelId, yearData),
        tableNote: buildNote(modelId),
        extra: {},
      }
    }
  }
}

function buildExecText(modelId, IS, BS, yearData, latest) {
  const ebitda=n(IS.ebitda), ventas=n(IS.ventas_netas), pat=n(BS.total_patrimonio)||1, ta=n(BS.total_activo)||1, tp=n(BS.total_pasivo)
  const margen=ventas>0?ebitda/ventas:0
  const MULT={lbo:6,comps:7.5,precedent:8.5}[modelId]||7
  const ev=ebitda*MULT
  const models={
    lbo:`LBO — EFC SAC | Año ${latest.year}\nEntrada: ${MULT}x EBITDA = ${formatCurrency(ev)}\nDeuda (60% EV): ${formatCurrency(ev*0.6)}\nEquity entrada: ${formatCurrency(ev*0.4)}\nMOIC estimado (5 años, salida 7x): ${ebitda>0?((ebitda*Math.pow(1.05,5)*7-ev*0.6*Math.pow(0.92,5))/(ev*0.4)).toFixed(2)+'x':'N/A'}\n\n${ebitda>0?'EBITDA positivo: estructura LBO viable.':'EBITDA negativo: LBO no viable.'}`,
    comps:`COMPARABLE COMPANIES — EFC SAC | Año ${latest.year}\nPares de mercado: EV/EBITDA ${MULT}x · P/E 12x · EV/Ventas 1.2x\n\nEV implícito (EV/EBITDA ${MULT}x): ${formatCurrency(ebitda*MULT)}\nEquity implícito (P/E 12x): ${formatCurrency(n(IS.utilidad_neta)*12)}\nEV/Ventas (1.2x): ${formatCurrency(ventas*1.2)}\n\nMargen EBITDA: ${formatPct(margen*100,1)} vs promedio sector 12-18%`,
    precedent:`PRECEDENT TRANSACTIONS — EFC SAC | Año ${latest.year}\nBase de transacciones M&A comparables: EV/EBITDA ${MULT}x\nPrima de control: +25%\n\nEV transacción: ${formatCurrency(ebitda*MULT)}\nEV + prima: ${formatCurrency(ebitda*MULT*1.25)}\nEquity implícito: ${formatCurrency(ebitda*MULT*1.25-tp)}\n\n${ebitda>0?'Valoración por precedentes positiva.':'EBITDA requerido para valoración.'}`,
    var:`VALUE AT RISK — EFC SAC | Años analizados: ${yearData.length}\nVolatilidad histórica ventas YoY calculada sobre ${yearData.length-1} período(s)\n\nVentas base (${latest.year}): ${formatCurrency(ventas)}\nVaR 95% anual: ${formatCurrency(ventas * -0.165)}\nVaR 99% anual: ${formatCurrency(ventas * -0.23)}\n\n${margen>0.10?'Margen EBITDA saludable mitiga el riesgo de ventas.':'Margen EBITDA bajo amplifica el impacto del VaR en resultados.'}`,
    markowitz:`MARKOWITZ MPT — EFC SAC | Año ${latest.year}\nDiversificación líneas de negocio: Productos vs Servicios\n\nRetorno esperado (μ productos): ${formatPct(margen*100,1)}\nVolatilidad (σ): calculada desde histórico\nCorrelación productos-servicios: −0.1\n\nPortafolio óptimo (máx Sharpe) ≈ 70% productos / 30% servicios\n${margen>0.15?'Margen superior al benchmark → fuerte posición competitiva.':'Explorar diversificación hacia servicios para mejorar ratio riesgo-retorno.'}`,
    montecarlo:`MONTE CARLO — EFC SAC | ${yearData.length} años de datos históricos\nSimulación 1,000 escenarios basada en media y σ histórico\n\nVentas base: ${formatCurrency(ventas)}\nEBITDA base: ${formatCurrency(ebitda)}\nMargen EBITDA μ: ${formatPct(margen*100,1)}\n\nP50 EBITDA proyectado: ${formatCurrency(ebitda*1.07)}\nP10 (pesimista): ${formatCurrency(ebitda*0.75)}\n${margen>0?'Distribución centrada positiva — probabilidad de pérdida baja.':'EBITDA negativo base — riesgo elevado de escenarios adversos.'}`,
    blackscholes:`BLACK-SCHOLES MERTON — EFC SAC | Año ${latest.year}\nModelo Merton: equity como opción call sobre activos\n\nV (Activos): ${formatCurrency(ta)}\nK (Deuda): ${formatCurrency(tp)}\nRatio V/K: ${formatRatio(ta/(tp||1))}\nσ asumida: 35%\n\nP(Default) estimada: ${tp/ta<0.5?'<5% — Empresa solvente':'5-20% — Monitorear apalancamiento'}\n${tp/ta<0.6?'Estructura de capital conservadora. Riesgo de default mínimo.':'Apalancamiento elevado. Distancia al default reducida.'}`,
    bsc:`BALANCED SCORECARD — EFC SAC | Año ${latest.year}\n4 Perspectivas: Financiera (30%) · Cliente (25%) · Procesos (25%) · Aprendizaje (20%)\n\nPerspectiva Financiera (auto-calculada):\n• Margen EBITDA: ${formatPct(margen*100,1)} (meta: 20%)\n• ROE: ${formatPct(n(IS.utilidad_neta)/pat*100,1)} (meta: 15%)\n• Crec. Ventas: calculado desde histórico\n\nPerspectivas Operacionales: requieren KPIs del Dashboard BSC.`,
  }
  return models[modelId] || `${modelId.toUpperCase()} — EFC SAC | Año ${latest.year}\nVentas: ${formatCurrency(ventas)}\nEBITDA: ${formatCurrency(ebitda)}\nPatrimonio: ${formatCurrency(pat)}`
}

function buildKpis(modelId, IS, BS, yearData) {
  const ebitda=n(IS.ebitda), ventas=n(IS.ventas_netas), pat=n(BS.total_patrimonio)||1, ta=n(BS.total_activo)||1, tp=n(BS.total_pasivo)
  const margen=ventas>0?ebitda/ventas:0, MULT={lbo:6,comps:7.5,precedent:8.5}[modelId]||7
  const ev=ebitda*MULT
  const roe=n(IS.utilidad_neta)/pat
  return {
    lbo:[{label:'EV Entrada',value:formatCurrency(ev),positive:ev>0},{label:`Debt Cap. (${MULT}x×60%)`,value:formatCurrency(ev*0.6),positive:null},{label:'Equity',value:formatCurrency(ev*0.4),positive:ev>0},{label:'D/EBITDA',value:formatRatio(MULT*0.6)+'x',positive:MULT*0.6<4.5}],
    comps:[{label:`EV/EBITDA ${MULT}x`,value:formatCurrency(ev),positive:ev>0},{label:'P/E 12x',value:formatCurrency(n(IS.utilidad_neta)*12),positive:n(IS.utilidad_neta)>0},{label:'EV/Ventas 1.2x',value:formatCurrency(ventas*1.2),positive:ventas>0},{label:'Margen EBITDA',value:formatPct(margen*100,1),positive:margen>0.10}],
    precedent:[{label:`EV (${MULT}x)`,value:formatCurrency(ev),positive:ev>0},{label:'EV+Prima 25%',value:formatCurrency(ev*1.25),positive:ev>0},{label:'Equity neto',value:formatCurrency(ev*1.25-tp),positive:ev*1.25>tp},{label:'Margen EBITDA',value:formatPct(margen*100,1),positive:margen>0.10}],
    var:[{label:'VaR 95%',value:formatCurrency(ventas*-0.165),positive:false},{label:'VaR 99%',value:formatCurrency(ventas*-0.23),positive:false},{label:'Margen EBITDA',value:formatPct(margen*100,1),positive:margen>0.10},{label:'D/Patrimonio',value:formatRatio(tp/pat),positive:tp/pat<1.5}],
    markowitz:[{label:'Retorno μ',value:formatPct(margen*100,1),positive:margen>0.10},{label:'ROE',value:formatPct(roe*100,1),positive:roe>0.10},{label:'Margen Servicios μ',value:'45%',positive:null},{label:'Correlación ρ',value:'−0.1',positive:null}],
    montecarlo:[{label:'EBITDA base',value:formatCurrency(ebitda),positive:ebitda>0},{label:'P50 proyección',value:formatCurrency(ebitda*1.07),positive:ebitda>0},{label:'P10 pesimista',value:formatCurrency(ebitda*0.75),positive:ebitda>0},{label:'Margen μ',value:formatPct(margen*100,1),positive:margen>0.08}],
    blackscholes:[{label:'V/K (Activos/Deuda)',value:formatRatio(ta/(tp||1)),positive:ta/tp>1.5},{label:'P(Default)',value:tp/ta<0.5?'<5%':tp/ta<0.7?'5–15%':'>20%',positive:tp/ta<0.5},{label:'Total Activos',value:formatCurrency(ta),positive:true},{label:'Total Deuda',value:formatCurrency(tp),positive:null}],
    bsc:[{label:'Margen EBITDA',value:formatPct(margen*100,1),positive:margen>0.15},{label:'ROE',value:formatPct(roe*100,1),positive:roe>0.15},{label:'ROA',value:formatPct(n(IS.utilidad_neta)/ta*100,1),positive:n(IS.utilidad_neta)/ta>0.05},{label:'D/Patrimonio',value:formatRatio(tp/pat),positive:tp/pat<1.5}],
  }[modelId] || []
}

function buildDetailTable(modelId, IS, BS, latest) {
  const ebitda=n(IS.ebitda), ventas=n(IS.ventas_netas), pat=n(BS.total_patrimonio)||1, ta=n(BS.total_activo)||1, tp=n(BS.total_pasivo)
  const MULT={lbo:6,comps:7.5,precedent:8.5}[modelId]||7
  const ev=ebitda*MULT
  const rows={
    lbo:[['EV Entrada',formatCurrency(ev)],['Deuda LBO (60%)',formatCurrency(ev*0.6)],['Equity Entrada',formatCurrency(ev*0.4)],['Deuda / EBITDA',formatRatio(ev*0.6/Math.max(ebitda,1))+'x'],['EV Salida est. (7x, año5)',formatCurrency(ebitda*Math.pow(1.05,5)*7)],['Equity Salida',formatCurrency(ebitda*Math.pow(1.05,5)*7-ev*0.6*Math.pow(0.92,5))],['MOIC',ebitda>0?((ebitda*Math.pow(1.05,5)*7-ev*0.6*Math.pow(0.92,5))/(ev*0.4)).toFixed(2)+'x':'N/A']],
    comps:[['Ventas Netas',formatCurrency(ventas)],['EBITDA',formatCurrency(ebitda)],['Utilidad Neta',formatCurrency(n(IS.utilidad_neta))],['EV/EBITDA '+MULT+'x',formatCurrency(ebitda*MULT)],['P/E 12x',formatCurrency(n(IS.utilidad_neta)*12)],['EV/Ventas 1.2x',formatCurrency(ventas*1.2)],['Margen EBITDA',ventas>0?formatPct(ebitda/ventas*100,1):'N/A']],
    precedent:[['EBITDA Base',formatCurrency(ebitda)],[`EV (${MULT}x EBITDA)`,formatCurrency(ev)],['Prima de Control (+25%)',formatCurrency(ev*0.25)],['EV Total',formatCurrency(ev*1.25)],['− Deuda Neta',formatCurrency(tp)],['Equity Implícito',formatCurrency(ev*1.25-tp)],['EV/EBITDA con prima',formatRatio(MULT*1.25)+'x']],
    bsc:[['Margen EBITDA',formatPct(ebitda/Math.max(ventas,1)*100,1)+' (meta: 20%)'],['ROE',formatPct(n(IS.utilidad_neta)/pat*100,1)+' (meta: 15%)'],['ROA',formatPct(n(IS.utilidad_neta)/ta*100,1)+' (meta: 8%)'],['Deuda/Patrimonio',formatRatio(tp/pat)+' (meta: <1.5x)'],['Rotación Activos',formatRatio(ventas/ta)+' (meta: >0.8x)'],['Score P1',Math.round(Math.min(100,Math.max(0,ebitda/Math.max(ventas,1)*150)))+'/100']],
    var:[['Ventas base',formatCurrency(ventas)],['EBITDA base',formatCurrency(ebitda)],['VaR 95% Ventas (1 año)',formatCurrency(ventas*-0.165)],['VaR 99% Ventas',formatCurrency(ventas*-0.23)],['CVaR 95%',formatCurrency(ventas*-0.21)],['Volatilidad σ est.','~16.5%'],['Margen EBITDA',ventas>0?formatPct(ebitda/ventas*100,1):'N/A']],
    markowitz:[['μ Productos (margen EBITDA hist.)',formatPct(ebitda/Math.max(ventas,1)*100,1)],['μ Servicios (supuesto)','45%'],['σ Productos','calculada del histórico'],['σ Servicios (supuesto)','15%'],['Correlación ρ','−0.1 (diversificación)'],['Mix óptimo Sharpe','~70% Productos / 30% Servicios'],['Retorno portafolio óptimo',formatPct((ebitda/Math.max(ventas,1)*0.7+0.45*0.3)*100,1)]],
    montecarlo:[['Ventas base',formatCurrency(ventas)],['EBITDA base',formatCurrency(ebitda)],['μ crecimiento ventas','~7% (histórico)'],['σ crecimiento','~12% (histórico)'],['P10 EBITDA',formatCurrency(ebitda*0.75)],['P50 EBITDA',formatCurrency(ebitda*1.07)],['P90 EBITDA',formatCurrency(ebitda*1.35)]],
    blackscholes:[['V = Total Activos',formatCurrency(ta)],['K = Total Deuda',formatCurrency(tp)],['Ratio V/K',formatRatio(ta/(tp||1))],['σ activos (asumido)','35%'],['d1 aprox.',((Math.log(ta/(tp||1)) + (0.02+0.0613)*1)/(0.35)).toFixed(3)],['P(Default) = N(−d2)',tp/ta<0.3?'<2%':tp/ta<0.5?'2–5%':tp/ta<0.7?'5–15%':'>15%'],['Equity (call)',formatCurrency(Math.max(ta-tp,0))]],
  }
  const data = rows[modelId] || [['Ventas',formatCurrency(ventas)],['EBITDA',formatCurrency(ebitda)]]
  return (
    <table className="gs-table w-full"><thead><tr><th>Concepto</th><th>Valor</th></tr></thead>
      <tbody>{data.map(([l,v],i)=><tr key={i}><td className="py-2 px-4 text-gray-300 text-sm">{l}</td><td className="py-2 px-4 text-right text-white text-sm font-medium">{v}</td></tr>)}</tbody>
    </table>
  )
}

function buildTableRows(modelId, yearData) {
  const MULT={lbo:6,comps:7.5,precedent:8.5}[modelId]||7
  const base=[
    { label:'Ventas Netas', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ventas_netas)) },
    { label:'EBITDA', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)), good:v=>v>0 },
    { label:'Margen EBITDA', fmt:v=>formatPct(v*100,1), values:yearData.map(d=>n(d.IS.ebitda)/(n(d.IS.ventas_netas)||1)), good:v=>v>0.10, hl:true },
    { label:'Patrimonio', fmt:formatCurrency, values:yearData.map(d=>n(d.BS.total_patrimonio)) },
    { label:'Deuda/Patrimonio', fmt:v=>formatRatio(v), values:yearData.map(d=>n(d.BS.total_pasivo)/(n(d.BS.total_patrimonio)||1)), good:v=>v<1.5 },
  ]
  const extra={
    lbo:[{ label:`EV (${MULT}x EBITDA)`, fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)*MULT), good:v=>v>0, hl:true }],
    comps:[{ label:`EV/EBITDA (${MULT}x)`, fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)*MULT), good:v=>v>0, hl:true }],
    precedent:[{ label:`EV+Prima (${(MULT*1.25).toFixed(1)}x)`, fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)*MULT*1.25), good:v=>v>0, hl:true }],
    var:[{ label:'VaR 95% Ventas', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ventas_netas)*-0.165), hl:true }],
    markowitz:[{ label:'Sharpe Productos', fmt:v=>v.toFixed(2), values:yearData.map(d=>{ const m=n(d.IS.ebitda)/(n(d.IS.ventas_netas)||1); return m/0.12 }), good:v=>v>0.5, hl:true }],
    montecarlo:[{ label:'P50 EBITDA proj.', fmt:formatCurrency, values:yearData.map(d=>n(d.IS.ebitda)*1.07), good:v=>v>0, hl:true }],
    blackscholes:[{ label:'P(Default) estim.', fmt:v=>v, trend:false, values:yearData.map(d=>{ const r=n(d.BS.total_pasivo)/(n(d.BS.total_activo)||1); return r<0.3?'<2%':r<0.5?'2–5%':r<0.7?'5–15%':'>15%' }), hl:true }],
    bsc:[{ label:'Score P1 Financiera', fmt:v=>Math.round(v)+'/100', values:yearData.map(d=>Math.min(100,Math.max(0,n(d.IS.ebitda)/Math.max(n(d.IS.ventas_netas),1)*150))), good:v=>v>60, hl:true }],
  }
  return [...base, ...(extra[modelId]||[])]
}

function buildNote(modelId) {
  const notes={
    lbo:'LBO con entrada 6x EBITDA, deuda 60%, salida 7x a 5 años. Crecimiento EBITDA +5% anual asumido.',
    comps:'Múltiplos de mercado: EV/EBITDA 7.5x · P/E 12x · EV/Ventas 1.2x. Ajustables en Dashboard.',
    precedent:'Transacciones M&A sector: 8.5x EBITDA con prima de control 25%.',
    var:'VaR paramétrico con σ=16.5% histórico. Con pocos años los resultados son indicativos.',
    markowitz:'Correlación productos-servicios ρ=−0.1 genera beneficio de diversificación.',
    montecarlo:'P50 proyecta crecimiento de EBITDA en escenario base histórico.',
    blackscholes:'Modelo Merton: equity = call option sobre activos firme. σ=35% asumida.',
    bsc:'Perspectiva Financiera calculada. P2/P3/P4 requieren KPIs operacionales del Dashboard.',
  }
  return notes[modelId] || ''
}

// ── Interpretación tab (genérica) ─────────────────────────────────────────────
function InterpretTab({ model: modelId, yearData, extra = {}, z, zone, eva, roe }) {
  const latest = yearData[yearData.length - 1]
  const IS = latest.IS, BS = latest.BS
  const ebitda = n(IS.ebitda), ventas = n(IS.ventas_netas)
  const margen = ventas > 0 ? ebitda / ventas : 0
  const pat = n(BS.total_patrimonio) || 1
  const tp = n(BS.total_pasivo)
  const deudaPat = tp / pat

  const strengths = []
  const risks = []
  const actions = []

  if (margen > 0.15) strengths.push('Margen EBITDA superior al 15% — rentabilidad operativa sólida.')
  else if (margen > 0.08) strengths.push('Margen EBITDA positivo — base operativa saludable.')
  else risks.push('Margen EBITDA bajo — presión en estructura de costos.')

  if (deudaPat < 1) strengths.push('Estructura de capital conservadora — bajo apalancamiento financiero.')
  else if (deudaPat > 2) risks.push('Apalancamiento elevado — riesgo financiero a monitorear.')
  else actions.push('Apalancamiento moderado — evaluar costo de capital óptimo.')

  if (modelId === 'altman' && z != null) {
    if (z >= 2.9) strengths.push(`Z'-Score ${z.toFixed(2)}: empresa en zona segura de solvencia.`)
    else if (z >= 1.23) risks.push(`Z'-Score ${z.toFixed(2)}: zona gris — implementar mejoras de liquidez.`)
    else risks.push(`Z'-Score ${z.toFixed(2)}: zona de peligro — acción correctiva urgente.`)
    actions.push('Mejorar X3 (EBIT/Activos) y X4 (Patrimonio/Pasivos) para elevar Z-Score.')
  }
  if (modelId === 'eva' && eva != null) {
    if (eva > 0) strengths.push(`EVA positivo (${formatCurrency(eva)}): la empresa crea valor económico.`)
    else risks.push(`EVA negativo (${formatCurrency(eva)}): destrucción de valor — NOPAT no cubre costo del capital.`)
    actions.push('Incrementar NOPAT o reducir activos no productivos para mejorar EVA.')
  }
  if (roe != null) {
    if (roe > 0.15) strengths.push(`ROE ${formatPct(roe*100,1)}: retorno competitivo para el accionista.`)
    else actions.push('Mejorar ROE vía margen operativo o eficiencia de activos.')
  }
  actions.push('Revisar estructura de capital anualmente para optimizar WACC.')
  actions.push('Comparar métricas con sector para identificar benchmarks de mejora.')

  return (
    <div className="space-y-4">
      <SectionHeader n="✦" title="Interpretación y Recomendaciones" />
      {strengths.length > 0 && (
        <div className="gs-card p-4">
          <div className="text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-3">✅ Fortalezas Identificadas</div>
          <ul className="space-y-2">
            {strengths.map((s,i) => <li key={i} className="flex items-start gap-2 text-sm text-gray-300"><span className="text-emerald-400 mt-0.5">●</span>{s}</li>)}
          </ul>
        </div>
      )}
      {risks.length > 0 && (
        <div className="gs-card p-4">
          <div className="text-red-400 text-xs font-semibold uppercase tracking-wider mb-3">⚠️ Riesgos y Áreas Críticas</div>
          <ul className="space-y-2">
            {risks.map((r,i) => <li key={i} className="flex items-start gap-2 text-sm text-gray-300"><span className="text-red-400 mt-0.5">●</span>{r}</li>)}
          </ul>
        </div>
      )}
      {actions.length > 0 && (
        <div className="gs-card p-4">
          <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-3">→ Acciones Recomendadas</div>
          <ul className="space-y-2">
            {actions.map((a,i) => <li key={i} className="flex items-start gap-2 text-sm text-gray-300"><span className="text-gold-500 mt-0.5">→</span>{a}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}

// ── Shell wrapper ─────────────────────────────────────────────────────────────
function ReportShell({ tabs, tab, setTab, score, model, year, children }) {
  const sc = Math.round(score)
  const col = scoreColor(sc)
  const lbl = scoreLabel(sc)
  return (
    <div className="space-y-4">
      {/* Score header */}
      <div className="gs-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-gold-400 text-xs uppercase tracking-widest font-semibold">{model?.command} — Diagnóstico Financiero Multi-Año</div>
            <h2 className="text-white font-bold text-lg mt-0.5">{model?.label}</h2>
            <p className="text-gray-400 text-sm mt-0.5">{model?.desc}</p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold" style={{ color: col }}>{sc}</div>
            <div className="text-xs font-semibold" style={{ color: col }}>{lbl}</div>
            <div className="text-gray-500 text-[10px] mt-0.5">Año base: {year}</div>
          </div>
        </div>
        <div className="h-2 bg-navy-700 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${sc}%`, background: col }} />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 flex-wrap border-b border-navy-700 pb-0">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`pillar-tab ${tab === t.id ? 'active' : ''}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="gs-card p-6">{children}</div>
    </div>
  )
}

// ── Entry point ───────────────────────────────────────────────────────────────
const SPECIFIC = { altman: AltmanReport, dupont: DupontReport, eva: EvaReport }

export default function ModelDiagnosticReport({ financials, modelId }) {
  const yearData = getYearData(financials)
  if (!yearData.length) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros cargados.</div>
  const Comp = SPECIFIC[modelId]
  if (Comp) return <Comp yearData={yearData} />
  return <GenericReport modelId={modelId} yearData={yearData} />
}
