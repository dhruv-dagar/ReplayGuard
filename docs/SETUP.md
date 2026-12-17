# One-time setup

## 1. Tools on your computer
- Node.js **22.18 or newer** (Omega needs it): `node -v`
- Docker Desktop, running: `docker compose version`
- Git

## 2. Get the code
```bash
git clone https://github.com/dhruv-dagar/ReplayGuard.git
cd ReplayGuard
git checkout stage-0-foundation
npm install
npm run typecheck && npm test
npm run infra:up      # starts Postgres + Redis; check with: docker compose ps
```

## 3. Tirion
1. Install (installs both the desktop and terminal apps):
   - macOS / Linux: `curl -fsSL https://raw.githubusercontent.com/tirioncode/tirion/main/install.sh | sh`
   - Windows PowerShell: `$installer = (iwr -UseBasicParsing -ErrorAction Stop 'https://raw.githubusercontent.com/tirioncode/tirion/main/install.ps1').Content; & ([scriptblock]::Create([string] $installer))`
2. Connect a model provider: https://www.tirioncode.com/docs/providers/ (an existing subscription or API key, or a local model through Ollama).
3. Headless check (the repair worker in stage 4 depends on it). In the repo folder run the Tirion terminal command with:
   ```
   --prompt "Reply with the word OK" --prompt-permission-mode fail-on-ask --format result-json
   ```
   Send Claude the output and the exact command name you used.

## 4. SonarQube Cloud
1. Make the GitHub repo **public** (Settings → General → Danger Zone → Change visibility).
2. Go to https://sonarcloud.io → **Log in with GitHub**.
3. **+** → **Analyze new project** → import your GitHub account as an organization (Free plan) → pick **ReplayGuard** → **Set up**.
4. New code definition: **Previous version**.
5. Project → **Administration → Analysis Method** → turn **off Automatic Analysis** (we analyse from GitHub Actions so coverage is included).
6. On the same page choose **With GitHub Actions** and follow it to create the token. Then in GitHub: repo **Settings → Secrets and variables → Actions → New repository secret**, name `SONAR_TOKEN`, paste the token.
7. Project → **Information**: check the **Organization key** and **Project key**. If they differ from `sonar-project.properties` (`dhruv-dagar` and `dhruv-dagar_ReplayGuard`), tell Claude.

## 5. Hackathon admin
- Register every team member on WeMakeDevs.
- Star https://github.com/future-agi/omega (the Apple HomeView draw).
