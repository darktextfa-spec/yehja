# Yehja storefront — static SPA served by nginx on Chabokan Docker cloud host.
# Build context must contain: dist/ (output of `npm run build`) and deploy/nginx.conf.
FROM nginx:1.27-alpine
COPY dist/ /usr/share/nginx/html/
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
CMD ["nginx", "-g", "daemon off;"]
