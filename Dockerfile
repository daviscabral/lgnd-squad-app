FROM node:20-alpine

# Required by Expo CLI + native toolchain
RUN apk add --no-cache git python3 make g++ bash

# Install Expo CLI globally (includes @expo/ngrok for tunnel mode)
RUN npm install -g expo-cli@latest @expo/ngrok@^4.1.0

WORKDIR /app

# Install dependencies separately to leverage layer cache
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps

# Source is mounted as a volume at runtime — do not COPY here
# to keep hot-reload working without rebuilds.

# Metro Bundler ports
EXPOSE 8081
# Expo DevTools / Go
EXPOSE 19000
EXPOSE 19001

# Default: start with tunnel so physical devices can connect
# regardless of host network topology.
# Override with: docker compose run app npm run start (LAN mode)
CMD ["npx", "expo", "start", "--tunnel", "--non-interactive"]
