# Configuración de PostgreSQL para EFC Financial Model

## Opción 1: Docker (Recomendado - más rápido)
```bash
docker run -d \
  --name efc_postgres \
  -p 5432:5432 \
  -e POSTGRES_DB=efc_financial \
  -e POSTGRES_USER=efc_user \
  -e POSTGRES_PASSWORD=efc_secure_2024 \
  postgres:15-alpine
```

## Opción 2: Instalar PostgreSQL local en Windows
1. Descargar: https://www.postgresql.org/download/windows/
2. Instalar con contraseña: `efc_secure_2024`
3. Crear la base de datos:
```sql
CREATE USER efc_user WITH PASSWORD 'efc_secure_2024';
CREATE DATABASE efc_financial OWNER efc_user;
GRANT ALL PRIVILEGES ON DATABASE efc_financial TO efc_user;
```

## Opción 3: Supabase (Gratuito en la nube)
1. Ir a https://supabase.com y crear cuenta
2. Crear nuevo proyecto
3. Ir a Settings > Database > Connection String
4. Copiar la URL y actualizarla en `backend-node/.env`

## Archivo .env del backend
Crea `backend-node/.env` con:
```
DATABASE_URL=postgresql://efc_user:efc_secure_2024@localhost:5432/efc_financial
PORT=8000
```
