# BuildTrack (Empreitada)

> Construction project control app for civil engineers, builders, and owner-builders.

BuildTrack guides users through construction projects from site setup to final handover. It tracks milestones, measures physical progress using site photos (YOLO + Vision LLM), calculates materials needed and procurement timing, matches materials with regional supplier price indices (SINAPI / CUB), coordinates negotiation messages via WhatsApp and Email, and manages dynamic crew dispatching.

---

## System Architecture

```text
buildtrack/
├── apps/
│   ├── api/            # .NET 8 ASP.NET Core Clean Architecture Web API
│   ├── web/            # React 18 + Vite + TanStack Query + Tailwind CSS
│   ├── mobile/         # React Native + Expo (TypeScript)
│   └── yolo-service/   # Python 3.10+ FastAPI microservice (Ultralytics YOLO)
├── packages/
│   ├── shared-types/   # Shared TypeScript domain models & DTOs
│   └── api-client/     # Isomorphic fetch API client for Web & Mobile
├── supabase/
│   ├── migrations/     # PostgreSQL DDL, Multi-tenant RLS, Triggers, Indexes
│   └── seed.sql        # Realistic Brazilian residential construction seed data
├── ai/
│   └── prompts/        # Versioned vision & reasoning prompts (Qwen3-VL / Ollama)
└── docs/               # System architecture & Phase 2 product requirements
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | C# .NET 8, ASP.NET Core, EF Core 8, Npgsql, Clean Architecture |
| **Database & Auth** | Supabase (PostgreSQL 15+, Supabase Auth JWT, Supabase Storage, RLS) |
| **Web Frontend** | React, Vite, TypeScript, TanStack Query, Tailwind CSS, Lucide React |
| **Mobile Frontend** | React Native, Expo SDK, TypeScript |
| **Object Detection** | Python FastAPI, Ultralytics YOLOv8/v11 |
| **Vision-Language LLM**| Qwen3-VL via local Ollama (`qwen3-vl`) |
| **Price Baselines** | SINAPI (Caixa Econômica Federal) & CUB (Sinduscon) reference catalog |
| **Messaging** | Email (SMTP / Transactional) & WhatsApp Business Cloud API |

---

## Getting Started

### Prerequisites

- Node.js >= 20.0.0 and pnpm >= 9.0
- .NET 8 SDK or newer (`dotnet --version`)
- Python 3.10+ with pip
- Docker (optional, for local Supabase and Ollama)
- Ollama with model `qwen3-vl` (`ollama pull qwen3-vl`)

### Monorepo Setup

```bash
# Install workspace dependencies
pnpm install

# Build all packages and applications
pnpm build
```

### Running Applications

- **Backend API**: `cd apps/api && dotnet run --project src/BuildTrack.Api`
- **YOLO Microservice**: `cd apps/yolo-service && uvicorn main:app --reload --port 8000`
- **Web App**: `pnpm --filter @buildtrack/web dev`
- **Mobile App**: `pnpm --filter @buildtrack/mobile start`

---

## Monorepo Packages

- [`apps/api`](./apps/api/README.md) - ASP.NET Core Clean Architecture Web API
- [`apps/web`](./apps/web/README.md) - React web application
- [`apps/mobile`](./apps/mobile/README.md) - Expo mobile application
- [`apps/yolo-service`](./apps/yolo-service/README.md) - FastAPI YOLO object detection service
- [`packages/shared-types`](./packages/shared-types/README.md) - Shared TypeScript interfaces & enums
- [`packages/api-client`](./packages/api-client/README.md) - Typed HTTP API client for Web & Mobile
