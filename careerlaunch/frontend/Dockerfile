# Multi-stage Production Dockerfile for CareerLaunch Frontend (Vite + Nginx)
# Stage 1: Type-check, test, and build static production bundle
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies strictly from lockfile
COPY package.json package-lock.json ./
RUN npm ci

# Copy frontend source
COPY . .

# Public client-side build configuration only (NEVER pass FLAGSMITH_API_TOKEN here)
ARG VITE_API_BASE_URL=/
ARG VITE_FLAGSMITH_ENVIRONMENT_ID=

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_FLAGSMITH_ENVIRONMENT_ID=${VITE_FLAGSMITH_ENVIRONMENT_ID} \
    VITE_FLAGSMITH_QA_MODE=false

# Verify TypeScript types, run Vitest suite, and compile Vite production bundle
RUN npm run lint \
    && npm run test \
    && npm run build

# Stage 2: Serve static assets via hardened Nginx Alpine
FROM nginx:1.27-alpine AS production

ENV BACKEND_ORIGIN=http://backend:8001 \
    NGINX_RESOLVER=127.0.0.11

# Remove default Nginx welcome config and install template (envsubst runs on container start)
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["wget", "-q", "--spider", "http://127.0.0.1/nginx-health"]
