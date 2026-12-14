#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
domain=rating.petanque.ru
dir=/etc/petanque/nginx
cert=/etc/letsencrypt/live/$domain
/snap/bin/certbot certonly --webroot -w /var/www/certbot -d "$domain" \
    --cert-name "$domain" --keep-until-expiring --non-interactive

hook=/etc/letsencrypt/renewal-hooks/deploy/reload-rating-domain
cat > "$hook.tmp" <<'HOOK'
#!/bin/sh
set -eu
[ "$RENEWED_LINEAGE" = /etc/letsencrypt/live/rating.petanque.ru ] || exit 0
docker exec petanque-nginx nginx -t
docker exec petanque-nginx nginx -s reload
HOOK
chmod 755 "$hook.tmp"
mv "$hook.tmp" "$hook"

# Reuse the production application's locations and proxy settings.
{
    cat <<NGINX
server {
    listen 80;
    server_name $domain;
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/certbot;
        try_files \$uri =404;
    }
    location / { return 301 https://$domain\$request_uri; }
}
server {
    listen 443 ssl;
    server_name $domain;
    ssl_certificate $cert/fullchain.pem;
    ssl_certificate_key $cert/privkey.pem;
NGINX
    sed -n '/^    # Security headers/,$p' nginx/default.conf
} > "$dir/domain.tmp"
mv "$dir/domain.tmp" "$dir/rating.server"
docker exec petanque-nginx nginx -t
docker exec petanque-nginx nginx -s reload
/snap/bin/certbot renew --cert-name "$domain" --dry-run --no-random-sleep-on-renew --run-deploy-hooks
