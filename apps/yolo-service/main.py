import io
import uuid
import requests
from fastapi import FastAPI, File, UploadFile, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from models import DetectionResponse, DetectUrlRequest
from detector import detector_instance
from config import settings

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="FastAPI microservice running Ultralytics YOLO for construction site element and PPE detection."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {
        "status": "healthy" if detector_instance.model is not None else "unavailable",
        "service": "yolo-service",
        "model": settings.model_name,
        "detector_loaded": detector_instance.model is not None
    }

@app.post("/detect", response_model=DetectionResponse)
async def detect(
    file: UploadFile = File(...),
    confidence: float = Query(default=0.40, ge=0.0, le=1.0)
):
    if detector_instance.model is None:
        raise HTTPException(status_code=503, detail="YOLO model is unavailable")
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {str(e)}")

    image_id = str(uuid.uuid4())
    detections, inference_time_ms = detector_instance.detect_image(image, conf_threshold=confidence)

    return DetectionResponse(
        image_id=image_id,
        total_detected=len(detections),
        inference_time_ms=inference_time_ms,
        detections=detections
    )

@app.post("/detect-url", response_model=DetectionResponse)
async def detect_url(
    request: DetectUrlRequest,
    confidence: float = Query(default=0.40, ge=0.0, le=1.0)
):
    if detector_instance.model is None:
        raise HTTPException(status_code=503, detail="YOLO model is unavailable")
    try:
        resp = requests.get(request.imageUrl, timeout=10)
        resp.raise_for_status()
        image = Image.open(io.BytesIO(resp.content)).convert("RGB")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to fetch image from URL: {str(e)}")

    image_id = str(uuid.uuid4())
    detections, inference_time_ms = detector_instance.detect_image(image, conf_threshold=confidence)

    return DetectionResponse(
        image_id=image_id,
        total_detected=len(detections),
        inference_time_ms=inference_time_ms,
        detections=detections
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=settings.host, port=settings.port, reload=True)
