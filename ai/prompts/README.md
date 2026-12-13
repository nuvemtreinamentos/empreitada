# BuildTrack AI Prompts

Versioned vision and reasoning prompt templates for multimodal vision-language models (Qwen3-VL / Ollama).

## Directory Structure

- `site_photo_analysis_v1.json`: Evaluates physical construction progress, YOLO object detections, trades present, safety compliance (NR-18), and structural quality.
- `procurement_negotiation_v1.json`: Drafts supplier quotation requests and price negotiation messages for WhatsApp and Email using SINAPI/CUB baseline targets.
- `schedule_recommendation_v1.json`: Forecasts milestone delay and computes optimal crew scaling adjustments.

## Schema Compliance

All prompts enforce strict JSON Schema outputs (`format: "json"` in Ollama / low temperature 0.1) for direct deserialization in .NET application services.
