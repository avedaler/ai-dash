#!/bin/bash
set -e

echo "=== AI DASH Deployment Setup ==="

APP_DIR="/opt/aidash"

# --- System packages ---
echo "[1/7] Installing system packages..."
apt update
apt install -y python3 python3-venv python3-pip nginx certbot python3-certbot-nginx curl git

# --- Node.js 20 LTS ---
echo "[2/7] Installing Node.js 20..."
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt install -y nodejs
fi
echo "Node: $(node -v)  npm: $(npm -v)"

# --- Copy project files ---
echo "[3/7] Setting up application directory..."
mkdir -p "$APP_DIR"
# If running from the project repo:
if [ -d "./backend" ] && [ -d "./frontend" ]; then
    cp -r ./backend "$APP_DIR/"
    cp -r ./frontend "$APP_DIR/"
    cp ./deploy/.env.production "$APP_DIR/.env"
fi

# --- Backend setup ---
echo "[4/7] Setting up backend..."
cd "$APP_DIR/backend"
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

# Initialize database
python3 -c "
import asyncio
from app.database import init_db
asyncio.run(init_db())
print('Database initialized')
"

# Run seed if available
if [ -f "seed.py" ]; then
    python3 seed.py
    echo "Database seeded"
fi
deactivate

# --- Frontend setup ---
echo "[5/7] Building frontend..."
cd "$APP_DIR/frontend"
npm ci
npm run build

# --- Permissions ---
echo "[6/7] Setting permissions..."
chown -R www-data:www-data "$APP_DIR"

# --- Systemd services ---
echo "[7/7] Installing services..."
cp "$APP_DIR/../deploy/systemd/aidash-backend.service" /etc/systemd/system/ 2>/dev/null || \
    cp /opt/aidash/deploy/systemd/aidash-backend.service /etc/systemd/system/
cp "$APP_DIR/../deploy/systemd/aidash-frontend.service" /etc/systemd/system/ 2>/dev/null || \
    cp /opt/aidash/deploy/systemd/aidash-frontend.service /etc/systemd/system/

systemctl daemon-reload
systemctl enable aidash-backend aidash-frontend
systemctl start aidash-backend aidash-frontend

# --- Nginx ---
cp "$APP_DIR/../deploy/nginx/aidash.conf" /etc/nginx/sites-available/aidash 2>/dev/null || \
    cp /opt/aidash/deploy/nginx/aidash.conf /etc/nginx/sites-available/aidash
ln -sf /etc/nginx/sites-available/aidash /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# Test nginx config (will fail until SSL certs exist, that's OK)
nginx -t 2>/dev/null && systemctl reload nginx || echo "Nginx config ready — run SSL setup next"

echo ""
echo "=== Setup complete! ==="
echo ""
echo "Next steps:"
echo "  1. Edit /opt/aidash/.env — set a real JWT_SECRET"
echo "  2. Point DNS (GoDaddy) A record to this server's IP"
echo "  3. Run SSL setup:  certbot --nginx -d ideelo.ai -d www.ideelo.ai"
echo "  4. Reload nginx:   systemctl reload nginx"
echo "  5. Verify:         curl https://ideelo.ai/api/health"
