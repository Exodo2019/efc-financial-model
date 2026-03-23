@echo off
title EFC Financial Model - Goldman Sachs PWM
echo ============================================
echo  EFC Financial Model - Goldman Sachs PWM
echo ============================================
echo.
echo REQUISITO: PostgreSQL debe estar corriendo.
echo.

echo [1/2] Iniciando Backend (Node.js)...
start "EFC Backend" cmd /k "cd /d %~dp0backend-node && npm start"
timeout /t 3 /nobreak >/dev/null

echo [2/2] Iniciando Frontend (React)...
start "EFC Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"
timeout /t 4 /nobreak >/dev/null

echo.
echo  Backend API:  http://localhost:8000
echo  Frontend App: http://localhost:5173
echo.
start http://localhost:5173
