# Documento de Arquitectura del Sistema
## EFC Financial Model — Plataforma de Análisis Financiero Avanzado

**Versión:** 2.0
**Fecha:** Marzo 2026
**Elaborado por:** Equipo de Desarrollo EFC
**Estado:** Producción

---

## Tabla de Contenidos

1. [Resumen Ejecutivo](#1-resumen-ejecutivo)
2. [Visión General del Sistema](#2-visión-general-del-sistema)
3. [Stack Tecnológico](#3-stack-tecnológico)
4. [Arquitectura de Componentes](#4-arquitectura-de-componentes)
5. [Arquitectura de Datos](#5-arquitectura-de-datos)
6. [Flujos de Datos Clave](#6-flujos-de-datos-clave)
7. [Seguridad y Autenticación](#7-seguridad-y-autenticación)
8. [API Reference](#8-api-reference)
9. [Infraestructura de Despliegue](#9-infraestructura-de-despliegue)
10. [Modelos Financieros Implementados](#10-modelos-financieros-implementados)
11. [Decisiones de Arquitectura](#11-decisiones-de-arquitectura)

---

## 1. Resumen Ejecutivo

EFC Financial Model es una plataforma web completa de análisis financiero empresarial que combina:
- Ingesta automatizada de estados financieros (PDF + OCR con IA)
- 9 pilares de diagnóstico Goldman Sachs PWM
- 14 modelos financieros profesionales ejecutables en tiempo real
- Agente conversacional de IA (Claude AI) para análisis financiero interactivo
- Dashboard KPI con proyecciones de 5 años y análisis de sensibilidad

El sistema está diseñado para analistas financieros de EFC SAC con datos de los ejercicios 2021–2024.

---

## 2. Visión General del Sistema

```
┌─────────────────────────────────────────────────────────────────────┐
│                        INTERNET / CLIENTE                           │
│                   https://eeff.efc.com.pe                           │
└─────────────────────────┬───────────────────────────────────────────┘
                          │ HTTPS (443)
                          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    TRAEFIK REVERSE PROXY                            │
│              SSL/TLS · Let's Encrypt · HTTP→HTTPS                   │
└────────────┬──────────────────────────────────┬─────────────────────┘
             │ /                                 │ /api/*
             ▼                                  ▼
┌────────────────────────┐         ┌────────────────────────────────┐
│     FRONTEND           │         │        BACKEND (Node.js)       │
│   Nginx + React SPA    │◄───────►│     Express 4 · Port 8001      │
│   (efc_frontend)       │  HTTP   │     (efc_backend)              │
└────────────────────────┘         └──────────────┬─────────────────┘
                                                  │
                          ┌───────────────────────┼──────────────────┐
                          ▼                       ▼                  ▼
               ┌──────────────────┐  ┌──────────────────┐  ┌────────────────┐
               │   PostgreSQL 15  │  │   Anthropic API  │  │  Microsoft     │
               │   (efc_postgres) │  │   Claude AI      │  │  Azure AD      │
               │   Port 5432      │  │   (OCR + Chat)   │  │  (OAuth 2.0)   │
               └──────────────────┘  └──────────────────┘  └────────────────┘
```

### Entorno de Producción
- **Servidor:** VPS Ubuntu · 158.220.115.192
- **Dominio:** eeff.efc.com.pe
- **Certificado SSL:** Let's Encrypt (auto-renovación vía Traefik)
- **Orquestación:** Docker Compose (4 contenedores)

---

## 3. Stack Tecnológico

### Frontend
| Tecnología | Versión | Rol |
|---|---|---|
| React | 18.2.0 | UI framework |
| Vite | 5.0.8 | Build tool + dev server |
| TailwindCSS | 3.4.1 | Styling utility framework |
| Recharts | 2.10.0 | Visualización de datos / gráficos |
| @azure/msal-react | 2.2.0 | Microsoft OAuth 2.0 |
| react-markdown | 10.1.0 | Renderizado de respuestas AI |
| lucide-react | 0.312.0 | Biblioteca de iconos |
| react-hot-toast | 2.4.1 | Notificaciones |
| Axios | 1.6.5 | Cliente HTTP |
| Nginx | alpine | Servidor estático en producción |

### Backend
| Tecnología | Versión | Rol |
|---|---|---|
| Node.js | 20 LTS | Runtime |
| Express | 4.18.2 | Web framework |
| PostgreSQL | 15 | Base de datos producción |
| SQLite (better-sqlite3) | 12.6.2 | Base de datos desarrollo |
| @anthropic-ai/sdk | 0.78.0 | Claude AI (OCR + Chat) |
| Passport + Azure AD | 4.3.5 | Autenticación Microsoft |
| JWT (jsonwebtoken) | 9.0.2 | Tokens de sesión |
| Multer | 1.4.5 | Manejo de archivos |
| pdfkit | 0.15.0 | Generación de reportes PDF |
| pdf-parse | 1.1.1 | Extracción texto PDF |

### Infraestructura
| Tecnología | Rol |
|---|---|
| Docker / Docker Compose | Orquestación de contenedores |
| Traefik 2.x | Reverse proxy + SSL automático |
| Let's Encrypt | Certificados TLS gratuitos |

---

## 4. Arquitectura de Componentes

### 4.1 Frontend — Estructura de Componentes

```
App.jsx  ←  Raíz: autenticación, routing, estado global
│
├── LoginPage.jsx           ← Microsoft OAuth flow
│
├── Sidebar.jsx             ← Navegación lateral colapsable
│
├── Dashboard.jsx           ← KPIs, sparklines, alertas, gráficos
│   └── ScoreGauge.jsx      ← Medidor visual Health Score 0–100
│
├── UploadPage.jsx          ← Upload PDF + entrada manual
│
├── DiagnosticReport.jsx    ← Reporte GS PWM 9 pilares
│   └── ModelScenarios.jsx  ← 14 modelos (ModelInfoCard)
│       └── models/         ← Implementaciones individuales
│           ├── DcfModel.jsx
│           ├── AltmanModel.jsx
│           ├── EvaModel.jsx
│           └── [11 más...]
│
├── FinancialsPage.jsx      ← Estados financieros + ratios + CCC
│
├── ProjectionPage.jsx      ← Proyecciones 5 años + sensibilidad
│
├── AiChatPage.jsx          ← Chat con agente Claude AI
│
└── AdminPage.jsx           ← Gestión de usuarios (Admin)
```

### 4.2 Backend — Estructura de Módulos

```
server.js (45KB)   ←  Punto de entrada principal
│
├── Routers
│   ├── /api/auth         ← Autenticación + JWT
│   ├── /api/admin        ← Gestión usuarios (admin)
│   ├── /api/companies    ← CRUD empresas
│   ├── /api/upload       ← Subida de archivos + parsing
│   ├── /api/analysis     ← Generación de reportes
│   ├── /api/ocr          ← Estado OCR Claude
│   └── /api/ai/chat      ← Agente conversacional
│
├── db.js                 ← Abstracción DB (SQLite/PostgreSQL)
│   ├── Schema DDL        ← Creación de tablas al iniciar
│   ├── Query helpers     ← run(), get(), all()
│   └── Connection pool   ← pg Pool (PostgreSQL)
│
├── analyzer.js           ← Motor de análisis financiero
│   ├── calculateRatios() ← Ratios financieros
│   ├── generateReport()  ← GS PWM 9 pilares
│   └── healthScore()     ← Puntuación 0–100
│
├── claudeOCR.js          ← OCR con Claude Vision
│   ├── convertPdfToImages()
│   └── extractFinancialData()
│
└── pdfParser.js          ← Extracción texto (fallback)
```

### 4.3 Gestión de Estado Frontend

```
React Context (ModelContext.jsx)
├── selectedModel      ← Modelo financiero activo
├── modelParams        ← Parámetros WACC, tasa, horizon
└── companyData        ← Datos empresa cargados

localStorage
├── efc_auth_token     ← JWT de autenticación
└── efc_chat_history_v1 ← Historial chat persistido

URL/Props drilling
└── reportData → DiagnosticReport → Models (prop passing)
```

---

## 5. Arquitectura de Datos

### 5.1 Esquema de Base de Datos

```sql
┌──────────────────────────────────────────────────────────┐
│                       companies                          │
│  id · name · ruc · sector · created_at                  │
└──────────────────────────┬───────────────────────────────┘
                           │ 1:N
        ┌──────────────────┼────────────────────┐
        │                  │                    │
        ▼                  ▼                    ▼
┌───────────────┐  ┌───────────────┐  ┌──────────────────┐
│balance_sheets │  │income_stmts   │  │  cash_flows      │
│  year         │  │  year         │  │  year            │
│  activo_cc    │  │  ventas       │  │  flujo_operativo │
│  activo_nc    │  │  costo_ventas │  │  flujo_inversion │
│  total_activo │  │  utilidad_bru │  │  flujo_financiero│
│  pasivo_cc    │  │  gastos_adm   │  │  flujo_neto      │
│  pasivo_nc    │  │  gastos_ven   │  │                  │
│  total_pasivo │  │  utilidad_ope │  │ UNIQUE(cmp, yr)  │
│  total_pat    │  │  ebitda       │  └──────────────────┘
│  [26 campos]  │  │  utilidad_net │
│ UNIQUE(c,y)   │  │ UNIQUE(c,y)   │
└───────────────┘  └───────────────┘
        │
        ▼
┌────────────────────────────────────────────────────────┐
│                   analysis_reports                     │
│  id · company_id · year · health_score                │
│  executive_summary (TEXT)                              │
│  net_worth_analysis (JSON)                             │
│  cashflow_analysis (JSON)                              │
│  resilience_analysis (JSON)                            │
│  debt_optimization (JSON)                              │
│  insurance_audit (JSON)                                │
│  asset_allocation (JSON)                               │
│  retirement_projection (JSON)                          │
│  tax_efficiency (JSON)                                 │
│  succession_architecture (JSON)                        │
│  generated_at (TIMESTAMP)                             │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                      users                             │
│  id · email · name · microsoft_id                     │
│  role (admin|analyst) · enabled · last_login          │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                   financial_files                      │
│  id · company_id · file_name · file_type              │
│  year · file_path · raw_text · parsed_data (JSON)     │
│  uploaded_at                                          │
└────────────────────────────────────────────────────────┘
```

### 5.2 Estructura JSON del Reporte GS PWM

Cada pilar del reporte almacena un objeto JSON con métricas específicas:

```json
{
  "net_worth_analysis": {
    "total_assets": 5240000,
    "total_liabilities": 2100000,
    "net_worth": 3140000,
    "leverage_ratio": 0.67,
    "assessment": "ESTABLE"
  },
  "cashflow_analysis": {
    "monthly_income": 437000,
    "monthly_expenses": 312000,
    "surplus": 125000,
    "tasa_ahorro": 28.6,
    "conversion_ratio": 0.24,
    "dscr": 2.1,
    "assessment": "SALUDABLE"
  },
  "health_score": 74
}
```

---

## 6. Flujos de Datos Clave

### 6.1 Ingesta de Estados Financieros (PDF)

```
Usuario                  Frontend              Backend           Claude AI        DB
  │                          │                    │                  │             │
  │─── Upload PDF ──────────►│                    │                  │             │
  │                          │── POST /upload ───►│                  │             │
  │                          │                    │── pdf-parse ────►│             │
  │                          │                    │   (texto) ←──────│             │
  │                          │                    │                  │             │
  │                          │                    │── Si texto vacío:│             │
  │                          │                    │── PDF→Imágenes ──►             │
  │                          │                    │── Claude Vision ─►             │
  │                          │                    │   JSON ←─────────             │
  │                          │                    │                  │             │
  │                          │                    │── UPSERT ────────────────────►│
  │                          │◄── { success } ────│                  │             │
  │◄─── Toast OK ────────────│                    │                  │             │
```

### 6.2 Generación de Reporte GS PWM

```
Frontend                  Backend                      analyzer.js
  │                          │                              │
  │── POST /analysis/generate►│                             │
  │                          │── getFinancials(companyId) ─►│
  │                          │◄── {BS, IS, CF all years} ───│
  │                          │── generateReport(data) ──────►
  │                          │   9 pilares calculados        │
  │                          │   health_score 0–100          │
  │                          │◄─────────────────────────────│
  │                          │── INSERT analysis_reports     │
  │◄── reportData ───────────│                              │
  │    renderiza 9 secciones │                              │
```

### 6.3 Chat con Agente de IA

```
AiChatPage                Backend               Claude claude-opus-4-5
  │                          │                        │
  │── POST /api/ai/chat ────►│                        │
  │   { messages, company }  │                        │
  │                          │── getFinancials ───────►│ (contexto)
  │                          │── buildSystemPrompt() ─►│
  │                          │── Anthropic.stream() ───►
  │                          │   SSE stream ←───────────
  │◄── data: {"text": "..."} │                        │
  │   (streaming tokens)     │                        │
  │   renderiza markdown     │                        │
```

### 6.4 Autenticación Microsoft OAuth

```
Usuario           Frontend          Microsoft         Backend
  │                  │               Azure AD            │
  │── Login click ──►│                  │                │
  │                  │── MSAL popup ───►│                │
  │                  │◄── id_token ─────│                │
  │                  │── POST /auth/login ──────────────►│
  │                  │    { id_token }                   │
  │                  │                  │── jwks-rsa ────│
  │                  │                  │   validate ────│
  │                  │◄── JWT (7 días) ──────────────────│
  │                  │── localStorage.setItem(token)     │
  │◄── App mounted ──│                  │                │
```

---

## 7. Seguridad y Autenticación

### 7.1 Capas de Seguridad

```
┌─────────────────────────────────────────────────────┐
│  Capa 1: TLS/HTTPS (Traefik + Let's Encrypt)        │
│  → Todo el tráfico cifrado en tránsito              │
├─────────────────────────────────────────────────────┤
│  Capa 2: Autenticación Microsoft Azure AD           │
│  → OAuth 2.0 / OIDC · Solo emails @efc.com.pe       │
│  → JWT firmado con RS256 (clave privada Azure)      │
├─────────────────────────────────────────────────────┤
│  Capa 3: Autorización por Rol                       │
│  → admin: gestión usuarios, crear empresas          │
│  → analyst: lectura/análisis solamente              │
├─────────────────────────────────────────────────────┤
│  Capa 4: Red Docker Interna                         │
│  → PostgreSQL no expuesto públicamente              │
│  → Backend solo accesible desde Traefik             │
├─────────────────────────────────────────────────────┤
│  Capa 5: Variables de Entorno                       │
│  → Secretos fuera del código fuente                 │
│  → .env en servidor, no en repositorio git          │
└─────────────────────────────────────────────────────┘
```

### 7.2 Variables de Entorno Requeridas

| Variable | Descripción | Requerido |
|---|---|---|
| `ANTHROPIC_API_KEY` | API key Claude AI (OCR + Chat) | Sí |
| `MICROSOFT_CLIENT_ID` | Azure AD App Registration ID | Sí |
| `MICROSOFT_CLIENT_SECRET` | Azure AD Client Secret | Sí |
| `MICROSOFT_TENANT_ID` | Azure Tenant ID de EFC | Sí |
| `SESSION_SECRET` | Clave para firmar JWT | Sí |
| `DATABASE_URL` | URL PostgreSQL completa | Sí (prod) |
| `PORT` | Puerto del servidor (default: 8001) | No |
| `APP_URL` | URL frontend para CORS | Sí (prod) |

### 7.3 Política de Roles

| Operación | analyst | admin |
|---|:---:|:---:|
| Ver dashboard | ✅ | ✅ |
| Subir PDF / Entrada manual | ✅ | ✅ |
| Generar análisis | ✅ | ✅ |
| Chat con IA | ✅ | ✅ |
| Crear empresa | ❌ | ✅ |
| Gestionar usuarios | ❌ | ✅ |
| Exportar PDF | ✅ | ✅ |

---

## 8. API Reference

### Base URL
- Desarrollo: `http://localhost:8001`
- Producción: `https://eeff.efc.com.pe`

### Autenticación
Todas las rutas protegidas requieren:
```
Authorization: Bearer <jwt_token>
```

### Endpoints

#### Auth
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/api/auth/me` | Opcional | Info usuario actual |
| POST | `/api/auth/login` | No | OAuth token exchange |
| GET | `/api/auth/logout` | No | Logout (stateless) |

#### Empresas
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/api/companies` | analyst | Listar empresas |
| POST | `/api/companies` | admin | Crear empresa |

#### Carga de Datos
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/api/upload/` | analyst | Upload PDF (multipart) |
| GET | `/api/upload/files/:companyId` | analyst | Listar archivos |
| POST | `/api/upload/manual` | analyst | Entrada manual JSON |

**Body POST /api/upload/manual:**
```json
{
  "company_id": 1,
  "year": 2024,
  "balance_sheet": { "activo_corriente": 500000, ... },
  "income_statement": { "ventas": 2000000, ... },
  "cash_flow": { "flujo_operativo": 350000, ... }
}
```

#### Análisis
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/api/analysis/generate/:companyId` | analyst | Generar reporte GS PWM |
| GET | `/api/analysis/report/:companyId` | analyst | Obtener reporte + datos |
| GET | `/api/analysis/financials/:companyId` | analyst | Estados financieros |
| GET | `/api/analysis/export-pdf/:companyId` | analyst | Exportar PDF |

#### AI Chat
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/api/ai/chat` | analyst | Chat con agente IA |

**Body POST /api/ai/chat:**
```json
{
  "company_id": 1,
  "messages": [
    { "role": "user", "content": "ALTMAN Z-SCORE" }
  ]
}
```
**Response:** Server-Sent Events (SSE) con `data: {"text": "..."}` chunks.

#### Sistema
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/health` | No | Health check `{"status":"ok"}` |
| GET | `/api/ocr/status` | No | Estado Claude API |

---

## 9. Infraestructura de Despliegue

### 9.1 Contenedores Docker (Producción)

```yaml
# docker-compose.prod.yml

efc_postgres:
  image: postgres:15-alpine
  network: efc-financial-internal (solo interno)
  volumes: pgdata → /var/lib/postgresql/data
  healthcheck: pg_isready cada 5s

efc_backend:
  build: ./backend-node
  env: .env (secretos)
  network: traefik-public + efc-financial-internal
  ports: 8001 (interno)
  labels: Traefik → /api/*

efc_frontend:
  build: ./frontend
  network: traefik-public
  ports: 80 (interno)
  labels: Traefik → / → HTTPS eeff.efc.com.pe
```

### 9.2 Diagrama de Red Docker

```
                    Internet
                        │
                   Traefik (443)
                  /           \
        eeff.efc.com.pe/     eeff.efc.com.pe/api/
                │                        │
          efc_frontend              efc_backend
          (Nginx SPA)               (Node.js)
                                         │
                              efc-financial-internal
                                         │
                                   efc_postgres
                                  (solo interno)
```

### 9.3 Proceso de Despliegue

```bash
# En servidor: ~/efc-financial-model/

# Build y deploy completo
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d

# Solo frontend (cambios UI)
docker compose -f docker-compose.prod.yml build frontend
docker compose -f docker-compose.prod.yml up -d frontend

# Ver logs
docker compose -f docker-compose.prod.yml logs -f backend
docker compose -f docker-compose.prod.yml logs -f frontend

# Estado de contenedores
docker compose -f docker-compose.prod.yml ps
```

### 9.4 Monitoreo

| Verificación | Comando |
|---|---|
| Health check | `curl https://eeff.efc.com.pe/health` |
| Estado containers | `docker compose ps` |
| Logs backend | `docker compose logs -f backend` |
| Logs frontend | `docker compose logs -f frontend` |
| Espacio disco | `df -h && docker system df` |
| Renovar SSL | Automático vía Traefik |

---

## 10. Modelos Financieros Implementados

| # | Nombre | Comando | Descripción |
|---|---|---|---|
| 1 | Discounted Cash Flow | `DCF` | Valoración por flujos descontados (WACC) |
| 2 | Comparable Companies | `COMPS` | Múltiplos EV/EBITDA vs peers de sector |
| 3 | Leveraged Buyout | `LBO` | Estructura deuda/equity en adquisición |
| 4 | Monte Carlo | `MONTE CARLO` | Simulación 10,000 escenarios de riesgo |
| 5 | Black-Scholes | `BLACK-SCHOLES` | Valoración opciones / Greeks |
| 6 | CAPM / Fama-French | `CAPM` | Costo de equity y beta sectorial |
| 7 | GS Private Wealth | `GS PWM` | Diagnóstico integral 9 pilares |
| 8 | DuPont Analysis | `DUPONT` | Descomposición ROE en 5 drivers |
| 9 | Economic Value Added | `EVA` | NOPAT vs Costo de Capital |
| 10 | Altman Z-Score | `ALTMAN` | Predicción riesgo de quiebra |
| 11 | Balanced Scorecard | `BSC` | 4 perspectivas estratégicas |
| 12 | Precedent Transactions | `PRECEDENT` | Valoración por M&A comparables |
| 13 | Value at Risk | `VAR` | VaR 95% y CVaR (Pérdida esperada) |
| 14 | Markowitz MPT | `MARKOWITZ` | Frontera eficiente de portafolio |

### Fórmulas Clave Implementadas

**Altman Z-Score (Modelo Privado):**
```
Z' = 0.717·X1 + 0.847·X2 + 3.107·X3 + 0.420·X4 + 0.998·X5
Donde:
  X1 = Capital Trabajo / Activo Total
  X2 = Utilidades Retenidas / Activo Total
  X3 = EBIT / Activo Total
  X4 = Patrimonio / Pasivo Total
  X5 = Ventas / Activo Total
Interpretación: Z'>2.9 Seguro | 1.23<Z'<2.9 Zona Gris | Z'<1.23 Distress
```

**EVA (Economic Value Added):**
```
NOPAT = EBIT × (1 − Tasa Impositiva)
IC    = Patrimonio + Deuda con Costo Financiero
ROIC  = NOPAT / IC
EVA   = (ROIC − WACC) × IC
```

**Health Score (0–100):**
```
Score = Σ wi × fi(ratio_i)   donde Σwi = 100%
Pesos: Liquidez 15% | Solvencia 20% | Rentabilidad 20%
       Flujo Caja 20% | Eficiencia 10% | Crecimiento 15%
```

---

## 11. Decisiones de Arquitectura

### 11.1 Node.js vs Python Backend
El backend original fue desarrollado en Python/FastAPI. Migrado a Node.js/Express por:
- Mejor soporte para SSE (Server-Sent Events) streaming del chat IA
- Generación nativa de PDF con pdfkit
- Menor overhead para operaciones I/O intensivas
- Compatibilidad con better-sqlite3 para desarrollo local sin PostgreSQL

### 11.2 SQLite (Dev) / PostgreSQL (Prod)
La capa `db.js` abstrae la base de datos:
- **Desarrollo local:** SQLite sin configuración adicional
- **Producción:** PostgreSQL 15 con connection pool
- Mismo código SQL para ambos motores (sintaxis compatible)

### 11.3 Streaming SSE para Chat IA
El endpoint `/api/ai/chat` usa Server-Sent Events en lugar de WebSockets porque:
- Comunicación unidireccional (server → client) es suficiente
- Compatible con HTTP/1.1 sin protocolo adicional
- Menor complejidad de implementación y mantenimiento

### 11.4 React Context vs Redux
Se usa React Context para estado global por:
- Simplicidad: solo se comparten modelo seleccionado y parámetros
- Sin operaciones asíncronas complejas en el estado global
- Datos frescos obtenidos directamente de la API por cada componente

### 11.5 Procesamiento PDF Dual
Dos estrategias de parsing para máxima cobertura:
1. **Extracción texto** (pdf-parse): rápido, gratuito, funciona con PDFs textuales
2. **Claude Vision OCR**: para PDFs escaneados o con tablas complejas, convierte páginas a imágenes y extrae datos estructurados con IA

---

*Documento generado: Marzo 2026 | EFC Financial Model v2.0*
