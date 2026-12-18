# Agenten-Container von law.lock: agent-sdk serve mit bot/. Build-Kontext ist die Wurzel des Repos.
# Läuft im selben Pod wie der Web-Container und ist nur über 127.0.0.1:3000 erreichbar.
FROM docker.io/library/node:22-slim
WORKDIR /app
ENV NODE_ENV=production LAWLOCK_DATA=/app/data
COPY package.json package-lock.json tsconfig.json ./
# NODE_ENV=production lässt devDependencies weg. Was der Agent zur Laufzeit braucht (@grok/agent-sdk, zod),
# steht deshalb in dependencies. Fehlt agent-sdk, bricht der Build hier ab statt erst beim Start.
RUN npm ci --ignore-scripts && npm cache clean --force && test -x node_modules/.bin/agent-sdk
COPY bot bot
RUN mkdir -p data state && chown -R 1000:1000 data state
USER 1000
# CURSOR_API_KEY und AGENT_SDK_BEARER_TOKEN kommen aus der ConfigMap env.
CMD ["sh", "-c", "exec npx --no-install agent-sdk serve --dir . --mode single --host 127.0.0.1 --port 3000 --state-root /app/state --no-playground --no-docs ${AGENT_SDK_BEARER_TOKEN:+--bearer-token \"$AGENT_SDK_BEARER_TOKEN\"}"]
