#!/bin/sh
set -eu

cd /opt/jomsubuh-backend
api_domain=$(grep '^API_DOMAIN=' .env | cut -d= -f2-)
v4=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4 | tr '\n' ' ')
v6=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6 | tr '\n' ' ')
ips="$v4 $v6"

cat > Caddyfile.new <<EOF
{
    servers {
        trusted_proxies static $ips
        client_ip_headers CF-Connecting-IP
    }
}

{\$API_DOMAIN} {
    encode gzip
    @cloudflare remote_ip $ips
    handle @cloudflare {
        reverse_proxy api:8000 {
            header_up X-Forwarded-For {client_ip}
            header_up -CF-Connecting-IP
            header_up -CF-Ray
        }
    }
    respond 403
}
EOF

docker run --rm \
  -e "API_DOMAIN=$api_domain" \
  -v "$PWD/Caddyfile.new:/etc/caddy/Caddyfile:ro" \
  caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile

mv Caddyfile.new Caddyfile
docker compose restart caddy
