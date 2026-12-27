# Stage 1: Build Vite + React + TypeScript
FROM node:22-alpine AS builder

WORKDIR /app

# Copy manifest dan install dependency
COPY package.json package-lock.json ./
RUN npm ci

# Copy source code
COPY . .

# Build-time env vars (disuntikkan dari hosting / Coolify / docker-compose)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

RUN npm run build

# Stage 2: Serve static SPA dengan Nginx Alpine yang super ringan
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
