from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class BoundingBox(BaseModel):
    xmin: float = Field(..., description="Normalized or pixel minimum X coordinate")
    ymin: float = Field(..., description="Normalized or pixel minimum Y coordinate")
    xmax: float = Field(..., description="Normalized or pixel maximum X coordinate")
    ymax: float = Field(..., description="Normalized or pixel maximum Y coordinate")

class DetectionItem(BaseModel):
    label: str = Field(..., description="Detected class label (e.g. rebar, hard_hat, formwork)")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence score")
    box: BoundingBox
    attributes: Optional[Dict[str, Any]] = None

class DetectionResponse(BaseModel):
    image_id: str
    total_detected: int
    inference_time_ms: int
    detections: List[DetectionItem]

class DetectUrlRequest(BaseModel):
    imageUrl: str
