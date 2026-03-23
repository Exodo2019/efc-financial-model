import { useState, useEffect } from 'react'
import { Shield, UserCheck, UserX, Trash2, RefreshCw, Clock, Mail, Calendar } from 'lucide-react'
import toast from 'react-hot-toast'

function authHeaders() {
  const token = localStorage.getItem('efc_auth_token')
  return token
    ? { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' }
}

const ROLE_LABELS = {
  admin: { label: 'Administrador', color: 'text-gold-400', bg: 'bg-gold-500/10 border-gold-500/30' },
  finanzas: { label: 'Finanzas', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30' },
}

function formatDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function AdminPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState({})

  useEffect(() => { fetchUsers() }, [])

  async function fetchUsers() {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/users', { headers: authHeaders() })
      if (!res.ok) throw new Error('Sin acceso')
      setUsers(await res.json())
    } catch {
      toast.error('No se pudo cargar la lista de usuarios')
    } finally {
      setLoading(false)
    }
  }

  async function toggleEnabled(user) {
    setSaving(s => ({ ...s, [user.id]: true }))
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ enabled: !user.enabled }),
      })
      if (!res.ok) throw new Error()
      const updated = await res.json()
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, ...updated } : u))
      toast.success(updated.enabled ? `${user.email} habilitado` : `${user.email} deshabilitado`)
    } catch {
      toast.error('Error al actualizar usuario')
    } finally {
      setSaving(s => ({ ...s, [user.id]: false }))
    }
  }

  async function changeRole(user, role) {
    setSaving(s => ({ ...s, [user.id]: true }))
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ role }),
      })
      if (!res.ok) throw new Error()
      const updated = await res.json()
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, ...updated } : u))
      toast.success(`Perfil actualizado a ${ROLE_LABELS[role]?.label}`)
    } catch {
      toast.error('Error al cambiar perfil')
    } finally {
      setSaving(s => ({ ...s, [user.id]: false }))
    }
  }

  async function deleteUser(user) {
    if (!confirm(`¿Eliminar a ${user.email}? Esta acción no se puede deshacer.`)) return
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail)
      }
      setUsers(prev => prev.filter(u => u.id !== user.id))
      toast.success('Usuario eliminado')
    } catch (err) {
      toast.error(err.message || 'Error al eliminar usuario')
    }
  }

  const enabledCount = users.filter(u => u.enabled === true || u.enabled === 1).length
  const pendingCount = users.filter(u => !u.enabled || u.enabled === 0).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-gold-500 to-yellow-600 rounded-lg flex items-center justify-center">
            <Shield size={16} className="text-navy-950" />
          </div>
          <div>
            <h1 className="text-white font-bold text-xl">Panel de Administración</h1>
            <p className="text-gray-400 text-xs">Gestión de usuarios y permisos de acceso</p>
          </div>
        </div>
        <button
          onClick={fetchUsers}
          disabled={loading}
          className="flex items-center gap-2 text-gray-400 hover:text-white text-sm transition-colors"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total usuarios', value: users.length, color: 'text-white' },
          { label: 'Habilitados', value: enabledCount, color: 'text-emerald-400' },
          { label: 'Pendientes', value: pendingCount, color: 'text-amber-400' },
        ].map((s, i) => (
          <div key={i} className="bg-navy-800 border border-navy-700 rounded-xl p-4 text-center">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-gray-400 text-xs mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Users table */}
      <div className="bg-navy-800 border border-navy-700 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-navy-700 flex items-center justify-between">
          <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Usuarios del sistema</h2>
          <span className="text-gray-500 text-xs">Solo dominio @efc.com.pe</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-32">
            <RefreshCw size={20} className="animate-spin text-gold-500" />
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-12 text-gray-500 text-sm">
            No hay usuarios registrados aún.
          </div>
        ) : (
          <div className="divide-y divide-navy-700">
            {users.map(user => {
              const isEnabled = user.enabled === true || user.enabled === 1
              const roleInfo = ROLE_LABELS[user.role] || ROLE_LABELS.finanzas
              const isBusy = saving[user.id]

              return (
                <div key={user.id} className={`px-6 py-4 flex items-center gap-4 transition-colors ${isEnabled ? '' : 'opacity-60'}`}>
                  {/* Status dot */}
                  <div className={`w-2 h-2 rounded-full shrink-0 ${isEnabled ? 'bg-emerald-400' : 'bg-amber-400'}`} />

                  {/* User info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-medium text-sm">{user.name || '—'}</span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleInfo.bg} ${roleInfo.color}`}>
                        {roleInfo.label}
                      </span>
                      {!isEnabled && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center gap-1">
                          <Clock size={9} /> Pendiente
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Mail size={10} className="text-gray-500" />
                      <span className="text-gray-400 text-xs">{user.email}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-gray-600 text-[10px] flex items-center gap-1">
                        <Calendar size={9} /> Registrado: {formatDate(user.created_at)}
                      </span>
                      {user.last_login && (
                        <span className="text-gray-600 text-[10px]">
                          Último acceso: {formatDate(user.last_login)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Role selector */}
                  <select
                    value={user.role}
                    onChange={e => changeRole(user, e.target.value)}
                    disabled={isBusy}
                    className="bg-navy-700 border border-navy-600 text-white text-xs rounded-lg px-2 py-1.5 outline-none focus:border-gold-500/50 disabled:opacity-50"
                  >
                    <option value="finanzas">Finanzas</option>
                    <option value="admin">Administrador</option>
                  </select>

                  {/* Enable/Disable toggle */}
                  <button
                    onClick={() => toggleEnabled(user)}
                    disabled={isBusy}
                    title={isEnabled ? 'Deshabilitar acceso' : 'Habilitar acceso'}
                    className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-all disabled:opacity-50 ${
                      isEnabled
                        ? 'bg-red-900/20 border-red-700/30 text-red-400 hover:bg-red-900/40'
                        : 'bg-emerald-900/20 border-emerald-700/30 text-emerald-400 hover:bg-emerald-900/40'
                    }`}
                  >
                    {isEnabled ? <UserX size={12} /> : <UserCheck size={12} />}
                    {isEnabled ? 'Deshabilitar' : 'Habilitar'}
                  </button>

                  {/* Delete */}
                  <button
                    onClick={() => deleteUser(user)}
                    disabled={isBusy}
                    title="Eliminar usuario"
                    className="text-gray-600 hover:text-red-400 transition-colors disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Info box */}
      <div className="bg-navy-800/50 border border-navy-700 rounded-xl p-4 text-xs text-gray-400 space-y-1.5">
        <div className="flex items-start gap-2">
          <span className="text-gold-400 font-semibold shrink-0">Administrador:</span>
          <span>Acceso completo al sistema incluyendo este panel.</span>
        </div>
        <div className="flex items-start gap-2">
          <span className="text-blue-400 font-semibold shrink-0">Finanzas:</span>
          <span>Acceso a dashboard, reportes, estados financieros, carga de archivos y agente IA. Sin acceso a administración.</span>
        </div>
        <div className="flex items-start gap-2">
          <span className="text-amber-400 font-semibold shrink-0">Pendiente:</span>
          <span>Usuario que inició sesión con Microsoft pero aún no ha sido habilitado. Habilítalo para que pueda acceder.</span>
        </div>
      </div>
    </div>
  )
}
