import { useState, useEffect } from 'react'
import axios from 'axios'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts'
import { TrendingUp, TrendingDown, AlertTriangle, CheckCircle, RefreshCw, Loader2 } from 'lucide-react'
import ScoreGauge from './ScoreGauge'
import ModelSelector from './ModelSelector'
import ModelView from './ModelView'
import { formatCurrency, formatPct, formatRatio } from '../utils/format'
import toast from 'react-hot-toast'

const COLORS = ['#C9A84C', '#3a6094', '#10b981', '#f59e0b', '#6366f1']

function Sparkline({ data, color = '#C9A84C' }) {
  if (!data || data.length < 2) return null
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * 56
    const y = 18 - ((v - min) / range) * 16
    return `${x},${y}`
  }).join(' ')
  const last = data[data.length - 1]
  const lx = 56, ly = 18 - ((last - min) / range) * 16
  return (
    <svg width="56" height="18" className="overflow-visible">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
      <circle cx={lx} cy={ly} r="2.5" fill={color} />
    </svg>
  )
}

export default function Dashboard({ onNavigate }) {
  const [report, setReport] = useState(null)
  const [financials, setFinancials] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    try {
      const [repRes, finRes] = await Promise.allSettled([
        axios.get('/api/analysis/report/1'),
        axios.get('/api/analysis/financials/1'),
      ])
      if (repRes.status === 'fulfilled') setReport(repRes.value.data)
      if (finRes.status === 'fulfilled') setFinancials(finRes.value.data)
    } catch (e) {
      // no data yet
    } finally {
      setLoading(false)
    }
  }

  async function generateReport() {
    setGenerating(true)
    try {
      const res = await axios.post('/api/analysis/generate/1')
      setReport(res.data)
      toast.success('Reporte generado exitosamente')
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al generar el reporte')
    } finally {
      setGenerating(false)
    }
  }

  // Build chart data
  const years = financials?.years_available || []
  const revenueData = years.map(y => ({
    year: y,
    ventas: financials?.income_statements?.[y]?.ventas_netas || 0,
    utilidad: financials?.income_statements?.[y]?.utilidad_neta || 0,
    ebitda: financials?.income_statements?.[y]?.ebitda || 0,
  }))

  const balanceData = years.map(y => ({
    year: y,
    activos: financials?.balance_sheets?.[y]?.total_activo || 0,
    pasivos: financials?.balance_sheets?.[y]?.total_pasivo || 0,
    patrimonio: financials?.balance_sheets?.[y]?.total_patrimonio || 0,
  }))

  const assetPieData = report ? [
    { name: 'Act. Corriente', value: parseFloat(report.net_worth_analysis?.breakdown?.activos_corrientes || 0) },
    { name: 'Act. No Corriente', value: parseFloat(report.net_worth_analysis?.breakdown?.activos_no_corrientes || 0) },
  ] : []

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="animate-spin text-gold-500 mx-auto mb-3" size={32} />
          <p className="text-gray-400">Cargando datos financieros...</p>
        </div>
      </div>
    )
  }

  if (!report && !financials?.years_available?.length) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center space-y-4">
        <AlertTriangle size={40} className="text-gold-500" />
        <div>
          <h2 className="text-white font-semibold text-lg">Sin datos financieros</h2>
          <p className="text-gray-400 text-sm mt-1">Carga los EEFF para comenzar el análisis</p>
        </div>
        <button onClick={() => onNavigate('upload')} className="gs-btn-primary">
          Cargar EEFF →
        </button>
      </div>
    )
  }

  const latestYear = years
    .map(Number)
    .filter(y => {
      const bs = financials?.balance_sheets?.[String(y)]
      const is_ = financials?.income_statements?.[String(y)]
      return (bs?.total_activo > 0) || (is_?.ventas_netas > 0)
    })
    .reduce((max, y) => Math.max(max, y), 0) || Math.max(...years.map(Number)) || 2024
  const latestBS = financials?.balance_sheets?.[String(latestYear)] || {}
  const latestIS = financials?.income_statements?.[String(latestYear)] || {}

  // Alert calculations
  const _AC  = latestBS.total_activo_corriente || 0
  const _PC  = latestBS.total_pasivo_corriente || 0
  const _PAT = latestBS.total_patrimonio || 1
  const _TA  = latestBS.total_activo || 0
  const _TP  = latestBS.total_pasivo || 0
  const _D   = (latestBS.obligaciones_financieras_cp || 0) + (latestBS.obligaciones_financieras_lp || 0)
  const _EB  = latestIS.ebitda || 0
  const _GF  = latestIS.gastos_financieros || 0
  const _V   = latestIS.ventas_netas || 0
  const _UN  = latestIS.utilidad_neta || 0
  const _UO  = latestIS.utilidad_operativa || 0
  const _CSoc = latestBS.capital_social || 0
  const _INV = latestBS.inventarios || 0
  // Altman Z'
  const _WC = _AC - _PC
  const _RE = _PAT - _CSoc
  const _z1 = _TA > 0 ? _WC / _TA : 0
  const _z2 = _TA > 0 ? _RE / _TA : 0
  const _z3 = _TA > 0 ? _UO / _TA : 0
  const _z4 = _TP > 0 ? _PAT / _TP : 0
  const _z5 = _TA > 0 ? _V / _TA : 0
  const _zScore = 0.717*_z1 + 0.847*_z2 + 3.107*_z3 + 0.420*_z4 + 0.998*_z5
  const _curR = _PC > 0 ? _AC / _PC : 0
  const _dEbitda = _EB > 0 ? _D / _EB : 0
  const _mEbitda = _V > 0 ? _EB / _V * 100 : 0
  const _cobInt = _GF > 0 ? _EB / _GF : 0

  const alertItems = [
    _TA > 0 && _zScore < 1.23 ? { level: 'red',    msg: `Altman Z-Score ${_zScore.toFixed(2)} — Zona de Peligro (< 1.23): riesgo elevado de insolvencia` } :
    _TA > 0 && _zScore < 2.90 ? { level: 'yellow', msg: `Altman Z-Score ${_zScore.toFixed(2)} — Zona Gris (1.23–2.9): monitorear solvencia` } : null,

    _curR > 0 && _curR < 1.0 ? { level: 'red',    msg: `Current Ratio ${_curR.toFixed(2)}x — Por debajo de 1.0x: pasivos corrientes superan activos corrientes` } :
    _curR > 0 && _curR < 1.5 ? { level: 'yellow', msg: `Current Ratio ${_curR.toFixed(2)}x — Por debajo del objetivo de 1.5x` } : null,

    _EB < 0 ? { level: 'red',    msg: `EBITDA negativo (${new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN',minimumFractionDigits:0}).format(_EB)}) — Resultado operativo en pérdida` } :
    _V > 0 && _mEbitda < 10 ? { level: 'yellow', msg: `Margen EBITDA ${_mEbitda.toFixed(1)}% — Por debajo del umbral saludable de 10%` } : null,

    _dEbitda > 3.5 ? { level: 'red',    msg: `Deuda/EBITDA ${_dEbitda.toFixed(1)}x — Apalancamiento elevado (> 3.5x)` } :
    _dEbitda > 2.5 ? { level: 'yellow', msg: `Deuda/EBITDA ${_dEbitda.toFixed(1)}x — Apalancamiento moderado-alto (> 2.5x)` } : null,

    _GF > 0 && _cobInt < 2 ? { level: 'red',    msg: `Cobertura de Intereses ${_cobInt.toFixed(1)}x — Riesgo alto (< 2x): dificultad para cubrir intereses` } :
    _GF > 0 && _cobInt < 3 ? { level: 'yellow', msg: `Cobertura de Intereses ${_cobInt.toFixed(1)}x — Por debajo del objetivo de 3x` } : null,

    _UN < 0 ? { level: 'red', msg: `Utilidad Neta negativa (${new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN',minimumFractionDigits:0}).format(_UN)}) — Empresa con pérdidas` } : null,
  ].filter(Boolean)

  // Sparkline data per KPI
  const sparklines = {
    activos:    balanceData.map(d => d.activos),
    patrimonio: balanceData.map(d => d.patrimonio),
    ventas:     revenueData.map(d => d.ventas),
    ebitda:     revenueData.map(d => d.ebitda),
    roe:        years.map(y => {
      const bs = financials?.balance_sheets?.[y] || {}
      const is_ = financials?.income_statements?.[y] || {}
      const pat = bs.total_patrimonio || 1
      return pat > 0 ? (is_.utilidad_neta || 0) / pat * 100 : 0
    }),
    deudaPat:   years.map(y => {
      const bs = financials?.balance_sheets?.[y] || {}
      const pat = bs.total_patrimonio || 1
      return (bs.total_pasivo || 0) / pat
    }),
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Executive Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">EFC SAC — Análisis Financiero {years.join(', ')}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchData} className="gs-btn-secondary flex items-center gap-2 text-sm">
            <RefreshCw size={14} />
            Actualizar
          </button>
          <button
            onClick={generateReport}
            disabled={generating}
            className="gs-btn-primary flex items-center gap-2 text-sm"
          >
            {generating ? <Loader2 size={14} className="animate-spin" /> : <TrendingUp size={14} />}
            {generating ? 'Generando...' : 'Generar Reporte'}
          </button>
        </div>
      </div>

      {/* Score + KPIs Row */}
      <div className="grid grid-cols-4 gap-4">
        {/* Health Score */}
        <div className="gs-card p-6 col-span-1 flex flex-col items-center justify-center">
          <ScoreGauge score={report?.health_score || 0} />
        </div>

        {/* KPI Cards */}
        <div className="col-span-3 grid grid-cols-3 gap-4">
          {[
            {
              label: 'Total Activos',
              value: formatCurrency(latestBS.total_activo),
              sub: `Año ${latestYear}`,
              trend: 'up',
              slKey: 'activos',
              slColor: '#C9A84C',
            },
            {
              label: 'Patrimonio Neto',
              value: formatCurrency(latestBS.total_patrimonio),
              sub: formatPct(report?.net_worth_analysis?.leverage_ratio * 100, 1) + ' apalancamiento',
              trend: 'up',
              slKey: 'patrimonio',
              slColor: '#10b981',
            },
            {
              label: 'Ventas Netas',
              value: formatCurrency(latestIS.ventas_netas),
              sub: 'Ingresos ' + latestYear,
              trend: 'up',
              slKey: 'ventas',
              slColor: '#3a6094',
            },
            {
              label: 'EBITDA',
              value: formatCurrency(latestIS.ebitda),
              sub: formatPct(report?.cashflow_analysis?.tasa_ahorro, 1) + ' margen neto',
              trend: latestIS.ebitda > 0 ? 'up' : 'down',
              slKey: 'ebitda',
              slColor: latestIS.ebitda > 0 ? '#C9A84C' : '#ef4444',
            },
            {
              label: 'ROE',
              value: formatPct(report?.net_worth_analysis ? (latestIS.utilidad_neta / (latestBS.total_patrimonio || 1)) * 100 : 0),
              sub: 'Retorno sobre patrimonio',
              trend: (latestIS.utilidad_neta / (latestBS.total_patrimonio || 1)) * 100 > 10 ? 'up' : 'down',
              slKey: 'roe',
              slColor: (latestIS.utilidad_neta / (latestBS.total_patrimonio || 1)) * 100 > 10 ? '#10b981' : '#ef4444',
            },
            {
              label: 'Deuda/Patrimonio',
              value: formatRatio(latestBS.total_pasivo / (latestBS.total_patrimonio || 1)),
              sub: 'Ratio apalancamiento',
              trend: (latestBS.total_pasivo / (latestBS.total_patrimonio || 1)) < 1.5 ? 'up' : 'down',
              slKey: 'deudaPat',
              slColor: (latestBS.total_pasivo / (latestBS.total_patrimonio || 1)) < 1.5 ? '#10b981' : '#ef4444',
            },
          ].map((kpi, i) => (
            <div key={i} className="gs-card p-4">
              <div className="flex items-start justify-between">
                <div className="metric-label">{kpi.label}</div>
                {kpi.trend === 'up'
                  ? <TrendingUp size={14} className="text-emerald-400 mt-0.5" />
                  : <TrendingDown size={14} className="text-red-400 mt-0.5" />
                }
              </div>
              <div className="metric-value mt-2 text-xl">{kpi.value}</div>
              <div className="flex items-end justify-between mt-1">
                <div className="text-gray-500 text-xs">{kpi.sub}</div>
                {years.length >= 2 && (
                  <Sparkline data={sparklines[kpi.slKey]} color={kpi.slColor} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Alert panel */}
      {alertItems.length > 0 && (
        <div className="gs-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={14} className="text-yellow-400" />
            <span className="text-white font-semibold text-sm">Señales de Alerta — {latestYear}</span>
            <span className="ml-auto text-gray-500 text-xs">{alertItems.filter(a => a.level === 'red').length} críticas · {alertItems.filter(a => a.level === 'yellow').length} advertencias</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {alertItems.map((a, i) => (
              <div key={i} className={`flex items-start gap-2.5 px-3 py-2 rounded-lg border text-xs ${
                a.level === 'red'
                  ? 'bg-red-500/10 border-red-600/30 text-red-300'
                  : 'bg-yellow-500/10 border-yellow-600/30 text-yellow-300'
              }`}>
                <span className={`text-[8px] mt-0.5 shrink-0 ${a.level === 'red' ? 'text-red-400' : 'text-yellow-400'}`}>●</span>
                {a.msg}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-2 gap-4">
        {/* Revenue Chart */}
        <div className="gs-card">
          <div className="gs-card-header">
            <span className="text-white font-semibold text-sm">Evolución de Ingresos y Rentabilidad</span>
            <span className="gs-badge-gold">S/ Miles</span>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
                <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}K`} />
                <Tooltip
                  contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }}
                  labelStyle={{ color: '#fff' }}
                  formatter={(v, n) => [formatCurrency(v), n === 'ventas' ? 'Ventas' : n === 'utilidad' ? 'Utilidad Neta' : 'EBITDA']}
                />
                <Bar dataKey="ventas" fill="#3a6094" radius={[3, 3, 0, 0]} />
                <Bar dataKey="ebitda" fill="#C9A84C" radius={[3, 3, 0, 0]} />
                <Bar dataKey="utilidad" fill="#10b981" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <div className="flex gap-4 justify-center mt-2 text-xs text-gray-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#3a6094]" />Ventas</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-gold-500" />EBITDA</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-400" />Utilidad Neta</span>
            </div>
          </div>
        </div>

        {/* Balance Chart */}
        <div className="gs-card">
          <div className="gs-card-header">
            <span className="text-white font-semibold text-sm">Estructura de Balance</span>
            <span className="gs-badge-gold">Tendencia</span>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={balanceData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
                <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}K`} />
                <Tooltip
                  contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }}
                  labelStyle={{ color: '#fff' }}
                  formatter={(v, n) => [formatCurrency(v), n === 'activos' ? 'Activos' : n === 'pasivos' ? 'Pasivos' : 'Patrimonio']}
                />
                <Line type="monotone" dataKey="activos" stroke="#C9A84C" strokeWidth={2} dot={{ fill: '#C9A84C', r: 4 }} />
                <Line type="monotone" dataKey="pasivos" stroke="#ef4444" strokeWidth={2} dot={{ fill: '#ef4444', r: 4 }} />
                <Line type="monotone" dataKey="patrimonio" stroke="#10b981" strokeWidth={2} dot={{ fill: '#10b981', r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
            <div className="flex gap-4 justify-center mt-2 text-xs text-gray-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gold-500" />Activos</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400" />Pasivos</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" />Patrimonio</span>
            </div>
          </div>
        </div>
      </div>

      {/* Score Breakdown */}
      {report?.score_breakdown && (
        <div className="gs-card">
          <div className="gs-card-header">
            <span className="text-white font-semibold text-sm">Composición del Health Score</span>
          </div>
          <div className="p-6 grid grid-cols-6 gap-4">
            {Object.entries(report.score_breakdown).map(([key, val]) => {
              const labels = {
                liquidez: 'Liquidez', solvencia: 'Solvencia', rentabilidad: 'Rentabilidad',
                flujo_caja: 'Flujo Caja', eficiencia: 'Eficiencia', crecimiento: 'Crecimiento',
              }
              const score = parseFloat(val)
              const color = score >= 75 ? '#10b981' : score >= 55 ? '#C9A84C' : '#ef4444'
              return (
                <div key={key} className="text-center">
                  <div className="text-2xl font-bold" style={{ color }}>{Math.round(score)}</div>
                  <div className="text-gray-400 text-xs mt-1 uppercase tracking-wide">{labels[key] || key}</div>
                  <div className="mt-2 h-1.5 bg-navy-700 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, background: color }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Model Selector + Analysis */}
      <div className="space-y-4">
        <ModelSelector />
        <ModelView />
      </div>

      {/* Action Plan Preview */}
      {report?.action_plan?.top_3_acciones && (
        <div className="gs-card">
          <div className="gs-card-header">
            <span className="text-white font-semibold text-sm">Top 3 Movimientos Tácticos Inmediatos</span>
            <button onClick={() => onNavigate('report')} className="text-gold-500 hover:text-gold-400 text-xs">
              Ver reporte completo →
            </button>
          </div>
          <div className="divide-y divide-navy-800">
            {report.action_plan.top_3_acciones.map((action, i) => (
              <div key={i} className="px-6 py-4 flex items-start gap-4">
                <div className="w-7 h-7 rounded-full bg-gold-500 text-navy-950 flex items-center justify-center text-sm font-bold flex-shrink-0">
                  {action.prioridad}
                </div>
                <div className="flex-1">
                  <div className="text-white font-semibold text-sm">{action.accion}</div>
                  <div className="text-gray-400 text-xs mt-1">{action.descripcion}</div>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className={`gs-badge ${action.impacto === 'ALTO' ? 'gs-badge-red' : 'gs-badge-yellow'}`}>
                    {action.impacto}
                  </span>
                  <span className="text-gray-500 text-xs">{action.plazo}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
