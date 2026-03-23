import { useState, useEffect } from 'react'
import axios from 'axios'
import { Loader2, AlertTriangle, RefreshCw } from 'lucide-react'
import { formatCurrency, formatPct, formatRatio, scoreToLabel } from '../utils/format'
import { useModel } from '../contexts/ModelContext'
import ModelSelector from './ModelSelector'
import ModelDiagnosticReport from './ModelDiagnosticReport'
import { ModelInfoCard } from './ModelScenarios'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const PILLARS = [
  { id: 'executive', label: 'Executive Summary' },
  { id: 'net_worth', label: '1. Net Worth' },
  { id: 'cashflow', label: '2. Flujo de Caja' },
  { id: 'resilience', label: '3. Resiliencia' },
  { id: 'debt', label: '4. Pasivos' },
  { id: 'insurance', label: '5. Seguros' },
  { id: 'allocation', label: '6. Asset Allocation' },
  { id: 'retirement', label: '7. Proyección' },
  { id: 'tax', label: '8. Eficiencia Fiscal' },
  { id: 'succession', label: '9. Sucesión' },
  { id: 'action', label: '10. Plan de Acción' },
]

function Row({ label, value, highlight }) {
  return (
    <tr className={highlight ? 'bg-gold-500/10' : ''}>
      <td className="py-2 px-4 text-gray-300 text-sm">{label}</td>
      <td className={`py-2 px-4 text-right text-sm font-medium ${highlight ? 'text-gold-400' : 'text-white'}`}>{value}</td>
    </tr>
  )
}

function Table({ headers, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="gs-table">
        <thead>
          <tr>{headers.map(h => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function DiagnosticReport() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activePillar, setActivePillar] = useState('executive')
  const { selectedModel, financials } = useModel()

  useEffect(() => {
    fetchReport()
  }, [])

  async function fetchReport() {
    setLoading(true)
    try {
      const res = await axios.get('/api/analysis/report/1')
      setReport(res.data)
    } catch (e) {
      // no report
    } finally {
      setLoading(false)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="animate-spin text-gold-500" size={32} />
    </div>
  )

  if (!report) return (
    <div className="flex flex-col items-center justify-center h-64 text-center space-y-4">
      <AlertTriangle size={40} className="text-gold-500" />
      <div>
        <h2 className="text-white font-semibold">Sin reporte generado</h2>
        <p className="text-gray-400 text-sm mt-1">Ve al Dashboard y haz clic en "Generar Reporte"</p>
      </div>
    </div>
  )

  const r = report
  const nw = r.net_worth_analysis || {}
  const cf = r.cashflow_analysis || {}
  const res = r.resilience_analysis || {}
  const debt = r.debt_optimization || {}
  const ins = r.insurance_audit || {}
  const aa = r.asset_allocation || {}
  const ret = r.retirement_projection || {}
  const tax = r.tax_efficiency || {}
  const suc = r.succession_architecture || {}
  const ap = r.action_plan || {}
  const scoreInfo = scoreToLabel(r.health_score || 0)

  // DSCR calculation (before content object)
  const dscr_ebitda = debt.net_debt > 0 && (debt.net_debt_ebitda || 0) > 0
    ? debt.net_debt / debt.net_debt_ebitda
    : Math.abs(cf.flujo_operativo || 0)
  const dscr_interest = (debt.deuda_total || 0) > 0
    ? (debt.deuda_total || 0) * (debt.costo_promedio_deuda || 8) / 100
    : 0
  const dscr_principal = debt.deuda_corto_plazo || 0
  const dscr = (dscr_interest + dscr_principal) > 0
    ? dscr_ebitda / (dscr_interest + dscr_principal)
    : 0

  const content = {
    executive: (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-gold-400 text-xs uppercase tracking-widest font-semibold">EFC SAC — Análisis Financiero Integral</div>
            <h2 className="text-2xl font-bold text-white mt-1">Reporte de Diagnóstico Financiero</h2>
            <div className="text-gray-400 text-sm mt-1">
              Año base: <span className="text-gold-400 font-semibold">{r.latest_year}</span>
              {r.years_analyzed?.length > 1 && (
                <span className="ml-2 text-gray-500">· Período: {r.years_analyzed.join(' – ')}</span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-3">
            <div className="text-center">
              <div className={`text-5xl font-bold ${scoreInfo.color}`}>{r.health_score}</div>
              <div className="text-gray-400 text-xs mt-1">EFC Financial Health Score</div>
              <div className={`gs-badge ${scoreInfo.bg} ${scoreInfo.color} mt-2`}>{scoreInfo.label}</div>
            </div>
          </div>
        </div>

        <div className="bg-navy-800 border border-navy-600 rounded-lg p-6">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Executive Summary</div>
          <pre className="text-gray-300 text-sm whitespace-pre-wrap font-sans leading-relaxed">{r.executive_summary}</pre>
        </div>

        <div className="grid grid-cols-4 gap-4">
          {[
            { label: 'Total Activos', value: formatCurrency(nw.total_activos) },
            { label: 'Patrimonio Neto', value: formatCurrency(nw.patrimonio_neto) },
            { label: 'Ingresos Anuales', value: formatCurrency(cf.ingresos_anuales) },
            { label: 'Años Analizados', value: r.years_analyzed?.join(' · ') || '-' },
          ].map((kpi, i) => (
            <div key={i} className="gs-card p-4 text-center">
              <div className="text-gold-400 text-xl font-bold">{kpi.value}</div>
              <div className="text-gray-400 text-xs mt-1 uppercase tracking-wide">{kpi.label}</div>
            </div>
          ))}
        </div>
      </div>
    ),

    net_worth: (
      <div className="space-y-4">
        <SectionHeader n="1" title={`Balance de Situación — Net Worth (${r.latest_year})`} />
        <p className="text-gray-400 text-sm">Organización de activos y pasivos con cálculo del patrimonio neto real de EFC SAC.</p>

        <div className="grid grid-cols-2 gap-4">
          <div className="gs-card">
            <div className="gs-card-header"><span className="text-emerald-400 font-semibold text-sm">ACTIVOS</span></div>
            <table className="gs-table">
              <tbody>
                <Row label="Caja y Equivalentes" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.caja_y_equivalentes)} />
                <Row label="Cuentas por Cobrar" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.cuentas_por_cobrar)} />
                <Row label="Inventarios" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.inventarios)} />
                <Row label="Total Activo Corriente" value={formatCurrency(nw.breakdown?.activos_corrientes)} highlight />
                <Row label="Inmuebles, Maq. y Equipo" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.inmuebles_maquinaria_equipo)} />
                <Row label="Intangibles" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.intangibles)} />
                <Row label="Total Activo No Corriente" value={formatCurrency(nw.breakdown?.activos_no_corrientes)} highlight />
                <Row label="TOTAL ACTIVOS" value={formatCurrency(nw.total_activos)} highlight />
              </tbody>
            </table>
          </div>
          <div className="gs-card">
            <div className="gs-card-header"><span className="text-red-400 font-semibold text-sm">PASIVOS & PATRIMONIO</span></div>
            <table className="gs-table">
              <tbody>
                <Row label="Obligaciones Fin. CP" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.obligaciones_financieras_cp)} />
                <Row label="Cuentas por Pagar" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.cuentas_por_pagar)} />
                <Row label="Total Pasivo Corriente" value={formatCurrency(nw.breakdown?.pasivos_corrientes)} highlight />
                <Row label="Obligaciones Fin. LP" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.obligaciones_financieras_lp)} />
                <Row label="Total Pasivo No Corriente" value={formatCurrency(nw.breakdown?.pasivos_no_corrientes)} highlight />
                <Row label="TOTAL PASIVOS" value={formatCurrency(nw.total_pasivos)} highlight />
                <Row label="Capital Social" value={formatCurrency(r.balance_sheets?.[r.latest_year]?.capital_social)} />
                <Row label="PATRIMONIO NETO" value={formatCurrency(nw.patrimonio_neto)} highlight />
              </tbody>
            </table>
          </div>
        </div>

        <MetricGrid items={[
          { label: 'Patrimonio Neto', value: formatCurrency(nw.patrimonio_neto), positive: (nw.patrimonio_neto || 0) > 0 },
          { label: 'Apalancamiento', value: formatPct((nw.leverage_ratio || 0) * 100), positive: (nw.leverage_ratio || 0) < 0.6 },
          { label: 'Activos / Pasivos', value: formatRatio((nw.total_activos || 0) / Math.max(nw.total_pasivos || 1, 1)), positive: (nw.total_activos || 0) > (nw.total_pasivos || 0) },
        ]} />
      </div>
    ),

    cashflow: (
      <div className="space-y-4">
        <SectionHeader n="2" title={`Dinámica de Flujo de Caja (${r.latest_year})`} />
        <p className="text-gray-400 text-sm">Análisis de ingresos vs. gastos, tasa de ahorro y burn rate operativo.</p>
        <Table
          headers={['Concepto', 'Anual', 'Mensual Promedio']}
          rows={[
            ['Ingresos (Ventas Netas)', formatCurrency(cf.ingresos_anuales), formatCurrency(cf.ingresos_mensuales_promedio)],
            ['Burn Rate Operativo', formatCurrency((cf.burn_rate_mensual || 0) * 12), formatCurrency(cf.burn_rate_mensual)],
            ['Flujo Operativo', formatCurrency(cf.flujo_operativo), formatCurrency((cf.flujo_operativo || 0) / 12)],
            ['Utilidad Neta', formatCurrency(cf.utilidad_neta), formatCurrency((cf.utilidad_neta || 0) / 12)],
            ['Tasa de Ahorro / Margen Neto', formatPct(cf.tasa_ahorro), '—'],
            ['Conversión Caja (FCO/UN)', formatPct(cf.conversion_caja), '—'],
          ]}
        />
        <MetricGrid items={[
          { label: 'Tasa de Ahorro', value: formatPct(cf.tasa_ahorro), positive: (cf.tasa_ahorro || 0) > 10 },
          { label: 'Flujo Operativo', value: formatCurrency(cf.flujo_operativo), positive: (cf.flujo_operativo || 0) > 0 },
          { label: 'Conversión a Caja', value: formatPct(cf.conversion_caja), positive: (cf.conversion_caja || 0) > 80 },
        ]} />
      </div>
    ),

    resilience: (
      <div className="space-y-4">
        <SectionHeader n="3" title="Resiliencia — Fondo de Emergencia" />
        <p className="text-gray-400 text-sm">Evaluación de la cobertura de liquidez frente a escenarios de estrés operativo.</p>
        <Table
          headers={['Indicador', 'Valor Actual', 'Objetivo', 'Estado']}
          rows={[
            ['Caja Disponible', formatCurrency(res.caja_disponible), '> 3 meses gastos', (res.meses_cobertura_actual || 0) >= 3 ? '✅ OK' : '⚠️ Bajo'],
            ['Gastos Mensuales', formatCurrency(res.gastos_mensuales_operativos), '—', '—'],
            ['Meses de Cobertura', `${(res.meses_cobertura_actual || 0).toFixed(1)} meses`, '6 meses mínimo', (res.meses_cobertura_actual || 0) >= 6 ? '✅ Ideal' : '🔴 Déficit'],
            ['Current Ratio', formatRatio(res.current_ratio), '> 1.5x', (res.current_ratio || 0) >= 1.5 ? '✅ OK' : '⚠️ Revisar'],
            ['Quick Ratio', formatRatio(res.quick_ratio), '> 1.0x', (res.quick_ratio || 0) >= 1.0 ? '✅ OK' : '⚠️ Revisar'],
            ['Déficit/Superávit Fondo', formatCurrency(res.deficit_superavit), '> 0', (res.deficit_superavit || 0) >= 0 ? '✅ Superávit' : '🔴 Déficit'],
          ]}
        />
      </div>
    ),

    debt: (
      <div className="space-y-4">
        <SectionHeader n="4" title="Optimización de Pasivos" />
        <p className="text-gray-400 text-sm">Clasificación por costo de capital y estrategia de amortización recomendada.</p>
        <Table
          headers={['Tipo de Deuda', 'Monto', 'Plazo', 'Costo Estimado']}
          rows={[
            ['Obligaciones Financieras CP', formatCurrency(debt.deuda_corto_plazo), 'Corto Plazo', formatPct(debt.costo_promedio_deuda)],
            ['Obligaciones Financieras LP', formatCurrency(debt.deuda_largo_plazo), 'Largo Plazo', formatPct(debt.costo_promedio_deuda)],
            ['DEUDA FINANCIERA TOTAL', formatCurrency(debt.deuda_total), '—', formatPct(debt.costo_promedio_deuda)],
          ]}
        />
        <MetricGrid items={[
          { label: 'Deuda Neta', value: formatCurrency(debt.net_debt), positive: (debt.net_debt || 0) < 0 },
          { label: 'Deuda Neta / EBITDA', value: formatRatio(debt.net_debt_ebitda), positive: (debt.net_debt_ebitda || 0) < 2.5 },
          { label: 'Cobertura Intereses (ICR)', value: formatRatio(debt.interest_coverage), positive: (debt.interest_coverage || 0) > 3 },
          { label: 'Deuda / Patrimonio', value: formatRatio(debt.debt_to_equity), positive: (debt.debt_to_equity || 0) < 1.5 },
          { label: 'DSCR (Cobertura Servicio Deuda)', value: dscr > 0 ? formatRatio(dscr) : '—', positive: dscr >= 1.25 },
          { label: 'Servicio Deuda Anual', value: formatCurrency(dscr_interest + dscr_principal), positive: true },
        ]} />
        <div className="bg-navy-800 border border-navy-600 rounded-lg p-4">
          <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-2">Estrategia Recomendada</div>
          <div className="text-white font-bold text-lg">{debt.estrategia === 'AVALANCHA' ? '🏔️ Método Avalancha' : '⛄ Método Bola de Nieve'}</div>
          <div className="text-gray-400 text-sm mt-1">
            {debt.estrategia === 'AVALANCHA'
              ? 'Priorizar el pago de la deuda con mayor tasa de interés primero para minimizar el costo financiero total.'
              : 'Pagar primero la deuda más pequeña para generar momentum y liberar flujo para deudas mayores.'}
          </div>
        </div>

        {/* Debt Maturity Schedule */}
        {((debt.deuda_corto_plazo || 0) + (debt.deuda_largo_plazo || 0)) > 0 && (
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-1">Perfil de Vencimientos de Deuda</div>
            <p className="text-gray-400 text-sm mb-4">Distribución CP (Año 1) vs. LP (Años 2+) del total de obligaciones financieras.</p>
            <div className="grid grid-cols-2 gap-6 items-center">
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={[
                  { name: 'Año 1 (CP)', amount: debt.deuda_corto_plazo || 0 },
                  { name: 'Años 2+ (LP)', amount: debt.deuda_largo_plazo || 0 },
                ]} margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
                  <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} tickFormatter={v => Math.abs(v) >= 1e6 ? `${(v/1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${(v/1e3).toFixed(0)}K` : v} />
                  <Tooltip
                    contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }}
                    formatter={v => [new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 0 }).format(v), 'Deuda']}
                  />
                  <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                    <Cell fill="#ef4444" fillOpacity={0.8} />
                    <Cell fill="#3b82f6" fillOpacity={0.8} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-red-500/10 border border-red-600/30 rounded-lg">
                  <div className="w-3 h-3 rounded-sm bg-red-500 shrink-0" />
                  <div>
                    <div className="text-white text-sm font-semibold">{new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 0 }).format(debt.deuda_corto_plazo || 0)}</div>
                    <div className="text-gray-400 text-xs">Vence en Año 1 (CP)</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-blue-500/10 border border-blue-600/30 rounded-lg">
                  <div className="w-3 h-3 rounded-sm bg-blue-500 shrink-0" />
                  <div>
                    <div className="text-white text-sm font-semibold">{new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 0 }).format(debt.deuda_largo_plazo || 0)}</div>
                    <div className="text-gray-400 text-xs">Vence en Años 2+ (LP)</div>
                  </div>
                </div>
                <div className="text-gray-500 text-xs pt-1">
                  CP representa el {debt.deuda_total > 0 ? (((debt.deuda_corto_plazo || 0) / debt.deuda_total) * 100).toFixed(1) : 0}% del total de deuda financiera
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    ),

    insurance: (
      <div className="space-y-4">
        <SectionHeader n="5" title="Auditoría de Blindaje — Seguros" />
        <p className="text-gray-400 text-sm">Evaluación de coberturas actuales y brechas críticas identificadas.</p>
        <div className="bg-yellow-500/10 border border-yellow-600/30 rounded-lg p-4">
          <div className="text-yellow-400 font-semibold text-sm flex items-center gap-2">
            ⚠️ Estado: {ins.estado?.replace(/_/g, ' ')}
          </div>
          <div className="text-gray-300 text-sm mt-2">{ins.cobertura_estimada}</div>
        </div>
        <div className="gs-card p-4">
          <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-3">Brechas Críticas Identificadas</div>
          <ul className="space-y-2">
            {(ins.brechas_identificadas || []).map((b, i) => (
              <li key={i} className="flex items-center gap-3 text-sm text-gray-300">
                <span className="text-red-400">●</span> {b}
              </li>
            ))}
          </ul>
        </div>
        <div className="gs-card p-4">
          <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-2">Recomendación</div>
          <p className="text-gray-300 text-sm">{ins.recomendacion}</p>
        </div>
      </div>
    ),

    allocation: (
      <div className="space-y-4">
        <SectionHeader n="6" title="Asset Allocation vs. Target" />
        <p className="text-gray-400 text-sm">Comparación de la mezcla actual de activos vs. portafolio modelo recomendado.</p>
        <Table
          headers={['Categoría de Activo', 'Actual %', 'Target %', 'Desviación']}
          rows={[
            ['Activos Corrientes (Liquidez)', formatPct(aa.actual?.activos_corrientes_pct), '35%', formatPct((aa.actual?.activos_corrientes_pct || 0) - 35)],
            ['Activos Fijos (Operativos)', formatPct(aa.actual?.activos_fijos_pct), '45%', formatPct((aa.actual?.activos_fijos_pct || 0) - 45)],
            ['Inversiones Financieras', '0%', '15%', '-15%'],
            ['Otros Activos', formatPct(aa.actual?.otros_activos_pct), '5%', formatPct((aa.actual?.otros_activos_pct || 0) - 5)],
          ]}
        />
        <MetricGrid items={[
          { label: 'Desviación Total', value: formatPct(aa.desviacion), positive: (aa.desviacion || 0) < 10 },
        ]} />
      </div>
    ),

    retirement: (
      <div className="space-y-4">
        <SectionHeader n="7" title="Proyección de Retiro / Monte Carlo" />
        <p className="text-gray-400 text-sm">Proyección de valorización empresarial y probabilidad de éxito financiero a 5 años.</p>
        <MetricGrid items={[
          { label: 'Valor Empresa Estimado (6x EBITDA)', value: formatCurrency(ret.valor_empresa_estimado), positive: true },
          { label: 'Crecimiento Histórico', value: formatPct(ret.tasa_crecimiento_historica), positive: (ret.tasa_crecimiento_historica || 0) > 0 },
          { label: 'Probabilidad de Éxito', value: `${Math.round(ret.probabilidad_exito || 0)}%`, positive: (ret.probabilidad_exito || 0) >= 70 },
        ]} />
        <Table
          headers={['Año', 'Ventas Proyectadas', 'EBITDA Proyectado', 'Valor Empresa (6x)']}
          rows={(ret.proyecciones_5_anios || []).map(p => [
            p.año,
            formatCurrency(p.ventas_proyectadas),
            formatCurrency(p.ebitda_proyectado),
            formatCurrency(p.ebitda_proyectado * 6),
          ])}
        />
      </div>
    ),

    tax: (
      <div className="space-y-4">
        <SectionHeader n="8" title="Eficiencia Fiscal" />
        <p className="text-gray-400 text-sm">Identificación de fugas de capital por estructura impositiva ineficiente.</p>
        <Table
          headers={['Indicador', 'Valor', 'Referencia', 'Estado']}
          rows={[
            ['Impuesto a la Renta Pagado', formatCurrency(tax.impuesto_pagado), '—', '—'],
            ['Utilidad Antes de Impuesto', formatCurrency(tax.utilidad_antes_impuesto), '—', '—'],
            ['Tasa Efectiva', formatPct(tax.tasa_efectiva), '29.5% legal', Math.abs(tax.tasa_efectiva - 29.5) < 2 ? '✅ Normal' : tax.tasa_efectiva > 30 ? '⚠️ Alta' : '💡 Oportunidad'],
            ['Diferencia vs. Tasa Legal', formatPct(tax.diferencia), '0%', Math.abs(tax.diferencia || 0) < 2 ? '✅ OK' : '⚠️ Revisar'],
          ]}
        />
        <div className="gs-card p-4">
          <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-3">Oportunidades de Optimización</div>
          <ul className="space-y-2">
            {(tax.oportunidades || []).map((o, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-gray-300">
                <span className="text-gold-500 mt-0.5">→</span> {o}
              </li>
            ))}
          </ul>
        </div>
      </div>
    ),

    succession: (
      <div className="space-y-4">
        <SectionHeader n="9" title="Arquitectura Sucesoria" />
        <p className="text-gray-400 text-sm">Revisión del estado de la estructura sucesoria y de gobernanza corporativa.</p>
        <div className={`p-4 rounded-lg border ${suc.urgencia === 'ALTA' ? 'bg-red-500/10 border-red-600/30' : 'bg-yellow-500/10 border-yellow-600/30'}`}>
          <div className={`font-semibold text-sm ${suc.urgencia === 'ALTA' ? 'text-red-400' : 'text-yellow-400'}`}>
            Urgencia: {suc.urgencia} | Estado: {suc.estado?.replace(/_/g, ' ')}
          </div>
        </div>
        <div className="gs-card p-4">
          <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-3">Elementos Requeridos</div>
          <div className="grid grid-cols-2 gap-2">
            {(suc.elementos_requeridos || []).map((e, i) => (
              <div key={i} className="flex items-center gap-2 text-sm text-gray-300 bg-navy-800 rounded p-2">
                <span className="text-red-400">○</span> {e}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),

    action: (
      <div className="space-y-4">
        <SectionHeader n="10" title="Plan de Acción Priorizado" />
        <p className="text-gray-400 text-sm">Top 3 movimientos tácticos inmediatos recomendados para EFC SAC.</p>
        {(ap.top_3_acciones || []).map((action, i) => (
          <div key={i} className="gs-card p-5">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-gold-500 text-navy-950 flex items-center justify-center text-lg font-bold flex-shrink-0">
                {action.prioridad}
              </div>
              <div className="flex-1">
                <div className="flex items-start justify-between gap-4">
                  <div className="text-white font-bold text-base">{action.accion}</div>
                  <div className="flex gap-2 flex-shrink-0">
                    <span className={`gs-badge ${action.impacto?.includes('ALTO') ? 'gs-badge-red' : 'gs-badge-yellow'}`}>{action.impacto}</span>
                    <span className="gs-badge bg-navy-700 text-gray-300 border border-navy-600">{action.plazo}</span>
                  </div>
                </div>
                <div className="text-gray-400 text-sm mt-2 leading-relaxed">{action.descripcion}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    ),
  }

  // Non-GS-PWM models show the multi-year model report
  const showModelReport = selectedModel && selectedModel !== 'gspwm'

  return (
    <div className="animate-fadeIn space-y-4">
      {/* Model Selector */}
      <ModelSelector />

      {/* Model info card — visible whenever a model is selected */}
      {selectedModel && <ModelInfoCard modelId={selectedModel} />}

      {/* Report Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Private Wealth Diagnostic Report</h1>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            <span className="bg-gold-500/20 border border-gold-500/30 text-gold-400 text-xs font-bold px-2.5 py-1 rounded">
              Año base: {report.latest_year || '—'}
            </span>
            {report.years_analyzed?.length > 1 && (
              <span className="text-gray-400 text-xs">
                Período analizado: {report.years_analyzed.join(' · ')}
              </span>
            )}
            <span className="text-gray-600 text-xs">
              Generado: {report.generated_at ? new Date(report.generated_at).toLocaleDateString('es-PE', { dateStyle: 'long' }) : '—'}
            </span>
          </div>
        </div>
        <button onClick={fetchReport} className="gs-btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {/* Model-specific multi-year report (all models except GS PWM) */}
      {showModelReport && financials && (
        <ModelDiagnosticReport financials={financials} modelId={selectedModel} />
      )}

      {/* GS PWM 10-pillar report (only when GS PWM model selected) */}
      {selectedModel === 'gspwm' && (
        <div>
          <div className="flex gap-1 flex-wrap mb-4 border-b border-navy-700 pb-0">
            {PILLARS.map(p => (
              <button
                key={p.id}
                onClick={() => setActivePillar(p.id)}
                className={`pillar-tab ${activePillar === p.id ? 'active' : ''}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="gs-card p-6">
            {content[activePillar]}
          </div>
        </div>
      )}
    </div>
  )
}

function SectionHeader({ n, title }) {
  return (
    <div className="flex items-center gap-3 pb-3 border-b border-navy-700">
      <div className="w-8 h-8 rounded-lg bg-gold-500 text-navy-950 flex items-center justify-center font-bold text-sm">
        {n}
      </div>
      <h2 className="text-white font-bold text-lg">{title}</h2>
    </div>
  )
}

function MetricGrid({ items }) {
  return (
    <div className="grid grid-cols-3 gap-4">
      {items.map((item, i) => (
        <div key={i} className={`rounded-lg p-4 text-center border ${item.positive ? 'bg-emerald-500/10 border-emerald-600/30' : 'bg-red-500/10 border-red-600/30'}`}>
          <div className={`text-xl font-bold ${item.positive ? 'text-emerald-400' : 'text-red-400'}`}>{item.value}</div>
          <div className="text-gray-400 text-xs mt-1 uppercase tracking-wide">{item.label}</div>
        </div>
      ))}
    </div>
  )
}
