# Guía de Despliegue y Operaciones
## EFC Financial Model — Infraestructura y Mantenimiento

**Versión:** 2.0
**Fecha:** Marzo 2026
**Audiencia:** Equipo de TI / DevOps EFC SAC

---

## Tabla de Contenidos

1. [Requisitos del Servidor](#1-requisitos-del-servidor)
2. [Configuración Inicial del Servidor](#2-configuración-inicial-del-servidor)
3. [Variables de Entorno](#3-variables-de-entorno)
4. [Despliegue en Producción](#4-despliegue-en-producción)
5. [Gestión de Certificados SSL](#5-gestión-de-certificados-ssl)
6. [Monitoreo y Logs](#6-monitoreo-y-logs)
7. [Base de Datos — Respaldos y Mantenimiento](#7-base-de-datos--respaldos-y-mantenimiento)
8. [Actualización del Sistema](#8-actualización-del-sistema)
9. [Resolución de Problemas](#9-resolución-de-problemas)
10. [Procedimientos de Emergencia](#10-procedimientos-de-emergencia)
11. [Configuración de Azure AD](#11-configuración-de-azure-ad)
12. [Checklist de Entrega Final](#12-checklist-de-entrega-final)

---

## 1. Requisitos del Servidor

### Hardware Mínimo (Producción)
| Recurso | Mínimo | Recomendado |
|---|---|---|
| CPU | 2 vCPU | 4 vCPU |
| RAM | 4 GB | 8 GB |
| Disco | 40 GB SSD | 80 GB SSD |
| Red | 100 Mbps | 1 Gbps |

### Software Requerido
| Software | Versión | Instalación |
|---|---|---|
| Ubuntu Server | 22.04 LTS | Base OS |
| Docker | 24.0+ | `apt install docker.io` |
| Docker Compose | 2.20+ | `apt install docker-compose-plugin` |
| Git | 2.x | `apt install git` |

### Servidor Actual de Producción
```
IP:      158.220.115.192
Usuario: fdiaz
Dominio: eeff.efc.com.pe
Path:    ~/efc-financial-model/
```

---

## 2. Configuración Inicial del Servidor

### 2.1 Acceso SSH
```bash
ssh fdiaz@158.220.115.192
# o con clave SSH:
ssh -i ~/.ssh/efc_key fdiaz@158.220.115.192
```

### 2.2 Instalar Docker (primera vez)
```bash
# Actualizar paquetes
sudo apt update && sudo apt upgrade -y

# Instalar Docker
sudo apt install -y docker.io docker-compose-plugin

# Agregar usuario al grupo docker (sin sudo)
sudo usermod -aG docker $USER
newgrp docker

# Verificar instalación
docker --version
docker compose version
```

### 2.3 Clonar el Repositorio (primera vez)
```bash
cd ~
git clone <repositorio> efc-financial-model
cd efc-financial-model
```

### 2.4 Configurar DNS
En el panel DNS de su dominio, agregar:
```
Tipo: A
Nombre: eeff
Valor: 158.220.115.192
TTL: 300
```

---

## 3. Variables de Entorno

### 3.1 Crear archivo .env del Backend

```bash
cd ~/efc-financial-model/backend-node
cp .env.example .env
nano .env
```

### 3.2 Contenido del archivo .env

```bash
# ═══════════════════════════════════════════════════
#  EFC Financial Model — Variables de Entorno
#  SECRETO: No compartir ni subir a git
# ═══════════════════════════════════════════════════

# Base de datos PostgreSQL
DATABASE_URL=postgresql://efc_user:EFCsecure2024!@postgres:5432/efc_financial

# Servidor
PORT=8001
NODE_ENV=production
APP_URL=https://eeff.efc.com.pe

# Claude AI (Anthropic)
ANTHROPIC_API_KEY=sk-ant-api03-XXXXXXXXXXXXXXXXXXXXXXXX

# Microsoft Azure AD
MICROSOFT_CLIENT_ID=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX
MICROSOFT_CLIENT_SECRET=XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
MICROSOFT_TENANT_ID=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX

# JWT
SESSION_SECRET=cambiar-por-cadena-aleatoria-de-64-caracteres
```

### 3.3 Generar SESSION_SECRET seguro
```bash
# Generar string aleatorio de 64 caracteres
openssl rand -hex 32
# Copiar el resultado como valor de SESSION_SECRET
```

### 3.4 Proteger el archivo .env
```bash
chmod 600 ~/efc-financial-model/backend-node/.env
```

---

## 4. Despliegue en Producción

### 4.1 Primer Despliegue Completo

```bash
cd ~/efc-financial-model

# Build de todas las imágenes
docker compose -f docker-compose.prod.yml build

# Levantar todos los servicios
docker compose -f docker-compose.prod.yml up -d

# Verificar que todos los contenedores estén running
docker compose -f docker-compose.prod.yml ps

# Verificar health check
curl https://eeff.efc.com.pe/health
```

Salida esperada de `docker ps`:
```
NAME            STATUS          PORTS
efc_frontend    Up 2 minutes    0.0.0.0:80->80/tcp
efc_backend     Up 2 minutes    0.0.0.0:8001->8001/tcp
efc_postgres    Up 2 minutes    (internal)
traefik         Up 2 minutes    0.0.0.0:80->80/tcp, 0.0.0.0:443->443/tcp
```

### 4.2 Actualizar Solo el Frontend (cambios UI)

```bash
cd ~/efc-financial-model

# Rebuild solo frontend (más rápido)
docker compose -f docker-compose.prod.yml build frontend
docker compose -f docker-compose.prod.yml up -d frontend

# Verificar en producción
curl -I https://eeff.efc.com.pe
```

### 4.3 Actualizar Solo el Backend

```bash
cd ~/efc-financial-model

docker compose -f docker-compose.prod.yml build backend
docker compose -f docker-compose.prod.yml up -d backend

# Verificar logs post-deploy
docker compose -f docker-compose.prod.yml logs --tail=50 backend
```

### 4.4 Script de Despliegue Automatizado

```bash
# Usando el script incluido
./deploy.sh

# El script:
# 1. rsync archivos al servidor (excluyendo node_modules, .git, .env)
# 2. Ejecuta docker compose build + up
# 3. Verifica health check
# 4. Muestra logs de inicio
```

---

## 5. Gestión de Certificados SSL

### 5.1 Configuración Automática con Traefik

Los certificados Let's Encrypt se gestionan **automáticamente** por Traefik.

El archivo `docker-compose.prod.yml` incluye:
```yaml
traefik:
  command:
    - "--certificatesresolvers.letsencrypt.acme.tlschallenge=true"
    - "--certificatesresolvers.letsencrypt.acme.email=admin@efc.com.pe"
    - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
```

### 5.2 Verificar Certificado SSL
```bash
# Verificar fecha de expiración
echo | openssl s_client -connect eeff.efc.com.pe:443 2>/dev/null \
  | openssl x509 -noout -dates

# Output esperado:
# notBefore=Jan 15 00:00:00 2026 GMT
# notAfter=Apr 15 23:59:59 2026 GMT
```

### 5.3 Renovación Manual (si necesario)
```bash
# Traefik renueva automáticamente 30 días antes de expirar
# Para forzar renovación manualmente:
docker compose -f docker-compose.prod.yml restart traefik
```

---

## 6. Monitoreo y Logs

### 6.1 Comandos de Monitoreo

```bash
# Estado de todos los contenedores
docker compose -f docker-compose.prod.yml ps

# Logs en tiempo real (todos los servicios)
docker compose -f docker-compose.prod.yml logs -f

# Logs solo del backend
docker compose -f docker-compose.prod.yml logs -f backend

# Últimas 100 líneas del frontend
docker compose -f docker-compose.prod.yml logs --tail=100 frontend

# Uso de recursos (CPU, RAM, I/O)
docker stats

# Espacio en disco
df -h
docker system df
```

### 6.2 Health Check Endpoints

| Endpoint | Descripción | Respuesta esperada |
|---|---|---|
| `GET /health` | Backend health | `{"status":"ok","db":"connected"}` |
| `GET /api/ocr/status` | Claude AI status | `{"available":true}` |

```bash
# Monitoreo desde cron (cada 5 min)
*/5 * * * * curl -sf https://eeff.efc.com.pe/health || \
  echo "ALERTA: EFC backend caído" | mail -s "EFC DOWN" admin@efc.com.pe
```

### 6.3 Logs de Errores Relevantes

Buscar errores en logs:
```bash
# Errores del backend en las últimas 24h
docker compose -f docker-compose.prod.yml logs backend \
  --since 24h | grep -i "error\|warn\|fatal"

# Solicitudes fallidas (4xx, 5xx) en Nginx
docker compose -f docker-compose.prod.yml logs frontend \
  --since 24h | grep '" [45]'
```

---

## 7. Base de Datos — Respaldos y Mantenimiento

### 7.1 Backup Manual de PostgreSQL

```bash
# Crear backup con timestamp
FECHA=$(date +%Y%m%d_%H%M%S)
docker compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U efc_user efc_financial > backup_${FECHA}.sql

# Comprimir el backup
gzip backup_${FECHA}.sql

# Verificar backup
ls -lh backup_*.sql.gz
```

### 7.2 Backup Automático (Cron)

```bash
# Agregar a crontab: backup diario a las 2am
crontab -e

# Agregar línea:
0 2 * * * cd ~/efc-financial-model && \
  docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U efc_user efc_financial | gzip > \
  ~/backups/efc_$(date +\%Y\%m\%d).sql.gz && \
  find ~/backups -name "*.sql.gz" -mtime +30 -delete
```

### 7.3 Restaurar Backup

```bash
# Restaurar desde backup
gunzip < backup_20260315_020000.sql.gz | \
  docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U efc_user efc_financial
```

### 7.4 Consultas de Mantenimiento

```bash
# Acceder a PostgreSQL
docker compose -f docker-compose.prod.yml exec postgres \
  psql -U efc_user efc_financial

# Dentro de psql:
\dt                          -- Listar tablas
SELECT COUNT(*) FROM users;  -- Contar usuarios
SELECT * FROM companies;     -- Ver empresas
\q                           -- Salir
```

---

## 8. Actualización del Sistema

### 8.1 Proceso de Actualización Estándar

```bash
# 1. Conectarse al servidor
ssh fdiaz@158.220.115.192

# 2. Ir al directorio del proyecto
cd ~/efc-financial-model

# 3. Hacer backup antes de actualizar
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U efc_user efc_financial > backup_pre_update.sql

# 4. Obtener cambios (si usa git)
git pull origin main

# 5. Rebuild y redeploy
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d

# 6. Verificar funcionamiento
curl https://eeff.efc.com.pe/health
docker compose -f docker-compose.prod.yml ps
```

### 8.2 Rollback de Emergencia

```bash
# Si la actualización falla:

# 1. Ver imágenes disponibles
docker images | grep efc

# 2. Volver a versión anterior (si se etiquetó)
docker compose -f docker-compose.prod.yml stop backend
docker tag efc-financial-model-backend:backup efc-financial-model-backend:latest
docker compose -f docker-compose.prod.yml up -d backend

# 3. Restaurar base de datos si necesario
cat backup_pre_update.sql | \
  docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U efc_user efc_financial
```

---

## 9. Resolución de Problemas

### 9.1 El sitio no carga (502 Bad Gateway)

```bash
# Verificar que los contenedores estén corriendo
docker compose -f docker-compose.prod.yml ps

# Si backend está caído, reiniciarlo
docker compose -f docker-compose.prod.yml restart backend

# Ver error en logs
docker compose -f docker-compose.prod.yml logs --tail=50 backend
```

**Causas comunes:**
- `.env` no configurado correctamente
- `DATABASE_URL` incorrecta → PostgreSQL no conecta
- Puerto 8001 ocupado por otro proceso

### 9.2 El login con Microsoft no funciona

**Verificar:**
1. `MICROSOFT_CLIENT_ID`, `CLIENT_SECRET`, `TENANT_ID` en `.env` son correctos
2. La URL `https://eeff.efc.com.pe` está en los "Redirect URIs" de Azure AD
3. El certificado SSL es válido (`curl -I https://eeff.efc.com.pe`)

```bash
# Verificar configuración de Azure en backend
docker compose -f docker-compose.prod.yml logs backend \
  | grep -i "microsoft\|azure\|oauth\|auth"
```

### 9.3 El OCR con Claude no funciona

```bash
# Verificar API key
curl https://eeff.efc.com.pe/api/ocr/status
# Debe retornar: {"available": true}

# Si retorna false, verificar ANTHROPIC_API_KEY en .env
docker compose -f docker-compose.prod.yml exec backend \
  node -e "console.log(process.env.ANTHROPIC_API_KEY?.substring(0,10))"
```

### 9.4 Base de datos llena o lenta

```bash
# Ver tamaño de tablas
docker compose -f docker-compose.prod.yml exec postgres \
  psql -U efc_user efc_financial -c \
  "SELECT tablename, pg_size_pretty(pg_total_relation_size(tablename::regclass))
   FROM pg_tables WHERE schemaname='public' ORDER BY 2 DESC;"

# Limpiar archivos temporales de Docker
docker system prune -f
```

### 9.5 El chat de IA responde muy lento

El chat usa la API de Anthropic con streaming. Si es lento:
1. Verificar conectividad del servidor a `api.anthropic.com`
2. El tiempo de respuesta típico es 5–15 segundos por mensaje
3. Si supera 30 segundos, puede haber rate limiting en la API key

```bash
# Test de conectividad a Anthropic
docker compose -f docker-compose.prod.yml exec backend \
  curl -s https://api.anthropic.com/v1/models -H "x-api-key: $ANTHROPIC_API_KEY" \
  | head -c 100
```

---

## 10. Procedimientos de Emergencia

### 10.1 Caída Total del Servicio

```bash
# 1. Verificar que el servidor esté encendido
ping 158.220.115.192

# 2. Conectarse por SSH
ssh fdiaz@158.220.115.192

# 3. Ver estado de Docker
systemctl status docker

# 4. Reiniciar Docker si necesario
sudo systemctl restart docker

# 5. Levantar todos los servicios
cd ~/efc-financial-model
docker compose -f docker-compose.prod.yml up -d

# 6. Verificar health check
sleep 10 && curl https://eeff.efc.com.pe/health
```

### 10.2 Pérdida de Datos

```bash
# 1. Verificar si el volumen de PostgreSQL existe
docker volume ls | grep pgdata

# 2. Si el volumen existe, los datos están preservados
# Solo reiniciar el contenedor
docker compose -f docker-compose.prod.yml up -d postgres

# 3. Si el volumen fue eliminado, restaurar desde backup
cat ~/backups/efc_YYYYMMDD.sql.gz | gunzip | \
  docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U efc_user efc_financial
```

### 10.3 Comprometer Credenciales

Si se filtra el `.env` o las API keys:

```bash
# 1. Revocar API key de Anthropic en console.anthropic.com
# 2. Revocar client secret en Azure AD portal
# 3. Generar nuevo SESSION_SECRET
openssl rand -hex 32

# 4. Actualizar .env con nuevas credenciales
nano ~/efc-financial-model/backend-node/.env

# 5. Reiniciar backend para aplicar cambios
docker compose -f docker-compose.prod.yml restart backend
```

---

## 11. Configuración de Azure AD

### 11.1 Crear App Registration en Azure Portal

1. Ir a [portal.azure.com](https://portal.azure.com)
2. **Azure Active Directory** → **App registrations** → **New registration**
3. Configurar:
   - Name: `EFC Financial Model`
   - Supported account types: `Accounts in this organizational directory only`
   - Redirect URI: `https://eeff.efc.com.pe` (SPA)

### 11.2 Configurar Redirect URIs

En **Authentication** → **Redirect URIs**, agregar:
```
https://eeff.efc.com.pe
https://eeff.efc.com.pe/
http://localhost:5173 (solo para desarrollo)
```

### 11.3 Obtener Credenciales

- **Client ID:** Azure AD → App registrations → Overview → Application (client) ID
- **Tenant ID:** Azure AD → App registrations → Overview → Directory (tenant) ID
- **Client Secret:** Azure AD → App registrations → Certificates & secrets → New client secret

### 11.4 Configurar Permisos de API

En **API permissions**, agregar:
- `Microsoft Graph` → `User.Read` (delegated)
- `Microsoft Graph` → `profile` (delegated)
- `Microsoft Graph` → `email` (delegated)

Hacer clic en **"Grant admin consent"**.

### 11.5 Actualizar msalConfig.js (Frontend)

```javascript
// frontend/src/msalConfig.js
export const msalConfig = {
  auth: {
    clientId: "XXXX-XXXX-XXXX",    // Application (client) ID
    authority: "https://login.microsoftonline.com/XXXX-XXXX",  // Tenant ID
    redirectUri: "https://eeff.efc.com.pe",
  }
}
```

---

## 12. Checklist de Entrega Final

### ✅ Infraestructura
- [ ] Servidor VPS provisionado (Ubuntu 22.04 LTS)
- [ ] Docker y Docker Compose instalados
- [ ] DNS configurado: eeff.efc.com.pe → 158.220.115.192
- [ ] Certificado SSL activo (Let's Encrypt via Traefik)
- [ ] Puerto 80 y 443 abiertos en firewall

### ✅ Configuración
- [ ] Archivo `.env` creado con todas las variables
- [ ] `ANTHROPIC_API_KEY` válida y con créditos
- [ ] Azure AD configurado con App Registration
- [ ] `MICROSOFT_CLIENT_ID/SECRET/TENANT_ID` correctos
- [ ] `SESSION_SECRET` generado con 64 caracteres aleatorios
- [ ] `DATABASE_URL` apunta a PostgreSQL del contenedor

### ✅ Despliegue
- [ ] `docker compose up -d` exitoso (todos los contenedores running)
- [ ] Health check responde: `{"status":"ok"}`
- [ ] Login con Microsoft funciona con cuenta @efc.com.pe
- [ ] Upload de PDF funciona
- [ ] Generación de reporte GS PWM funciona
- [ ] Chat con IA responde correctamente
- [ ] Exportación PDF funciona

### ✅ Datos
- [ ] Estados financieros 2021–2024 cargados para EFC SAC
- [ ] Reporte diagnóstico generado y verificado
- [ ] Proyecciones 5 años funcionando

### ✅ Seguridad
- [ ] `.env` con permisos 600 (solo propietario)
- [ ] PostgreSQL no accesible desde internet (red interna Docker)
- [ ] HTTPS habilitado (HTTP redirige a HTTPS)
- [ ] Solo @efc.com.pe pueden autenticarse

### ✅ Operaciones
- [ ] Cron de backup diario configurado
- [ ] Primer backup manual creado y verificado
- [ ] Equipo de TI documentado en procedimientos de emergencia
- [ ] Contraseña SSH del servidor documentada de forma segura

### ✅ Entrega al Usuario
- [ ] Manual de usuario entregado a analistas
- [ ] Documento de arquitectura entregado a TI
- [ ] Credenciales de administrador entregadas de forma segura
- [ ] Capacitación al equipo realizada

---

## Contactos de Soporte

| Servicio | URL / Contacto |
|---|---|
| Anthropic (Claude AI) | console.anthropic.com |
| Microsoft Azure AD | portal.azure.com |
| Servidor VPS | fdiaz@158.220.115.192 |
| Repositorio Código | (interno EFC) |
| Documentación Traefik | doc.traefik.io |

---

*Guía de Despliegue EFC Financial Model v2.0 · Marzo 2026*
*Equipo de Desarrollo EFC SAC*
