FROM node:24-bookworm-slim
ENV PORT=3000 DATA_DIR=/app/data
WORKDIR /app
RUN mkdir -p /app/data && chown node:node /app/data
COPY package*.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY public/ public/
COPY src/ src/
COPY tests/ tests/
USER node
EXPOSE 3000
CMD ["node","src/server.js"]
