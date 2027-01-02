# InterviewForge

An Angular flashcard app backed by a FastAPI API and SQL Server. The JSON question banks are the source of truth for interview questions and answers.

The backend is split by responsibility: `models/` defines database entities, `endpoints.py` handles HTTP routes and schemas, `services/` holds application operations, and `repositories/` contains SQLAlchemy queries and persistence.

The Angular frontend is organized by feature under `frontend/src/app/features/`. Each feature owns its UI, data access, and models. `backend-startup/` handles the health check and loading screen; `practice/` contains the interview practice UI and API access; `admin/` provides the `/admin` page for authenticated question creation and card deletion. Shared configuration lives under `frontend/src/app/shared/`, and `app.component` composes the features.

Creating, editing, and deleting questions through the API require the backend admin key. Set `ADMIN_API_KEY` in `backend/.env` for local development and in the backend deployment environment for hosted use. Generate a key with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Enter it at `/admin`. It stays in browser memory until you lock access or reload. Use HTTPS when hosted. If the backend key is unset, admin writes are disabled.

## Run locally

From the repository root, you can start both servers with the helper script:

```bash
./run.sh
```

It creates the Python virtual environment and installs dependencies on first run, installs frontend packages when needed, then serves the app at <http://localhost:4200>. Press Ctrl+C to stop both servers. You can also start each server manually:

Start the API:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Start the Angular app in another terminal:

```bash
cd frontend
npm install
npm start
```

Open <http://localhost:4200>. The Angular dev server proxies `/api` requests to FastAPI at port 8000. API docs are at <http://localhost:8000/docs>.

To populate the database, follow [Seed questions locally](#seed-questions-locally).

## Database

The backend requires `ConnectionStrings__DefaultConnection`, an ADO.NET style SQL Server connection string. It fails during startup if the variable is missing or does not include `Server`, `Initial Catalog`, `User ID`, and `Password`. The backend uses SQL password authentication with encryption enabled.

For local development, copy `backend/.env.example` to `backend/.env` and set the same connection string. `backend/.env` is ignored by Git. In hosted environments, set `ConnectionStrings__DefaultConnection` as a secret environment variable. The API initializes the database schema on startup.

## Seed questions locally

From the repository root, after setting up the backend virtual environment and `backend/.env`, run:

```bash
source backend/.venv/bin/activate
python -m backend.app.seed --check
python -m backend.app.seed --replace
```

`--check` validates the files without connecting to SQL Server. **`--replace` deletes every existing question in the database selected by `ConnectionStrings__DefaultConnection` and loads the JSON banks in one transaction.** A failed import rolls back the replacement. Changes made through `/admin` are stored in SQL Server and will be replaced on the next import. Make lasting changes in the JSON files.

The console shows validation progress by file, the SQL Server connection step, and the number of questions inserted as each batch finishes. Inserts become final when the transaction commits.

Maintain one file per track in `backend/app/data/` using `python_questions.json`, `dotnet_questions.json`, and `angular_questions.json`. Each file contains an array of cards. Use `[]` for a track with no questions.

```json
[
  {
    "topic": "FastMCP & AI Integration",
    "question": "What is the Model Context Protocol (MCP)?",
    "answer": "MCP standardizes how AI applications connect to tools, resources, and prompts."
  }
]
```

Every card needs a nonempty topic, question, and answer. Question text must be unique within its topic and track.

## API

- `GET /api/technologies` — track choices and availability
- `GET /api/sections?technology=Python` — topic filters
- `GET /api/questions?technology=Python&section=...` — flashcards
- `POST /api/questions` — add a question and answer (requires `X-Admin-Key`)
- `PUT /api/questions/{id}` — edit a question (requires `X-Admin-Key`)
- `POST /api/admin/verify` — validate the admin key
- `DELETE /api/questions/{id}` — remove a question (requires `X-Admin-Key`)

## GitHub deployment

`.github/workflows/azure-static-web-apps-brave-sand-02d0b4103.yml` deploys on pushes to `main` and can also be started manually. It builds the backend image and pushes it to GitHub Container Registry, then updates the existing Azure Container App in the `projects` resource group. It builds Angular and publishes the files to the existing Azure Static Web App. Static Web Apps hosts static files rather than a frontend container. Angular's output is `dist/interviewforge/browser`.

The frontend deployment uses the Static Web App deployment token stored as a GitHub Actions secret. The backend deployment uses GitHub Actions OpenID Connect to sign in to Azure.

Set these repository **variables** under GitHub Settings → Secrets and variables → Actions → Variables:

- `BACKEND_API_URL`: the backend's HTTPS origin, without `/api` (for example, `https://interview-forge-backend.grayisland-b17ef594.polandcentral.azurecontainerapps.io`).

Set these repository **secrets** under Actions → Secrets:

- `AZURE_STATIC_WEB_APPS_API_TOKEN_BRAVE_SAND_02D0B4103`: the deployment token from the Static Web App's **Manage deployment token** page.
- `INTERVIEWFORGEBACKEND_ADMIN_SECRET`: the private admin key configured as `ADMIN_API_KEY` in `backend/.env`; the workflow stores it as an Azure Container Apps secret and maps it to the backend environment.
- `INTERVIEWFORGEBACKEND_AZURE_CLIENT_ID`, `INTERVIEWFORGEBACKEND_AZURE_TENANT_ID`, and `INTERVIEWFORGEBACKEND_AZURE_SUBSCRIPTION_ID`: the client, tenant, and subscription IDs for an Azure identity configured for GitHub Actions OpenID Connect. Configure a federated credential for this repository's `main` branch and grant the identity permission to update the backend Container App, such as Contributor scoped to that app.

The Container App must be able to pull `ghcr.io/<github-owner>/interviewforge-backend`. Make the package public or configure the app's GHCR registry credentials before deployment. Configure the app's ingress target port as `8000`, and set its database environment variables as described above. Set `CORS_ORIGINS` on the backend to the Static Web App's HTTPS origin (no trailing slash); use a comma-separated list to allow additional origins.

The Azure portal may have created a separate Static Web Apps workflow when the frontend resource was created. Remove or disable that workflow if it deploys the same resource, to avoid duplicate deployments. GitHub must have Actions enabled for the repository.
