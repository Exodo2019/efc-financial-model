#!/bin/bash
set -e

SERVER="fdiaz@158.220.115.192"
DEPLOY_DIR="/home/fdiaz/efc-financial-model"
SSH_KEY="/tmp/efc_deploy_key"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  EFC Financial Model — Deploy to Production"
echo "  eeff.efc.com.pe → 158.220.115.192"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo ""
echo "[1/5] Preparando archivos para envío..."

# Exclude unnecessary files
rsync -avz --progress \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude 'frontend/node_modules' \
  --exclude 'backend-node/node_modules' \
  --exclude 'backend-node/uploads/*' \
  --exclude 'backend-node/efc_financial.db' \
  --exclude 'backend/venv' \
  --exclude '*.pyc' \
  --exclude '__pycache__' \
  -e "ssh -i $SSH_KEY -o StrictHostKeyChecking=no" \
  /c/Users/fdiaz/efc-financial-model/ \
  $SERVER:$DEPLOY_DIR/

echo ""
echo "[2/5] Configurando servidor..."
ssh -i $SSH_KEY -o StrictHostKeyChecking=no $SERVER bash << 'REMOTE'
cd /home/fdiaz/efc-financial-model

# Ensure deploy dirs exist
mkdir -p nginx/conf.d nginx/ssl backend-node/uploads

# Use HTTP-only config initially (before SSL)
cp nginx/conf.d/eeff-http.conf /tmp/eeff-active.conf
rm -f nginx/conf.d/eeff.conf  # Remove HTTPS config until cert is ready
cp /tmp/eeff-active.conf nginx/conf.d/eeff.conf

# Create .env for backend (preserves existing secrets if already set)
if [ ! -f backend-node/.env ]; then
cat > backend-node/.env << 'ENV'
DATABASE_URL=postgresql://efc_user:EFCsecure2024!@postgres:5432/efc_financial
PORT=8001
ANTHROPIC_API_KEY=
SESSION_SECRET=efc-change-this-to-random-secret
MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
MICROSOFT_TENANT_ID=
ENV
echo "Created new backend-node/.env — edit it to add API keys"
else
  echo "backend-node/.env already exists — keeping existing secrets"
fi

echo "Server config done"
REMOTE

echo ""
echo "[3/5] Construyendo y levantando contenedores..."
ssh -i $SSH_KEY -o StrictHostKeyChecking=no $SERVER bash << 'REMOTE'
cd /home/fdiaz/efc-financial-model

# Stop any existing containers
docker compose -f docker-compose.prod.yml down 2>/dev/null || true

# Build and start
docker compose -f docker-compose.prod.yml up -d --build

echo "Waiting for services to start..."
sleep 10

# Show status
docker compose -f docker-compose.prod.yml ps
REMOTE

echo ""
echo "[4/5] Verificando servicios..."
ssh -i $SSH_KEY -o StrictHostKeyChecking=no $SERVER bash << 'REMOTE'
sleep 5
# Test backend health
BACKEND_HEALTH=$(docker exec efc_backend curl -s http://localhost:8001/health 2>/dev/null || echo "not ready")
echo "Backend: $BACKEND_HEALTH"

# Test via nginx
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost/ 2>/dev/null)
echo "Nginx HTTP: $HTTP_STATUS"

docker compose -f /home/fdiaz/efc-financial-model/docker-compose.prod.yml ps
REMOTE

echo ""
echo "[5/5] Configurando SSL con Let's Encrypt..."
ssh -i $SSH_KEY -o StrictHostKeyChecking=no $SERVER bash << 'REMOTE'
# Check if domain resolves to this server
SERVER_IP=$(curl -s ifconfig.me 2>/dev/null)
DOMAIN_IP=$(dig +short eeff.efc.com.pe 2>/dev/null | head -1)
echo "Server IP: $SERVER_IP"
echo "Domain DNS: $DOMAIN_IP"

if [ "$SERVER_IP" = "$DOMAIN_IP" ]; then
    echo "DNS OK — Solicitando certificado SSL..."
    docker run --rm \
      -v /home/fdiaz/efc-financial-model/certbot_data:/var/www/certbot \
      -v /home/fdiaz/efc-financial-model/letsencrypt:/etc/letsencrypt \
      certbot/certbot certonly --webroot \
      -w /var/www/certbot \
      -d eeff.efc.com.pe \
      --email admin@efc.com.pe \
      --agree-tos --no-eff-email \
      2>&1 | tail -20
else
    echo ""
    echo "⚠️  DNS aún no apunta a este servidor."
    echo "   Configura el DNS: eeff.efc.com.pe → $SERVER_IP"
    echo "   La app ya funciona en http://$SERVER_IP"
fi
REMOTE

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ DEPLOY COMPLETADO"
echo ""
echo "  App:    http://158.220.115.192"
echo "  Domain: http://eeff.efc.com.pe (si DNS apunta)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
