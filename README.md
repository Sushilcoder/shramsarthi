# ShramSathi — Docker MVP

**Your Work. Your Wages. Your Voice.**

A mobile-first wage-recording MVP for informal workers. This starter includes:
- Next.js + TypeScript + Tailwind frontend
- FastAPI backend
- PostgreSQL database
- Docker Compose orchestration
- Work, payment and advance records
- Confirm-before-save interaction
- English browser speech recognition where supported
- A simple wage ledger and balance summary

## Requirements
- Docker Desktop (Windows/macOS) or Docker Engine + Compose
- A modern browser
- Microphone permission for voice input (speech recognition support varies by browser)

## Run on Windows (PowerShell)

1. Extract the ZIP.
2. Open PowerShell in the extracted `shram-sathi-docker` folder.
3. Copy the environment example:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Start the full app:

   ```powershell
   docker compose up --build
   ```

5. Open:
   - Website: http://localhost:3000
   - API docs: http://localhost:8000/docs
   - API health: http://localhost:8000/health

Stop containers:

```powershell
docker compose down
```

Stop and delete the local database volume (this permanently deletes saved database records):

```powershell
docker compose down -v
```

## How balances work

- **Earned** = sum of confirmed work records.
- **Payments** = sum of ordinary payment records.
- **Advances** = sum of separately recorded advances received.
- **Received total** = payments + advances.
- **Pending** = earned − payments − advances.

Advances are displayed separately but count as money received, so they are not double-counted. The MVP does not model repayments, deductions, employer verification, overtime rules, or multiple wage rates per worker.

## Voice examples

- "I worked 8 hours"
- "I received 500 rupees"
- "I received an advance of 2000 rupees"

The app asks for confirmation before creating a record. Browser speech recognition is an optional convenience, not a guaranteed speech service. Typed entry remains available.

## Important limitations

This is a local-development MVP, not a production-ready payroll or legal-evidence system:
- No authentication or multi-user isolation yet.
- No employer verification or dispute workflow.
- No cloud deployment, backups, encryption-at-rest configuration, or account recovery.
- Voice recognition depends on browser support and may send audio to the browser vendor's speech service.
- Do not enter sensitive identity or banking information.
- The seeded app starts with an empty ledger; add your own test records.

Before real users: implement authentication, authorization, encrypted transport, backup/restore, audit logs, consent/privacy notices, stronger multilingual ASR/TTS, rate and date validation, and security review.
