@echo off
echo Iniciando PostgreSQL...
docker-compose up -d postgres
timeout /t 4 /nobreak >nul

echo Iniciando Backend...
cd backend
if not exist venv (
    python -m venv venv
)
call venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
