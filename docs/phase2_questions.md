# BuildTrack - Phase 2 Product Owner Open Questions & Decisions

This document outlines key technical, business, and domain decisions requiring confirmation from the Product Owner before commencing Phase 2 (Procurement Automation, Automated Dispatch, Real-Time Field Crew Tracking, and Advanced Multimodal Vision).

---

## 1. Master Baseline Price Lists (SINAPI & CUB)

### 1.1 Ingestion & Update Frequency
- **Question**: Should the system automatically ingest monthly SINAPI releases (published as XLSX/CSV by Caixa Econômica Federal) via an automated ETL job, or will updates be uploaded manually by administrators?
- **Options**:
  - *Option A*: Automated scheduled scraping/download worker that parses Caixa's monthly ZIP files upon publication (around the 10th of every month) and updates the database.
  - *Option B*: Admin dashboard upload with validation preview before committing new monthly tables.
- **Recommendation**: Option B for initial launch to prevent breaking schema changes from upstream government spreadsheets, followed by automated ingestion in later phases.

### 1.2 Tax Regime (Desonerado vs. Não Desonerado)
- **Question**: Contractors in Brazil operate either under the payroll-tax exemption law (*desoneração da folha de pagamento*) or standard taxation (*não desonerado*), which changes the labor cost components. Should projects define their tax regime at setup, with all baseline price items dynamically switching their hourly rates accordingly?
- **Recommendation**: Add a `tax_regime` enum (`desonerado` | `nao_desonerado`) to the `projects` table so the calculation engine picks the matching labor coefficient.

### 1.3 Regionalization & Custom Price Adjustments
- **Question**: How should regional price variations between major capitals and rural municipalities be handled when local prices diverge from the state capital's SINAPI/CUB baseline?
- **Recommendation**: Support a project-level markup multiplier (e.g., `regional_price_factor = 1.08` for inland logistics) applied to baseline items unless overridden by specific supplier quotes.

---

## 2. AI Vision & Physical Progress Measurement (YOLO + Qwen3-VL)

### 2.1 Progress Confirmation Thresholds & Human-in-the-Loop
- **Question**: At what confidence threshold should the system automatically update a milestone's progress percentage versus requiring explicit civil engineer confirmation?
- **Proposed Policy**:
  - **Confidence $\ge 0.90$ & Progress delta $< 15\%$**: Automatically update progress with a subtle notification banner.
  - **Confidence $< 0.90$ or Progress delta $\ge 15\%$**: Stage the analysis as "Awaiting Review" with side-by-side photo comparison for one-tap engineer confirmation.
  - **Safety/Defect Alerts (NR-18 violation or structural defect)**: Immediately notify site supervisors via push notification and mark the item for physical inspection.

### 2.2 Multi-Photo Walkthrough vs. Single Shot
- **Question**: On complex sites, a single milestone (e.g., "Estrutura & Alvenaria") consists of multiple rooms, elevations, and structural elements. How should multi-photo site walkthroughs be consolidated into a single progress delta?
- **Options**:
  - *Option A*: Independent photo evaluation where the user tags the specific element (e.g., "Pilar P102", "Parede Sala Norte").
  - *Option B*: Batch inspection session where the user uploads 5–10 photos and the Vision LLM performs a holistic cross-image evaluation against the floor plan.
- **Recommendation**: Implement Option A in Phase 1 (photo linked to milestone), expanding to Batch Inspection Sessions (Option B) in Phase 2.

---

## 3. Procurement & WhatsApp Negotiation Automation

### 3.1 WhatsApp Business Cloud API Compliance & Template Restrictions
- **Question**: Meta strictly enforces pre-approved Message Templates for outbound messages sent outside a 24-hour customer service window. What degree of message customization should be allowed?
- **Proposed Architecture**:
  - Outbound quote requests must use a Meta-approved **Utility Template** with variable parameters (e.g., `{{supplier_name}}`, `{{project_name}}`, `{{items_summary}}`, `{{delivery_date}}`).
  - Freeform negotiation text can only be sent once the supplier replies via WhatsApp (opening the 24-hour conversational window).

### 3.2 Automated Inbound Quote Parsing
- **Question**: When a supplier replies to an email or WhatsApp quote request with pricing (often in text or PDF), should BuildTrack use an LLM parser to extract quoted prices into `supplier_quotes` automatically?
- **Recommendation**: Yes, implement a webhook listener that sends incoming message text to the LLM to extract unit price and delivery days, staging it for one-click user acceptance.

### 3.3 Authorization Limits for Message Dispatch
- **Question**: Should any project member be able to trigger quote negotiation messages, or should this be restricted by user role (e.g., only `owner` or `admin`)?
- **Recommendation**: Require `admin` or `owner` role for final approval of purchase orders; allow `member` role to generate drafts.

---

## 4. Crew Dispatch & Real-Time Field Productivity

### 4.1 Attendance and Work Logging
- **Question**: How should crew attendance be recorded on site?
  1. Foreman daily roll-call in the mobile app.
  2. Individual worker GPS geofenced check-in.
  3. Simple daily head-count (e.g., 3 masons, 2 helpers present today).
- **Recommendation**: Support option 3 for owner-builders (simplest, low friction) and option 1 for licensed contractors and engineers.

### 4.2 Dynamic Productivity Calibration
- **Question**: When a contractor's actual productivity consistently outpaces or lags behind the SINAPI benchmark (e.g., their crew builds 1.5 m² of masonry/hour instead of the standard 0.87 m²/hour), should the system adapt future schedule forecasts?
- **Recommendation**: Implement an empirical learning factor that calibrates the contractor's velocity over time.

---

## 5. Offline Mobile Architecture (Remote Job Sites)

### 5.1 Offline Storage & Sync Protocol
- **Question**: Construction sites frequently have spotty cellular connectivity. How long should the mobile app retain offline queue data?
- **Recommendation**:
  - Use SQLite on mobile (via Expo SQLite / WatermelonDB) for offline-first caching of project milestones, BOMs, and crew rosters.
  - Store captured photos in local device storage, compress to 1080p WebP/JPEG, and upload via a background queue with retry exponential backoff when connectivity resumes.
