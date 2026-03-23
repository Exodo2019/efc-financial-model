import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatPct, formatRatio } from '../../utils/format'
import { Loader2 } from 'lucide-react'

function Pillar({ num, name, score, metrics }) {
  const color = score >= 70 ? '#10b981' : score >= 45 ? '#C9A84C' : '#ef4444'
  const label = score >= 70 ? 'Saludable' : score >= 45 ? 'Moderado' : 'Crítico'
  return (
    <div className="gs-card p-4">
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-gold-500/20 flex items-center justify-center">
            <span className="text-gold-400 text-[10px] font-bold">{num}</span>
          </div>
          <span className="text-white text-xs font-semibold">{name}</span>
        </div>
        <div>
          <span className="text-lg font-bold font-mono" style={{ color }}>{Math.round(score)}</span>
          <span className="text-gray-500 text-[10px] ml-1">/100</span>
        </div>
      </div>
      <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden mb-2">
        <div className="h-full rounded-full" style={{ width: `${score}%`, background: color }} />
      </div>
      <div className="space-y-0.5">
        {metrics.map(({ label: l, value }) => (
          <div key={l} className="flex justify-between">
            <span className="text-gray-500 text-[10px]">{l}</span>
            <span className="text-gray-300 text-[10px] font-mono">{value}</span>
          </div>
        ))}
      </div>
      <div className="mt-2">
        <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: `${color}20`, color }}>{label}</span>
      </div>
    </div>
  )
}

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)) }

function scoreRange(value, thresholds) {
  // thresholds: [{min, max, score}] — returns 0–100
  for (const { min, max, score } of thresholds) {
    if (value >= min && value < max) return score
  }
  return thresholds[thresholds.length - 1].score
}

export default function GsPwmModel() {
  const { financials, loadingFinancials } = useModel()
  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS, allYears, allIS, allBS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const ac   = n(BS.activo_corriente)
  const anc  = n(BS.activo_no_corriente)
  const ta   = n(BS.total_activo)
  const pc   = n(BS.pasivo_corriente)
  const plp  = n(BS.pasivo_no_corriente)
  const tp   = n(BS.total_pasivo)
  const pat  = n(BS.total_patrimonio) || 1
  const ventas = n(IS.ventas_netas)
  const cv   = n(IS.costo_ventas)
  const ub   = n(IS.utilidad_bruta)
  const ebit = n(IS.utilidad_operativa)
  const ebt  = n(IS.utilidad_antes_impuestos)
  const ni   = n(IS.utilidad_neta)
  const ebitda = n(IS.ebitda)
  const gf   = n(IS.gastos_financieros)
  const imp  = n(IS.impuesto_renta)
  const deudaFin = n(BS.obligaciones_financieras_cp) + n(BS.obligaciones_financieras_lp)

  const ratioLiq    = pc > 0 ? ac / pc : 0
  const ratioSolv   = tp > 0 ? ta / tp : 0
  const ratioDeudaPat = pat > 0 ? tp / pat : 0
  const margenEBITDA  = ventas > 0 ? ebitda / ventas * 100 : 0
  const margenNeto    = ventas > 0 ? ni / ventas * 100 : 0
  const roe           = pat > 0 ? ni / pat * 100 : 0
  const roa           = ta > 0 ? ni / ta * 100 : 0
  const rotActivos    = ta > 0 ? ventas / ta : 0
  const cobIntereses  = gf > 0 ? ebit / gf : 99
  const taxRate       = ebt > 0 ? imp / ebt : 0.295

  // Multi-year growth
  const prevYear = allYears.filter(y => y < latestYear).sort().reverse()[0]
  const prevIS   = prevYear ? allIS[String(prevYear)] : {}
  const prevVentas = n(prevIS?.ventas_netas)
  const crecVentas = prevVentas > 0 ? (ventas - prevVentas) / prevVentas * 100 : 0
  const prevEBITDA = n(prevIS?.ebitda)
  const crecEBITDA = prevEBITDA > 0 ? (ebitda - prevEBITDA) / prevEBITDA * 100 : 0

  // Capital de trabajo días
  const cxcDias  = ventas > 0 ? n(BS.cuentas_cobrar_cp || BS.activo_corriente * 0.4) / ventas * 365 : 0
  const invDias  = cv > 0 ? n(BS.inventarios || ac * 0.3) / cv * 365 : 0

  // Score pillars
  const pillars = [
    {
      num: 1, name: 'Solvencia',
      score: clamp(scoreRange(ratioSolv, [{min:2,max:99,score:85},{min:1.5,max:2,score:65},{min:1,max:1.5,score:45},{min:0,max:1,score:20}]), 0, 100),
      metrics: [
        { label: 'Activos / Pasivos', value: `${ratioSolv.toFixed(2)}x` },
        { label: 'Deuda / Patrimonio', value: `${ratioDeudaPat.toFixed(2)}x` },
        { label: 'Cobertura intereses', value: `${cobIntereses.toFixed(1)}x` },
      ]
    },
    {
      num: 2, name: 'Liquidez',
      score: clamp(scoreRange(ratioLiq, [{min:2,max:99,score:90},{min:1.5,max:2,score:75},{min:1,max:1.5,score:55},{min:0.8,max:1,score:35},{min:0,max:0.8,score:15}]), 0, 100),
      metrics: [
        { label: 'Ratio Corriente', value: `${ratioLiq.toFixed(2)}x` },
        { label: 'Activo Corriente', value: `${((ac/ta)*100).toFixed(1)}% activos` },
      ]
    },
    {
      num: 3, name: 'Rentabilidad',
      score: clamp(scoreRange(margenEBITDA, [{min:20,max:99,score:90},{min:12,max:20,score:75},{min:6,max:12,score:55},{min:0,max:6,score:35},{min:-99,max:0,score:10}]), 0, 100),
      metrics: [
        { label: 'Margen EBITDA', value: `${margenEBITDA.toFixed(1)}%` },
        { label: 'Margen Neto', value: `${margenNeto.toFixed(1)}%` },
        { label: 'ROE', value: `${roe.toFixed(1)}%` },
        { label: 'ROA', value: `${roa.toFixed(1)}%` },
      ]
    },
    {
      num: 4, name: 'Flujo de Caja',
      score: clamp(scoreRange(ebitda / (deudaFin || 1), [{min:3,max:99,score:90},{min:2,max:3,score:75},{min:1,max:2,score:55},{min:0,max:1,score:30},{min:-99,max:0,score:10}]), 0, 100),
      metrics: [
        { label: 'EBITDA', value: `${((ebitda/ventas||0)*100).toFixed(1)}% ventas` },
        { label: 'Deuda / EBITDA', value: ebitda > 0 ? `${(deudaFin/ebitda).toFixed(2)}x` : 'N/D' },
      ]
    },
    {
      num: 5, name: 'Eficiencia Operacional',
      score: clamp(scoreRange(rotActivos, [{min:1.2,max:99,score:85},{min:0.8,max:1.2,score:65},{min:0.5,max:0.8,score:50},{min:0,max:0.5,score:30}]), 0, 100),
      metrics: [
        { label: 'Rotación de Activos', value: `${rotActivos.toFixed(2)}x` },
        { label: 'Margen Bruto', value: `${((ub/ventas||0)*100).toFixed(1)}%` },
      ]
    },
    {
      num: 6, name: 'Capital de Trabajo',
      score: clamp(scoreRange(ratioLiq, [{min:1.5,max:99,score:80},{min:1,max:1.5,score:60},{min:0.8,max:1,score:40},{min:0,max:0.8,score:20}]), 0, 100),
      metrics: [
        { label: 'CxC estimado (días)', value: cxcDias > 0 ? `${cxcDias.toFixed(0)} días` : 'N/D' },
        { label: 'Inventario estimado (días)', value: invDias > 0 ? `${invDias.toFixed(0)} días` : 'N/D' },
      ]
    },
    {
      num: 7, name: 'Estructura de Capital',
      score: clamp(scoreRange(ratioDeudaPat, [{min:0,max:0.5,score:90},{min:0.5,max:1,score:75},{min:1,max:1.5,score:60},{min:1.5,max:2.5,score:40},{min:2.5,max:99,score:20}]), 0, 100),
      metrics: [
        { label: 'D/E', value: `${ratioDeudaPat.toFixed(2)}x` },
        { label: 'Deuda Financiera', value: deudaFin > 0 ? `${((deudaFin/ta)*100).toFixed(1)}% activos` : 'Sin deuda' },
        { label: 'Tasa IR efectiva', value: `${(taxRate*100).toFixed(1)}%` },
      ]
    },
    {
      num: 8, name: 'Crecimiento',
      score: clamp(scoreRange(crecVentas, [{min:15,max:99,score:90},{min:8,max:15,score:75},{min:3,max:8,score:60},{min:0,max:3,score:45},{min:-99,max:0,score:20}]), 0, 100),
      metrics: [
        { label: 'Crec. Ventas YoY', value: prevVentas > 0 ? `${crecVentas.toFixed(1)}%` : 'N/D' },
        { label: 'Crec. EBITDA YoY', value: prevEBITDA > 0 ? `${crecEBITDA.toFixed(1)}%` : 'N/D' },
      ]
    },
    {
      num: 9, name: 'Gestión de Riesgo',
      score: clamp(scoreRange(cobIntereses, [{min:5,max:99,score:90},{min:3,max:5,score:70},{min:1.5,max:3,score:50},{min:1,max:1.5,score:30},{min:0,max:1,score:10}]), 0, 100),
      metrics: [
        { label: 'Cobertura Intereses', value: `${cobIntereses.toFixed(1)}x` },
        { label: 'Endeudamiento', value: `${((tp/ta)*100).toFixed(1)}%` },
      ]
    },
    {
      num: 10, name: 'Sostenibilidad',
      score: clamp(
        allYears.filter(y => n(allIS[String(y)]?.utilidad_neta) > 0).length / Math.max(allYears.length, 1) * 100,
        10, 100
      ),
      metrics: [
        { label: 'Años con UN positiva', value: `${allYears.filter(y => n(allIS[String(y)]?.utilidad_neta) > 0).length} / ${allYears.length}` },
        { label: 'Calidad de earnings', value: margenNeto > 5 ? 'Alta' : margenNeto > 0 ? 'Moderada' : 'Baja' },
      ]
    },
  ]

  const totalScore = pillars.reduce((s, p) => s + p.score, 0) / pillars.length
  const scoreColor = totalScore >= 70 ? '#10b981' : totalScore >= 45 ? '#C9A84C' : '#ef4444'
  const scoreLabel = totalScore >= 70 ? 'SALUDABLE' : totalScore >= 45 ? 'MODERADO' : 'CRÍTICO'
  const gsRating   = totalScore >= 80 ? 'GS Tier 1 — Investment Grade' : totalScore >= 65 ? 'GS Tier 2 — Watch List' : totalScore >= 50 ? 'GS Tier 3 — Restructuring Alert' : 'GS Tier 4 — High Risk'

  return (
    <div className="space-y-4">
      {/* Header score */}
      <div className="gs-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">GS Private Wealth Diagnostic — {latestYear}</div>
            <div className="text-white font-bold text-lg mt-0.5">{gsRating}</div>
          </div>
          <div className="text-right">
            <div className="text-5xl font-bold" style={{ color: scoreColor }}>{Math.round(totalScore)}</div>
            <div className="text-xs font-semibold" style={{ color: scoreColor }}>{scoreLabel}</div>
          </div>
        </div>
        <div className="h-2 bg-navy-700 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${totalScore}%`, background: scoreColor }} />
        </div>
        <div className="flex justify-between text-[10px] text-gray-600 mt-1">
          <span>0 — Crítico</span><span>50 — Moderado</span><span>100 — Saludable</span>
        </div>
      </div>

      {/* 10 pillars grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {pillars.map(p => <Pillar key={p.num} {...p} />)}
      </div>
    </div>
  )
}
