# Manual de Usuario
## EFC Financial Model — Plataforma de Análisis Financiero

**Versión:** 2.0
**Fecha:** Marzo 2026
**Audiencia:** Analistas Financieros · Gerencia EFC SAC

---

## Tabla de Contenidos

1. [Introducción](#1-introducción)
2. [Acceso al Sistema](#2-acceso-al-sistema)
3. [Navegación Principal](#3-navegación-principal)
4. [Dashboard Principal](#4-dashboard-principal)
5. [Carga de Estados Financieros](#5-carga-de-estados-financieros)
6. [Reporte de Diagnóstico GS PWM](#6-reporte-de-diagnóstico-gs-pwm)
7. [Estados Financieros](#7-estados-financieros)
8. [Proyecciones Financieras](#8-proyecciones-financieras)
9. [Modelos Financieros (14 Modelos)](#9-modelos-financieros-14-modelos)
10. [Agente de IA — Chat Financiero](#10-agente-de-ia--chat-financiero)
11. [Administración de Usuarios](#11-administración-de-usuarios)
12. [Preguntas Frecuentes](#12-preguntas-frecuentes)

---

## 1. Introducción

**EFC Financial Model** es una plataforma web profesional que permite analizar en profundidad los estados financieros de **EFC SAC** (ejercicios 2021–2024) utilizando los mismos modelos y metodologías de **Goldman Sachs Private Wealth Management**.

### ¿Qué puede hacer con esta plataforma?

| Capacidad | Descripción |
|---|---|
| 📊 **Dashboard KPI** | Vista consolidada de indicadores clave con alertas automáticas |
| 📄 **Ingesta de datos** | Carga PDF de estados financieros o entrada manual |
| 🏆 **Diagnóstico GS PWM** | Evaluación integral en 9 pilares con Health Score 0–100 |
| 📈 **14 Modelos Financieros** | DCF, Altman Z-Score, EVA, Monte Carlo, y 10 más |
| 🤖 **IA Conversacional** | Chat con analista financiero AI (Claude) |
| 🔮 **Proyecciones 5 años** | Escenarios y análisis de sensibilidad |
| 📑 **Exportación** | Reporte ejecutivo en PDF |

### URL de Acceso
```
https://eeff.efc.com.pe
```

---

## 2. Acceso al Sistema

### 2.1 Inicio de Sesión

El sistema utiliza autenticación Microsoft (cuenta corporativa EFC).

**Pantalla de Login:**

```
┌─────────────────────────────────────────────────────────┐
│                                                         │
│           ◆  EFC Financial Model                       │
│           Goldman Sachs PWM · Análisis Financiero      │
│                                                         │
│   ┌─────────────────────────────────────────────────┐  │
│   │  [⊞] Iniciar sesión con Microsoft               │  │
│   └─────────────────────────────────────────────────┘  │
│                                                         │
│   Solo cuentas @efc.com.pe tienen acceso               │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

**Pasos:**
1. Abrir `https://eeff.efc.com.pe` en su navegador
2. Hacer clic en **"Iniciar sesión con Microsoft"**
3. Ingresar su email corporativo `@efc.com.pe`
4. Ingresar su contraseña de Microsoft 365
5. Si se solicita, aprobar la autenticación de dos factores (MFA)

> **Nota:** Solo cuentas de dominio `@efc.com.pe` tienen acceso. Si recibe un error de acceso denegado, contacte al administrador.

### 2.2 Cierre de Sesión

- Haga clic en su nombre de usuario (esquina inferior del menú lateral)
- Seleccione **"Cerrar sesión"**
- Su sesión expira automáticamente después de **7 días** de inactividad

### 2.3 Roles de Usuario

| Rol | Capacidades |
|---|---|
| **Analista** | Ver dashboard, subir datos, generar análisis, chat IA, exportar PDF |
| **Administrador** | Todo lo anterior + gestionar usuarios + crear empresas |

---

## 3. Navegación Principal

### 3.1 Menú Lateral (Sidebar)

```
┌─────────────────────┐
│  ◆ EFC Financial   │
│  ══════════════    │
│                     │
│  ⊞  Dashboard      │  ← Vista general KPIs
│  ↑  Cargar Datos   │  ← Subir PDFs o entrada manual
│  📋 Diagnóstico    │  ← Reporte GS PWM
│  📊 Financieros    │  ← Estados financieros
│  🔮 Proyecciones   │  ← Proyecciones 5 años
│  ✦  Modelos        │  ← 14 modelos financieros
│  🤖 Chat IA        │  ← Agente conversacional
│                     │
│  ──────────────    │
│  ⚙  Admin          │  ← Solo administradores
│                     │
│  [◀ Colapsar]      │  ← Minimizar sidebar
└─────────────────────┘
```

El menú lateral puede **colapsarse** haciendo clic en el botón `◀` para ampliar el área de trabajo en pantallas pequeñas.

---

## 4. Dashboard Principal

El Dashboard es la pantalla principal. Muestra un resumen ejecutivo con los indicadores más importantes.

### 4.1 Tarjetas KPI

```
┌──────────────────────────────────────────────────────────────────┐
│  TOTAL ACTIVOS          │  PATRIMONIO            │  VENTAS       │
│  S/ 5.24M        ↑     │  S/ 3.14M        ↑    │  S/ 8.2M ↑   │
│  [sparkline ~~~]       │  [sparkline ~~~]       │  [sparkline]  │
├──────────────────────────────────────────────────────────────────┤
│  EBITDA                 │  ROE                   │  DEUDA/PAT    │
│  S/ 1.1M         ↑     │  18.4%           ↑    │  0.67x   ↑   │
│  28.1% margen neto      │  [sparkline ~~~]       │  [sparkline]  │
└──────────────────────────────────────────────────────────────────┘
```

Cada tarjeta muestra:
- **Valor actual** del año más reciente (2024)
- **Indicador de tendencia** ↑ (mejora) o ↓ (deterioro)
- **Sparkline** — gráfico miniatura de la evolución histórica 2021–2024
- **Subtítulo** con contexto adicional (margen, descripción)

### 4.2 Panel de Alertas

Si el sistema detecta indicadores en zona de riesgo, aparece un panel de alertas:

```
┌──────────────────────────────────────────────────────────────────┐
│  ⚠ ALERTAS FINANCIERAS          2 alertas activas              │
│                                                                  │
│  🔴 Altman Z-Score: 1.82 — Zona Gris (riesgo moderado)         │
│  🟡 Deuda/EBITDA: 3.4x — Por encima del umbral recomendado      │
└──────────────────────────────────────────────────────────────────┘
```

| Color | Significado |
|---|---|
| 🔴 Rojo | Indicador en zona crítica — requiere atención inmediata |
| 🟡 Amarillo | Indicador en zona de precaución — monitorear |

### 4.3 Gráficos de Tendencia

Debajo de las KPIs encontrará:
- **Evolución de Activos y Patrimonio** (barras apiladas 2021–2024)
- **Tendencia de Ventas y EBITDA** (líneas 2021–2024)

### 4.4 Selector de Empresa y Health Score

```
┌─────────────────────────────────────────────────────────────────┐
│  Empresa: [EFC SAC ▼]        Health Score                      │
│                              ┌──────────────┐                  │
│                              │    [ 74 ]    │                  │
│                              │   BUENO      │                  │
│                              └──────────────┘                  │
└─────────────────────────────────────────────────────────────────┘
```

El **Health Score** (0–100) resume la salud financiera global:

| Puntaje | Nivel | Color |
|---|---|---|
| 85–100 | EXCELENTE | 🟢 Verde |
| 70–84 | BUENO | 🟡 Dorado |
| 55–69 | REGULAR | 🟡 Ámbar |
| 40–54 | DEFICIENTE | 🟠 Naranja |
| 0–39 | CRÍTICO | 🔴 Rojo |

---

## 5. Carga de Estados Financieros

### 5.1 Subir PDF

Permite cargar estados financieros en formato PDF. El sistema extrae automáticamente los datos.

```
┌──────────────────────────────────────────────────────────────┐
│  CARGAR ESTADOS FINANCIEROS                                  │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │                                                        │ │
│  │          📄 Arrastra tu PDF aquí                      │ │
│  │          o haz clic para seleccionar                  │ │
│  │                                                        │ │
│  │          Formatos aceptados: PDF · Máx. 50MB          │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ✅ EFC_Balance_2024.pdf — Procesado correctamente           │
│  ✅ EFC_EEFF_2023.pdf    — Procesado correctamente           │
└──────────────────────────────────────────────────────────────┘
```

**Pasos:**
1. Ir a **"Cargar Datos"** en el menú lateral
2. Arrastrar el PDF al área sombreada, o hacer clic para buscar el archivo
3. Esperar el procesamiento (5–30 segundos según el PDF)
4. Verificar los datos extraídos en la vista previa
5. Hacer clic en **"Guardar"** para confirmar

> **Consejo:** Si el PDF es escaneado (imagen), el sistema usará Claude AI (OCR) para extraer los datos. Este proceso puede tardar hasta 60 segundos.

### 5.2 Entrada Manual de Datos

Si no tiene PDF disponible, puede ingresar los datos manualmente:

1. Hacer clic en **"+ Ingreso Manual"**
2. Seleccionar el año del ejercicio
3. Completar los tres formularios:

**Balance General:**

```
┌──────────────────────────────────────────────────────────────┐
│  BALANCE GENERAL — Año: [2024 ▼]                            │
│                                                              │
│  ACTIVO                        PASIVO                       │
│  Activo Corriente: [_______]   Pasivo Corriente: [_______]  │
│  Activo No Corr.:  [_______]   Pasivo No Corr.:  [_______]  │
│  Total Activo:     [_______]   Total Pasivo:      [_______]  │
│                                Patrimonio:        [_______]  │
│                                Total Pas+Pat:     [_______]  │
│                                                              │
│  ✅ Identidad contable OK (Activo = Pasivo + Patrimonio)     │
└──────────────────────────────────────────────────────────────┘
```

**Validaciones automáticas en tiempo real:**
- ✅ **Identidad contable:** Activo Total = Pasivo Total + Patrimonio
- ✅ **Utilidad Bruta:** Ventas − Costo de Ventas = Utilidad Bruta
- ✅ **EBITDA:** EBITDA ≥ Utilidad Operativa

Si hay errores, aparecerá una marca ✗ en rojo con el detalle del problema. No podrá guardar hasta que los datos sean consistentes.

### 5.3 Lista de Archivos Cargados

Debajo del área de carga verá el historial de archivos procesados:

```
┌────────────────────────────────────────────────────────────────┐
│  ARCHIVOS PROCESADOS                                          │
│                                                               │
│  📄 EFC_EEFF_2024.pdf    Año: 2024  Subido: 15/01/2026  ✅   │
│  📄 EFC_EEFF_2023.pdf    Año: 2023  Subido: 15/01/2026  ✅   │
│  📝 Manual 2022          Año: 2022  Ingreso: 10/01/2026  ✅   │
│  📝 Manual 2021          Año: 2021  Ingreso: 10/01/2026  ✅   │
└────────────────────────────────────────────────────────────────┘
```

---

## 6. Reporte de Diagnóstico GS PWM

Este es el análisis más completo del sistema. Genera un **Diagnóstico Goldman Sachs Private Wealth Management** evaluando 9 dimensiones críticas.

### 6.1 Generar el Diagnóstico

1. Ir a **"Diagnóstico"** en el menú lateral
2. Verificar que tenga datos cargados para al menos un año
3. Hacer clic en **"▶ Generar Diagnóstico"**
4. Esperar 10–20 segundos mientras se calculan los 9 pilares

### 6.2 Los 9 Pilares del Diagnóstico

```
┌──────────────────────────────────────────────────────────────────┐
│  DIAGNÓSTICO GS PWM · EFC SAC · 2024        Health Score: 74   │
│                                                                  │
│  RESUMEN EJECUTIVO                                               │
│  "EFC SAC muestra una posición financiera sólida con..."        │
│                                                                  │
├──────────────────────────────────────────────────────────────────┤
│  PILAR 1: ANÁLISIS PATRIMONIAL                                  │
│  Activos: S/ 5.24M | Pasivos: S/ 2.1M | Patrimonio: S/ 3.14M   │
│  Ratio Apalancamiento: 0.67x ✅ Saludable                       │
│                                                                  │
│  PILAR 2: FLUJO DE CAJA                                         │
│  Flujo Operativo: S/ 875K | Tasa Ahorro: 28.6%                 │
│  DSCR: 2.1x ✅ Cobertura adecuada                               │
│                                                                  │
│  PILAR 3: RESILIENCIA                                           │
│  Meses de reserva: 4.2 | Meta: 6 meses                         │
│  Brecha: -1.8 meses 🟡 Mejorar                                  │
│                                                                  │
│  PILAR 4: OPTIMIZACIÓN DE DEUDA                                 │
│  Deuda Total: S/ 2.1M | Costo promedio: 8.2%                   │
│  Estrategia recomendada: AVALANCHE (mayor tasa primero)         │
│  📊 [Gráfico Vencimientos CP vs LP]                             │
│                                                                  │
│  PILAR 5: AUDITORÍA DE SEGUROS               ...               │
│  PILAR 6: ASIGNACIÓN DE ACTIVOS              ...               │
│  PILAR 7: PROYECCIÓN DE RETIRO               ...               │
│  PILAR 8: EFICIENCIA TRIBUTARIA              ...               │
│  PILAR 9: ARQUITECTURA SUCESORIA             ...               │
└──────────────────────────────────────────────────────────────────┘
```

### 6.3 Selector de Modelo Financiero

Dentro del Diagnóstico puede seleccionar un modelo adicional para profundizar el análisis:

```
Seleccionar Modelo: [Altman Z-Score ▼]

┌────────────────────────────────────────────┐
│  📐 ALTMAN Z-SCORE                         │
│  Categoría: Riesgo Crediticio              │
│  ¿Qué evalúa? Probabilidad de quiebra     │
│  ¿Cuándo usarlo? Evaluación de solvencia  │
│  Inputs: BS, IS, Capital Trabajo           │
│  Output: Z' score + zona de riesgo         │
└────────────────────────────────────────────┘
```

### 6.4 Exportar Reporte PDF

Haga clic en **"📑 Exportar PDF"** para descargar el reporte completo en formato PDF con todos los pilares y gráficos.

---

## 7. Estados Financieros

La sección **"Financieros"** muestra los datos históricos 2021–2024 en cuatro pestañas:

### 7.1 Pestaña: Balance General

Tabla comparativa del Balance General para todos los años disponibles:

```
┌─────────────────────────────────────────────────────────────────┐
│  BALANCE GENERAL                    2021    2022    2023   2024 │
│                                                                  │
│  ACTIVO CORRIENTE                 1,200   1,450   1,780  2,100  │
│    Caja y Bancos                    450     520     680    820  │
│    Cuentas por Cobrar               580     650     780    950  │
│    Inventarios                      170     280     320    330  │
│                                                                  │
│  ACTIVO NO CORRIENTE              2,800   3,100   3,200  3,140  │
│    Activo Fijo Neto               2,800   3,100   3,200  3,140  │
│                                                                  │
│  TOTAL ACTIVO                     4,000   4,550   4,980  5,240  │
│  ...                                                            │
└─────────────────────────────────────────────────────────────────┘
```

### 7.2 Pestaña: Estado de Resultados

Muestra ventas, costos, márgenes y utilidades comparativas.

### 7.3 Pestaña: Flujo de Caja

Muestra los tres componentes del flujo: operativo, inversión y financiero.

### 7.4 Pestaña: Ratios Financieros

**Semáforo de Ratios** — 15 ratios con indicador visual:

```
┌─────────────────────────────────────────────────────────────────┐
│  RATIO               2024  BENCHMARK   ESTADO                   │
│                                                                  │
│  Liquidez Corriente  1.82      >1.5    ● VERDE                  │
│  Prueba Ácida        1.21      >1.0    ● VERDE                  │
│  Capital de Trabajo  890K       >0     ● VERDE                  │
│  Deuda/Activo        0.40      <0.5    ● VERDE                  │
│  Deuda/Patrimonio    0.67      <1.0    ● VERDE                  │
│  Cobertura Int.      4.2x      >2.0    ● VERDE                  │
│  ROE                18.4%     >15%     ● VERDE                  │
│  ROA                 8.1%      >5%     ● VERDE                  │
│  ROIC               12.3%     >8%      ● VERDE                  │
│  Margen Bruto       42.1%     >35%     ● VERDE                  │
│  Margen EBITDA      28.1%     >20%     ● VERDE                  │
│  Margen Neto        14.2%     >10%     ● VERDE                  │
│  Rotación Activos    1.56      >1.0    ● VERDE                  │
│  Días de Cobro (DSO) 42 días  <60      ● VERDE                  │
│  Días de Inventario  22 días  <45      ● VERDE                  │
└─────────────────────────────────────────────────────────────────┘
```

| ● Verde | Ratio dentro del rango saludable |
|---|---|
| ● Amarillo | Ratio en zona de precaución |
| ● Rojo | Ratio en zona crítica |

### 7.5 Pestaña: Capital de Trabajo

Análisis del Ciclo de Conversión de Caja (CCC) con tabla de sensibilidad:

```
┌─────────────────────────────────────────────────────────────────┐
│  CICLO DE CONVERSIÓN DE CAJA (CCC)                             │
│                                                                  │
│  DSO (Días Cuentas Cobrar):  42 días                           │
│  DIO (Días Inventario):      22 días                           │
│  DPO (Días Cuentas Pagar):   35 días                           │
│                                                                  │
│  CCC = DSO + DIO - DPO = 29 días                               │
│                                                                  │
│  SENSIBILIDAD CCC — Caja liberada si reduce X días:            │
│  ┌────────────────┬──────────┬──────────┬──────────┐           │
│  │ Componente     │ -5 días  │ -10 días │ -15 días │           │
│  ├────────────────┼──────────┼──────────┼──────────┤           │
│  │ DSO (cobros)   │ S/ 112K  │ S/ 225K  │ S/ 337K  │           │
│  │ DIO (inv.)     │ S/ 41K   │ S/ 82K   │ S/ 123K  │           │
│  │ DPO (pagos)    │ S/ 41K   │ S/ 82K   │ S/ 123K  │           │
│  └────────────────┴──────────┴──────────┴──────────┘           │
└─────────────────────────────────────────────────────────────────┘
```

### 7.6 Pestaña: Calidad de Resultados

Compara el Flujo Operativo (CFO) vs Utilidad Neta para detectar calidad del earnings:

```
┌─────────────────────────────────────────────────────────────────┐
│  CALIDAD DE RESULTADOS (CFO vs Utilidad Neta)                  │
│                                                                  │
│  2021: █████████ CFO S/ 580K  vs  ██████ Utilidad S/ 420K      │
│  2022: ██████████ CFO S/ 720K  vs  ████████ Utilidad S/ 550K   │
│  2023: ████████████ CFO S/ 850K vs  █████████ Utilidad S/ 620K  │
│  2024: ████████████ CFO S/ 875K vs  ██████████ Utilidad S/ 680K │
│                                                                  │
│  Ratio Conversión 2024: 1.29x ✅ (CFO > Utilidad = Alta calidad)│
│  Accruals Ratio:       -0.12   ✅ (Negativo = Buen signo)       │
└─────────────────────────────────────────────────────────────────┘
```

---

## 8. Proyecciones Financieras

La sección **"Proyecciones"** permite modelar el desempeño futuro bajo diferentes supuestos.

### 8.1 Panel de Supuestos

```
┌──────────────────────────────────────────────────────────────────┐
│  PARÁMETROS DE PROYECCIÓN                                       │
│                                                                  │
│  Horizonte: [5 años ▼]   Año base: 2024                        │
│                                                                  │
│  Crecimiento Ventas:  [12%  ] ←─ deslizador                    │
│  Margen Bruto:        [42%  ] ←─ deslizador                    │
│  Crecimiento Gastos:  [8%   ] ←─ deslizador                    │
│  WACC:                [10.5%] ←─ deslizador                    │
│                                                                  │
│                [▶ Generar Proyección]                           │
└──────────────────────────────────────────────────────────────────┘
```

### 8.2 Pestaña: Proyección

Tabla con los 5 años proyectados incluyendo Ventas, EBITDA, Utilidad Neta y Flujo de Caja.

### 8.3 Pestaña: Ratios Proyectados

Evolución esperada de ratios clave durante el horizonte de proyección.

### 8.4 Pestaña: Sensibilidad

Tablas de análisis de sensibilidad 5×5:

```
┌──────────────────────────────────────────────────────────────────┐
│  SENSIBILIDAD EBITDA AÑO 5 (S/ miles)                          │
│                                                                  │
│           │ Margen 32% │ Margen 37% │ Margen 42% │ 47% │ 52% │
│  ─────────┼────────────┼────────────┼────────────┼─────┼─────│
│  Crec. 4% │   1,250    │   1,480    │   1,710    │1,940│2,170│
│  Crec. 8% │   1,380    │   1,630    │   1,880    │2,130│2,380│
│  Crec.12% │   1,520    │   1,800    │  [2,080]   │2,360│2,640│  ← Base
│  Crec.16% │   1,680    │   1,990    │   2,300    │2,600│2,910│
│  Crec.20% │   1,850    │   2,190    │   2,530    │2,870│3,210│
│                                                                  │
│  [  ] Base    [  ] Optimista    [  ] Pesimista                  │
│  Celda dorada = escenario base · Verde = mejor · Rojo = peor   │
└──────────────────────────────────────────────────────────────────┘
```

### 8.5 Pestaña: Gráficos

Visualizaciones de la proyección:
- Ventas y EBITDA proyectados (gráfico de barras)
- Flujo de Caja proyectado (gráfico de área)

---

## 9. Modelos Financieros (14 Modelos)

La sección **"Modelos"** da acceso a los 14 modelos financieros profesionales.

### 9.1 Cómo usar un modelo

1. Ir a **"Modelos"** en el menú lateral
2. Seleccionar el modelo del desplegable superior
3. Ver la tarjeta informativa (descripción, inputs, outputs)
4. Revisar los resultados calculados con datos reales de EFC SAC
5. Ajustar parámetros según sea necesario

### 9.2 Guía de Modelos

#### 1. DCF — Discounted Cash Flow
**¿Qué hace?** Calcula el valor intrínseco de EFC usando flujos de caja descontados.
**Parámetros clave:** WACC, tasa de crecimiento perpetuo, horizonte
**Resultado:** Rango de valoración (Pesimista / Base / Optimista)

#### 2. COMPS — Comparable Companies
**¿Qué hace?** Valora EFC por múltiplos vs empresas comparables del sector.
**Métricas:** EV/EBITDA, P/E, P/Book vs mediana sectorial Perú

#### 3. LBO — Leveraged Buyout
**¿Qué hace?** Simula una adquisición apalancada con estructura deuda/equity.
**Resultado:** TIR del equity, múltiplo de inversión (MoM), umbral mínimo de precio

#### 4. MONTE CARLO — Simulación
**¿Qué hace?** Simula 10,000 escenarios con variables aleatorias.
**Resultado:** Distribución de probabilidad del EBITDA / Valor de la empresa

#### 5. BLACK-SCHOLES — Opciones
**¿Qué hace?** Calcula el valor de opciones financieras sobre activos de EFC.
**Resultado:** Prima de la opción, Delta, Gamma, Vega, Theta, Rho (Greeks)

#### 6. CAPM — Capital Asset Pricing Model
**¿Qué hace?** Calcula el costo de equity usando riesgo sistemático.
**Resultado:** Ke = Rf + β(Rm−Rf) + EMBI Perú. WACC implícito.

#### 7. GS PWM — Goldman Sachs Private Wealth
**¿Qué hace?** Diagnóstico integral de 9 pilares de riqueza privada.
**Resultado:** Health Score 0–100 + recomendaciones por pilar

#### 8. DUPONT — Análisis DuPont
**¿Qué hace?** Descompone el ROE en 5 drivers para identificar palancas.
**Fórmula:** ROE = Margen × Rotación Activos × Apalancamiento × Carga Impositiva × Cobertura Intereses

#### 9. EVA — Economic Value Added
**¿Qué hace?** Mide si EFC crea o destruye valor económico real.
**Fórmula:** EVA = (ROIC − WACC) × Capital Invertido
**Interpretación:** EVA > 0 = creación de valor; EVA < 0 = destrucción

#### 10. ALTMAN Z-SCORE — Riesgo de Quiebra
**¿Qué hace?** Predice la probabilidad de insolvencia.
**Zonas:**
- Z' > 2.9 = Zona Segura ✅
- 1.23 < Z' < 2.9 = Zona Gris ⚠️
- Z' < 1.23 = Zona de Distress 🔴

#### 11. BSC — Balanced Scorecard
**¿Qué hace?** Evalúa desempeño en 4 perspectivas: Financiera, Cliente, Procesos, Aprendizaje.
**Resultado:** Score por perspectiva + KPIs estratégicos con semáforo

#### 12. PRECEDENT — Transacciones Precedentes
**¿Qué hace?** Valora EFC usando múltiplos de M&A en el sector.
**Resultado:** Rango de valoración implícita en transacciones similares

#### 13. VAR — Value at Risk
**¿Qué hace?** Calcula la máxima pérdida esperada con 95% de confianza.
**Resultado:** VaR 95% y CVaR (pérdida esperada en el peor 5% de casos)

#### 14. MARKOWITZ — Teoría de Portafolio
**¿Qué hace?** Optimiza la asignación de activos para maximizar retorno/riesgo.
**Resultado:** Frontera eficiente + portafolio óptimo de mínima varianza

---

## 10. Agente de IA — Chat Financiero

El **Chat IA** permite conversar directamente con un **Senior Financial Analyst** powered by Claude AI, que tiene acceso completo a los datos de EFC SAC.

### 10.1 Interfaz del Chat

```
┌────────────────────────────────────────────────────────────────┐
│  ✦ Agente de Análisis Financiero        ● Activo    [Limpiar] │
│  Goldman Sachs PWM · 14 modelos · Powered by Claude AI        │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│  🤖 Buenos días. Soy tu Senior Financial Analyst...           │
│     [tabla de 14 modelos disponibles]                         │
│                                                                │
│                          [Usuario] ALTMAN Z-SCORE             │
│                                                                │
│  🤖 Ejecutando Altman Z-Score para EFC SAC...                 │
│     Z' = 0.717×0.17 + 0.847×0.13 + 3.107×0.21 +...          │
│     **Z' = 2.14 — ZONA GRIS**                                 │
│     ...                                                        │
│                                                                │
├────────────────────────────────────────────────────────────────┤
│  [___Escribe un modelo o pregunta financiera___]  [▶ Enviar]  │
│  Enter = enviar · Shift+Enter = nueva línea                   │
└────────────────────────────────────────────────────────────────┘
```

### 10.2 Comandos Disponibles

Puede escribir el nombre completo o el comando corto:

| Comando | Descripción |
|---|---|
| `ALTMAN` | Análisis Z-Score de riesgo de quiebra |
| `DUPONT` | Descomposición ROE |
| `EVA` | Economic Value Added |
| `GS PWM` | Diagnóstico integral 9 pilares |
| `DCF` | Valoración por flujos descontados |
| `COMPS` | Análisis de comparables |
| `LBO` | Leveraged Buyout |
| `MONTE CARLO` | Simulación estocástica |
| `BLACK-SCHOLES` | Valoración de opciones |
| `CAPM` | Costo de equity y WACC |
| `BSC` | Balanced Scorecard |
| `PRECEDENT` | Transacciones precedentes |
| `VAR` | Value at Risk |
| `MARKOWITZ` | Optimización de portafolio |
| `TODOS` | Ejecuta los 14 modelos en secuencia |
| `MENU` | Ver todos los modelos disponibles |
| `DASHBOARD` | Resumen de análisis realizados |

### 10.3 Ejemplos de Preguntas

Puede hacer preguntas en lenguaje natural:
- *"¿Cuál es el riesgo de quiebra de EFC?"*
- *"Compara el ROE de 2021 vs 2024"*
- *"¿Qué recomiendas para mejorar el flujo de caja?"*
- *"Calcula el valor de EFC con un WACC del 12%"*
- *"¿En qué zona está el Altman Z-Score?"*

### 10.4 Botones de Acceso Rápido

Al iniciar el chat (sin historial) aparecen 6 botones de acceso rápido a los modelos más usados.

### 10.5 Persistencia del Chat

El historial del chat se guarda automáticamente en su navegador. Al regresar a la página, encontrará la conversación donde la dejó. Para borrar el historial, haga clic en **"Limpiar"** en la esquina superior derecha.

---

## 11. Administración de Usuarios

> Esta sección es solo para usuarios con rol **Administrador**.

### 11.1 Acceder al Panel Admin

Ir a **"Admin"** en la parte inferior del menú lateral.

### 11.2 Gestión de Usuarios

```
┌────────────────────────────────────────────────────────────────┐
│  USUARIOS DEL SISTEMA                    [+ Invitar usuario]  │
│                                                                │
│  USUARIO               EMAIL                ROL      ESTADO   │
│  ──────────────────────────────────────────────────────────── │
│  María García          m.garcia@efc.com.pe  admin    ✅ activo │
│  Juan Pérez            j.perez@efc.com.pe   analyst  ✅ activo │
│  Ana Torres            a.torres@efc.com.pe  analyst  ⛔ bloq.  │
│                                                                │
│  [Editar]  [Bloquear/Activar]  [Eliminar]                     │
└────────────────────────────────────────────────────────────────┘
```

**Acciones disponibles:**
- **Cambiar rol:** analyst ↔ admin
- **Bloquear/Activar:** Suspender o reactivar el acceso de un usuario
- **Eliminar:** Eliminar permanentemente el registro del usuario

> **Importante:** No puede eliminar su propio usuario mientras esté activo.

---

## 12. Preguntas Frecuentes

**¿Por qué el PDF no se procesa correctamente?**
Asegúrese de que el PDF contenga texto seleccionable (no solo imágenes). Si es un PDF escaneado, el sistema usará OCR automáticamente, lo que puede tardar hasta 60 segundos.

**¿Qué hago si los datos extraídos del PDF tienen errores?**
Puede editar los valores en la vista previa antes de guardar, o usar la opción de "Entrada Manual" para ingresar los datos correctamente.

**¿El sistema tiene conexión con el ERP de EFC?**
No. La plataforma es independiente y los datos se ingresan vía PDF o manualmente. La integración con ERP es una mejora planificada para fases futuras.

**¿Con qué frecuencia debo actualizar los datos?**
Se recomienda actualizar los estados financieros trimestralmente o cuando se cierren los estados anuales auditados.

**¿Los datos están seguros?**
Sí. La plataforma usa HTTPS con cifrado TLS, autenticación Microsoft corporativa, y los datos se almacenan en un servidor privado. Solo usuarios autorizados de @efc.com.pe tienen acceso.

**¿Puedo usar la plataforma en el móvil?**
Sí, la interfaz es responsiva. Sin embargo, se recomienda una pantalla de al menos 768px de ancho para una experiencia óptima con las tablas financieras.

**¿Qué navegadores son compatibles?**
Chrome 90+, Firefox 88+, Edge 90+, Safari 14+. Se recomienda Chrome para la mejor experiencia.

**¿Puedo exportar los análisis?**
Sí. Desde el Diagnóstico GS PWM puede exportar un reporte ejecutivo completo en PDF haciendo clic en "📑 Exportar PDF".

**¿Qué significa el Health Score?**
Es una puntuación de 0 a 100 que resume la salud financiera global de EFC, calculada ponderando 6 dimensiones: Liquidez (15%), Solvencia (20%), Rentabilidad (20%), Flujo de Caja (20%), Eficiencia (10%) y Crecimiento (15%).

**¿Con qué datos trabaja la IA del chat?**
El agente tiene acceso completo a los estados financieros de EFC SAC ingresados en la plataforma (Balance General, Estado de Resultados, Flujo de Caja) para todos los años disponibles (2021–2024).

---

*Manual de Usuario EFC Financial Model v2.0 · Marzo 2026*
*Soporte técnico: Equipo de TI EFC SAC*
