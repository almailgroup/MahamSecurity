# Maham Security backend: one container with the Node server, Chromium (PDF reports) and ffmpeg
# (videos). Hosts such as Render, Railway, Fly.io or AWS build it from this file.
# See backend/DEPLOY.md. Settings come from the host's environment, never from the image.
# The base image is the official Node image, pulled from Google's public mirror of Docker Hub,
# which doesn't refuse builds on shared build machines for pulling too often. To use another
# copy of the same image, set the NODE_IMAGE build argument.
ARG NODE_IMAGE=mirror.gcr.io/library/node:22-bookworm-slim

# --- Stage 1: install packages (build tools only here, in case a native package has no prebuilt binary)
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
# Chromium comes from Debian in the next stage, so Puppeteer doesn't download its own.
ENV PUPPETEER_SKIP_DOWNLOAD=true
RUN npm ci --omit=dev --no-audit --no-fund

# --- Stage 2: what runs
FROM ${NODE_IMAGE}
WORKDIR /app

# Chromium for PDF reports and payslips, ffmpeg for video uploads, fonts for Arabic, Hindi,
# Tamil and Urdu text when Google Fonts can't be reached, tini to pass stop signals to Node.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        chromium ffmpeg tini ca-certificates fonts-noto-core fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    FFMPEG_PATH=/usr/bin/ffmpeg \
    FFPROBE_PATH=/usr/bin/ffprobe

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json ./
COPY src ./src

# uploads/ and logs/ are scratch space only: files are moved to S3, and logs go to the console.
RUN mkdir -p uploads logs && chown -R node:node uploads logs
USER node

EXPOSE 8000
ENTRYPOINT ["/usr/bin/tini", "--"]
# Runs the TypeScript directly, like `npm run start:prod`, so the report and email templates
# under src/ are found where the code expects them.
CMD ["node", "--import", "tsx", "src/server.ts"]
