import { useState, useEffect } from 'react'
import axios from 'axios'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts'
import { Loader2, AlertTriangle, Download, CheckCircle, XCircle, AlertCircle } from 'lucide-react'
import { formatCurrency, formatPct } from '../utils/format'

function formatRatioVal(v) { return isNaN(v) || !isFinite(v) ? 'N/A' : `${v.toFixed(2)}x` }

export default function FinancialsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('balance')

  useEffect(() => {
    axios.get('/api/analysis/financials/1')
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-gold-500" size={32} /></div>
  if (!data?.years_available?.length) return (
    <div className="flex flex-col items-center justify-center h-64 text-center space-y-4">
      <AlertTriangle size={40} className="text-gold-500" />
      <div><h2 className="text-white font-semibold">Sin datos financieros</h2><p className="text-gray-400 text-sm mt-1">Carga los archivos EEFF primero</p></div>
    </div>
  )

  const years = data.years_available.map(Number).sort((a, b) => a - b)

  const tabs = [
    { id: 'balance',    label: 'Balance General' },
    { id: 'income',     label: 'Estado de Resultados' },
    { id: 'cashflow',   label: 'Flujos de Efectivo' },
    { id: 'ratios',     label: 'Ratios' },
    { id: 'wc',         label: 'Capital de Trabajo' },
    { id: 'trends',     label: 'Tendencias' },
    { id: 'validation', label: 'Validación Contable' },
  ]

  const balanceRows = [
    { label: '— ACTIVOS CORRIENTES —', key: null, section: true },
    { label: 'Caja y Equivalentes',      key: 'caja_y_equivalentes' },
    { label: 'Cuentas por Cobrar',       key: 'cuentas_por_cobrar' },
    { label: 'Inventarios',              key: 'inventarios' },
    { label: 'Otros Activos Corrientes', key: 'otros_activos_corrientes' },
    { label: 'TOTAL ACTIVO CORRIENTE',   key: 'total_activo_corriente', bold: true },
    { label: '— ACTIVOS NO CORRIENTES —', key: null, section: true },
    { label: 'Inmuebles, Maq. y Equipo', key: 'inmuebles_maquinaria_equipo' },
    { label: 'Depreciación Acumulada',   key: 'depreciacion_acumulada' },
    { label: 'Intangibles',              key: 'intangibles' },
    { label: 'TOTAL ACTIVO NO CORRIENTE',key: 'total_activo_no_corriente', bold: true },
    { label: 'TOTAL ACTIVOS',            key: 'total_activo', bold: true, highlight: true },
    { label: '— PASIVOS CORRIENTES —',   key: null, section: true },
    { label: 'Obligaciones Fin. CP',     key: 'obligaciones_financieras_cp' },
    { label: 'Cuentas por Pagar',        key: 'cuentas_por_pagar' },
    { label: 'TOTAL PASIVO CORRIENTE',   key: 'total_pasivo_corriente', bold: true },
    { label: '— PASIVOS NO CORRIENTES —',key: null, section: true },
    { label: 'Obligaciones Fin. LP',     key: 'obligaciones_financieras_lp' },
    { label: 'TOTAL PASIVO NO CORRIENTE',key: 'total_pasivo_no_corriente', bold: true },
    { label: 'TOTAL PASIVOS',            key: 'total_pasivo', bold: true, highlight: true },
    { label: '— PATRIMONIO —',           key: null, section: true },
    { label: 'Capital Social',           key: 'capital_social' },
    { label: 'Reservas',                 key: 'reservas' },
    { label: 'Resultados Acumulados',    key: 'resultados_acumulados' },
    { label: 'Utilidad del Ejercicio',   key: 'utilidad_ejercicio' },
    { label: 'TOTAL PATRIMONIO',         key: 'total_patrimonio', bold: true, highlight: true },
  ]

  const incomeRows = [
    { label: 'Ventas Netas',              key: 'ventas_netas', bold: true, highlight: true },
    { label: 'Costo de Ventas',           key: 'costo_ventas' },
    { label: 'UTILIDAD BRUTA',            key: 'utilidad_bruta', bold: true },
    { label: 'Gastos Administrativos',    key: 'gastos_administrativos' },
    { label: 'Gastos de Ventas',          key: 'gastos_ventas' },
    { label: 'UTILIDAD OPERATIVA',        key: 'utilidad_operativa', bold: true },
    { label: 'EBITDA',                    key: 'ebitda', bold: true, highlight: true },
    { label: 'Gastos Financieros',        key: 'gastos_financieros' },
    { label: 'Otros Ingresos',            key: 'otros_ingresos' },
    { label: 'Utilidad Antes Impuestos',  key: 'utilidad_antes_impuestos', bold: true },
    { label: 'Impuesto a la Renta',       key: 'impuesto_renta' },
    { label: 'UTILIDAD NETA',             key: 'utilidad_neta', bold: true, highlight: true },
  ]

  const cashRows = [
    { label: 'Flujo Actividades Operativas',     key: 'flujo_operativo', bold: true },
    { label: 'Flujo Actividades de Inversión',   key: 'flujo_inversion' },
    { label: 'Flujo Actividades de Financiamiento', key: 'flujo_financiero' },
    { label: 'FLUJO NETO DEL PERÍODO',           key: 'flujo_neto', bold: true, highlight: true },
  ]

  function buildRatios(year) {
    const bs  = data.balance_sheets?.[year] || {}
    const is_ = data.income_statements?.[year] || {}
    const V   = +( is_.ventas_netas || 0)
    const UN  = +(is_.utilidad_neta || 0)
    const UO  = +(is_.utilidad_operativa || 0)
    const EB  = +(is_.ebitda || 0)
    const TA  = +(bs.total_activo || 0)
    const TP  = +(bs.total_pasivo || 0)
    const PAT = +(bs.total_patrimonio || 1)
    const AC  = +(bs.total_activo_corriente || 0)
    const PC  = +(bs.total_pasivo_corriente || 0)
    const INV = +(bs.inventarios || 0)
    const CJ  = +(bs.caja_y_equivalentes || 0)
    const GF  = +(is_.gastos_financieros || 0)
    const CV  = +(is_.costo_ventas || 0)
    const D   = +(bs.obligaciones_financieras_cp || 0) + +(bs.obligaciones_financieras_lp || 0)
    const fn  = (a, b) => b !== 0 ? a / b : 0
    return {
      'Current Ratio':        formatRatioVal(fn(AC, PC)),
      'Quick Ratio':          formatRatioVal(fn(AC - INV, PC)),
      'Cash Ratio':           formatRatioVal(fn(CJ, PC)),
      'Deuda / Patrimonio':   formatRatioVal(fn(TP, PAT)),
      'Deuda / Activos':      formatPct(fn(TP, TA) * 100),
      'Deuda / EBITDA':       formatRatioVal(fn(D, EB)),
      'Cob. Intereses':       formatRatioVal(fn(EB, GF)),
      'ROE':                  formatPct(fn(UN, PAT) * 100),
      'ROA':                  formatPct(fn(UN, TA) * 100),
      'Margen Bruto':         formatPct(fn(V - CV, V) * 100),
      'Margen Operativo':     formatPct(fn(UO, V) * 100),
      'Margen EBITDA':        formatPct(fn(EB, V) * 100),
      'Margen Neto':          formatPct(fn(UN, V) * 100),
      'Rotación Activos':     formatRatioVal(fn(V, TA)),
    }
  }


  const RATIO_DEFS = [
    { name: 'Current Ratio',      key: 'currentRatio',  green: v=>v>=1.5, yellow: v=>v>=1.0, desc: 'AC/PC ≥1.5x ideal · ≥1.0x aceptable · <1.0x riesgo', fmt: formatRatioVal },
    { name: 'Quick Ratio',        key: 'quickRatio',    green: v=>v>=1.0, yellow: v=>v>=0.7, desc: '(AC-INV)/PC ≥1.0x sólido · ≥0.7x aceptable', fmt: formatRatioVal },
    { name: 'Cash Ratio',         key: 'cashRatio',     green: v=>v>=0.3, yellow: v=>v>=0.1, desc: 'Caja/PC ≥0.3x cómodo · ≥0.1x mínimo', fmt: formatRatioVal },
    { name: 'Deuda / Patrimonio', key: 'deudaPat',      green: v=>v<=0.5, yellow: v=>v<=1.0, desc: 'TP/PAT ≤0.5x conservador · ≤1.0x aceptable · >1.0x alerta', fmt: formatRatioVal },
    { name: 'Deuda / Activos',    key: 'deudaActivos',  green: v=>v<=40,  yellow: v=>v<=60,  desc: 'TP/TA ≤40% bajo apalancamiento · ≤60% moderado', fmt: v => formatPct(v) },
    { name: 'Deuda / EBITDA',     key: 'deudaEbitdaR',  green: v=>v<=2.0, yellow: v=>v<=3.5, desc: 'D fin./EBITDA ≤2.0x saludable · ≤3.5x tolerable · >3.5x elevado', fmt: formatRatioVal },
    { name: 'Cob. Intereses',     key: 'cobIntR',       green: v=>v>=4,   yellow: v=>v>=2,   desc: 'EBITDA/GF ≥4x fuerte · ≥2x aceptable · <2x riesgo', fmt: formatRatioVal },
    { name: 'ROE',                key: 'roeR',          green: v=>v>=15,  yellow: v=>v>=8,   desc: 'UN/PAT ≥15% excelente · ≥8% aceptable · <8% débil', fmt: v => formatPct(v) },
    { name: 'ROA',                key: 'roaR',          green: v=>v>=8,   yellow: v=>v>=4,   desc: 'UN/TA ≥8% fuerte · ≥4% aceptable · <4% bajo', fmt: v => formatPct(v) },
    { name: 'ROIC',               key: 'roic',          green: v=>v>=12,  yellow: v=>v>=8,   desc: 'NOPAT/(PAT+D) ≥12% crea valor · ROIC > WACC es el objetivo', fmt: v => formatPct(v) },
    { name: 'Margen Bruto',       key: 'margenBrutoR',  green: v=>v>=40,  yellow: v=>v>=20,  desc: '(V-CV)/V ≥40% excelente · ≥20% adecuado · <20% revisar estructura', fmt: v => formatPct(v) },
    { name: 'Margen Operativo',   key: 'margenOpR',     green: v=>v>=15,  yellow: v=>v>=8,   desc: 'EBIT/V ≥15% excelente · ≥8% aceptable', fmt: v => formatPct(v) },
    { name: 'Margen EBITDA',      key: 'margenEbitdaR', green: v=>v>=20,  yellow: v=>v>=10,  desc: 'EBITDA/V ≥20% fuerte · ≥10% aceptable', fmt: v => formatPct(v) },
    { name: 'Margen Neto',        key: 'margenNetoR',   green: v=>v>=10,  yellow: v=>v>=5,   desc: 'UN/V ≥10% excelente · ≥5% aceptable · <5% bajo', fmt: v => formatPct(v) },
    { name: 'Rotación Activos',   key: 'rotActivos',    green: v=>v>=1.0, yellow: v=>v>=0.5, desc: 'V/TA ≥1.0x eficiente · ≥0.5x moderado · <0.5x lento', fmt: formatRatioVal },
  ]

  function buildRatiosRaw(year) {
    const bs  = data.balance_sheets?.[year] || {}
    const is_ = data.income_statements?.[year] || {}
    const V   = +(is_.ventas_netas || 0)
    const UN  = +(is_.utilidad_neta || 0)
    const UO  = +(is_.utilidad_operativa || 0)
    const EB  = +(is_.ebitda || 0)
    const UAI = +(is_.utilidad_antes_impuestos || 0)
    const IMP = +(is_.impuesto_renta || 0)
    const TA  = +(bs.total_activo || 0)
    const TP  = +(bs.total_pasivo || 0)
    const PAT = +(bs.total_patrimonio || 1)
    const AC  = +(bs.total_activo_corriente || 0)
    const PC  = +(bs.total_pasivo_corriente || 0)
    const INV = +(bs.inventarios || 0)
    const CJ  = +(bs.caja_y_equivalentes || 0)
    const GF  = +(is_.gastos_financieros || 0)
    const CV  = +(is_.costo_ventas || 0)
    const D   = +(bs.obligaciones_financieras_cp || 0) + +(bs.obligaciones_financieras_lp || 0)
    const fn  = (a, b) => b !== 0 ? a / b : 0
    const tIR = UAI > 0 ? IMP / UAI : 0.295
    const nopat = UO * (1 - tIR)
    const ic = PAT + D
    return {
      currentRatio:  fn(AC, PC),
      quickRatio:    fn(AC - INV, PC),
      cashRatio:     fn(CJ, PC),
      deudaPat:      fn(TP, PAT),
      deudaActivos:  fn(TP, TA) * 100,
      deudaEbitdaR:  fn(D, EB),
      cobIntR:       fn(EB, GF),
      roeR:          fn(UN, PAT) * 100,
      roaR:          fn(UN, TA) * 100,
      roic:          ic > 0 ? fn(nopat, ic) * 100 : 0,
      margenBrutoR:  fn(V - CV, V) * 100,
      margenOpR:     fn(UO, V) * 100,
      margenEbitdaR: fn(EB, V) * 100,
      margenNetoR:   fn(UN, V) * 100,
      rotActivos:    fn(V, TA),
    }
  }

  function buildWC(year) {
    const bs  = data.balance_sheets?.[year] || {}
    const is_ = data.income_statements?.[year] || {}
    const V   = +(is_.ventas_netas || 0)
    const CV  = +(is_.costo_ventas || 0)
    const AR  = +(bs.cuentas_por_cobrar || 0)
    const INV = +(bs.inventarios || 0)
    const AP  = +(bs.cuentas_por_pagar || 0)
    const AC  = +(bs.total_activo_corriente || 0)
    const PC  = +(bs.total_pasivo_corriente || 0)
    const dso  = V  > 0 ? AR  / V  * 365 : 0
    const dio  = CV > 0 ? INV / CV * 365 : 0
    const dpo  = CV > 0 ? AP  / CV * 365 : 0
    const ccc  = dso + dio - dpo
    const nwc  = AC - PC
    return { dso, dio, dpo, ccc, nwc, AR, INV, AP, V, CV }
  }

  function buildTrendData() {
    return years.map(y => {
      const bs  = data.balance_sheets?.[String(y)]  || {}
      const is_ = data.income_statements?.[String(y)] || {}
      const V   = +(is_.ventas_netas || 0)
      const UN  = +(is_.utilidad_neta || 0)
      const EB  = +(is_.ebitda || 0)
      const UO  = +(is_.utilidad_operativa || 0)
      const TA  = +(bs.total_activo || 0)
      const PAT = +(bs.total_patrimonio || 1)
      const TP  = +(bs.total_pasivo || 0)
      const AC  = +(bs.total_activo_corriente || 0)
      const PC  = +(bs.total_pasivo_corriente || 0)
      const INV = +(bs.inventarios || 0)
      const D   = +(bs.obligaciones_financieras_cp || 0) + +(bs.obligaciones_financieras_lp || 0)
      const GF  = +(is_.gastos_financieros || 0)
      const CV  = +(is_.costo_ventas || 0)
      const AR  = +(bs.cuentas_por_cobrar || 0)
      // Altman Z'
      const WC = AC - PC
      const RE = PAT - +(bs.capital_social || 0)
      const x1 = TA > 0 ? WC / TA : 0
      const x2 = TA > 0 ? RE / TA : 0
      const x3 = TA > 0 ? UO / TA : 0
      const x4 = TP > 0 ? PAT / TP : 0
      const x5 = TA > 0 ? V / TA : 0
      const z = 0.717 * x1 + 0.847 * x2 + 3.107 * x3 + 0.420 * x4 + 0.998 * x5
      return {
        year: y,
        roe:         V > 0 ? +(UN / PAT * 100).toFixed(2) : 0,
        roa:         TA > 0 ? +(UN / TA * 100).toFixed(2) : 0,
        ebitdaM:     V > 0 ? +(EB / V * 100).toFixed(2)  : 0,
        margenNeto:  V > 0 ? +(UN / V * 100).toFixed(2)  : 0,
        currentR:    PC > 0 ? +(AC / PC).toFixed(2) : 0,
        deudaEbitda: EB > 0 ? +(D / EB).toFixed(2) : 0,
        cobInt:      GF > 0 ? +(EB / GF).toFixed(2) : 0,
        dso:         V  > 0 ? +(AR / V * 365).toFixed(1) : 0,
        ccc:         V  > 0 ? +((AR / V + INV / CV - (CV > 0 ? +(bs.cuentas_por_pagar || 0) / CV : 0)) * 365).toFixed(1) : 0,
        zScore:      +z.toFixed(2),
        ventas:      Math.round(V),
        ebitda:      Math.round(EB),
        utilidad:    Math.round(UN),
        cfo:         Math.round(+(data.cash_flows?.[String(y)]?.flujo_operativo || 0)),
      }
    })
  }

  function buildValidation() {
    return years.map(y => {
      const bs  = data.balance_sheets?.[String(y)]  || {}
      const is_ = data.income_statements?.[String(y)] || {}
      const TA  = +(bs.total_activo || 0)
      const TP  = +(bs.total_pasivo || 0)
      const PAT = +(bs.total_patrimonio || 0)
      const V   = +(is_.ventas_netas || 0)
      const CV  = +(is_.costo_ventas || 0)
      const UB  = +(is_.utilidad_bruta || 0)
      const UO  = +(is_.utilidad_operativa || 0)
      const EB  = +(is_.ebitda || 0)
      const UN  = +(is_.utilidad_neta || 0)
      const checks = [
        {
          label: 'Identidad Contable (Activos = Pas + Pat)',
          diff: TA > 0 ? Math.abs(TA - (TP + PAT)) / TA * 100 : 100,
          ok:   TA > 0 ? Math.abs(TA - (TP + PAT)) / TA < 0.02 : false,
          detail: `Activos: ${formatCurrency(TA)} | Pas+Pat: ${formatCurrency(TP + PAT)} | Δ: ${TA > 0 ? (Math.abs(TA - (TP + PAT)) / TA * 100).toFixed(2) : '—'}%`,
        },
        {
          label: 'Utilidad Bruta = Ventas − Costo',
          diff: V > 0 ? Math.abs(UB - (V - CV)) / V * 100 : 100,
          ok:   V > 0 ? Math.abs(UB - (V - CV)) / V < 0.02 : UB === 0,
          detail: `UB declarada: ${formatCurrency(UB)} | V−C: ${formatCurrency(V - CV)} | Δ: ${V > 0 ? (Math.abs(UB - (V - CV)) / V * 100).toFixed(2) : '—'}%`,
        },
        {
          label: 'EBITDA ≥ Utilidad Operativa',
          diff: 0,
          ok:   EB >= UO,
          warn: EB < UO,
          detail: `EBITDA: ${formatCurrency(EB)} | EBIT: ${formatCurrency(UO)}`,
        },
        {
          label: 'Ventas Netas > 0',
          diff: 0,
          ok:   V > 0,
          detail: V > 0 ? `Ventas: ${formatCurrency(V)}` : 'Sin datos de ventas',
        },
        {
          label: 'Activo Total > 0',
          diff: 0,
          ok:   TA > 0,
          detail: TA > 0 ? `Activos: ${formatCurrency(TA)}` : 'Sin datos de activos',
        },
        {
          label: 'Patrimonio Positivo',
          diff: 0,
          ok:   PAT > 0,
          warn: PAT <= 0,
          detail: `Patrimonio: ${formatCurrency(PAT)}`,
        },
      ]
      const score = checks.filter(c => c.ok).length
      return { year: y, checks, score, total: checks.length }
    })
  }

  function exportCSV() {
    const header = ['Cuenta', ...years.map(String)].join(',')
    const makeRows = (rows, src) => rows
      .filter(r => r.key)
      .map(r => [r.label, ...years.map(y => Math.round(+(src?.[String(y)]?.[r.key] || 0)))].join(','))
    const csv = [
      '=== BALANCE GENERAL ===', header, ...makeRows(balanceRows, data.balance_sheets), '',
      '=== ESTADO DE RESULTADOS ===', header, ...makeRows(incomeRows, data.income_statements), '',
      '=== FLUJOS DE EFECTIVO ===', header, ...makeRows(cashRows, data.cash_flows),
    ].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a'); a.href = url; a.download = 'EFC_EEFF.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const renderTable = (rows, dataSource) => (
    <div className="overflow-x-auto">
      <table className="gs-table">
        <thead>
          <tr>
            <th className="w-56">Cuenta</th>
            {years.map(y => <th key={y} className="text-right">{y}</th>)}
            {years.length >= 2 && <th className="text-right">Var. {years[0]}–{years[years.length - 1]}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            if (row.section) return (
              <tr key={i}><td colSpan={years.length + 2} className="text-xs text-gold-400 uppercase tracking-wider bg-navy-800 font-semibold py-2 px-4">{row.label}</td></tr>
            )
            const vals   = years.map(y => parseFloat(dataSource?.[y]?.[row.key] || 0))
            const first  = vals[0] || 0
            const last   = vals[vals.length - 1] || 0
            const change = first !== 0 ? ((last - first) / Math.abs(first)) * 100 : 0
            return (
              <tr key={i} className={row.highlight ? 'bg-gold-500/10' : ''}>
                <td className={`${row.bold ? 'font-semibold text-white' : 'text-gray-300'} text-sm`}>{row.label}</td>
                {vals.map((v, j) => <td key={j} className={`text-right text-sm ${row.bold ? 'font-semibold text-white' : 'text-gray-300'}`}>{formatCurrency(v)}</td>)}
                {years.length >= 2 && <td className={`text-right text-sm font-medium ${change >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{change >= 0 ? '+' : ''}{change.toFixed(1)}%</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  const trendData  = buildTrendData()
  const validation = buildValidation()

  const CHART_COLORS = ['#C9A84C', '#3a6094', '#10b981', '#a855f7', '#f97316', '#06b6d4']

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Estados Financieros</h1>
          <p className="text-gray-400 text-sm mt-1">EFC SAC — Comparativo {years.join(' · ')}</p>
        </div>
        <button onClick={exportCSV} className="flex items-center gap-2 bg-gold-500 hover:bg-gold-400 text-navy-950 font-semibold text-sm px-3 py-2 rounded-lg transition-colors">
          <Download size={13} /> Exportar CSV
        </button>
      </div>

      <div className="flex gap-1 border-b border-navy-700 flex-wrap">
        {tabs.map(t => <button key={t.id} onClick={() => setActiveTab(t.id)} className={`pillar-tab ${activeTab === t.id ? 'active' : ''}`}>{t.label}</button>)}
      </div>

      {/* ── Balance / Income / CF ─────────────────────────────────────────────── */}
      {activeTab === 'balance'  && <div className="gs-card">{renderTable(balanceRows, data.balance_sheets)}</div>}
      {activeTab === 'income'   && <div className="gs-card">{renderTable(incomeRows,  data.income_statements)}</div>}
      {activeTab === 'cashflow' && <div className="gs-card">{renderTable(cashRows,    data.cash_flows)}</div>}

      {/* ── Ratios ─────────────────────────────────────────────────────────────── */}
      {activeTab === 'ratios' && (
        <div className="gs-card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-400">Semáforo de ratios por año</span>
            <span className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="text-emerald-400 text-[10px]">●</span> Bueno
              <span className="text-yellow-400 text-[10px] ml-2">●</span> Aceptable
              <span className="text-red-400 text-[10px] ml-2">●</span> Revisar
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="gs-table text-sm">
              <thead>
                <tr>
                  <th>Ratio</th>
                  <th className="text-gray-500 text-xs font-normal">Referencia</th>
                  {years.map(y => <th key={y} className="text-right">{y}</th>)}
                </tr>
              </thead>
              <tbody>
                {RATIO_DEFS.map(def => (
                  <tr key={def.name}>
                    <td className="text-gray-300 font-medium whitespace-nowrap">{def.name}</td>
                    <td className="text-gray-600 text-xs max-w-xs">{def.desc}</td>
                    {years.map(y => {
                      const raw = buildRatiosRaw(String(y))[def.key]
                      const isGreen  = def.green(raw)
                      const isYellow = !isGreen && def.yellow(raw)
                      const cls = isGreen ? 'text-emerald-400' : isYellow ? 'text-yellow-400' : 'text-red-400'
                      const dot = isGreen ? '●' : isYellow ? '●' : '●'
                      return (
                        <td key={y} className="text-right">
                          <span className={`inline-flex items-center gap-1 font-semibold ${cls}`}>
                            <span className="text-[8px]">{dot}</span>
                            {def.fmt(raw)}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Working Capital ────────────────────────────────────────────────────── */}
      {activeTab === 'wc' && (
        <div className="space-y-4">
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-1">Ciclo de Conversión de Efectivo (CCC)</div>
            <p className="text-gray-400 text-sm">CCC = DSO + DIO − DPO. Mide cuántos días tarda la empresa en convertir sus inversiones en efectivo. <span className="text-gold-400">Menor CCC = mejor liquidez operativa.</span></p>
          </div>

          <div className="gs-card overflow-x-auto">
            <table className="gs-table text-sm">
              <thead>
                <tr>
                  <th>Indicador</th>
                  {years.map(y => <th key={y} className="text-right">{y}</th>)}
                  <th className="text-right text-gray-500">Referencia</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'DSO — Días de Cobro (Cuentas por Cobrar)',  key: 'dso',  ref: '≤ 45 días', goodFn: v => v <= 60 },
                  { label: 'DIO — Días de Inventario',                   key: 'dio',  ref: '≤ 60 días', goodFn: v => v <= 90 },
                  { label: 'DPO — Días de Pago (Cuentas por Pagar)',     key: 'dpo',  ref: '≥ 30 días', goodFn: v => v >= 20 },
                  { label: 'CCC — Ciclo de Conversión de Efectivo',      key: 'ccc',  ref: '< 60 días', goodFn: v => v < 90, bold: true, highlight: true },
                  { label: 'Capital de Trabajo Neto (AC − PC)',           key: 'nwc',  ref: '> 0',       goodFn: v => v > 0, fmt: 'currency' },
                  { label: 'Cuentas por Cobrar',                         key: 'AR',   ref: '—',          fmt: 'currency' },
                  { label: 'Inventarios',                                key: 'INV',  ref: '—',          fmt: 'currency' },
                  { label: 'Cuentas por Pagar',                         key: 'AP',   ref: '—',          fmt: 'currency' },
                ].map((row, i) => {
                  const vals = years.map(y => buildWC(String(y))[row.key])
                  return (
                    <tr key={i} className={row.highlight ? 'bg-gold-500/10' : ''}>
                      <td className={`text-sm ${row.bold ? 'font-semibold text-white' : 'text-gray-300'}`}>{row.label}</td>
                      {vals.map((v, j) => {
                        const good = row.goodFn ? row.goodFn(v) : null
                        return (
                          <td key={j} className={`text-right text-sm font-medium ${good === true ? 'text-emerald-400' : good === false ? 'text-red-400' : row.bold ? 'text-gold-400' : 'text-white'}`}>
                            {row.fmt === 'currency' ? formatCurrency(v) : `${v.toFixed(1)} d`}
                          </td>
                        )
                      })}
                      <td className="text-right text-xs text-gray-500">{row.ref}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* CCC waterfall cards for latest year */}
          {(() => {
            const latest = String(years[years.length - 1])
            const wc = buildWC(latest)
            const dailySales = wc.V / 365
            const dailyCOGS  = wc.CV / 365
            return (
              <>
                <div className="grid grid-cols-4 gap-4">
                  {[
                    { l: 'DSO', v: wc.dso, ok: wc.dso <= 60, desc: 'Días promedio de cobro' },
                    { l: 'DIO', v: wc.dio, ok: wc.dio <= 90, desc: 'Días promedio de inventario' },
                    { l: 'DPO', v: wc.dpo, ok: wc.dpo >= 20, desc: 'Días promedio de pago' },
                    { l: 'CCC', v: wc.ccc, ok: wc.ccc < 90, desc: 'Ciclo de conversión total' },
                  ].map(({ l, v, ok, desc }) => (
                    <div key={l} className={`rounded-lg p-4 border text-center ${ok ? 'bg-emerald-500/10 border-emerald-600/30' : 'bg-red-500/10 border-red-600/30'}`}>
                      <div className={`text-3xl font-bold ${ok ? 'text-emerald-400' : 'text-red-400'}`}>{v.toFixed(0)}<span className="text-sm font-normal ml-1">días</span></div>
                      <div className="text-white font-semibold text-sm mt-1">{l}</div>
                      <div className="text-gray-500 text-[10px] mt-0.5">{desc}</div>
                    </div>
                  ))}
                </div>

                {/* CCC Sensitivity Panel */}
                <div className="gs-card p-5">
                  <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-1">Sensibilidad CCC — Impacto en Caja</div>
                  <p className="text-gray-400 text-sm mb-4">Estimación del efectivo liberado al mejorar cada palanca del ciclo de conversión en 10 días.</p>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { label: 'Si DSO baja 10 días', desc: 'Acelerar cobros a clientes', freed: dailySales * 10, color: 'emerald' },
                      { label: 'Si DIO baja 10 días', desc: 'Reducir días de inventario',  freed: dailyCOGS * 10,  color: 'emerald' },
                      { label: 'Si DPO sube 10 días', desc: 'Negociar más plazo a proveedores', freed: dailyCOGS * 10, color: 'blue' },
                    ].map(({ label, desc, freed, color }) => (
                      <div key={label} className={`rounded-lg p-4 border text-center bg-${color}-500/10 border-${color}-600/30`}>
                        <div className={`text-2xl font-bold text-${color}-400`}>{formatCurrency(freed)}</div>
                        <div className="text-white text-sm font-semibold mt-1">liberados en caja</div>
                        <div className="text-gold-400 text-xs font-medium mt-1.5">{label}</div>
                        <div className="text-gray-500 text-[10px] mt-0.5">{desc}</div>
                      </div>
                    ))}
                  </div>
                  <div className="text-gray-600 text-xs mt-3">Cálculo: (Ventas o COGS diarios) × 10 días. Año base: {latest}.</div>
                </div>
              </>
            )
          })()}
        </div>
      )}

      {/* ── Tendencias ─────────────────────────────────────────────────────────── */}
      {activeTab === 'trends' && (
        <div className="space-y-6">
          {[
            {
              title: 'Márgenes de Rentabilidad (%)',
              desc: 'Evolución de EBITDA, margen operativo y margen neto',
              keys: [
                { key: 'ebitdaM',    name: 'Margen EBITDA %',  color: CHART_COLORS[0] },
                { key: 'margenNeto', name: 'Margen Neto %',    color: CHART_COLORS[1] },
              ],
              yFmt: v => `${v}%`,
            },
            {
              title: 'Retorno sobre Capital (ROE / ROA %)',
              keys: [
                { key: 'roe', name: 'ROE %', color: CHART_COLORS[0] },
                { key: 'roa', name: 'ROA %', color: CHART_COLORS[2] },
              ],
              yFmt: v => `${v}%`,
            },
            {
              title: 'Ratios de Liquidez y Cobertura',
              keys: [
                { key: 'currentR',   name: 'Current Ratio', color: CHART_COLORS[0] },
                { key: 'cobInt',     name: 'Cob. Intereses', color: CHART_COLORS[2] },
                { key: 'deudaEbitda',name: 'Deuda/EBITDA',  color: CHART_COLORS[5] },
              ],
              yFmt: v => `${v}x`,
            },
            {
              title: 'Capital de Trabajo (días)',
              keys: [
                { key: 'dso', name: 'DSO (cobro)', color: CHART_COLORS[0] },
                { key: 'ccc', name: 'CCC',         color: CHART_COLORS[3] },
              ],
              yFmt: v => `${v}d`,
            },
            {
              title: 'Altman Z-Score histórico',
              desc: 'Zona Segura > 2.9 · Zona Gris 1.23-2.9 · Peligro < 1.23',
              keys: [{ key: 'zScore', name: 'Z-Score', color: CHART_COLORS[0] }],
              yFmt: v => `${v}`,
              refLines: [{ y: 2.9, color: '#10b981', label: 'Seguro' }, { y: 1.23, color: '#ef4444', label: 'Peligro' }],
            },
          ].map(({ title, desc, keys, yFmt }) => (
            <div key={title} className="gs-card p-5">
              <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-0.5">{title}</div>
              {desc && <p className="text-gray-500 text-xs mb-3">{desc}</p>}
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
                  <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} tickFormatter={yFmt} />
                  <Tooltip contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }} labelStyle={{ color: '#fff' }} formatter={(v, n) => [yFmt(v), n]} />
                  <Legend formatter={v => <span className="text-xs text-gray-400">{v}</span>} />
                  {keys.map(({ key, name, color }) => (
                    <Line key={key} type="monotone" dataKey={key} name={name} stroke={color} strokeWidth={2} dot={{ r: 4, fill: color }} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          ))}

          {/* Quality of Earnings — CFO vs Utilidad Neta */}
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-0.5">Quality of Earnings — CFO vs. Utilidad Neta</div>
            <p className="text-gray-500 text-xs mb-3">CFO {'>'} Utilidad Neta = alta calidad de ganancias (bajo accruals). Una brecha negativa sostenida es señal de alerta.</p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={trendData} margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
                <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} tickFormatter={v => Math.abs(v) >= 1e6 ? `${(v/1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${(v/1e3).toFixed(0)}K` : v} />
                <Tooltip
                  contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }}
                  labelStyle={{ color: '#fff' }}
                  formatter={(v, n) => [new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 0 }).format(v), n]}
                />
                <Legend formatter={v => <span className="text-xs text-gray-400">{v}</span>} />
                <Bar dataKey="utilidad" name="Utilidad Neta" fill="#C9A84C" fillOpacity={0.85} radius={[3, 3, 0, 0]} />
                <Bar dataKey="cfo" name="Flujo Operativo (CFO)" fill="#10b981" fillOpacity={0.85} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            {trendData.length > 0 && (() => {
              const latest = trendData[trendData.length - 1]
              const accruals = latest.utilidad - latest.cfo
              const ratio = latest.utilidad !== 0 ? ((latest.cfo / latest.utilidad) * 100).toFixed(1) : '—'
              return (
                <div className="flex gap-4 mt-3 pt-3 border-t border-navy-700">
                  <div className="flex-1 text-center">
                    <div className={`text-lg font-bold ${latest.cfo >= latest.utilidad ? 'text-emerald-400' : 'text-yellow-400'}`}>
                      {new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 0 }).format(accruals)}
                    </div>
                    <div className="text-gray-500 text-xs">Accruals (UN − CFO)</div>
                  </div>
                  <div className="flex-1 text-center">
                    <div className={`text-lg font-bold ${parseFloat(ratio) >= 80 ? 'text-emerald-400' : parseFloat(ratio) >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                      {ratio}%
                    </div>
                    <div className="text-gray-500 text-xs">Conversión CFO/UN</div>
                  </div>
                  <div className="flex-1 text-center">
                    <div className={`text-lg font-bold ${latest.cfo >= latest.utilidad ? 'text-emerald-400' : 'text-yellow-400'}`}>
                      {latest.cfo >= latest.utilidad ? 'Alta' : 'Moderada'}
                    </div>
                    <div className="text-gray-500 text-xs">Calidad de Ganancias</div>
                  </div>
                </div>
              )
            })()}
          </div>
        </div>
      )}

      {/* ── Validación Contable ─────────────────────────────────────────────────── */}
      {activeTab === 'validation' && (
        <div className="space-y-4">
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-1">Validación Contable</div>
            <p className="text-gray-400 text-sm">Verificación de la integridad de los datos cargados. Detecta inconsistencias antes de que afecten los modelos de análisis.</p>
          </div>

          {validation.map(({ year, checks, score, total }) => {
            const pct = score / total
            const color = pct === 1 ? 'text-emerald-400' : pct >= 0.7 ? 'text-yellow-400' : 'text-red-400'
            const bgBorder = pct === 1 ? 'bg-emerald-500/10 border-emerald-600/30' : pct >= 0.7 ? 'bg-yellow-500/10 border-yellow-600/30' : 'bg-red-500/10 border-red-600/30'
            return (
              <div key={year} className={`gs-card border ${bgBorder}`}>
                <div className="gs-card-header flex items-center justify-between">
                  <span className="text-white font-semibold">Año {year}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-bold ${color}`}>{score}/{total} validaciones</span>
                    {pct === 1 ? <CheckCircle size={16} className="text-emerald-400" /> : pct >= 0.7 ? <AlertCircle size={16} className="text-yellow-400" /> : <XCircle size={16} className="text-red-400" />}
                  </div>
                </div>
                <div className="p-4 space-y-2">
                  {checks.map((c, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <div className={`mt-0.5 shrink-0 ${c.ok ? 'text-emerald-400' : c.warn ? 'text-yellow-400' : 'text-red-400'}`}>
                        {c.ok ? <CheckCircle size={14} /> : c.warn ? <AlertCircle size={14} /> : <XCircle size={14} />}
                      </div>
                      <div>
                        <div className={`text-sm font-medium ${c.ok ? 'text-gray-300' : c.warn ? 'text-yellow-300' : 'text-red-300'}`}>{c.label}</div>
                        <div className="text-gray-500 text-xs">{c.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
