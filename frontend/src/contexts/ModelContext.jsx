import { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'

export const MODELS = [
  { id: 'dcf',         num:  1, label: 'Discounted Cash Flow',        command: 'DCF',           desc: 'Valoración por flujos descontados' },
  { id: 'comps',       num:  2, label: 'Comparable Companies',        command: 'COMPS',         desc: 'Valoración por múltiplos de mercado' },
  { id: 'lbo',         num:  3, label: 'Leveraged Buyout',            command: 'LBO',           desc: 'Análisis de adquisición apalancada' },
  { id: 'montecarlo',  num:  4, label: 'Monte Carlo Simulation',      command: 'MONTE CARLO',   desc: 'Simulación probabilística de escenarios' },
  { id: 'blackscholes',num:  5, label: 'Black-Scholes / Merton',      command: 'BLACK-SCHOLES', desc: 'Equity como opción sobre activos' },
  { id: 'capm',        num:  6, label: 'CAPM / Fama-French',          command: 'CAPM',          desc: 'Costo del equity y prima de riesgo' },
  { id: 'gspwm',       num:  7, label: 'GS Private Wealth',           command: 'GS PWM',        desc: 'Diagnóstico integral 10 pilares' },
  { id: 'dupont',      num:  8, label: 'DuPont Analysis',             command: 'DUPONT',        desc: 'Descomposición ROE 5 factores' },
  { id: 'eva',         num:  9, label: 'Economic Value Added',        command: 'EVA',           desc: 'Valor económico agregado' },
  { id: 'altman',      num: 10, label: 'Altman Z-Score',              command: 'ALTMAN',        desc: 'Riesgo de quiebra' },
  { id: 'bsc',         num: 11, label: 'Balanced Scorecard',          command: 'BSC',           desc: 'KPIs estratégicos 4 perspectivas' },
  { id: 'precedent',   num: 12, label: 'Precedent Transactions',      command: 'PRECEDENT',     desc: 'Múltiplos de transacciones M&A' },
  { id: 'var',         num: 13, label: 'Value at Risk / CVaR',        command: 'VAR',           desc: 'Cuantificación del riesgo financiero' },
  { id: 'markowitz',   num: 14, label: 'Markowitz MPT',               command: 'MARKOWITZ',     desc: 'Diversificación y portafolio óptimo' },
]

const ModelContext = createContext(null)

export function ModelProvider({ children }) {
  const [selectedModel, setSelectedModel] = useState('altman')
  const [financials, setFinancials] = useState(null)
  const [loadingFinancials, setLoadingFinancials] = useState(true)

  useEffect(() => {
    axios.get('/api/analysis/financials/1')
      .then(r => setFinancials(r.data))
      .catch(() => {})
      .finally(() => setLoadingFinancials(false))
  }, [])

  return (
    <ModelContext.Provider value={{ selectedModel, setSelectedModel, financials, loadingFinancials }}>
      {children}
    </ModelContext.Provider>
  )
}

export function useModel() {
  return useContext(ModelContext)
}

// Shared helper: returns latest-year IS + BS data
export function getLatestData(financials) {
  if (!financials) return { latestYear: null, IS: {}, BS: {}, allYears: [], allIS: {}, allBS: {} }
  const years = (financials.years_available || []).map(Number).filter(Boolean)
  const validYears = years.filter(y => {
    const bs = financials.balance_sheets?.[String(y)]
    const is_ = financials.income_statements?.[String(y)]
    return Number(bs?.total_activo) > 0 || Number(is_?.ventas_netas) > 0
  })
  const latestYear = validYears.reduce((max, y) => Math.max(max, y), 0) || Math.max(...years) || 2024
  return {
    latestYear,
    IS:  financials.income_statements?.[String(latestYear)] || {},
    BS:  financials.balance_sheets?.[String(latestYear)]    || {},
    allYears: years.sort(),
    allIS:    financials.income_statements || {},
    allBS:    financials.balance_sheets    || {},
  }
}
