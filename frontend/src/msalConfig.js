import { PublicClientApplication } from '@azure/msal-browser'

const msalConfig = {
  auth: {
    clientId: import.meta.env.VITE_AZURE_CLIENT_ID || 'a280ba60-8246-4ade-bee0-279556966adf',
    authority: `https://login.microsoftonline.com/${import.meta.env.VITE_AZURE_TENANT_ID || '03d7d42f-3c61-4d6d-a8bd-393098428b4c'}`,
    redirectUri: `${window.location.origin}/auth/callback`,
    postLogoutRedirectUri: window.location.origin,
  },
  cache: { cacheLocation: 'localStorage', storeAuthStateInCookie: false },
}

export const msalInstance = new PublicClientApplication(msalConfig)
export const loginRequest = { scopes: ['openid', 'profile', 'email', 'User.Read'] }
