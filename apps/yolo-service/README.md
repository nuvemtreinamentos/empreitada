# BuildTrack YOLO Detection Service

Fast Python FastAPI microservice utilizing Ultralytics YOLO for object detection on construction site photographs.

## Capabilities

- **Construction Elements Detection**: Rebar (`rebar`), wooden formwork (`formwork`), brickwork/masonry (`brickwork`), cured/fresh concrete (`concrete`), scaffolding (`scaffolding`).
- **Safety / PPE Compliance (NR-18)**: Hard hats (`hard_hat`), high-visibility vests (`safety_vest`), safety boots (`safety_boots`), fall arrest harness (`safety_harness`).
- **RESTful Endpoints**:
  - `POST /detect`: Upload multipart image file for instant bounding-box inference.
  - `POST /detect-url`: Pass an image URL (e.g. Supabase Storage public/signed URL).
  - `GET /health`: Model status and readiness probe.

## Running Locally

```bash
cd apps/yolo-service
python -m venv venv
source venv/bin/activate # or venv\Scripts\activate on Windows
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Docker Deployment

```bash
docker build -t buildtrack-yolo .
docker run -p 8000:8000 buildtrack-yolo
```
