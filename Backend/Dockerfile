FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5000

COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p /app/uploads

COPY --from=build /app/dist ./dist
COPY --from=build /app/scripts ./scripts

EXPOSE 5000

HEALTHCHECK --interval=10s --timeout=5s --retries=30 CMD node -e "require('http').get('http://127.0.0.1:5000/',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["sh", "-c", "node scripts/docker-init-db.js && node dist/server.js"]
