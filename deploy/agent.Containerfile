# Agenten-Container von law.lock: agent-sdk serve mit bot/. Build-Kontext ist die Wurzel des Repos.
# Läuft im selben Pod wie der Web-Container und ist nur über 127.0.0.1:3000 erreichbar.
FROM docker.io/library/node:22-slim
WORKDIR /app
ENV NODE_ENV=production LAWLOCK_DATA=/app/data
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --ignore-scripts && npm cache clean --force
COPY bot bot
RUN mkdir -p data state && chown -R 1000:1000 data state
USER 1000
# CURSOR_API_KEY und AGENT_SDK_BEARER_TOKEN kommen aus der ConfigMap env.
CMD ["sh", "-c", "exec npx agent-sdk serve --dir . --mode single --host 127.0.0.1 --port 3000 --state-root /app/state --no-playground --no-docs ${AGENT_SDK_BEARER_TOKEN:+--bearer-token \"$AGENT_SDK_BEARER_TOKEN\"}"]
