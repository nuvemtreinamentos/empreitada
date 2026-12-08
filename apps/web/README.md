# @buildtrack/web

BuildTrack Web Dashboard built with React, Vite, TypeScript, TanStack Query, and Tailwind CSS.

## Features

- **Milestone & Schedule Tracking**: Real-time project timeline and completion progress.
- **Site Photos & AI Vision Inspection**: View photos annotated with YOLO detection bounding boxes and Qwen3-VL analysis.
- **Procurement & Price Baselines**: Bill of Materials (BOM) management matched to SINAPI and CUB regional indices.
- **WhatsApp & Email Negotiation Approval**: One-click approvals for purchasing quotes.
- **i18n Ready**: Full Portuguese (pt-BR) and English support.

## Getting Started

```bash
# Run local dev server
pnpm dev

# Build for production
pnpm build
```

Supplier discovery uses OpenStreetMap (Nominatim and Overpass). The search
location is sent to these public services, and results depend on community
coverage. Distances are straight-line distances from the geocoded search point,
not travel distances. Run the API on port 5000 for the Vite proxy; unavailable
providers return an error rather than sample results. OpenStreetMap data is
attributed to [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

Contract signing and automated WhatsApp/email dispatch are unavailable until
real providers are configured and integrated.
