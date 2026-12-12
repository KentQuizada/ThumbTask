# syntax=docker/dockerfile:1
# ------------------------------------------------------------
# ThumbTask - Dockerfile
# Builds a small, production-style image for the Node.js app.
# ------------------------------------------------------------

# 1. Base image: official Node.js 20 on Alpine Linux (small, ~50 MB)
FROM node:20-alpine

# 2. Default environment (can be overridden at runtime with -e or Compose)
ENV NODE_ENV=production \
    PORT=3000

# 3. Working directory inside the container
WORKDIR /app

# 4. Install dependencies first. Copying only package*.json lets Docker
#    cache this layer, so code changes don't trigger a full reinstall.
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 5. Copy the application source code
COPY src ./src

# 6. Run as the non-root "node" user that ships with the image (security)
USER node

# 7. Document the port the app listens on
EXPOSE 3000

# 8. Let Docker check that the app is really serving requests
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

# 9. Start the app (exec form, so SIGTERM from `docker stop` reaches Node)
CMD ["node", "src/server.js"]
