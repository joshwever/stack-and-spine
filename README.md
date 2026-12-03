# Stack & Spine

A multi-user mixed-media catalog (**Books, E-Books, Blu-Rays, and DVDs**) built with **Java 25 + Spring Boot 3.5 + Thymeleaf/HTMX** and designed as a hands-on journey from on-prem application architecture to **Google Cloud Platform (GCP)**.

---

## Architecture Overview

| Layer | Technology / GCP Service | Purpose |
| :--- | :--- | :--- |
| **Application** | Java 25 (OpenJDK 25), Spring Boot 3.5.7, Gradle 9.2.1 (Groovy DSL) | Server-rendered UI (Thymeleaf + Tailwind + HTMX) and JSON API (`/api/items`, `/api/lookup`). |
| **Authentication** | **Google Cloud Identity Platform** + `firebase-admin` | Self-service **Email/Password** and **Google Sign-In** on `/login` backed by 5-day `HttpOnly; Secure; SameSite=Lax` session cookies verified keyless via ADC (`roles/firebaseauth.admin`). |
| **Database** | **Cloud Firestore** (Native Mode, `nam5` Free Tier) | Multi-tenant serverless NoSQL document store isolating each user's catalog in `users/{userKey}/media_items` (with a 60s per-user read-through cache) and daily AI scan counters in `users/{userKey}/usage/ai_scans_{YYYY-MM-DD}`. |
| **Container Build** | **Google Jib** (`./gradlew jib`) + **Artifact Registry** | Daemonless, layered OCI image builds on `eclipse-temurin:25-jre` pushed directly to `us-central1-docker.pkg.dev`. |
| **Compute** | **Cloud Run** (`us-central1`) | Serverless container hosting with automatic HTTPS, scale-to-zero, and cost-guardrail max-instance caps (`max-instances=3` web UI, `max-instances=2` internal enricher). |
| **Media Assets** | **Cloud Storage (GCS)** (`us-central1`) | Private bucket (`uniform_bucket_level_access` + `public_access_prevention`) with per-user prefixes (`covers/<encodedUser>/...`, `inbox/<encodedUser>/...`), served via 15-minute **keyless V4 Signed URLs** (`iamcredentials.googleapis.com`). |
| **Secrets** | **Secret Manager** | Stores `tmdb-api-key` and injects it into Cloud Run via `--set-secrets` with secret-scoped IAM. |
| **Event-Driven AI** | **Eventarc** + **Pub/Sub** + **Vertex AI (`gemini-3-flash-preview`)** | Asynchronous **AI Photo Scan** pipeline: uploading a cover/spine photo to GCS `inbox/<encodedUser>/` triggers the internal-only Cloud Run worker (`stack-and-spine-enricher`), which calls Gemini Vision, EXIF-normalizes & auto-crops the cover, and saves the item into that user's Firestore catalog. |
| **IaC & CI/CD** | **Terraform** (`infra/`) + **Cloud Build** (`cloudbuild.yaml`) | Declarative GCP infrastructure (with `import` blocks) and serverless test/build/deploy pipeline using a dedicated least-privilege builder Service Account. |

---

## Key Features

- **Multi-User Isolation & Self-Service Sign-Up**:
  - Dedicated `/login` page with **Sign In**, **Create Account**, **Forgot Password**, and **Continue with Google**.
  - Strict Firestore subcollection isolation (`users/{userKey}/media_items`) and per-user GCS prefixes ensure users only ever view or mutate their own library.
- **Live Search, Filtering & Pagination**:
  - Instant HTMX search by title, author/director, ISBN/UPC, or genre, clickable header media-type filter pills (`BOOK`, `EBOOK`, `BLU_RAY`, `DVD`), 48-item/page pagination, and inline HTMX card editing.
- **Rich Media Cards**:
  - **Books & E-Books**: OpenLibrary ISBN/title auto-fill, cover archiving to GCS, and full descriptions with scrollable hover popovers.
  - **Blu-Rays & DVDs**: TMDB metadata lookup (backed by Secret Manager) and direct YouTube **Watch Trailer** links.
- **AI Photo Scan + Daily Cost Quota**:
  - Separate **AI Scan** (mobile camera) and **Photos** (gallery) upload buttons trigger Eventarc → `stack-and-spine-enricher` → Vertex AI Gemini Vision with EXIF-aware auto-cropping.
  - Atomic Firestore daily quota caps regular users at **15 AI scans/day** (`STACKANDSPINE_AI_SCAN_DAILY_LIMIT=15`) while configured admin accounts (`STACKANDSPINE_ADMIN_USERS`) have unlimited scans.

---

## Local Development

### Prerequisites
- **Java 25** (`openjdk-25-jdk`)
- **Google Cloud CLI (`gcloud`)** authenticated with both CLI and Application Default Credentials:
  ```bash
  gcloud auth login
  gcloud auth application-default login --no-launch-browser
  ```

### Running Locally
- **Against live GCP Firestore** (default `dual` auth mode falls back to `STACKANDSPINE_DEFAULT_LOCAL_USER` on localhost):
  ```bash
  ./gradlew bootRun
  ```
- **Offline / In-Memory mode** (no GCP network calls):
  ```bash
  STACKANDSPINE_STORAGE=memory ./gradlew bootRun
  ```
- **Run Tests**:
  ```bash
  ./gradlew test
  ```

Open `http://localhost:8080` (or `http://localhost:8080/login`) in your browser.

---

## Deployment & CI/CD

### Manual Container Push & Deploy (via Jib)
```bash
./gradlew test jib
gcloud run deploy stack-and-spine \
  --image="us-central1-docker.pkg.dev/project-f2e57f3d-860e-486f-a44/stack-and-spine/stack-and-spine:latest" \
  --region=us-central1 \
  --max-instances=3 \
  --project=project-f2e57f3d-860e-486f-a44
```

### Serverless Cloud Build Pipeline (`cloudbuild.yaml`)
```bash
gcloud builds submit . \
  --config=cloudbuild.yaml \
  --region=us-central1 \
  --service-account="projects/project-f2e57f3d-860e-486f-a44/serviceAccounts/stack-and-spine-builder@project-f2e57f3d-860e-486f-a44.iam.gserviceaccount.com" \
  --project=project-f2e57f3d-860e-486f-a44
```

### Infrastructure as Code (`infra/`)
All GCP resources are declared in [`infra/main.tf`](infra/main.tf) with declarative import blocks in [`infra/imports.tf`](infra/imports.tf):
```bash
cd infra
terraform init
terraform plan
```

---

## Project Structure

```text
├── build.gradle                         # Java 25, Spring Boot 3.5.7, GCP BOM, Firebase Admin, Jib
├── cloudbuild.yaml                      # Serverless Cloud Build test + Jib + Cloud Run deploy
├── infra/                               # Terraform IaC (APIs, Firestore, GCS, Secret Manager, IAM, Cloud Run, Eventarc)
│   ├── versions.tf
│   ├── variables.tf
│   ├── main.tf
│   ├── imports.tf
│   └── outputs.tf
├── scripts/                             # One-off migration & OpenLibrary description backfill scripts
└── src/main/
    ├── java/com/stackandspine/
    │   ├── config/                      # FirestoreConfig (ADC)
    │   ├── model/                       # MediaItem, MediaType
    │   ├── repository/                  # MediaRepository, InMemory, Firestore (multi-user), LibraryThingSeedLoader
    │   ├── service/                     # UserIdentityResolver, SessionAuthService, AiScanQuotaService, CoverStorageService, MetadataLookupService, VertexAiEnrichmentService
    │   └── web/                         # SessionAuthFilter, AuthController, CatalogController, EventarcController
    └── resources/
        ├── application.yml
        ├── librarythingBookList.json    # Initial 139-book dataset (used in local memory mode / tests)
        ├── static/js/catalog.js
        └── templates/                   # Thymeleaf index, login, and fragments
```
