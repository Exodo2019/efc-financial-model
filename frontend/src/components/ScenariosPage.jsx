import { useState } from 'react'
import { GitCompare } from 'lucide-react'
import ModelSelector from './ModelSelector'
import ModelScenarios from './ModelScenarios'
import { useModel } from '../contexts/ModelContext'

const MODEL_LABELS = {
  dcf: 'DCF — Flujos Descontados',
  comps: 'COMPS — Múltiplos de Mercado',
  lbo: 'LBO — Leveraged Buyout',
  montecarlo: 'Monte Carlo — Simulación',
  blackscholes: 'Black-Scholes / Merton',
  capm: 'CAPM / Fama-French',
  gspwm: 'GS PWM — P&L Waterfall',
  dupont: 'DuPont — Descomposición ROE',
  eva: 'EVA — Valor Económico',
  altman: 'Altman Z-Score',
  bsc: 'Balanced Scorecard',
  precedent: 'Precedent Transactions',
  var: 'VaR / CVaR',
  markowitz: 'Markowitz MPT',
}

export default function ScenariosPage() {
  const [compareMode, setCompareMode] = useState(false)
  const [modelB, setModelB] = useState('comps')
  const { selectedModel } = useModel()

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Escenarios Financieros</h1>
          <p className="text-gray-400 text-sm mt-1">
            Simula parámetros y analiza el impacto en tiempo real para cada modelo seleccionado
          </p>
        </div>
        <button
          onClick={() => setCompareMode(c => !c)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-all whitespace-nowrap ${
            compareMode
              ? 'bg-gold-500/20 border-gold-500/30 text-gold-400'
              : 'bg-navy-800 border-navy-700 text-gray-400 hover:text-white hover:border-navy-600'
          }`}
        >
          <GitCompare size={15} />
          {compareMode ? 'Comparación activa' : 'Comparar modelos'}
        </button>
      </div>

      {!compareMode ? (
        <>
          <ModelSelector />
          <ModelScenarios />
        </>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Panel A — current global model */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-lg w-fit">
              <div className="w-2 h-2 rounded-full bg-blue-400" />
              <span className="text-blue-400 text-xs font-bold uppercase tracking-wider">Modelo A</span>
              {selectedModel && (
                <span className="text-blue-300/60 text-xs ml-1">· {MODEL_LABELS[selectedModel] || selectedModel}</span>
              )}
            </div>
            <ModelSelector />
            <ModelScenarios />
          </div>

          {/* Panel B — independent model selector */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg w-fit">
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-emerald-400 text-xs font-bold uppercase tracking-wider">Modelo B</span>
              <span className="text-emerald-300/60 text-xs ml-1">· {MODEL_LABELS[modelB] || modelB}</span>
            </div>
            <div className="gs-card p-4">
              <div className="text-gold-400 text-xs uppercase tracking-wider font-semibold mb-2">Seleccionar Modelo B</div>
              <select
                value={modelB}
                onChange={e => setModelB(e.target.value)}
                className="w-full bg-navy-800 border border-navy-600 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-gold-500 transition-colors"
              >
                {Object.entries(MODEL_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>
            <ModelScenarios modelIdOverride={modelB} />
          </div>
        </div>
      )}
    </div>
  )
}
