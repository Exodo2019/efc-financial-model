import { useState } from 'react'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatCurrency, formatRatio } from '../../utils/format'
import { Loader2, Plus, Trash2 } from 'lucide-react'

const DEFAULT_PEERS = [
  { name: 'Peer A', evEbitda: 7.0, pe: 18, evSales: 1.2, pbv: 2.5 },
  { name: 'Peer B', evEbitda: 8.5, pe: 22, evSales: 1.5, pbv: 3.0 },
  { name: 'Peer C', evEbitda: 6.5, pe: 16, evSales: 1.0, pbv: 2.0 },
]

export default function CompsModel() {
  const { financials, loadingFinancials } = useModel()
  const [peers, setPeers] = useState(DEFAULT_PEERS)
  const [netDebtAdj, setNetDebtAdj] = useState(0)

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const ebitda  = n(IS.ebitda)
  const ebit    = n(IS.utilidad_operativa)
  const ni      = n(IS.utilidad_neta)
  const ventas  = n(IS.ventas_netas)
  const pat     = n(BS.total_patrimonio)
  const tp      = n(BS.total_pasivo)
  const deudaFin = n(BS.obligaciones_financieras_cp) + n(BS.obligaciones_financieras_lp)
  const netDebt = deudaFin - (n(BS.activo_corriente) * 0.3) // Approx cash

  if (!ebitda || !ventas) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Datos de P&L insuficientes.</div>

  const addPeer = () => setPeers(p => [...p, { name: `Peer ${p.length + 1}`, evEbitda: 7, pe: 18, evSales: 1.2, pbv: 2.5 }])
  const delPeer = i => setPeers(p => p.filter((_, idx) => idx !== i))
  const updatePeer = (i, field, val) => setPeers(p => p.map((peer, idx) => idx === i ? { ...peer, [field]: parseFloat(val) || 0 } : peer))
  const updateName = (i, val) => setPeers(p => p.map((peer, idx) => idx === i ? { ...peer, name: val } : peer))

  const avg = field => peers.reduce((s, p) => s + p[field], 0) / peers.length
  const med = field => {
    const sorted = [...peers].sort((a, b) => a[field] - b[field])
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid][field] : (sorted[mid-1][field] + sorted[mid][field]) / 2
  }

  // Implied valuations
  const adjNetDebt = netDebt + netDebtAdj
  const impliedEV = {
    evEbitda: { avg: avg('evEbitda') * ebitda, med: med('evEbitda') * ebitda },
    evSales:  { avg: avg('evSales')  * ventas, med: med('evSales')  * ventas },
  }
  const impliedEquity = {
    evEbitda: { avg: impliedEV.evEbitda.avg - adjNetDebt, med: impliedEV.evEbitda.med - adjNetDebt },
    evSales:  { avg: impliedEV.evSales.avg  - adjNetDebt, med: impliedEV.evSales.med  - adjNetDebt },
    pe:       { avg: avg('pe') * ni,         med: med('pe') * ni },
    pbv:      { avg: avg('pbv') * pat,       med: med('pbv') * pat },
  }

  // EFC own multiples (using book equity as proxy for market cap)
  const efcEV = pat + deudaFin
  const efcMults = {
    evEbitda: ebitda > 0 ? efcEV / ebitda : 0,
    evSales:  ventas > 0 ? efcEV / ventas : 0,
    pe:       ni   > 0  ? pat  / ni     : 0,
    pbv:      pat  > 0  ? pat  / pat    : 1.0,
  }

  const allEquityValues = [
    impliedEquity.evEbitda.avg, impliedEquity.evEbitda.med,
    impliedEquity.evSales.avg,  impliedEquity.evSales.med,
    impliedEquity.pe.avg,       impliedEquity.pe.med,
    impliedEquity.pbv.avg,      impliedEquity.pbv.med,
  ].filter(v => v > 0)
  const footballMin = allEquityValues.length ? Math.min(...allEquityValues) : 0
  const footballMax = allEquityValues.length ? Math.max(...allEquityValues) : 0

  return (
    <div className="space-y-4">
      {/* EFC Metrics */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Métricas EFC SAC — {latestYear}</div>
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: 'EBITDA', value: formatCurrency(ebitda) },
            { label: 'Ventas Netas', value: formatCurrency(ventas) },
            { label: 'Utilidad Neta', value: formatCurrency(ni) },
            { label: 'Patrimonio', value: formatCurrency(pat) },
            { label: 'EV / EBITDA propio', value: `${efcMults.evEbitda.toFixed(1)}x` },
            { label: 'EV / Ventas propio', value: `${efcMults.evSales.toFixed(2)}x` },
            { label: 'P/E propio', value: ni > 0 ? `${efcMults.pe.toFixed(1)}x` : 'N/A' },
            { label: 'Deuda Financiera Neta', value: formatCurrency(Math.max(netDebt, 0)) },
          ].map(({ label, value }) => (
            <div key={label} className="p-2 bg-navy-800 border border-navy-700 rounded">
              <div className="text-gray-400 text-[10px]">{label}</div>
              <div className="text-white font-semibold text-sm font-mono mt-0.5">{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Peer table (editable) */}
      <div className="gs-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Múltiplos de Empresas Comparables</div>
          <button onClick={addPeer} className="gs-btn-secondary flex items-center gap-1 text-xs py-1">
            <Plus size={12} /> Agregar
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left text-gray-400 py-2 pr-4">Empresa</th>
                <th className="text-right text-gray-400 py-2 px-2">EV/EBITDA</th>
                <th className="text-right text-gray-400 py-2 px-2">P/E</th>
                <th className="text-right text-gray-400 py-2 px-2">EV/Sales</th>
                <th className="text-right text-gray-400 py-2 px-2">P/BV</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {peers.map((peer, i) => (
                <tr key={i} className="border-b border-navy-800">
                  <td className="py-1.5 pr-4">
                    <input value={peer.name} onChange={e => updateName(i, e.target.value)}
                      className="bg-navy-700 text-white text-xs px-2 py-1 rounded w-24 outline-none" />
                  </td>
                  {['evEbitda', 'pe', 'evSales', 'pbv'].map(field => (
                    <td key={field} className="py-1.5 px-2 text-right">
                      <input type="number" value={peer[field]} onChange={e => updatePeer(i, field, e.target.value)}
                        className="bg-navy-700 text-white text-xs px-2 py-1 rounded w-16 text-right outline-none" />
                    </td>
                  ))}
                  <td className="py-1.5 pl-2">
                    <button onClick={() => delPeer(i)} className="text-gray-600 hover:text-red-400">
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-navy-600 bg-navy-900/50">
                <td className="text-gold-400 font-semibold py-2 pr-4">Media peers</td>
                {['evEbitda', 'pe', 'evSales', 'pbv'].map(f => (
                  <td key={f} className="text-right text-gold-400 font-mono font-semibold py-2 px-2">{avg(f).toFixed(1)}x</td>
                ))}
                <td />
              </tr>
              <tr className="border-b border-navy-700">
                <td className="text-gray-400 py-1.5 pr-4">EFC SAC (book)</td>
                {[efcMults.evEbitda, efcMults.pe, efcMults.evSales, 1].map((v, i) => (
                  <td key={i} className="text-right text-gray-300 font-mono py-1.5 px-2">{v > 0 ? `${v.toFixed(1)}x` : 'N/A'}</td>
                ))}
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Implied valuation */}
      <div className="gs-card p-5">
        <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Valoración Implícita de EFC (Equity Value)</div>
        <table className="w-full text-xs mb-3">
          <thead>
            <tr className="border-b border-navy-700">
              <th className="text-left text-gray-400 py-2">Múltiplo</th>
              <th className="text-right text-gray-400 py-2">Media peers</th>
              <th className="text-right text-gray-400 py-2">Mediana peers</th>
              <th className="text-right text-gold-400 py-2">Equity Media</th>
              <th className="text-right text-gold-400 py-2">Equity Mediana</th>
            </tr>
          </thead>
          <tbody>
            {[
              { label: 'EV/EBITDA', avgMult: avg('evEbitda'), medMult: med('evEbitda'), avgEq: impliedEquity.evEbitda.avg, medEq: impliedEquity.evEbitda.med },
              { label: 'EV/Sales',  avgMult: avg('evSales'),  medMult: med('evSales'),  avgEq: impliedEquity.evSales.avg,  medEq: impliedEquity.evSales.med },
              { label: 'P/E',       avgMult: avg('pe'),       medMult: med('pe'),       avgEq: impliedEquity.pe.avg,       medEq: impliedEquity.pe.med },
              { label: 'P/BV',      avgMult: avg('pbv'),      medMult: med('pbv'),      avgEq: impliedEquity.pbv.avg,      medEq: impliedEquity.pbv.med },
            ].map(({ label, avgMult, medMult, avgEq, medEq }) => (
              <tr key={label} className="border-b border-navy-800">
                <td className="text-gray-300 py-1.5">{label}</td>
                <td className="text-right font-mono text-gray-300 py-1.5">{avgMult.toFixed(1)}x</td>
                <td className="text-right font-mono text-gray-300 py-1.5">{medMult.toFixed(1)}x</td>
                <td className="text-right font-mono text-white font-semibold py-1.5">{avgEq > 0 ? formatCurrency(avgEq) : 'N/A'}</td>
                <td className="text-right font-mono text-white font-semibold py-1.5">{medEq > 0 ? formatCurrency(medEq) : 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {allEquityValues.length > 0 && (
          <div className="p-3 bg-navy-900 rounded-lg border border-gold-500/20">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">Rango de Valoración (Football Field)</div>
            <div className="text-white text-sm font-semibold">{formatCurrency(footballMin)} — {formatCurrency(footballMax)}</div>
            <div className="text-gray-400 text-[10px] mt-1">Basado en todos los múltiplos de peers · Edita los múltiplos para ajustar la valoración</div>
          </div>
        )}
      </div>
    </div>
  )
}
