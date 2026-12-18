# Hello World

Die App wird unter http://lawlock.rismax.at/ gehostet.

## Deploy

Jeder Push auf `main` deployt die App in den Deploy-Bucket von `ari-ayvazyan/infra` (Server `multi-big`, 78.47.67.95).

- `web/`: die Seite und das Containerfile. Der Container startet `server.ts` als gebündelte Datei
  (Port 8080, Health-Check `/healthz`). Build-Kontext ist die Wurzel des Repos.
- `deploy/app.yaml`: der Pod der App `lawlock`
- `deploy/Caddyfile`: die Domain `lawlock.rismax.at`
- `.github/workflows/deploy.yml`: baut das Image und deployt. Die Schritte sind aus der Action in `infra`
  übernommen, weil dieses öffentliche Repo den gemeinsamen Workflow aus dem privaten `infra` nicht aufrufen darf.

### Einmalig einrichten

1. Settings → Environments → New environment `deploy-bucket`. Bei „Deployment branches and tags“
   „Selected branches and tags“ wählen und nur `main` erlauben.
2. In dieser Umgebung die drei Secrets `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS` und `DEPLOY_SSH_KEY` anlegen
   (nicht als Repository-Secrets). Die Werte zeigt `deploy-bucket/connect-repo.sh --print` im infra-Repo.
3. DNS: A-Record `lawlock.rismax.at` → `78.47.67.95`.

Anleitung zum Deploy-Bucket: `deploy-bucket/docs/add-a-project.md` in `infra`.
