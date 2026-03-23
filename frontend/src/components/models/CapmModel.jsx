import { useState } from 'react'
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useModel, getLatestData } from '../../contexts/ModelContext'
import { formatPct } from '../../utils/format'
import { Loader2 } from 'lucide-react'

function Slider({ label, value, min, max, step, unit, onChange }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <span className="text-white text-xs">{label}</span>
        <span className="text-gold-400 font-bold text-sm">{value}{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-navy-700 rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gold-500 [&::-webkit-slider-thumb]:cursor-pointer"
        style={{ background: `linear-gradient(to right, #C9A84C ${((value-min)/(max-min))*100}%, #1E3A5F ${((value-min)/(max-min))*100}%)` }}
      />
      <div className="flex justify-between text-[10px] text-gray-600"><span>{min}{unit}</span><span>{max}{unit}</span></div>
    </div>
  )
}

export default function CapmModel() {
  const { financials, loadingFinancials } = useModel()
  const [beta,  setBeta]  = useState(1.2)
  const [rf,    setRf]    = useState(4.5)   // Risk-free rate %
  const [rm,    setRm]    = useState(11.0)  // Market return %
  const [ke,    setKe]    = useState(0.3)   // Debt cost (kd)
  const [lever, setLever] = useState(40)    // Debt weight %

  if (loadingFinancials) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gold-500" size={24} /></div>
  if (!financials) return <div className="gs-card p-6 text-gray-400 text-sm text-center">Sin datos financieros.</div>

  const { latestYear, IS, BS, allYears, allIS, allBS } = getLatestData(financials)
  const n = v => Number(v || 0)

  const ebt      = n(IS.utilidad_antes_impuestos)
  const ni       = n(IS.utilidad_neta)
  const ta       = n(BS.total_activo)
  const pat      = n(BS.total_patrimonio) || 1
  const tp       = n(BS.total_pasivo)
  const ventas   = n(IS.ventas_netas)
  const taxRate  = ebt > 0 ? Math.max(0, (ebt - ni) / ebt) : 0.295
  const roe      = pat > 0 ? ni / pat * 100 : 0
  const roa      = ta  > 0 ? ni / ta  * 100 : 0

  const rp   = rm - rf                         // Market risk premium
  const ke_capm = rf + beta * rp               // Cost of equity CAPM

  const debtWeight   = lever / 100
  const equityWeight = 1 - debtWeight
  const kd           = n(IS.gastos_financieros) > 0 && (n(BS.obligaciones_financieras_cp) + n(BS.obligaciones_financieras_lp)) > 0
    ? n(IS.gastos_financieros) / (n(BS.obligaciones_financieras_cp) + n(BS.obligaciones_financieras_lp)) * 100
    : ke
  const wacc = equityWeight * ke_capm + debtWeight * kd * (1 - taxRate)

  // Unlevered beta (Hamada)
  const betaUnlevered = beta / (1 + (1 - taxRate) * (debtWeight / equityWeight))

  // Security market line points
  const smlData = [0, 0.5, 1, 1.5, 2, 2.5].map(b => ({
    beta: b,
    expectedReturn: rf + b * rp,
  }))

  // Historical ROE for comparison
  const history = allYears
    .filter(y => n(allIS[String(y)]?.utilidad_neta) !== 0)
    .map(y => {
      const p = n(allBS[String(y)]?.total_patrimonio) || 1
      const r = n(allIS[String(y)]?.utilidad_neta)
      return { year: y, roe: r / p * 100 }
    })

  const spread = roe - ke_capm
  const spreadColor = spread > 0 ? '#10b981' : '#ef4444'

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Inputs */}
        <div className="gs-card p-5 space-y-4">
          <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold">Parámetros CAPM</div>
          <Slider label="Beta (β)" value={beta} min={0.3} max={2.5} step={0.05} unit="" onChange={setBeta} />
          <Slider label="Tasa Libre de Riesgo (Rf)" value={rf} min={1} max={10} step={0.25} unit="%" onChange={setRf} />
          <Slider label="Retorno de Mercado (Rm)" value={rm} min={6} max={20} step={0.25} unit="%" onChange={setRm} />
          <Slider label="Peso de Deuda (D/V)" value={lever} min={0} max={70} step={5} unit="%" onChange={setLever} />

          <div className="p-3 bg-navy-900 rounded-lg border border-navy-700 space-y-1">
            <div className="text-gold-400 text-[10px] font-semibold mb-1">Inputs observados de EFC</div>
            {[
              { label: 'ROE observado (contable)', value: `${roe.toFixed(1)}%` },
              { label: 'ROA observado', value: `${roa.toFixed(1)}%` },
              { label: 'Tasa impositiva efectiva', value: `${(taxRate*100).toFixed(1)}%` },
              { label: 'Kd estimado (intereses/deuda)', value: `${kd.toFixed(1)}%` },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-gray-500 text-[10px]">{label}</span>
                <span className="text-gray-300 text-[10px] font-mono">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="space-y-3">
          <div className="gs-card p-5">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-3">Resultados CAPM / WACC</div>
            <div className="space-y-3">
              {[
                { label: 'Prima de riesgo (Rm − Rf)', value: `${rp.toFixed(2)}%`, color: '#C9A84C' },
                { label: 'Ke CAPM = Rf + β×(Rm−Rf)', value: `${ke_capm.toFixed(2)}%`, color: '#3a6094', bold: true },
                { label: 'WACC (con estructura deuda)', value: `${wacc.toFixed(2)}%`, color: '#10b981', bold: true },
                { label: 'Beta Desapalancada (Hamada)', value: betaUnlevered.toFixed(3), color: '#f59e0b' },
                { label: 'ROE observado EFC', value: `${roe.toFixed(2)}%`, color: roe >= ke_capm ? '#10b981' : '#ef4444' },
                { label: 'Spread ROE − Ke (alfa contable)', value: `${spread >= 0 ? '+' : ''}${spread.toFixed(2)}%`, color: spreadColor, bold: true },
              ].map(({ label, value, color, bold }) => (
                <div key={label} className="flex justify-between items-center border-b border-navy-800 pb-2">
                  <span className="text-gray-400 text-xs">{label}</span>
                  <span className={`font-mono text-sm ${bold ? 'font-bold' : ''}`} style={{ color }}>{value}</span>
                </div>
              ))}
            </div>
            <div className={`mt-3 p-2 rounded text-xs text-center font-semibold ${spread > 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
              {spread > 0
                ? `✓ EFC genera ${spread.toFixed(1)}pp por encima del costo de equity — CREA valor para accionistas`
                : `✗ EFC genera ${Math.abs(spread).toFixed(1)}pp por debajo del costo de equity — DESTRUYE valor`}
            </div>
          </div>

          {/* Historical ROE vs Ke */}
          <div className="gs-card p-4">
            <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-2">ROE Histórico vs Ke CAPM</div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-navy-700">
                  <th className="text-left text-gray-400 py-1">Año</th>
                  <th className="text-right text-gray-400 py-1">ROE</th>
                  <th className="text-right text-gray-400 py-1">Ke CAPM</th>
                  <th className="text-right text-gray-400 py-1">Spread</th>
                </tr>
              </thead>
              <tbody>
                {history.map(h => {
                  const sp = h.roe - ke_capm
                  return (
                    <tr key={h.year} className="border-b border-navy-800">
                      <td className="text-gray-300 py-1">{h.year}</td>
                      <td className={`text-right font-mono py-1 ${h.roe >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{h.roe.toFixed(1)}%</td>
                      <td className="text-right font-mono text-gray-400 py-1">{ke_capm.toFixed(1)}%</td>
                      <td className={`text-right font-mono font-bold py-1 ${sp > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {sp >= 0 ? '+' : ''}{sp.toFixed(1)}pp
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="gs-card p-4">
        <p className="text-gray-600 text-[10px]">
          CAPM: Ke = Rf + β×(Rm−Rf). WACC = Ke×(E/V) + Kd×(1−t)×(D/V). Beta desapalancada (Hamada): βu = β / [1 + (1−t)×(D/E)].
          Beta y tasas de mercado son supuestos del analista — EFC no cotiza en bolsa, no existe β observable.
        </p>
      </div>
    </div>
  )
}
