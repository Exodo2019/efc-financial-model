import { BarChart2, FileText, Upload, Building2, TrendingUp, Sparkles, LogOut, User, Shield, X, ChevronLeft, ChevronRight, LineChart, BarChart3 } from 'lucide-react'
import logoEfc from '../assets/logo-efc-firma.png'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart2 },
  { id: 'report', label: 'Reporte Diagnóstico', icon: FileText },
  { id: 'financials', label: 'Estados Financieros', icon: TrendingUp },
  { id: 'upload', label: 'Cargar EEFF', icon: Upload },
  { id: 'scenarios', label: 'Escenarios', icon: LineChart },
  { id: 'projection', label: 'Proyección', icon: BarChart3 },
  { id: 'ai', label: 'Agente IA', icon: Sparkles, highlight: true },
]

const ADMIN_ITEMS = [
  { id: 'admin', label: 'Administración', icon: Shield },
]

function NavItem({ item, active, onClick, collapsed }) {
  const { id, label, icon: Icon, highlight } = item
  return (
    <button
      key={id}
      onClick={() => onClick(id)}
      title={collapsed ? label : undefined}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 text-left
        ${collapsed ? 'justify-center' : ''}
        ${active === id
          ? highlight
            ? 'bg-gold-500/15 text-gold-400 border border-gold-500/30'
            : 'bg-navy-700 text-gold-400 border border-navy-600'
          : highlight
            ? 'text-gold-500/70 hover:bg-gold-500/10 hover:text-gold-400'
            : 'text-gray-400 hover:bg-navy-800 hover:text-white'
        }`}
    >
      <Icon size={16} className="shrink-0" />
      {!collapsed && (
        <>
          {label}
          {highlight && active !== id && (
            <span className="ml-auto text-[10px] bg-gold-500/20 text-gold-400 px-1.5 py-0.5 rounded-full font-semibold">IA</span>
          )}
        </>
      )}
    </button>
  )
}

export default function Sidebar({ active, onNavigate, user, collapsed, onToggle, mobileOpen, onMobileClose }) {
  const isAdmin = user?.role === 'admin'
  const navItems = isAdmin ? [...NAV_ITEMS, ...ADMIN_ITEMS] : NAV_ITEMS

  function handleNav(id) {
    onNavigate(id)
    if (onMobileClose) onMobileClose()
  }

  function SidebarBody({ forceExpanded = false }) {
    const isExpanded = forceExpanded || !collapsed
    return (
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className={`border-b border-navy-700 flex items-center ${isExpanded ? 'px-4 py-5 justify-between' : 'px-3 py-4 justify-center'}`}>
          <div className={`flex items-center gap-3 ${isExpanded ? '' : 'justify-center'}`}>
            <div className={`bg-white rounded-lg flex items-center justify-center shrink-0 overflow-hidden ${isExpanded ? 'h-9 w-24 px-2' : 'h-8 w-8 p-1'}`}>
              <img src={logoEfc} alt="EFC" className="h-full w-full object-contain" />
            </div>
            {isExpanded && (
              <div>
                <div className="text-gray-400 text-xs mt-0.5">Sistema Financiero</div>
              </div>
            )}
          </div>
          {isExpanded && !forceExpanded && (
            <button onClick={onToggle} className="hidden md:flex text-gray-500 hover:text-white transition-colors" title="Colapsar menú">
              <ChevronLeft size={16} />
            </button>
          )}
          {forceExpanded && (
            <button onClick={onMobileClose} className="text-gray-400 hover:text-white transition-colors">
              <X size={18} />
            </button>
          )}
        </div>

        {/* Collapse toggle when collapsed (desktop) */}
        {!isExpanded && (
          <div className="flex justify-center pt-3 pb-1">
            <button onClick={onToggle} className="text-gray-500 hover:text-white transition-colors" title="Expandir menú">
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Company Badge */}
        {isExpanded && (
          <div className="px-4 py-3 mx-3 mt-4 bg-navy-800 rounded-lg border border-navy-600">
            <div className="flex items-center gap-2">
              <Building2 size={14} className="text-gold-500" />
              <span className="text-white text-sm font-medium">EFC SAC</span>
            </div>
            <div className="text-gray-400 text-xs mt-0.5 pl-5">Análisis Financiero Integral</div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {navItems.map(item => (
            <NavItem key={item.id} item={item} active={active} onClick={handleNav} collapsed={!isExpanded} />
          ))}
        </nav>

        {/* Footer */}
        <div className={`border-t border-navy-700 ${isExpanded ? 'px-4' : 'px-2'} py-4 space-y-3`}>
          {user && (
            <div className={`flex items-center gap-2.5 ${isExpanded ? '' : 'justify-center'}`}>
              {isExpanded && (
                <>
                  <div className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
                    isAdmin ? 'bg-gold-500/10 border-gold-500/30' : 'bg-navy-700 border-navy-600'
                  }`}>
                    {isAdmin ? <Shield size={11} className="text-gold-400" /> : <User size={12} className="text-gray-400" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-white text-xs font-medium truncate">{user.name}</div>
                    <div className={`text-[10px] truncate ${isAdmin ? 'text-gold-500' : 'text-gray-500'}`}>
                      {isAdmin ? 'Administrador' : 'Finanzas'} · {user.email.split('@')[0]}
                    </div>
                  </div>
                </>
              )}
              <button
                onClick={() => { localStorage.removeItem('efc_auth_token'); window.location.href = '/' }}
                title="Cerrar sesión"
                className="text-gray-500 hover:text-red-400 transition-colors"
              >
                <LogOut size={13} />
              </button>
            </div>
          )}
          {isExpanded && (
            <div className="text-xs text-gray-500 text-center">
              <div>Confidencial — Uso Interno</div>
              <div className="mt-0.5 text-gray-600">© 2026 EFC SAC</div>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className={`hidden md:flex flex-col fixed left-0 top-0 h-screen z-30 bg-navy-900 border-r border-navy-700 transition-all duration-200 ${collapsed ? 'w-14' : 'w-64'}`}>
        <SidebarBody />
      </aside>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <aside className="w-64 bg-navy-900 border-r border-navy-700 flex flex-col">
            <SidebarBody forceExpanded />
          </aside>
          <div className="flex-1 bg-black/60" onClick={onMobileClose} />
        </div>
      )}
    </>
  )
}
