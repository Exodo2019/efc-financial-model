import { useState } from 'react'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency } from '../../utils/format'
import { Loader2, Plus, Trash2 } from 'lucide-react'

const DEFAULT_TRANSACTIONS = [
  { name: 'Transacción 1', year: 2022, evEbitda: 8.5, evSales: 1.5 },
  { name: 'Transacción 2', year: 2021, evEbitda: 9.0, evSales: 1.8 },
  { name: 'Transacción 3', year: 2023, evEbitda: 7.5, evSales: 1.3 },
]

export default function PrecedentModel() {
  const { financials, loadingFinancials } = useModel()
  const [txns, setTxns] = useState(DEFAULT_TRANSACTIONS)
  const [controlPremium, setCP] = useState(25)

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const ebitda   = n(IS.ebitda)
  const ventas   = n(IS.ventas_netas)
  const pat      = n(BS.total_patrimonio)
  const deudaFin = n(BS.obligaciones_financieras_cp) + n(BS.obligaciones_financieras_lp)

  if (!ebitda || !ventas) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Datos insuficientes.</div>

  const add = () => setTxns(t => [...t, { name: `Txn ${t.length + 1}`, year: 2023, evEbitda: 8, evSales: 1.5 }])
  const del = i => setTxns(t => t.filter((_, idx) => idx !== i))
  const upd = (i, f, v) => setTxns(t => t.map((tx, idx) => idx === i ? { ...tx, [f]: f === 'name' ? v : parseFloat(v) || 0 } : tx))

  const avg = f => txns.reduce((s, t) => s + t[f], 0) / txns.length
  const med = f => {
    const s = [...txns].sort((a, b) => a[f] - b[f])
    const m = Math.floor(s.length / 2)
    return s.length % 2 ? s[m][f] : (s[m-1][f] + s[m][f]) / 2
  }

  const cp = 1 + controlPremium / 100

  const impliedEV = {
    evEbitda: { avg: avg('evEbitda') * ebitda, med: med('evEbitda') * ebitda },
    evSales:  { avg: avg('evSales')  * ventas, med: med('evSales')  * ventas },
  }
  const impliedDealValue = {
    evEbitda: { avg: (impliedEV.evEbitda.avg - deudaFin) * cp, med: (impliedEV.evEbitda.med - deudaFin) * cp },
    evSales:  { avg: (impliedEV.evSales.avg  - deudaFin) * cp, med: (impliedEV.evSales.med  - deudaFin) * cp },
  }

  const allValues = Object.values(impliedDealValue).flatMap(v => [v.avg, v.med]).filter(v => v > 0)
  const rangeMin  = allValues.length ? Math.min(...allValues) : 0
  const rangeMax  = allValues.length ? Math.max(...allValues) : 0

  return (
    <div className="space-y-4">
      {/* EFC metrics */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Métricas EFC SAC — {latestYear}</div>
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: 'EBITDA', value: formatCurrency(ebitda) },
            { label: 'Ventas Netas', value: formatCurrency(ventas) },
            { label: 'Patrimonio Contable', value: formatCurrency(pat) },
            { label: 'Deuda Financiera', value: formatCurrency(deudaFin) },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 bg-navy-800 border border-navy-700 rounded-lg text-center">
              <div className="text-gray-400 text-[10px]">{label}</div>
              <div className="text-white font-semibold text-sm font-mono mt-1">{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Transaction table */}
      <div className="gs-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Transacciones de Referencia</div>
          <button onClick={add} className="gs-btn-secondary flex items-center gap-1 text-xs py-1">
            <Plus size={12} /> Agregar
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gray-400 py-2 pr-4">Transacción</th>
                <th className="text-right text-gray-400 py-2 px-2">Año</th>
                <th className="text-right text-gray-400 py-2 px-2">EV/EBITDA</th>
                <th className="text-right text-gray-400 py-2 px-2">EV/Sales</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {txns.map((tx, i) => (
                <tr key={i} className="border-b border-navy-800">
                  <td className="py-1.5 pr-4">
                    <input value={tx.name} onChange={e => upd(i, 'name', e.target.value)}
                      className="bg-navy-700 text-white text-xs px-2 py-1 rounded w-28 outline-none" />
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <input type="number" value={tx.year} onChange={e => upd(i, 'year', e.target.value)}
                      className="bg-navy-700 text-white text-xs px-2 py-1 rounded w-16 text-right outline-none" />
                  </td>
                  {['evEbitda', 'evSales'].map(f => (
                    <td key={f} className="py-1.5 px-2 text-right">
                      <input type="number" step="0.1" value={tx[f]} onChange={e => upd(i, f, e.target.value)}
                        className="bg-navy-700 text-white text-xs px-2 py-1 rounded w-16 text-right outline-none" />
                    </td>
                  ))}
                  <td className="py-1.5 pl-2">
                    <button onClick={() => del(i)} className="text-gray-600 hover:text-red-400"><Trash2 size={12} /></button>
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-navy-600 bg-navy-900/50">
                <td className="text-gold-400 font-semibold py-2 pr-4" colSpan={2}>Media / Mediana</td>
                <td className="text-right text-gold-400 font-mono font-semibold py-2 px-2">{avg('evEbitda').toFixed(1)}x / {med('evEbitda').toFixed(1)}x</td>
                <td className="text-right text-gold-400 font-mono font-semibold py-2 px-2">{avg('evSales').toFixed(1)}x / {med('evSales').toFixed(1)}x</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>

        {/* Control premium slider */}
        <div className="mt-4 p-3 bg-navy-900 rounded-lg border border-navy-700">
          <div className="flex justify-between mb-1">
            <span className="text-white text-xs">Prima de Control</span>
            <span className="text-gold-400 font-bold text-sm">{controlPremium}%</span>
          </div>
          <input type="range" min={0} max={50} step={5} value={controlPremium}
            onChange={e => setCP(parseInt(e.target.value))}
            className="w-full h-1.5 bg-navy-700 rounded-full appearance-none cursor-pointer
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gold-500 [&::-webkit-slider-thumb]:cursor-pointer"
            style={{ background: `linear-gradient(to right, #C9A84C ${controlPremium/50*100}%, #1E3A5F ${controlPremium/50*100}%)` }}
          />
          <div className="text-gray-500 text-[10px] mt-1">Prima típica en M&A de control: 20–40% sobre valor de minoría</div>
        </div>
      </div>

      {/* Implied deal value */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">
          Valor Implícito de la Transacción (incl. prima de control {controlPremium}%)
        </div>
        <table className="w-full text-xs mb-4">
          <thead>
            <tr className="border-b border-navy-700">
              <th className="text-left text-gray-400 py-2">Múltiplo</th>
              <th className="text-right text-gray-400 py-2">EV Media</th>
              <th className="text-right text-gray-400 py-2">EV Mediana</th>
              <th className="text-right text-gold-400 py-2">Deal Value Media</th>
              <th className="text-right text-gold-400 py-2">Deal Value Mediana</th>
            </tr>
          </thead>
          <tbody>
            {[
              { label: 'EV/EBITDA', evAvg: impliedEV.evEbitda.avg, evMed: impliedEV.evEbitda.med, dAvg: impliedDealValue.evEbitda.avg, dMed: impliedDealValue.evEbitda.med },
              { label: 'EV/Sales',  evAvg: impliedEV.evSales.avg,  evMed: impliedEV.evSales.med,  dAvg: impliedDealValue.evSales.avg,  dMed: impliedDealValue.evSales.med },
            ].map(({ label, evAvg, evMed, dAvg, dMed }) => (
              <tr key={label} className="border-b border-navy-800">
                <td className="text-gray-300 py-2">{label}</td>
                <td className="text-right font-mono text-gray-300 py-2">{formatCurrency(evAvg)}</td>
                <td className="text-right font-mono text-gray-300 py-2">{formatCurrency(evMed)}</td>
                <td className="text-right font-mono text-white font-semibold py-2">{dAvg > 0 ? formatCurrency(dAvg) : 'N/A'}</td>
                <td className="text-right font-mono text-white font-semibold py-2">{dMed > 0 ? formatCurrency(dMed) : 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rangeMax > 0 && (
          <div className="p-3 bg-navy-900 rounded-lg border border-gold-500/20">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">Rango de Deal Value (Football Field)</div>
            <div className="text-white text-lg font-bold">{formatCurrency(rangeMin)} — {formatCurrency(rangeMax)}</div>
            <div className="text-gray-400 text-[10px] mt-1">Incluye prima de control {controlPremium}% · Ingresa múltiplos de transacciones reales del sector para mayor precisión</div>
          </div>
        )}
        <p className="text-gray-600 text-[10px] mt-3 pt-2 border-t border-navy-700">
          Deal Value = (EV implícito − Deuda Financiera) × (1 + Prima de Control). Precedent transactions suelen incluir prima de control vs COMPS de minoría.
        </p>
      </div>
    </div>
  )
}
