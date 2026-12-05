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
# Database bootstrapping is useful for Docker Compose, but a hosted container
# must start the HTTP server when the database is provided separately.
ENV RUN_DB_INIT=false

COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p /app/uploads

COPY --from=build /app/dist ./dist
COPY --from=build /app/scripts ./scripts

EXPOSE 5000

HEALTHCHECK --interval=10s --timeout=5s --retries=30 CMD node -e "const port=Number(process.env.PORT||5000); require('http').get('http://127.0.0.1:'+port,r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["sh", "-c", "if [ \"${RUN_DB_INIT:-false}\" = \"true\" ]; then node scripts/docker-init-db.js; fi; exec node dist/server.js"]
