import { ChevronDown } from 'lucide-react'
import { useModel, MODELS } from '../contexts/ModelContext'

export default function ModelSelector({ className = '' }) {
  const { selectedModel, setSelectedModel } = useModel()
  const current = MODELS.find(m => m.id === selectedModel) || MODELS[0]

  return (
    <div className={`gs-card p-0 overflow-hidden ${className}`}>
      <div className="flex items-center gap-3 px-4 py-2 border-b border-navy-700 bg-navy-900">
        <div className="w-5 h-5 rounded bg-gold-500/20 border border-gold-500/30 flex items-center justify-center">
          <span className="text-gold-400 text-[10px] font-bold">{current.num}</span>
        </div>
        <span className="text-gold-400 text-xs font-semibold uppercase tracking-wider">Modelo Goldman Sachs Activo</span>
        <span className="ml-auto text-gray-500 text-[10px]">{MODELS.length} modelos disponibles</span>
      </div>
      <div className="relative">
        <select
          value={selectedModel}
          onChange={e => setSelectedModel(e.target.value)}
          className="w-full bg-navy-800 text-white text-sm px-4 py-3 pr-10 appearance-none outline-none cursor-pointer
            hover:bg-navy-750 transition-colors border-0 focus:ring-0"
        >
          {MODELS.map(m => (
            <option key={m.id} value={m.id} className="bg-navy-900">
              {m.num}. {m.label} — {m.desc}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gold-400 pointer-events-none" />
      </div>
      <div className="px-4 py-2 bg-navy-900/50 border-t border-navy-700">
        <p className="text-gray-500 text-[10px]">
          <span className="text-gold-500/70">{current.command}</span> — {current.desc}
        </p>
      </div>
    </div>
  )
}
