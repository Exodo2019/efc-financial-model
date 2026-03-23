import React from 'react'
import ReactDOM from 'react-dom/client'
import axios from 'axios'
import { MsalProvider } from '@azure/msal-react'
import App, { getAuthToken } from './App.jsx'
import { msalInstance } from './msalConfig.js'
import './index.css'

// Attach JWT Bearer token to every axios request
axios.interceptors.request.use(config => {
  const token = getAuthToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-logout on 401 — only if we actually had a token (avoids redirect loops)
axios.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401 && localStorage.getItem('efc_auth_token')) {
      localStorage.removeItem('efc_auth_token')
      window.dispatchEvent(new CustomEvent('efc:logout'))
    }
    return Promise.reject(err)
  }
)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MsalProvider instance={msalInstance}>
      <App />
    </MsalProvider>
  </React.StrictMode>,
)
