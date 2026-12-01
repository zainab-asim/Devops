# Stage 1: Build static assets
FROM node:20.20.2-alpine3.23 AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . ./
RUN npm run build

# Stage 2: Unprivileged Nginx Server
FROM nginxinc/nginx-unprivileged:1.31.7-alpine3.24-slim AS runner

WORKDIR /usr/share/nginx/html

# Apply Alpine OS security patches (requires root briefly, then drop back to nginx)
USER root
RUN apk upgrade --no-cache

# Copy custom nginx configuration
COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled static assets from builder stage
COPY --from=builder --chown=nginx:nginx /app/dist ./

# Drop back to unprivileged non-root user 'nginx' (UID 101)
USER nginx

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
