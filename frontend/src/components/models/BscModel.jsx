import { useState } from 'react'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatPct, formatCurrency } from '../../utils/format'
import { Loader2 } from 'lucide-react'

function KpiRow({ label, value, target, unit = '', auto = false }) {
  const pct  = target > 0 ? Math.min(value / target * 100, 120) : 0
  const ok   = value >= target
  const color = ok ? '#10b981' : value >= target * 0.8 ? '#f59e0b' : '#ef4444'
  return (
    <div className="flex items-center gap-3 py-1.5 border-b border-navy-800">
      <div className="flex-1">
        <div className="flex justify-between items-center mb-0.5">
          <span className="text-gray-300 text-xs">{label} {auto && <span className="text-[9px] text-gold-500/60">auto</span>}</span>
          <span className="text-xs font-mono font-semibold" style={{ color }}>{value.toFixed(unit === '%' ? 1 : 0)}{unit}</span>
        </div>
        <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: color }} />
        </div>
        <div className="flex justify-between text-[9px] text-gray-600 mt-0.5">
          <span>0</span><span className="text-gold-500/60">meta: {target.toFixed(unit === '%' ? 1 : 0)}{unit}</span>
        </div>
      </div>
    </div>
  )
}

function NumberInput({ label, value, onChange, unit = '' }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-navy-800 gap-2">
      <span className="text-gray-300 text-xs flex-1">{label}</span>
      <div className="flex items-center gap-1">
        <input type="number" value={value} min={0} max={100} step={1}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
          className="w-16 bg-navy-700 text-white text-xs text-right px-2 py-1 rounded outline-none" />
        <span className="text-gray-400 text-xs">{unit}</span>
      </div>
    </div>
  )
}

function Perspective({ num, title, color, score, children }) {
  const bg = `${color}10`
  return (
    <div className="gs-card p-4" style={{ borderTop: `2px solid ${color}` }}>
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold" style={{ background: `${color}20`, color }}>P{num}</div>
          <span className="text-white text-sm font-semibold">{title}</span>
        </div>
        <span className="font-bold text-lg" style={{ color }}>{Math.round(score)}/100</span>
      </div>
      <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden mb-3">
        <div className="h-full rounded-full" style={{ width: `${score}%`, background: color }} />
      </div>
      {children}
    </div>
  )
}

export default function BscModel() {
  const { financials, loadingFinancials } = useModel()

  // Manual KPIs for non-financial perspectives
  const [satisfaccion,  setSatisf]  = useState(75)
  const [retencionCli,  setRetenCli] = useState(80)
  const [cuotaMercado,  setCuota]   = useState(15)
  const [onTimeDeliv,   setOTD]     = useState(85)
  const [defectos,      setDefectos]= useState(3)
  const [cicloProc,     setCiclo]   = useState(10)
  const [satisfEmpl,    setSatEmpl] = useState(70)
  const [horasCapac,    setHoras]   = useState(20)
  const [proyInnov,     setInnov]   = useState(2)

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS, allYears, allIS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const ventas   = n(IS.ventas_netas)
  const ebitda   = n(IS.ebitda)
  const ni       = n(IS.utilidad_neta)
  const ebt      = n(IS.utilidad_antes_impuestos)
  const pat      = n(BS.total_patrimonio) || 1
  const ta       = n(BS.total_activo)     || 1
  const tp       = n(BS.total_pasivo)

  const prevYear   = allYears.filter(y => y < latestYear).sort().reverse()[0]
  const prevVentas = prevYear ? n(allIS[String(prevYear)]?.ventas_netas) : 0
  const crecVentas = prevVentas > 0 ? (ventas - prevVentas) / prevVentas * 100 : 0
  const margenEBITDA = ventas > 0 ? ebitda / ventas * 100 : 0
  const roe          = ni / pat * 100
  const roa          = ni / ta  * 100
  const deudaRatio   = tp / pat

  // Scoring
  const scoreF = Math.min(100, (
    Math.max(0, Math.min(30, margenEBITDA * 1.5)) +
    Math.max(0, Math.min(25, roe > 15 ? 25 : roe > 0 ? roe * 1.5 : 0)) +
    Math.max(0, Math.min(25, crecVentas > 10 ? 25 : crecVentas > 0 ? crecVentas * 2.5 : 0)) +
    Math.max(0, Math.min(20, deudaRatio < 1 ? 20 : deudaRatio < 2 ? 10 : 5))
  ))

  const scoreC = (satisfaccion * 0.40 + retencionCli * 0.35 + Math.min(cuotaMercado * 3, 100) * 0.25)
  const scoreP = (onTimeDeliv * 0.40 + Math.max(0, (100 - defectos * 10)) * 0.30 + Math.max(0, 100 - cicloProc * 5) * 0.30)
  const scoreL = (satisfEmpl * 0.35 + Math.min(horasCapac * 2.5, 100) * 0.35 + Math.min(proyInnov * 25, 100) * 0.30)

  const overallBSC = (scoreF * 0.30 + scoreC * 0.25 + scoreP * 0.25 + scoreL * 0.20)
  const bscLabel   = overallBSC >= 75 ? 'EXCELENTE' : overallBSC >= 60 ? 'BUENO' : overallBSC >= 45 ? 'REGULAR' : 'DEFICIENTE'
  const bscColor   = overallBSC >= 75 ? '#10b981' : overallBSC >= 60 ? '#C9A84C' : overallBSC >= 45 ? '#f59e0b' : '#ef4444'

  return (
    <div className="space-y-4">
      {/* Overall Score */}
      <div className="gs-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Balanced Scorecard — {latestYear}</div>
            <div className="text-white font-bold">EFC SAC — Score Estratégico Integral</div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold" style={{ color: bscColor }}>{Math.round(overallBSC)}</div>
            <div className="text-xs font-semibold" style={{ color: bscColor }}>{bscLabel}</div>
          </div>
        </div>
        <div className="h-2 bg-navy-700 rounded-full overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${overallBSC}%`, background: bscColor }} />
        </div>
        <div className="grid grid-cols-4 gap-2 mt-3">
          {[
            { label: 'Financiera (30%)', score: scoreF, color: '#C9A84C' },
            { label: 'Cliente (25%)',    score: scoreC, color: '#3a6094' },
            { label: 'Procesos (25%)',   score: scoreP, color: '#10b981' },
            { label: 'Aprend. (20%)',    score: scoreL, color: '#6366f1' },
          ].map(({ label, score, color }) => (
            <div key={label} className="text-center">
              <div className="text-[10px] text-gray-400 mb-0.5">{label}</div>
              <div className="font-bold text-lg" style={{ color }}>{Math.round(score)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 4 Perspectives */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* P1 Financial */}
        <Perspective num={1} title="Perspectiva Financiera" color="#C9A84C" score={scoreF}>
          <KpiRow label="Margen EBITDA" value={margenEBITDA} target={20} unit="%" auto />
          <KpiRow label="ROE" value={roe} target={15} unit="%" auto />
          <KpiRow label="Crecimiento Ventas" value={crecVentas} target={8} unit="%" auto />
          <KpiRow label="Deuda / Patrimonio" value={deudaRatio} target={1.5} unit="x" auto />
          <KpiRow label="ROA" value={roa} target={8} unit="%" auto />
        </Perspective>

        {/* P2 Customer */}
        <Perspective num={2} title="Perspectiva del Cliente" color="#3a6094" score={scoreC}>
          <NumberInput label="Satisfacción del Cliente (%)" value={satisfaccion}  onChange={setSatisf}  unit="%" />
          <NumberInput label="Retención de Clientes (%)"   value={retencionCli} onChange={setRetenCli} unit="%" />
          <NumberInput label="Cuota de Mercado (%)"        value={cuotaMercado} onChange={setCuota}    unit="%" />
          <KpiRow label="Satisfacción" value={satisfaccion}  target={80} unit="%" />
          <KpiRow label="Retención"    value={retencionCli} target={85} unit="%" />
          <KpiRow label="Cuota"        value={Math.min(cuotaMercado * 3, 100)} target={100} unit="ptos" />
        </Perspective>

        {/* P3 Internal */}
        <Perspective num={3} title="Perspectiva de Procesos Internos" color="#10b981" score={scoreP}>
          <NumberInput label="Entrega a Tiempo (%)"       value={onTimeDeliv} onChange={setOTD}      unit="%" />
          <NumberInput label="Tasa Defectos / Reclamos (%)" value={defectos}  onChange={setDefectos} unit="%" />
          <NumberInput label="Ciclo de Proceso (días)"    value={cicloProc}   onChange={setCiclo}    unit="días" />
          <KpiRow label="On-Time Delivery"    value={onTimeDeliv}                         target={90} unit="%" />
          <KpiRow label="Calidad (inverso)"   value={Math.max(0, 100 - defectos * 10)}    target={95} unit="ptos" />
          <KpiRow label="Eficiencia proceso"  value={Math.max(0, 100 - cicloProc * 5)}    target={50} unit="ptos" />
        </Perspective>

        {/* P4 Learning */}
        <Perspective num={4} title="Perspectiva de Aprendizaje y Crecimiento" color="#6366f1" score={scoreL}>
          <NumberInput label="Satisfacción Empleados (%)"       value={satisfEmpl} onChange={setSatEmpl} unit="%" />
          <NumberInput label="Horas Capacitación / empleado"    value={horasCapac} onChange={setHoras}   unit="hs" />
          <NumberInput label="Proyectos de Innovación activos"  value={proyInnov}  onChange={setInnov}   unit="" />
          <KpiRow label="Satisfacción Empleados" value={satisfEmpl}                           target={75}  unit="%" />
          <KpiRow label="Capacitación"           value={Math.min(horasCapac * 2.5, 100)}      target={50}  unit="ptos" />
          <KpiRow label="Innovación"             value={Math.min(proyInnov * 25, 100)}         target={75}  unit="ptos" />
        </Perspective>
      </div>
      <div className="gs-card p-4">
        <p className="text-gray-600 text-[10px]">
          Perspectiva Financiera calculada automáticamente de los EEFF. Las demás perspectivas requieren KPIs operacionales — ingresa los valores actuales de EFC SAC para obtener el BSC completo.
        </p>
      </div>
    </div>
  )
}
