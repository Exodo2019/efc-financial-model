import { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, Trash2, Edit3, Key, Database, Calendar, XCircle } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'

const FILE_TYPES = [
  { value: 'eeff', label: 'Estados Financieros (EEFF)' },
  { value: 'dj_anual', label: 'DJ Anual (Declaración Jurada)' },
]

const YEARS = [2024, 2023, 2022, 2021, 2020, 2019]

export default function UploadPage({ onFilesUploaded }) {
  const [files, setFiles] = useState([])
  const [ocrStatus, setOcrStatus] = useState(null)
  const [showManual, setShowManual] = useState(false)
  const [loadedData, setLoadedData] = useState(null)

  useEffect(() => {
    axios.get('/api/ocr/status').then(r => setOcrStatus(r.data)).catch(() => {})
    axios.get('/api/analysis/financials/1').then(r => setLoadedData(r.data)).catch(() => {})
  }, [])
  const [uploading, setUploading] = useState({})
  const [results, setResults] = useState({})
  const [globalFileType, setGlobalFileType] = useState('eeff')

  const onDrop = useCallback((acceptedFiles) => {
    const newFiles = acceptedFiles.map(f => ({
      file: f,
      id: Math.random().toString(36).slice(2),
      fileType: globalFileType,
      year: guessYear(f.name),
      status: 'pending',
    }))
    setFiles(prev => [...prev, ...newFiles])
  }, [globalFileType])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: true,
  })

  function guessYear(filename) {
    const match = filename.match(/(20\d{2})/)
    return match ? parseInt(match[1]) : new Date().getFullYear()
  }

  function updateFile(id, changes) {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, ...changes } : f))
  }

  function removeFile(id) {
    setFiles(prev => prev.filter(f => f.id !== id))
  }

  async function uploadFile(item) {
    setUploading(prev => ({ ...prev, [item.id]: true }))
    updateFile(item.id, { status: 'uploading' })

    const formData = new FormData()
    formData.append('file', item.file)
    formData.append('company_id', '1')
    formData.append('file_type', item.fileType)
    formData.append('year', item.year)

    try {
      const token = localStorage.getItem('efc_auth_token')
      const res = await axios.post('/api/upload/', formData, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      })
      setResults(prev => ({ ...prev, [item.id]: res.data }))
      updateFile(item.id, { status: 'success' })
      toast.success(`${item.file.name} cargado exitosamente`)
    } catch (err) {
      const msg = err.response?.data?.detail || 'Error al cargar el archivo'
      setResults(prev => ({ ...prev, [item.id]: { error: msg } }))
      updateFile(item.id, { status: 'error' })
      toast.error(msg)
    } finally {
      setUploading(prev => ({ ...prev, [item.id]: false }))
    }
  }

  async function uploadAll() {
    const pending = files.filter(f => f.status === 'pending')
    for (const item of pending) {
      await uploadFile(item)
    }
    if (onFilesUploaded) onFilesUploaded()
  }

  const pendingCount = files.filter(f => f.status === 'pending').length
  const successCount = files.filter(f => f.status === 'success').length

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Cargar Estados Financieros</h1>
          <p className="text-gray-400 text-sm mt-1">Sube los PDFs de EEFF o DJ Anual para procesarlos y almacenarlos en la base de datos</p>
        </div>
        {/* Global file type selector */}
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-400">Tipo por defecto:</label>
          <select
            value={globalFileType}
            onChange={e => setGlobalFileType(e.target.value)}
            className="bg-navy-800 border border-navy-600 text-white text-sm rounded px-3 py-2 focus:outline-none focus:border-gold-500"
          >
            {FILE_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Previously Loaded Data */}
      {loadedData?.years_available?.length > 0 && (
        <div className="gs-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database size={16} className="text-gold-500" />
            <span className="text-white font-semibold text-sm">Datos ya cargados en el sistema</span>
            <span className="ml-auto text-emerald-400 text-xs font-medium">{loadedData.years_available.length} año(s) disponible(s)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {loadedData.years_available.sort((a, b) => b - a).map(year => {
              const bs = loadedData.balance_sheets?.[String(year)] || {}
              const is_ = loadedData.income_statements?.[String(year)] || {}
              const hasBS = bs.total_activo > 0
              const hasIS = is_.ventas_netas > 0
              return (
                <div key={year} className="bg-navy-800 border border-navy-700 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Calendar size={13} className="text-gold-500" />
                    <span className="text-white font-bold text-sm">{year}</span>
                  </div>
                  <div className="space-y-1">
                    <div className={`flex items-center gap-1.5 text-xs ${hasBS ? 'text-emerald-400' : 'text-gray-600'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${hasBS ? 'bg-emerald-400' : 'bg-gray-700'}`} />
                      Balance General
                    </div>
                    <div className={`flex items-center gap-1.5 text-xs ${hasIS ? 'text-emerald-400' : 'text-gray-600'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${hasIS ? 'bg-emerald-400' : 'bg-gray-700'}`} />
                      Estado de Resultados
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <p className="text-gray-500 text-xs mt-3">
            Para actualizar un año existente, carga un nuevo archivo con el mismo año y será reemplazado automáticamente.
          </p>
        </div>
      )}

      {/* OCR Status Banner */}
      {ocrStatus && (
        <div className={`p-4 rounded-lg border flex items-start gap-3 ${ocrStatus.claude_ocr_available ? 'bg-emerald-500/10 border-emerald-600/30' : 'bg-yellow-500/10 border-yellow-600/30'}`}>
          <Key size={16} className={`mt-0.5 flex-shrink-0 ${ocrStatus.claude_ocr_available ? 'text-emerald-400' : 'text-yellow-400'}`} />
          <div className="flex-1">
            <div className={`text-sm font-medium ${ocrStatus.claude_ocr_available ? 'text-emerald-400' : 'text-yellow-400'}`}>
              {ocrStatus.claude_ocr_available ? '✅ Claude OCR activo' : '⚠️ PDFs escaneados detectados'}
            </div>
            <div className="text-gray-400 text-xs mt-0.5">{ocrStatus.message}</div>
            {!ocrStatus.claude_ocr_available && (
              <div className="mt-2 text-xs text-gray-300">
                <span className="font-medium">Para activar OCR:</span> agrega{' '}
                <code className="bg-navy-700 px-1 rounded">ANTHROPIC_API_KEY=sk-ant-...</code>{' '}
                en <code className="bg-navy-700 px-1 rounded">backend-node/.env</code> y reinicia el backend.
                <br />
                <span className="text-gold-400">Alternativa:</span> usa el botón "Ingreso Manual" para ingresar los datos directamente.
              </div>
            )}
          </div>
          <button
            onClick={() => setShowManual(true)}
            className="gs-btn-secondary text-xs flex items-center gap-1 flex-shrink-0"
          >
            <Edit3 size={12} /> Ingreso Manual
          </button>
        </div>
      )}

      {/* Manual Entry Modal */}
      {showManual && <ManualEntryModal onClose={() => setShowManual(false)} onSaved={onFilesUploaded} />}

      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200
          ${isDragActive
            ? 'border-gold-500 bg-gold-500/10'
            : 'border-navy-600 hover:border-navy-500 hover:bg-navy-800/50'
          }`}
      >
        <input {...getInputProps()} />
        <Upload size={40} className={`mx-auto mb-3 ${isDragActive ? 'text-gold-400' : 'text-navy-500'}`} />
        {isDragActive ? (
          <p className="text-gold-400 font-medium">Suelta los archivos aquí...</p>
        ) : (
          <>
            <p className="text-white font-medium">Arrastra y suelta los PDFs aquí</p>
            <p className="text-gray-400 text-sm mt-1">o haz clic para seleccionar archivos</p>
            <p className="text-gray-500 text-xs mt-3">Acepta: EEFF 2021.pdf, EEFF 2022.pdf, DJ Anual 2023.pdf, etc.</p>
          </>
        )}
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="gs-card">
          <div className="gs-card-header">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-gold-500" />
              <span className="text-white font-semibold">Archivos ({files.length})</span>
            </div>
            <div className="flex items-center gap-3">
              {successCount > 0 && (
                <span className="text-emerald-400 text-sm">{successCount} cargados exitosamente</span>
              )}
              {pendingCount > 0 && (
                <button onClick={uploadAll} className="gs-btn-primary text-sm flex items-center gap-2">
                  <Upload size={14} />
                  Cargar {pendingCount} archivo{pendingCount !== 1 ? 's' : ''}
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-navy-800">
            {files.map(item => {
              const result = results[item.id]
              return (
                <div key={item.id} className="px-6 py-4 flex items-center gap-4">
                  {/* Status Icon */}
                  <div className="flex-shrink-0">
                    {item.status === 'uploading' && <Loader2 size={18} className="text-gold-500 animate-spin" />}
                    {item.status === 'success' && <CheckCircle size={18} className="text-emerald-400" />}
                    {item.status === 'error' && <AlertCircle size={18} className="text-red-400" />}
                    {item.status === 'pending' && <FileText size={18} className="text-gray-500" />}
                  </div>

                  {/* File Name */}
                  <div className="flex-1 min-w-0">
                    <div className="text-white text-sm font-medium truncate">{item.file.name}</div>
                    <div className="text-gray-500 text-xs">{(item.file.size / 1024).toFixed(1)} KB</div>
                    {result?.error && <div className="text-red-400 text-xs mt-1">{result.error}</div>}
                    {result && !result.error && (
                      <div className="text-emerald-400 text-xs mt-1">
                        Año: {result.year} · Páginas: {result.pages} ·
                        BS: {result.parsed_data?.balance_sheet_fields} campos ·
                        IS: {result.parsed_data?.income_statement_fields} campos
                      </div>
                    )}
                  </div>

                  {/* File Type Selector */}
                  <select
                    value={item.fileType}
                    onChange={e => updateFile(item.id, { fileType: e.target.value })}
                    disabled={item.status !== 'pending'}
                    className="bg-navy-800 border border-navy-600 text-white text-xs rounded px-2 py-1.5 focus:outline-none focus:border-gold-500 disabled:opacity-50"
                  >
                    {FILE_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>

                  {/* Year Selector */}
                  <select
                    value={item.year}
                    onChange={e => updateFile(item.id, { year: parseInt(e.target.value) })}
                    disabled={item.status !== 'pending'}
                    className="bg-navy-800 border border-navy-600 text-white text-xs rounded px-2 py-1.5 focus:outline-none focus:border-gold-500 disabled:opacity-50"
                  >
                    {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {item.status === 'pending' && (
                      <button
                        onClick={() => uploadFile(item)}
                        className="text-gold-500 hover:text-gold-400 text-xs font-medium"
                      >
                        Cargar
                      </button>
                    )}
                    <button
                      onClick={() => removeFile(item.id)}
                      className="text-gray-500 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="gs-card p-6">
        <h3 className="text-gold-400 font-semibold text-sm uppercase tracking-wider mb-4">
          Instrucciones de Carga
        </h3>
        <div className="grid grid-cols-2 gap-6 text-sm text-gray-400">
          <div>
            <div className="text-white font-medium mb-2">Archivos disponibles detectados:</div>
            <ul className="space-y-1">
              {['EEFF 2021.pdf', 'EEFF 2022.pdf', 'EEFF 2023.pdf', 'EEFF 2024.pdf',
                'DJ Anual 2021.pdf', 'DJ Anual 2022.pdf', 'DJ Anual 2023.pdf', 'DJ Anual 2024.pdf'].map(f => (
                <li key={f} className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-gold-500" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-white font-medium mb-2">Proceso automático:</div>
            <ol className="space-y-2 list-decimal list-inside">
              <li>Extracción de texto del PDF con pdfplumber</li>
              <li>Identificación de Balance General, EERR y Flujos</li>
              <li>Almacenamiento en PostgreSQL</li>
              <li>Disponible para análisis inmediato</li>
            </ol>
            <div className="mt-4 p-3 bg-navy-800 rounded text-xs">
              <span className="text-gold-400 font-medium">Tip:</span> Los archivos con año en el nombre
              (ej. "EEFF 2023.pdf") se procesan automáticamente sin configuración adicional.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Manual Entry Modal ────────────────────────────────────────────────────────
const YEARS_LIST = [2024, 2023, 2022, 2021]

function ManualEntryModal({ onClose, onSaved }) {
  const [year, setYear] = useState(2024)
  const [saving, setSaving] = useState(false)
  const [bs, setBs] = useState({})
  const [is_, setIs] = useState({})
  const [cf, setCf] = useState({})
  const [tab, setTab] = useState('bs')

  const setField = (setter) => (key) => (e) => {
    const val = parseFloat(e.target.value) || 0
    setter(prev => ({ ...prev, [key]: val }))
  }

  async function save() {
    setSaving(true)
    try {
      await axios.post('/api/upload/manual', {
        company_id: 1, year,
        balance_sheet: bs,
        income_statement: is_,
        cash_flow: cf,
      })
      toast.success(`Datos ${year} guardados`)
      if (onSaved) onSaved()
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const bsFields = [
    { key: 'caja_y_equivalentes', label: 'Caja y Equivalentes' },
    { key: 'cuentas_por_cobrar', label: 'Cuentas por Cobrar' },
    { key: 'inventarios', label: 'Inventarios' },
    { key: 'otros_activos_corrientes', label: 'Otros Activos Corrientes' },
    { key: 'total_activo_corriente', label: 'Total Activo Corriente', bold: true },
    { key: 'inmuebles_maquinaria_equipo', label: 'Inmuebles, Maq. y Equipo' },
    { key: 'depreciacion_acumulada', label: 'Depreciación Acumulada' },
    { key: 'total_activo_no_corriente', label: 'Total Activo No Corriente', bold: true },
    { key: 'total_activo', label: 'TOTAL ACTIVOS', bold: true },
    { key: 'obligaciones_financieras_cp', label: 'Obligaciones Fin. CP' },
    { key: 'cuentas_por_pagar', label: 'Cuentas por Pagar' },
    { key: 'total_pasivo_corriente', label: 'Total Pasivo Corriente', bold: true },
    { key: 'obligaciones_financieras_lp', label: 'Obligaciones Fin. LP' },
    { key: 'total_pasivo_no_corriente', label: 'Total Pasivo No Corriente', bold: true },
    { key: 'total_pasivo', label: 'TOTAL PASIVOS', bold: true },
    { key: 'capital_social', label: 'Capital Social' },
    { key: 'reservas', label: 'Reservas' },
    { key: 'resultados_acumulados', label: 'Resultados Acumulados' },
    { key: 'utilidad_ejercicio', label: 'Utilidad del Ejercicio' },
    { key: 'total_patrimonio', label: 'TOTAL PATRIMONIO', bold: true },
  ]

  const isFields = [
    { key: 'ventas_netas', label: 'Ventas Netas', bold: true },
    { key: 'costo_ventas', label: 'Costo de Ventas' },
    { key: 'utilidad_bruta', label: 'Utilidad Bruta', bold: true },
    { key: 'gastos_administrativos', label: 'Gastos Administrativos' },
    { key: 'gastos_ventas', label: 'Gastos de Ventas' },
    { key: 'utilidad_operativa', label: 'Utilidad Operativa', bold: true },
    { key: 'ebitda', label: 'EBITDA', bold: true },
    { key: 'gastos_financieros', label: 'Gastos Financieros' },
    { key: 'otros_ingresos', label: 'Otros Ingresos' },
    { key: 'utilidad_antes_impuestos', label: 'Utilidad Antes Impuestos', bold: true },
    { key: 'impuesto_renta', label: 'Impuesto a la Renta' },
    { key: 'utilidad_neta', label: 'UTILIDAD NETA', bold: true },
  ]

  const cfFields = [
    { key: 'flujo_operativo', label: 'Flujo de Actividades Operativas', bold: true },
    { key: 'flujo_inversion', label: 'Flujo de Actividades de Inversión' },
    { key: 'flujo_financiero', label: 'Flujo de Actividades de Financiamiento' },
    { key: 'flujo_neto', label: 'FLUJO NETO DEL PERÍODO', bold: true },
  ]

  const tabs = [
    { id: 'bs', label: 'Balance General', fields: bsFields, state: bs, setter: setBs },
    { id: 'is', label: 'Estado de Resultados', fields: isFields, state: is_, setter: setIs },
    { id: 'cf', label: 'Flujos de Efectivo', fields: cfFields, state: cf, setter: setCf },
  ]

  const activeTab = tabs.find(t => t.id === tab)

  // Live accounting validations
  const fmtN = v => Math.abs(v) >= 1e6 ? `S/ ${(v/1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `S/ ${(v/1e3).toFixed(0)}K` : `S/ ${v.toFixed(0)}`
  const accountingChecks = (() => {
    const results = []
    const TA  = bs.total_activo || 0
    const TP  = bs.total_pasivo || 0
    const PAT = bs.total_patrimonio || 0
    const V   = is_.ventas_netas || 0
    const CV  = is_.costo_ventas || 0
    const UB  = is_.utilidad_bruta || 0
    const UO  = is_.utilidad_operativa || 0
    const EB  = is_.ebitda || 0

    if (TA > 0 && (TP + PAT) > 0) {
      const diff = Math.abs(TA - (TP + PAT)) / TA * 100
      results.push({
        ok: diff < 2,
        warn: diff >= 2 && diff < 10,
        label: 'Identidad Contable (Activos = Pas + Pat)',
        detail: `${fmtN(TA)} vs ${fmtN(TP + PAT)} — Δ ${diff.toFixed(1)}%`,
      })
    }
    if (V > 0 && CV > 0 && UB > 0) {
      const diff = Math.abs(UB - (V - CV)) / V * 100
      results.push({
        ok: diff < 2,
        warn: diff >= 2 && diff < 10,
        label: 'Utilidad Bruta = Ventas − Costo',
        detail: `Declarada: ${fmtN(UB)} | V−C: ${fmtN(V - CV)} — Δ ${diff.toFixed(1)}%`,
      })
    }
    if (EB > 0 && UO > 0) {
      results.push({
        ok: EB >= UO,
        warn: false,
        label: 'EBITDA ≥ Utilidad Operativa',
        detail: `EBITDA: ${fmtN(EB)} | EBIT: ${fmtN(UO)}`,
      })
    }
    return results
  })()
  const hasErrors = accountingChecks.some(c => !c.ok && !c.warn)

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-navy-900 border border-navy-600 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-navy-700">
          <div>
            <h2 className="text-white font-bold">Ingreso Manual de Datos</h2>
            <p className="text-gray-400 text-xs mt-0.5">Ingresa los datos directamente desde el PDF escaneado</p>
          </div>
          <div className="flex items-center gap-3">
            <select value={year} onChange={e => setYear(parseInt(e.target.value))}
              className="bg-navy-800 border border-navy-600 text-white text-sm rounded px-3 py-1.5 focus:outline-none focus:border-gold-500">
              {YEARS_LIST.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-xl leading-none">×</button>
          </div>
        </div>

        <div className="flex gap-1 px-6 pt-3 border-b border-navy-700">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`pillar-tab text-xs ${tab === t.id ? 'active' : ''}`}>{t.label}</button>
          ))}
        </div>

        <div className="overflow-y-auto flex-1 p-4">
          <div className="grid grid-cols-2 gap-2">
            {activeTab.fields.map(f => (
              <div key={f.key} className={f.bold ? 'col-span-2' : ''}>
                <label className={`text-xs mb-1 block ${f.bold ? 'text-gold-400 font-semibold' : 'text-gray-400'}`}>{f.label}</label>
                <input
                  type="number"
                  value={activeTab.state[f.key] || ''}
                  onChange={setField(activeTab.setter)(f.key)}
                  placeholder="0"
                  className={`w-full bg-navy-800 border rounded px-3 py-1.5 text-white text-sm focus:outline-none focus:border-gold-500 ${f.bold ? 'border-navy-500 font-semibold' : 'border-navy-700'}`}
                />
              </div>
            ))}
          </div>
        </div>

        {accountingChecks.length > 0 && (
          <div className="px-6 py-3 border-t border-navy-700 space-y-1.5">
            <div className="text-gold-400 text-[10px] font-semibold uppercase tracking-wider mb-1">Validación Contable</div>
            {accountingChecks.map((c, i) => (
              <div key={i} className={`flex items-start gap-2 text-xs ${c.ok ? 'text-emerald-400' : c.warn ? 'text-yellow-400' : 'text-red-400'}`}>
                {c.ok
                  ? <CheckCircle size={12} className="mt-0.5 shrink-0" />
                  : <XCircle size={12} className="mt-0.5 shrink-0" />
                }
                <div>
                  <span className="font-medium">{c.label}</span>
                  <span className="text-gray-500 ml-1">— {c.detail}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="px-6 py-4 border-t border-navy-700 flex items-center justify-between">
          <div className="text-xs text-gray-500">Valores en soles (S/). Gastos ingrésalos como positivos.{hasErrors ? <span className="text-red-400 ml-2">⚠ Revisa los errores antes de guardar.</span> : ''}</div>
          <div className="flex gap-3">
            <button onClick={onClose} className="gs-btn-secondary text-sm">Cancelar</button>
            <button onClick={save} disabled={saving} className="gs-btn-primary text-sm flex items-center gap-2">
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              Guardar Año {year}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
