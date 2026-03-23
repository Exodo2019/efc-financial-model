import { useState } from 'react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { useModel, getLatestData } from '../contexts/ModelContext'
import { formatCurrency, formatPct } from '../utils/format'
import { Loader2, AlertTriangle, Download } from 'lucide-react'

function Slider({ label, desc, value, min, max, step = 1, unit = '%', onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div><div className="text-white text-sm font-medium">{label}</div>{desc && <div className="text-gray-500 text-[10px]">{desc}</div>}</div>
        <div className="text-gold-400 font-bold text-sm min-w-[50px] text-right">{value}{unit}</div>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gold-500 [&::-webkit-slider-thumb]:cursor-pointer"
        style={{ background: `linear-gradient(to right,#C9A84C ${((value - min) / (max - min)) * 100}%,#1E3A5F ${((value - min) / (max - min)) * 100}%)` }}
      />
    </div>
  )
}

function exportCSV(years, projections, latestYear, base) {
  const header = ['Concepto', String(latestYear) + ' (Base)', ...years.map(String)].join(',')
  const rows = [
    ['ESTADO DE RESULTADOS', '', ...years.map(() => '')],
    ['Ventas Netas', base.ventas, ...projections.map(p => p.ventas)],
    ['Costo de Ventas', base.costo, ...projections.map(p => p.costo)],
    ['Utilidad Bruta', base.utilBruta, ...projections.map(p => p.utilBruta)],
    ['Gastos Operativos', base.gastos, ...projections.map(p => p.gastos)],
    ['EBITDA', base.ebitda, ...projections.map(p => p.ebitda)],
    ['D&A', base.da, ...projections.map(p => p.da)],
    ['EBIT', base.ebit, ...projections.map(p => p.ebit)],
    ['Gastos Financieros', base.gf, ...projections.map(p => p.gf)],
    ['EBT', base.ebt, ...projections.map(p => p.ebt)],
    ['Utilidad Neta', base.un, ...projections.map(p => p.un)],
    ['', '', ...years.map(() => '')],
    ['BALANCE GENERAL', '', ...years.map(() => '')],
    ['Caja y Equivalentes', base.caja, ...projections.map(p => p.cash)],
    ['Cuentas por Cobrar', base.ar0, ...projections.map(p => p.ar)],
    ['Inventarios', base.inv0, ...projections.map(p => p.inv)],
    ['Activo Fijo Neto', base.fixed0, ...projections.map(p => p.fixed)],
    ['Total Activos', base.ta0, ...projections.map(p => p.totalAssets)],
    ['Cuentas por Pagar', base.ap0, ...projections.map(p => p.ap)],
    ['Deuda Financiera', base.debt0, ...projections.map(p => p.debt)],
    ['Total Patrimonio', base.equity0, ...projections.map(p => p.equity)],
    ['', '', ...years.map(() => '')],
    ['FLUJO DE CAJA', '', ...years.map(() => '')],
    ['CFO (Flujo Operativo)', base.cfo0, ...projections.map(p => p.cfo)],
    ['CAPEX', base.capex0, ...projections.map(p => p.capex)],
    ['FCF (Flujo Libre)', base.fcf0, ...projections.map(p => p.fcf)],
    ['', '', ...years.map(() => '')],
    ['RATIOS CLAVE', '', ...years.map(() => '')],
    ['Margen EBITDA %', (base.ebitda / base.ventas * 100).toFixed(1), ...projections.map(p => (p.ebitda / p.ventas * 100).toFixed(1))],
    ['Margen Neto %', (base.un / base.ventas * 100).toFixed(1), ...projections.map(p => (p.un / p.ventas * 100).toFixed(1))],
    ['Deuda / EBITDA', base.ebitda > 0 ? (base.debt0 / base.ebitda).toFixed(2) : 'N/A', ...projections.map(p => p.ebitda > 0 ? (p.debt / p.ebitda).toFixed(2) : 'N/A')],
    ['DSCR', base.ebitda > 0 && base.gf > 0 ? (base.ebitda / (base.gf + base.debt0 / 5)).toFixed(2) : 'N/A', ...projections.map(p => p.ebitda > 0 && p.gf > 0 ? (p.ebitda / (p.gf + p.debt / 5)).toFixed(2) : 'N/A')],
  ]
  const csv = [header, ...rows.map(r => r.map(v => typeof v === 'number' ? Math.round(v) : v).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = `EFC_Proyeccion_Financiera_${latestYear + 1}-${latestYear + 5}.csv`; a.click()
  URL.revokeObjectURL(url)
}

export default function ProjectionPage() {
  const { financials, loadingFinancials } = useModel()
  const { latestYear, IS, BS, allIS, allBS, allYears } = getLatestData(financials)
  const [activeTab, setActiveTab] = useState('is')

  // Base values
  const bV   = Number(IS.ventas_netas || 0)
  const bC   = Number(IS.costo_ventas || 0)
  const bG   = Number(IS.gastos_administrativos || 0) + Number(IS.gastos_ventas || 0)
  const bEB  = Number(IS.ebitda || 0)
  const bEI  = Number(IS.utilidad_operativa || 0)
  const bGF  = Number(IS.gastos_financieros || 0)
  const bET  = Number(IS.utilidad_antes_impuestos || 0)
  const bIR  = Number(IS.impuesto_renta || 0)
  const bUN  = Number(IS.utilidad_neta || 0)
  const bDA  = Math.max(bEB - bEI, 0)
  const bD   = Number(BS.obligaciones_financieras_cp || 0) + Number(BS.obligaciones_financieras_lp || 0)
  const bP   = Number(BS.total_patrimonio || 1)
  const bTA  = Number(BS.total_activo || 0)
  const bAR  = Number(BS.cuentas_por_cobrar || 0)
  const bINV = Number(BS.inventarios || 0)
  const bAP  = Number(BS.cuentas_por_pagar || 0)
  const bFX  = Number(BS.inmuebles_maquinaria_equipo || 0) - Number(BS.depreciacion_acumulada || 0)
  const bCJ  = Number(BS.caja_y_equivalentes || 0)
  const bCFO = Number(financials?.cash_flows?.[String(latestYear)]?.flujo_operativo || 0)
  const tIR  = bET > 0 ? bIR / bET : 0.295
  const tIn  = bD  > 0 ? bGF / bD  : 0.08
  // DSO/DIO/DPO base
  const baseDSO = bV   > 0 ? bAR  / bV   * 365 : 45
  const baseDIO = bC   > 0 ? bINV / bC   * 365 : 60
  const baseDPO = bC   > 0 ? bAP  / bC   * 365 : 30

  // Scenario parameters
  const [N,        setN]        = useState(5)
  const [gVentas,  setGVentas]  = useState(8)
  const [margenB,  setMargenB]  = useState(bV > 0 ? Math.round((bV - bC) / bV * 100) : 30)
  const [gGastos,  setGGastos]  = useState(4)
  const [capexPct, setCapexPct] = useState(3)
  const [dso,      setDso]      = useState(Math.round(baseDSO))
  const [dio,      setDio]      = useState(Math.round(baseDIO))
  const [dpo,      setDpo]      = useState(Math.round(baseDPO))
  const [debtRep,  setDebtRep]  = useState(Math.round(bD / 10))  // annual repayment
  const [divPct,   setDivPct]   = useState(0)

  // Build projections
  const years = Array.from({ length: N }, (_, i) => latestYear + i + 1)
  let cumEquity = bP
  let cumDebt   = bD
  let cumFixed  = bFX

  const projections = years.map((yr, t) => {
    const tt = t + 1
    const ventas   = bV * Math.pow(1 + gVentas / 100, tt)
    const costo    = ventas * (1 - margenB / 100)
    const utilBruta = ventas - costo
    const gastos   = bG * Math.pow(1 + gGastos / 100, tt)
    const ebitda   = utilBruta - gastos
    const capex    = ventas * capexPct / 100
    const da       = bDA + capex * tt / 10
    const ebit     = ebitda - da
    cumDebt        = Math.max(cumDebt - debtRep, 0)
    const gf       = cumDebt * tIn
    const ebt      = ebit - gf
    const ir       = ebt > 0 ? ebt * tIR : 0
    const un       = ebt - ir

    // Balance Sheet
    const ar    = ventas * dso / 365
    const inv   = costo  * dio / 365
    const ap    = costo  * dpo / 365
    cumFixed    = cumFixed + capex - da
    const fixed = Math.max(cumFixed, 0)
    const retained = un * (1 - divPct / 100)
    cumEquity  += retained
    const equity = cumEquity
    const debt   = cumDebt
    // Cash = total liabilities + equity - non-cash assets (plug to balance BS)
    const totalLiab = debt + ap
    const totalAssets_ex_cash = fixed + ar + inv
    const cash = Math.max(totalLiab + equity - totalAssets_ex_cash, 0)
    const totalAssets = totalAssets_ex_cash + cash

    // Cash Flow
    const dwc  = (ar - (t === 0 ? bAR : 0)) + (inv - (t === 0 ? bINV : 0)) - (ap - (t === 0 ? bAP : 0))
    const cfo  = un + da - (t === 0 ? dwc : 0)
    const fcf  = cfo - capex

    // KPIs
    const dscr = (gf + debtRep) > 0 ? ebitda / (gf + debtRep) : null

    return { year: yr, ventas, costo, utilBruta, gastos, ebitda, da, ebit, gf, ebt, ir, un,
             ar, inv, ap, fixed, cash, totalAssets, debt, equity,
             cfo, capex, fcf, dscr }
  })

  const base = { ventas: bV, costo: bC, utilBruta: bV - bC, gastos: bG, ebitda: bEB, da: bDA, ebit: bEI,
                 gf: bGF, ebt: bET, un: bUN, ar0: bAR, inv0: bINV, ap0: bAP, fixed0: bFX, caja: bCJ,
                 ta0: bTA, debt0: bD, equity0: bP, cfo0: bCFO, capex0: bV * capexPct / 100, fcf0: bCFO - bV * capexPct / 100 }

  const chartData = [
    { year: latestYear, ventas: Math.round(bV), ebitda: Math.round(bEB), utilidad: Math.round(bUN) },
    ...projections.map(p => ({ year: p.year, ventas: Math.round(p.ventas), ebitda: Math.round(p.ebitda), utilidad: Math.round(p.un) }))
  ]
  const bsChartData = [
    { year: latestYear, activos: Math.round(bTA), deuda: Math.round(bD), patrimonio: Math.round(bP) },
    ...projections.map(p => ({ year: p.year, activos: Math.round(p.totalAssets), deuda: Math.round(p.debt), patrimonio: Math.round(p.equity) }))
  ]

  const tabs = [
    { id: 'is',          label: 'Est. de Resultados' },
    { id: 'bs',          label: 'Balance General' },
    { id: 'cf',          label: 'Flujo de Caja' },
    { id: 'ratios',      label: 'Ratios' },
    { id: 'sensitivity', label: 'Sensibilidad' },
    { id: 'charts',      label: 'Gráficas' },
  ]

  const fmtR = v => v != null && isFinite(v) ? `${v.toFixed(2)}x` : '—'
  const fmtP = v => v != null && isFinite(v) ? `${v.toFixed(1)}%` : '—'

  function TableBlock({ title, rows }) {
    return (
      <div className="overflow-x-auto">
        <table className="gs-table text-xs">
          <thead>
            <tr>
              <th className="w-52">{title}</th>
              <th className="text-right bg-navy-800/50">{latestYear} (Base)</th>
              {years.map(y => <th key={y} className="text-right">{y}</th>)}
              {N >= 2 && <th className="text-right text-gray-500">CAGR</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              if (row.section) return (
                <tr key={i}><td colSpan={years.length + 3} className="text-[10px] text-gold-400 uppercase tracking-wider bg-navy-800 font-semibold py-1.5 px-4">{row.label}</td></tr>
              )
              const base = row.base
              const vals = projections.map(row.val)
              const last = vals[vals.length - 1] || 0
              const cagr = base > 0 && N > 0 ? (Math.pow(Math.abs(last / base), 1 / N) - 1) * 100 * (last >= 0 ? 1 : -1) : null
              return (
                <tr key={i} className={row.highlight ? 'bg-gold-500/10' : ''}>
                  <td className={`text-xs ${row.bold ? 'font-semibold text-white' : 'text-gray-300'}`}>{row.label}</td>
                  <td className={`text-right text-xs ${row.bold ? 'font-semibold text-white' : 'text-gray-400'} bg-navy-800/30`}>{row.fmt ? row.fmt(base) : formatCurrency(base)}</td>
                  {vals.map((v, j) => (
                    <td key={j} className={`text-right text-xs ${row.bold ? 'font-semibold text-white' : 'text-gray-300'}`}>{row.fmt ? row.fmt(v) : formatCurrency(v)}</td>
                  ))}
                  {N >= 2 && <td className={`text-right text-xs font-medium ${cagr != null ? (cagr >= 0 ? 'text-emerald-400' : 'text-red-400') : 'text-gray-600'}`}>
                    {cagr != null ? `${cagr >= 0 ? '+' : ''}${cagr.toFixed(1)}%` : '—'}
                  </td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  if (loadingFinancials) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-gold-500" size={32} /></div>
  if (!financials || bV === 0) return (
    <div className="flex flex-col items-center justify-center h-64 text-center space-y-4">
      <AlertTriangle size={40} className="text-gold-500" />
      <div><h2 className="text-white font-semibold">Sin datos financieros</h2><p className="text-gray-400 text-sm mt-1">Carga los EEFF primero</p></div>
    </div>
  )

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Proyección Financiera Integrada</h1>
          <p className="text-gray-400 text-sm mt-1">Balance + P&L + Cash Flow coherentes — Año base: {latestYear}</p>
        </div>
        <button
          onClick={() => exportCSV(years, projections, latestYear, base)}
          className="flex items-center gap-2 bg-gold-500 hover:bg-gold-400 text-navy-950 font-semibold text-sm px-4 py-2 rounded-lg transition-colors"
        >
          <Download size={14} /> Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Parameters panel */}
        <div className="gs-card p-5 space-y-4 lg:col-span-1">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold border-b border-navy-700 pb-2">Supuestos</div>

          <div className="space-y-3">
            <div className="text-gold-400/60 text-[10px] uppercase tracking-wider font-semibold">Horizonte</div>
            <Slider label="Años proyectados" value={N} min={3} max={7} step={1} unit=" años" onChange={setN} />
          </div>

          <div className="space-y-3 pt-1 border-t border-navy-700">
            <div className="text-gold-400/60 text-[10px] uppercase tracking-wider font-semibold">Estado de Resultados</div>
            <Slider label="Crecimiento Ventas" desc="Tasa anual" value={gVentas} min={-10} max={40} step={0.5} onChange={setGVentas} />
            <Slider label="Margen Bruto Obj." desc={`Base: ${bV > 0 ? ((bV - bC) / bV * 100).toFixed(1) : 0}%`} value={margenB} min={5} max={80} step={0.5} onChange={setMargenB} />
            <Slider label="Crec. Gastos Oper." desc="Gastos admin + ventas" value={gGastos} min={0} max={20} step={0.5} onChange={setGGastos} />
            <Slider label="CAPEX % Ventas" value={capexPct} min={0} max={15} step={0.5} onChange={setCapexPct} />
          </div>

          <div className="space-y-3 pt-1 border-t border-navy-700">
            <div className="text-gold-400/60 text-[10px] uppercase tracking-wider font-semibold">Capital de Trabajo</div>
            <Slider label="DSO (días cobro)" desc={`Base: ${Math.round(baseDSO)}d`} value={dso} min={15} max={180} step={1} unit=" d" onChange={setDso} />
            <Slider label="DIO (días inv.)" desc={`Base: ${Math.round(baseDIO)}d`} value={dio} min={0} max={180} step={1} unit=" d" onChange={setDio} />
            <Slider label="DPO (días pago)" desc={`Base: ${Math.round(baseDPO)}d`} value={dpo} min={15} max={120} step={1} unit=" d" onChange={setDpo} />
          </div>

          <div className="space-y-3 pt-1 border-t border-navy-700">
            <div className="text-gold-400/60 text-[10px] uppercase tracking-wider font-semibold">Estructura Financiera</div>
            <Slider label="Amort. Deuda Anual" desc="Repago de capital" value={debtRep} min={0} max={Math.round(bD / 2) || 1000000} step={Math.max(Math.round(bD / 20), 1)} unit="" onChange={setDebtRep} />
            <Slider label="Dividendos % UN" value={divPct} min={0} max={80} step={5} onChange={setDivPct} />
          </div>

          {/* Derived assumptions */}
          <div className="mt-2 p-3 rounded-lg bg-navy-800 border border-navy-700 space-y-1 text-[10px]">
            <div className="text-gold-400 font-semibold uppercase tracking-wider mb-1.5">Tasas históricas (fijas)</div>
            {[
              { l: 'Tasa interés deuda', v: `${(tIn * 100).toFixed(1)}%` },
              { l: 'Tasa impositiva ef.', v: `${(tIR * 100).toFixed(1)}%` },
              { l: 'D&A base histórica', v: formatCurrency(bDA) },
            ].map(({ l, v }) => (
              <div key={l} className="flex justify-between"><span className="text-gray-500">{l}</span><span className="text-gray-300">{v}</span></div>
            ))}
          </div>
        </div>

        {/* Results panel */}
        <div className="lg:col-span-3 space-y-4">
          {/* KPI summary row */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: `Ventas ${years[years.length - 1]}`, value: formatCurrency(projections[N - 1]?.ventas), sub: `CAGR ${((Math.pow(projections[N - 1]?.ventas / bV, 1 / N) - 1) * 100).toFixed(1)}%`, ok: true },
              { label: `EBITDA ${years[years.length - 1]}`, value: formatCurrency(projections[N - 1]?.ebitda), sub: `Margen ${(projections[N - 1]?.ebitda / projections[N - 1]?.ventas * 100).toFixed(1)}%`, ok: projections[N - 1]?.ebitda > bEB },
              { label: `FCF ${years[years.length - 1]}`,   value: formatCurrency(projections[N - 1]?.fcf),   sub: projections[N - 1]?.fcf > 0 ? 'Positivo ✓' : 'Negativo ⚠', ok: projections[N - 1]?.fcf > 0 },
              { label: `Deuda/EBITDA ${years[years.length - 1]}`, value: fmtR(projections[N - 1]?.debt / projections[N - 1]?.ebitda), sub: projections[N - 1]?.debt / projections[N - 1]?.ebitda < 2.5 ? 'Saludable ✓' : 'Elevado ⚠', ok: projections[N - 1]?.debt / projections[N - 1]?.ebitda < 2.5 },
            ].map((k, i) => (
              <div key={i} className={`rounded-lg p-3 border text-center ${k.ok ? 'bg-emerald-500/10 border-emerald-600/30' : 'bg-navy-800 border-navy-600'}`}>
                <div className={`text-base font-bold ${k.ok ? 'text-emerald-400' : 'text-gold-400'}`}>{k.value}</div>
                <div className="text-gray-500 text-[10px] mt-0.5 uppercase tracking-wide">{k.label}</div>
                <div className={`text-[10px] mt-0.5 ${k.ok ? 'text-emerald-400/70' : 'text-gray-600'}`}>{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 border-b border-navy-700">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`pillar-tab ${activeTab === t.id ? 'active' : ''}`}>{t.label}</button>
            ))}
          </div>

          <div className="gs-card">
            {activeTab === 'is' && (
              <TableBlock title="Estado de Resultados" rows={[
                { label: 'Ventas Netas',          base: bV,      val: p => p.ventas,    bold: true, highlight: true },
                { label: 'Costo de Ventas',        base: bC,      val: p => p.costo },
                { label: 'Utilidad Bruta',         base: bV - bC, val: p => p.utilBruta, bold: true },
                { label: 'Margen Bruto %',         base: bV > 0 ? (bV - bC) / bV * 100 : 0, val: p => p.ventas > 0 ? p.utilBruta / p.ventas * 100 : 0, fmt: v => `${v.toFixed(1)}%` },
                { label: 'Gastos Operativos',      base: bG,      val: p => p.gastos },
                { label: 'EBITDA',                 base: bEB,     val: p => p.ebitda,   bold: true, highlight: true },
                { label: 'Margen EBITDA %',        base: bV > 0 ? bEB / bV * 100 : 0, val: p => p.ventas > 0 ? p.ebitda / p.ventas * 100 : 0, fmt: v => `${v.toFixed(1)}%` },
                { label: 'D&A',                    base: bDA,     val: p => p.da },
                { label: 'EBIT',                   base: bEI,     val: p => p.ebit,     bold: true },
                { label: 'Gastos Financieros',     base: bGF,     val: p => p.gf },
                { label: 'EBT',                    base: bET,     val: p => p.ebt,      bold: true },
                { label: 'Utilidad Neta',          base: bUN,     val: p => p.un,       bold: true, highlight: true },
                { label: 'Margen Neto %',          base: bV > 0 ? bUN / bV * 100 : 0, val: p => p.ventas > 0 ? p.un / p.ventas * 100 : 0, fmt: v => `${v.toFixed(1)}%` },
              ]} />
            )}

            {activeTab === 'bs' && (
              <TableBlock title="Balance General" rows={[
                { label: '— ACTIVOS CORRIENTES —', section: true },
                { label: 'Caja y Equivalentes',    base: bCJ,  val: p => p.cash },
                { label: 'Cuentas por Cobrar',     base: bAR,  val: p => p.ar },
                { label: 'Inventarios',            base: bINV, val: p => p.inv },
                { label: '— ACTIVOS NO CORRIENTES —', section: true },
                { label: 'Activo Fijo Neto',       base: bFX,  val: p => p.fixed },
                { label: 'TOTAL ACTIVOS',          base: bTA,  val: p => p.totalAssets, bold: true, highlight: true },
                { label: '— PASIVOS —', section: true },
                { label: 'Cuentas por Pagar',      base: bAP,  val: p => p.ap },
                { label: 'Deuda Financiera',       base: bD,   val: p => p.debt },
                { label: '— PATRIMONIO —', section: true },
                { label: 'TOTAL PATRIMONIO',       base: bP,   val: p => p.equity, bold: true, highlight: true },
                { label: 'TOTAL PAS + PAT',        base: bTA,  val: p => p.debt + p.ap + p.equity, bold: true },
              ]} />
            )}

            {activeTab === 'cf' && (
              <TableBlock title="Flujo de Caja" rows={[
                { label: 'Utilidad Neta',          base: bUN,    val: p => p.un },
                { label: '(+) D&A',                base: bDA,    val: p => p.da },
                { label: 'Flujo Operativo (CFO)',  base: bCFO || bUN + bDA, val: p => p.cfo, bold: true, highlight: true },
                { label: '(−) CAPEX',              base: -(bV * capexPct / 100), val: p => -p.capex },
                { label: 'FCF (Flujo Libre)',       base: (bCFO || bUN + bDA) - bV * capexPct / 100, val: p => p.fcf, bold: true, highlight: true },
                { label: '(−) Amort. Deuda',       base: -debtRep, val: () => -debtRep },
                { label: 'Flujo Neto Final',        base: (bCFO || bUN + bDA) - bV * capexPct / 100 - debtRep, val: p => p.fcf - debtRep, bold: true },
              ]} />
            )}

            {activeTab === 'ratios' && (
              <TableBlock title="Ratios Clave" rows={[
                { label: 'Margen Bruto %',    base: bV > 0 ? (bV - bC) / bV * 100 : 0, val: p => p.ventas > 0 ? p.utilBruta / p.ventas * 100 : 0, fmt: fmtP },
                { label: 'Margen EBITDA %',   base: bV > 0 ? bEB / bV * 100 : 0,        val: p => p.ventas > 0 ? p.ebitda / p.ventas * 100 : 0,    fmt: fmtP },
                { label: 'Margen Neto %',     base: bV > 0 ? bUN / bV * 100 : 0,        val: p => p.ventas > 0 ? p.un / p.ventas * 100 : 0,        fmt: fmtP },
                { label: 'ROE %',             base: bP > 0 ? bUN / bP * 100 : 0,        val: p => p.equity > 0 ? p.un / p.equity * 100 : 0,        fmt: fmtP },
                { label: 'ROA %',             base: bTA > 0 ? bUN / bTA * 100 : 0,      val: p => p.totalAssets > 0 ? p.un / p.totalAssets * 100 : 0, fmt: fmtP },
                { label: 'Deuda / EBITDA',    base: bEB > 0 ? bD / bEB : 0,             val: p => p.ebitda > 0 ? p.debt / p.ebitda : 0, fmt: fmtR },
                { label: 'DSCR',              base: (bGF + debtRep) > 0 ? bEB / (bGF + debtRep) : null, val: p => (p.gf + debtRep) > 0 ? p.ebitda / (p.gf + debtRep) : null, fmt: v => v != null ? fmtR(v) : '—' },
                { label: 'Cob. Intereses',    base: bGF > 0 ? bEB / bGF : 0,            val: p => p.gf > 0 ? p.ebitda / p.gf : 0, fmt: fmtR },
                { label: 'CCC (días)',        base: Math.round(baseDSO + baseDIO - baseDPO), val: () => dso + dio - dpo, fmt: v => `${Math.round(v)}d` },
              ]} />
            )}

            {activeTab === 'sensitivity' && (() => {
              const fM = v => Math.abs(v) >= 1e9 ? `${(v/1e9).toFixed(1)}B` : Math.abs(v) >= 1e6 ? `${(v/1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${(v/1e3).toFixed(0)}K` : v.toFixed(0)
              function calcSens(gV, mB) {
                const finalV = bV * Math.pow(1 + gV / 100, N)
                const finalC = finalV * (1 - mB / 100)
                const finalG = bG * Math.pow(1 + gGastos / 100, N)
                return finalV - finalC - finalG
              }
              const baseEbitda = calcSens(gVentas, margenB)
              const gRows = [gVentas - 8, gVentas - 4, gVentas, gVentas + 4, gVentas + 8]
              const mCols = [margenB - 10, margenB - 5, margenB, margenB + 5, margenB + 10].map(v => Math.max(5, Math.min(v, 90)))
              return (
                <div className="p-4 space-y-6">
                  <div>
                    <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-1">
                      Sensibilidad EBITDA — Año {years[N - 1]}
                    </div>
                    <p className="text-gray-500 text-xs mb-3">
                      Crecimiento Ventas (filas) × Margen Bruto (columnas). Base resaltado en dorado. Verde: +10% sobre base · Rojo: −10% bajo base.
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr>
                            <th className="text-gray-500 text-left p-2 font-normal">g ventas ↓ / MB →</th>
                            {mCols.map(mc => (
                              <th key={mc} className={`p-2 text-center font-semibold ${mc === margenB ? 'text-gold-400' : 'text-gray-500'}`}>
                                {mc.toFixed(0)}%
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {gRows.map(gr => (
                            <tr key={gr} className="border-t border-navy-700">
                              <td className={`p-2 font-semibold ${gr === gVentas ? 'text-gold-400' : 'text-gray-500'}`}>{gr}%</td>
                              {mCols.map(mc => {
                                const val = calcSens(gr, mc)
                                const isBase = gr === gVentas && mc === margenB
                                return (
                                  <td key={mc} className={`p-2 text-center rounded ${
                                    isBase ? 'bg-gold-500/20 text-gold-400 font-bold ring-1 ring-gold-500/40' :
                                    val > baseEbitda * 1.1 ? 'text-emerald-400' :
                                    val < baseEbitda * 0.9 ? 'text-red-400' : 'text-gray-300'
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
                  </div>

                  <div>
                    <div className="text-gold-400 text-xs font-semibold uppercase tracking-wider mb-1">
                      Sensibilidad Valor Empresa (6× EBITDA) — Año {years[N - 1]}
                    </div>
                    <p className="text-gray-500 text-xs mb-3">Múltiplo simple 6× EBITDA. Para valoración precisa usa el módulo DCF.</p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr>
                            <th className="text-gray-500 text-left p-2 font-normal">g ventas ↓ / MB →</th>
                            {mCols.map(mc => (
                              <th key={mc} className={`p-2 text-center font-semibold ${mc === margenB ? 'text-gold-400' : 'text-gray-500'}`}>
                                {mc.toFixed(0)}%
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {gRows.map(gr => (
                            <tr key={gr} className="border-t border-navy-700">
                              <td className={`p-2 font-semibold ${gr === gVentas ? 'text-gold-400' : 'text-gray-500'}`}>{gr}%</td>
                              {mCols.map(mc => {
                                const ev = calcSens(gr, mc) * 6
                                const baseEv = baseEbitda * 6
                                const isBase = gr === gVentas && mc === margenB
                                return (
                                  <td key={mc} className={`p-2 text-center rounded ${
                                    isBase ? 'bg-gold-500/20 text-gold-400 font-bold ring-1 ring-gold-500/40' :
                                    ev > baseEv * 1.1 ? 'text-emerald-400' :
                                    ev < baseEv * 0.9 ? 'text-red-400' : 'text-gray-300'
                                  }`}>
                                    {fM(ev)}
                                  </td>
                                )
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-2 border-t border-navy-700">
                    {[
                      { label: 'Escenario Pesimista', gr: gVentas - 8, mc: margenB - 10 },
                      { label: 'Escenario Base',       gr: gVentas,     mc: margenB },
                      { label: 'Escenario Optimista',  gr: gVentas + 8, mc: Math.min(margenB + 10, 90) },
                    ].map(({ label, gr, mc }) => {
                      const eb = calcSens(gr, mc)
                      const ev = eb * 6
                      const chg = baseEbitda > 0 ? ((eb - baseEbitda) / baseEbitda * 100).toFixed(1) : '—'
                      return (
                        <div key={label} className={`rounded-lg p-3 border text-center ${
                          gr < gVentas ? 'bg-red-500/10 border-red-600/30' :
                          gr > gVentas ? 'bg-emerald-500/10 border-emerald-600/30' :
                          'bg-gold-500/10 border-gold-500/30'
                        }`}>
                          <div className={`text-xs font-semibold mb-1 ${
                            gr < gVentas ? 'text-red-400' : gr > gVentas ? 'text-emerald-400' : 'text-gold-400'
                          }`}>{label}</div>
                          <div className="text-white font-bold text-sm">{fM(eb)}</div>
                          <div className="text-gray-500 text-[10px]">EBITDA</div>
                          <div className="text-gray-400 text-[10px] mt-1">EV: {fM(ev)} ({chg}%)</div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })()}

            {activeTab === 'charts' && (
              <div className="p-4 space-y-6">
                <div>
                  <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Proyección P&L ({latestYear}–{years[years.length - 1]})</div>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
                      <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                      <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} tickFormatter={v => `${(v / 1e6).toFixed(0)}M`} />
                      <Tooltip contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }} labelStyle={{ color: '#fff' }} formatter={v => formatCurrency(v)} />
                      <Legend formatter={v => <span className="text-xs text-gray-400">{v}</span>} />
                      <Line type="monotone" dataKey="ventas"   name="Ventas"        stroke="#3a6094" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="ebitda"   name="EBITDA"        stroke="#C9A84C" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="utilidad" name="Utilidad Neta" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div>
                  <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Evolución del Balance ({latestYear}–{years[years.length - 1]})</div>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={bsChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
                      <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                      <YAxis tick={{ fill: '#9ca3af', fontSize: 9 }} tickFormatter={v => `${(v / 1e6).toFixed(0)}M`} />
                      <Tooltip contentStyle={{ background: '#0f2040', border: '1px solid #1E3A5F', borderRadius: 8 }} formatter={v => formatCurrency(v)} />
                      <Legend formatter={v => <span className="text-xs text-gray-400">{v}</span>} />
                      <Bar dataKey="deuda"      name="Deuda"      fill="#ef4444" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="patrimonio" name="Patrimonio" fill="#C9A84C" radius={[0, 0, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
