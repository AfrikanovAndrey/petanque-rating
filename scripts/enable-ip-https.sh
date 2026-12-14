#!/bin/sh
# Run as root on the production Ubuntu host with Docker Compose and snapd.
set -eu
ip=${1:?Usage: enable-ip-https.sh PUBLIC_IPV4 EMAIL}
email=${2:?Email required}
cd "$(dirname "$0")/.."
python3 -c 'import ipaddress,sys; assert ipaddress.IPv4Address(sys.argv[1]).is_global' "$ip"
install -d /var/www/certbot/.well-known/acme-challenge /etc/letsencrypt /etc/petanque/nginx
docker compose --profile production up -d --no-deps nginx
if [ ! -x /snap/bin/certbot ]; then
    snap install --classic certbot
fi
/snap/bin/certbot certonly --webroot -w /var/www/certbot --ip-address "$ip" \
    --preferred-profile shortlived --cert-name petanque-ip --email "$email" \
    --non-interactive --agree-tos --keep-until-expiring
cat > /etc/petanque/nginx/tls.tmp <<TLS
listen 443 ssl default_server;
ssl_certificate /etc/letsencrypt/live/petanque-ip/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/petanque-ip/privkey.pem;
TLS
mv /etc/petanque/nginx/tls.tmp /etc/petanque/nginx/tls.conf
cat > /etc/petanque/nginx/redirect.tmp <<REDIRECT
server {
    listen 80;
    server_name $ip;
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/certbot;
        try_files \$uri =404;
    }
    location / {
        return 301 https://$ip\$request_uri;
    }
}
REDIRECT
mv /etc/petanque/nginx/redirect.tmp /etc/petanque/nginx/redirect.server
hooks=/etc/letsencrypt/renewal-hooks/deploy
install -d "$hooks"
cat > "$hooks/reload-petanque-nginx" <<'HOOK'
#!/bin/sh
set -eu
[ "$RENEWED_LINEAGE" = /etc/letsencrypt/live/petanque-ip ] || exit 0
docker exec petanque-nginx nginx -t
docker exec petanque-nginx nginx -s reload
HOOK
chmod 755 "$hooks/reload-petanque-nginx"
RENEWED_LINEAGE=/etc/letsencrypt/live/petanque-ip "$hooks/reload-petanque-nginx"
systemctl enable --now snap.certbot.renew.timer
/snap/bin/certbot renew --cert-name petanque-ip --dry-run --run-deploy-hooks
