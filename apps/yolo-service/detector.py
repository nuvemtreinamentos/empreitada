import time
import logging
from typing import List, Tuple
from PIL import Image
import io
from models import DetectionItem, BoundingBox
from config import settings

logger = logging.getLogger(__name__)

# Construction elements and PPE classes mapped to YOLO standard classes or custom weights
CONSTRUCTION_CLASSES = {
    0: "person",
    # Custom trained construction weights typically add:
    # 80: "hard_hat", 81: "safety_vest", 82: "rebar", 83: "formwork", 84: "brickwork", 85: "scaffolding"
}

class ConstructionYoloDetector:
    def __init__(self, model_name: str = settings.model_name):
        self.model_name = model_name
        self.model = None
        self._load_model()

    def _load_model(self):
        try:
            from ultralytics import YOLO
            logger.info(f"Loading Ultralytics YOLO model: {self.model_name}")
            self.model = YOLO(self.model_name)
            logger.info("YOLO model loaded successfully.")
        except Exception as e:
            logger.error("Could not load local Ultralytics YOLO model: %s", e)
            self.model = None

    def detect_image(self, image: Image.Image, conf_threshold: float = settings.confidence_threshold) -> Tuple[List[DetectionItem], int]:
        start_time = time.time()
        detections: List[DetectionItem] = []

        if self.model is not None:
            try:
                results = self.model.predict(source=image, conf=conf_threshold, verbose=False)
                for r in results:
                    boxes = r.boxes
                    for box in boxes:
                        cls_id = int(box.cls[0])
                        confidence = float(box.conf[0])
                        xyxy = box.xyxy[0].tolist()

                        class_name = r.names.get(cls_id, f"class_{cls_id}")
                        detections.append(DetectionItem(
                            label=class_name,
                            confidence=round(confidence, 3),
                            box=BoundingBox(
                                xmin=round(xyxy[0], 1),
                                ymin=round(xyxy[1], 1),
                                xmax=round(xyxy[2], 1),
                                ymax=round(xyxy[3], 1)
                            )
                        ))
            except Exception:
                logger.exception("Error during YOLO model inference")
                raise
        else:
            raise RuntimeError("YOLO model is unavailable")

        elapsed_ms = int((time.time() - start_time) * 1000)
        return detections, elapsed_ms

detector_instance = ConstructionYoloDetector()
