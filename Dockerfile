FROM node:22-alpine AS base

WORKDIR /app

# Install dependencies without audit/fund noise
COPY package.json ./
RUN npm install --no-audit --no-fund

# Copy source and build production frontend
COPY . .
RUN npm run build && chown -R node:node /app

ENV NODE_ENV=production
EXPOSE 3000

# Run as non-root user for container hardening
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/admin-auth/status || exit 1

CMD ["./node_modules/.bin/tsx", "server.ts"]
