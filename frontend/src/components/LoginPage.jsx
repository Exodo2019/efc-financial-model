import { useState } from 'react'
import { useMsal } from '@azure/msal-react'
import { AlertCircle, Clock, Loader2 } from 'lucide-react'
import { loginRequest } from '../msalConfig'
import logoEfc from '../assets/logo-efc-firma.png'

export default function LoginPage({ errorCode, authDetail, onLoginResult }) {
  const { instance } = useMsal()
  const [loading, setLoading] = useState(false)
  const [localError, setLocalError] = useState(null)

  const messages = {
    access_denied: 'Acceso denegado. Solo usuarios con correo @efc.com.pe pueden ingresar.',
    pending_approval: 'Tu cuenta ha sido registrada y está pendiente de aprobación por el administrador.',
    account_disabled: 'Tu cuenta está deshabilitada. Contacta al administrador para habilitarla.',
    auth_error: `Error de autenticación con Microsoft.${authDetail ? ` Detalle: ${authDetail}` : ' Intenta nuevamente.'}`,
  }
  const displayError = localError || (errorCode ? (messages[errorCode] || 'Error de autenticación. Intenta nuevamente.') : null)
  const isWarning = !localError && errorCode === 'pending_approval'

  async function handleLogin() {
    setLoading(true)
    setLocalError(null)
    try {
      const result = await instance.loginPopup({ ...loginRequest, prompt: 'select_account' })
      if (result?.idToken && onLoginResult) {
        await onLoginResult(result.idToken)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('user_cancelled') || msg.includes('User cancelled')) {
        // User closed the popup — do nothing
      } else if (msg.includes('popup_window_error') || msg.includes('empty_window_error')) {
        setLocalError('El navegador bloqueó la ventana de Microsoft. Habilita las ventanas emergentes (pop-ups) para este sitio e intenta nuevamente.')
      } else if (msg.includes('interaction_in_progress')) {
        setLocalError('Hay una sesión anterior en progreso. Recarga la página e intenta nuevamente.')
      } else {
        const code = err?.errorCode || err?.code || 'desconocido'
        const detail = err?.message || String(err)
        setLocalError(`Error MSAL [${code}]: ${detail}`)
        console.error('[MSAL] loginPopup error:', err)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-navy-950 flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="bg-white rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-white/10 px-5 py-3 w-48">
            <img src={logoEfc} alt="EFC" className="h-10 w-full object-contain" />
          </div>
          <div className="text-gold-400 text-xs uppercase tracking-widest font-semibold mb-1">EFC SAC</div>
          <h1 className="text-2xl font-bold text-white">Sistema Financiero</h1>
          <p className="text-gray-400 text-sm mt-2">Portal de Análisis Financiero Integral</p>
        </div>

        <div className="bg-navy-900 border border-navy-700 rounded-2xl p-8 shadow-2xl">
          <div className="text-center mb-6">
            <h2 className="text-white font-semibold text-lg">Iniciar Sesión</h2>
            <p className="text-gray-400 text-sm mt-1">Acceso exclusivo para miembros @efc.com.pe</p>
          </div>

          {displayError && (
            <div className={`mb-5 flex items-start gap-3 rounded-lg p-4 ${
              isWarning
                ? 'bg-blue-900/30 border border-blue-700/50'
                : 'bg-red-900/30 border border-red-700/50'
            }`}>
              {isWarning
                ? <Clock size={16} className="text-blue-400 mt-0.5 shrink-0" />
                : <AlertCircle size={16} className="text-red-400 mt-0.5 shrink-0" />
              }
              <p className={`text-sm ${isWarning ? 'text-blue-300' : 'text-red-300'}`}>{displayError}</p>
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-50 text-gray-800 font-semibold py-3 px-6 rounded-xl transition-colors duration-150 shadow-md disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 size={20} className="animate-spin text-gray-500" />
            ) : (
              <MicrosoftLogo />
            )}
            {loading ? 'Abriendo ventana Microsoft...' : 'Continuar con Microsoft 365'}
          </button>

          <div className="mt-4 text-center">
            <p className="text-gray-600 text-xs">
              Al hacer clic se abrirá una ventana emergente de Microsoft.
            </p>
          </div>

          <div className="mt-5 pt-5 border-t border-navy-700">
            <p className="text-gray-500 text-xs text-center">
              Acceso restringido a usuarios autorizados de EFC SAC.<br />
              Solo cuentas con dominio <span className="text-gold-400">@efc.com.pe</span> pueden ingresar.
            </p>
          </div>
        </div>

        <p className="text-gray-600 text-xs text-center mt-6">
          Confidencial &amp; Uso Interno · © 2026 EFC SAC
        </p>
      </div>
    </div>
  )
}

function MicrosoftLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  )
}
