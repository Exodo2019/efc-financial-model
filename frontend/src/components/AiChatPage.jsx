import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Send, Bot, User, Loader2, Sparkles, Trash2 } from 'lucide-react'

const INITIAL_MESSAGE = `Buenos días. Soy tu **Senior Financial Analyst** de Goldman Sachs PWM.

Tengo acceso completo a los estados financieros de **EFC SAC** (2021–2024) y puedo ejecutar cualquiera de los **14 modelos GS** sobre esos datos.

---

| # | Modelo | Comando |
|---|--------|---------|
| 1 | Discounted Cash Flow | \`DCF\` |
| 2 | Comparable Companies | \`COMPS\` |
| 3 | Leveraged Buyout | \`LBO\` |
| 4 | Monte Carlo Simulation | \`MONTE CARLO\` |
| 5 | Black-Scholes / Greeks | \`BLACK-SCHOLES\` |
| 6 | CAPM / Fama-French | \`CAPM\` |
| 7 | GS Private Wealth Diagnostic | \`GS PWM\` |
| 8 | DuPont Analysis | \`DUPONT\` |
| 9 | Economic Value Added | \`EVA\` |
| 10 | Altman Z-Score | \`ALTMAN\` |
| 11 | Balanced Scorecard | \`BSC\` |
| 12 | Precedent Transactions | \`PRECEDENT\` |
| 13 | Value at Risk / CVaR | \`VAR\` |
| 14 | Markowitz MPT | \`MARKOWITZ\` |

Escribe el nombre o comando del modelo para comenzar, o usa \`TODOS\` para ejecutarlos en secuencia.`

const QUICK_COMMANDS = [
  { label: 'ALTMAN Z-SCORE', desc: 'Riesgo de quiebra' },
  { label: 'DUPONT', desc: 'Descomposición ROE' },
  { label: 'EVA', desc: 'Valor económico agregado' },
  { label: 'GS PWM', desc: 'Diagnóstico integral 10 pilares' },
  { label: 'DCF', desc: 'Valoración por flujos' },
  { label: 'DASHBOARD', desc: 'Resumen de análisis realizados' },
]

const CHAT_STORAGE_KEY = 'efc_chat_history_v1'

function MarkdownMessage({ content }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
        h1: ({ children }) => <h1 className="text-white font-bold text-base mb-2 mt-3">{children}</h1>,
        h2: ({ children }) => <h2 className="text-gold-400 font-semibold text-sm mb-2 mt-3">{children}</h2>,
        h3: ({ children }) => <h3 className="text-gray-200 font-semibold text-sm mb-1 mt-2">{children}</h3>,
        ul: ({ children }) => <ul className="list-disc list-inside space-y-0.5 mb-2 pl-2">{children}</ul>,
        ol: ({ children }) => <ol className="list-decimal list-inside space-y-0.5 mb-2 pl-2">{children}</ol>,
        li: ({ children }) => <li className="text-gray-300 text-sm">{children}</li>,
        strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
        em: ({ children }) => <em className="text-gold-400 not-italic font-medium">{children}</em>,
        code: ({ inline, children }) => inline
          ? <code className="bg-navy-900 text-gold-300 px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>
          : <pre className="bg-navy-900 border border-navy-600 rounded-lg p-3 my-2 overflow-x-auto"><code className="text-gray-300 text-xs font-mono whitespace-pre">{children}</code></pre>,
        table: ({ children }) => (
          <div className="overflow-x-auto my-2">
            <table className="min-w-full text-xs border-collapse">{children}</table>
          </div>
        ),
        thead: ({ children }) => <thead className="bg-navy-900">{children}</thead>,
        tbody: ({ children }) => <tbody>{children}</tbody>,
        tr: ({ children }) => <tr className="border-b border-navy-700">{children}</tr>,
        th: ({ children }) => <th className="text-gold-400 font-semibold px-3 py-1.5 text-left whitespace-nowrap">{children}</th>,
        td: ({ children }) => <td className="text-gray-300 px-3 py-1.5 whitespace-nowrap">{children}</td>,
        hr: () => <hr className="border-navy-600 my-3" />,
        blockquote: ({ children }) => <blockquote className="border-l-2 border-gold-500 pl-3 my-2 text-gray-400 italic">{children}</blockquote>,
      }}
    >
      {content}
    </ReactMarkdown>
  )
}

export default function AiChatPage() {
  const [messages, setMessages] = useState(() => {
    try {
      const stored = localStorage.getItem(CHAT_STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {}
    return [{ role: 'assistant', content: INITIAL_MESSAGE }]
  })
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (!streaming) {
      try {
        const toSave = messages.filter(m => m.content)
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(toSave))
      } catch {}
    }
  }, [messages, streaming])

  function clearHistory() {
    localStorage.removeItem(CHAT_STORAGE_KEY)
    setMessages([{ role: 'assistant', content: INITIAL_MESSAGE }])
  }

  async function sendMessage(text) {
    const userText = text || input.trim()
    if (!userText || streaming) return

    const newMessages = [...messages, { role: 'user', content: userText }]
    setMessages(newMessages)
    setInput('')
    setStreaming(true)
    setMessages(prev => [...prev, { role: 'assistant', content: '' }])

    try {
      const token = localStorage.getItem('efc_auth_token')
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({
          company_id: 1,
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
        }),
      })

      if (!response.ok) {
        const err = await response.json()
        setMessages(prev => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            role: 'assistant',
            content: `**Error:** ${err.detail || 'No se pudo conectar al agente.'}`,
            error: true,
          }
          return updated
        })
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim()
            if (data === '[DONE]') break
            try {
              const parsed = JSON.parse(data)
              if (parsed.text) {
                setMessages(prev => {
                  const updated = [...prev]
                  updated[updated.length - 1] = {
                    role: 'assistant',
                    content: updated[updated.length - 1].content + parsed.text,
                  }
                  return updated
                })
              }
            } catch {}
          }
        }
      }
    } catch {
      setMessages(prev => {
        const updated = [...prev]
        updated[updated.length - 1] = {
          role: 'assistant',
          content: '**Error de conexión.** Verifica que el servidor esté en línea.',
          error: true,
        }
        return updated
      })
    } finally {
      setStreaming(false)
      inputRef.current?.focus()
    }
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]" style={{ maxHeight: 'calc(100vh - 4rem)' }}>
      {/* Header */}
      <div className="flex items-center gap-3 pb-4 border-b border-navy-700 mb-4">
        <div className="w-9 h-9 bg-gradient-to-br from-gold-500 to-yellow-600 rounded-lg flex items-center justify-center shadow-lg shadow-gold-500/20">
          <Sparkles size={16} className="text-navy-950" />
        </div>
        <div>
          <h1 className="text-white font-bold">Agente de Análisis Financiero</h1>
          <p className="text-gray-400 text-xs">Goldman Sachs PWM · 14 modelos · Powered by Claude AI · EFC SAC</p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {messages.length > 1 && (
            <button
              onClick={clearHistory}
              title="Limpiar conversación"
              className="flex items-center gap-1.5 text-gray-500 hover:text-red-400 transition-colors text-xs"
            >
              <Trash2 size={13} />
              <span>Limpiar</span>
            </button>
          )}
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 text-xs font-medium">Activo</span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 pb-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-1 ${
              msg.role === 'assistant' ? 'bg-navy-700 border border-navy-600' : 'bg-gold-500'
            }`}>
              {msg.role === 'assistant'
                ? <Bot size={14} className="text-gold-400" />
                : <User size={14} className="text-navy-950" />
              }
            </div>
            <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-gold-500/15 border border-gold-500/30 text-white'
                : msg.error
                  ? 'bg-red-900/20 border border-red-700/30 text-red-300'
                  : 'bg-navy-800 border border-navy-700 text-gray-200'
            }`}>
              {msg.content
                ? msg.role === 'assistant'
                  ? <MarkdownMessage content={msg.content} />
                  : <p className="whitespace-pre-wrap">{msg.content}</p>
                : <span className="flex gap-1 py-1">
                    <span className="w-1.5 h-1.5 bg-gold-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-gold-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-gold-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
              }
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Quick commands (only at start) */}
      {messages.length === 1 && (
        <div className="mb-4">
          <p className="text-gray-500 text-xs mb-2 uppercase tracking-wider">Acceso rápido a modelos</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {QUICK_COMMANDS.map((cmd, i) => (
              <button
                key={i}
                onClick={() => sendMessage(cmd.label)}
                className="text-left text-xs bg-navy-800 border border-navy-700 hover:border-gold-500/50 hover:bg-navy-750 rounded-lg px-3 py-2 transition-all group"
              >
                <div className="text-gold-400 font-mono font-semibold group-hover:text-gold-300">{cmd.label}</div>
                <div className="text-gray-500 text-[10px] mt-0.5">{cmd.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="border-t border-navy-700 pt-4">
        <div className="flex gap-2 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            disabled={streaming}
            placeholder="Escribe un modelo (ej: ALTMAN, DCF, EVA) o una pregunta financiera..."
            rows={2}
            className="flex-1 bg-navy-800 border border-navy-600 focus:border-gold-500/50 text-white placeholder-gray-500 rounded-xl px-4 py-3 text-sm resize-none outline-none transition-colors"
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || streaming}
            className="w-11 h-11 rounded-xl bg-gold-500 hover:bg-gold-400 disabled:bg-navy-700 disabled:text-gray-500 text-navy-950 flex items-center justify-center transition-colors shrink-0"
          >
            {streaming ? <Loader2 size={16} className="animate-spin text-gray-400" /> : <Send size={16} />}
          </button>
        </div>
        <p className="text-gray-600 text-xs mt-2">
          Enter para enviar · Shift+Enter nueva línea · Escribe <span className="text-gold-600">MENU</span> para ver todos los modelos · <span className="text-gold-600">TODOS</span> para ejecutar los 14
        </p>
      </div>
    </div>
  )
}
