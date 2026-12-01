FROM node:22-slim AS builder
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm install --include=dev --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY package*.json .npmrc ./
RUN npm install --omit=dev --legacy-peer-deps
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
EXPOSE 3000
CMD ["npm", "start"]
