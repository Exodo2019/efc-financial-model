import { useState, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { Menu } from 'lucide-react'
import { ModelProvider } from './contexts/ModelContext'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import DiagnosticReport from './components/DiagnosticReport'
import FinancialsPage from './components/FinancialsPage'
import UploadPage from './components/UploadPage'
import AiChatPage from './components/AiChatPage'
import AdminPage from './components/AdminPage'
import ScenariosPage from './components/ScenariosPage'
import ProjectionPage from './components/ProjectionPage'
import LoginPage from './components/LoginPage'

const TOKEN_KEY = 'efc_auth_token'

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export default function App() {
  const [page, setPage] = useState('dashboard')
  const [authState, setAuthState] = useState({ loading: true, user: null, auth_enabled: false, errorCode: null })
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  // Listen for 401 logout events from axios interceptor (no page reload)
  useEffect(() => {
    function handleLogout() {
      setAuthState({ loading: false, user: null, auth_enabled: true, errorCode: null })
    }
    window.addEventListener('efc:logout', handleLogout)
    return () => window.removeEventListener('efc:logout', handleLogout)
  }, [])

  // On mount: clear any stale MSAL interaction state from previous redirect-based login
  // attempts, then check for a stored valid JWT or ask the backend if auth is required
  useEffect(() => {
    Object.keys(sessionStorage).forEach(key => {
      if (key.includes('interaction') || key.includes('.request.') || key.includes('.nonce.')) {
        sessionStorage.removeItem(key)
      }
    })

    const token = localStorage.getItem(TOKEN_KEY)
    if (token) {
      fetch('/api/auth/me', { headers: { 'Authorization': `Bearer ${token}` } })
        .then(r => r.json())
        .then(d => {
          if (d.user) {
            setAuthState({ loading: false, user: d.user, auth_enabled: true, errorCode: null })
          } else {
            localStorage.removeItem(TOKEN_KEY)
            setAuthState({ loading: false, user: null, auth_enabled: d.auth_enabled ?? true, errorCode: null })
          }
        })
        .catch(() => setAuthState({ loading: false, user: null, auth_enabled: true, errorCode: null }))
    } else {
      fetch('/api/auth/me')
        .then(r => r.json())
        .then(d => setAuthState({ loading: false, user: null, auth_enabled: d.auth_enabled ?? false, errorCode: null }))
        .catch(() => setAuthState({ loading: false, user: null, auth_enabled: false, errorCode: null }))
    }
  }, [])

  // Called by LoginPage after a successful loginPopup — receives idToken from Microsoft
  async function handleLoginResult(idToken) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      })
      const data = await res.json()
      if (res.ok && data.token) {
        localStorage.setItem(TOKEN_KEY, data.token)
        setAuthState({ loading: false, user: data.user, auth_enabled: true, errorCode: null })
      } else {
        const code = data.code || (res.status === 401 ? 'auth_error' : 'access_denied')
        setAuthState(prev => ({ ...prev, errorCode: code, authDetail: data.detail }))
      }
    } catch (e) {
      setAuthState(prev => ({ ...prev, errorCode: 'auth_error', authDetail: e.message }))
    }
  }

  if (authState.loading) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (authState.auth_enabled && !authState.user) {
    return <LoginPage errorCode={authState.errorCode} authDetail={authState.authDetail} onLoginResult={handleLoginResult} />
  }

  const isAdmin = authState.user?.role === 'admin'

  const pages = {
    dashboard: <Dashboard onNavigate={setPage} />,
    report: <DiagnosticReport />,
    financials: <FinancialsPage />,
    upload: <UploadPage onFilesUploaded={() => setPage('dashboard')} />,
    scenarios: <ScenariosPage />,
    projection: <ProjectionPage />,
    ai: <AiChatPage />,
    admin: isAdmin ? <AdminPage /> : <Dashboard onNavigate={setPage} />,
  }

  return (
    <ModelProvider>
    <div className="flex min-h-screen bg-navy-950">
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: '#0f2040', color: '#fff', border: '1px solid #1E3A5F' },
          success: { iconTheme: { primary: '#C9A84C', secondary: '#0f2040' } },
        }}
      />

      {/* Mobile hamburger */}
      <button
        className="md:hidden fixed top-4 left-4 z-40 bg-navy-800 border border-navy-700 rounded-lg p-2 shadow-lg"
        onClick={() => setMobileSidebarOpen(true)}
        aria-label="Abrir menú"
      >
        <Menu size={18} className="text-white" />
      </button>

      <Sidebar
        active={page}
        onNavigate={setPage}
        user={authState.user}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(c => !c)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <main className={`flex-1 p-4 md:p-8 min-h-screen transition-all duration-200 ${sidebarCollapsed ? 'md:ml-14' : 'md:ml-64'} pt-16 md:pt-8`}>
        <div className="max-w-7xl mx-auto">
          {pages[page] || pages.dashboard}
        </div>
      </main>
    </div>
    </ModelProvider>
  )
}
