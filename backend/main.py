from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from transformers import pipeline
from PIL import Image
import io
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()

# Enable CORS for frontend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For development; restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize the object detection pipeline
# We use DETR (DEtection TRansformer) model which is robust and effective
# This might take a moment to download on the first run
try:
    logger.info("Loading object detection model...")
    detector = pipeline("object-detection", model="facebook/detr-resnet-50")
    logger.info("Model loaded successfully.")
except Exception as e:
    logger.error(f"Failed to load model: {e}")
    detector = None

@app.get("/")
def read_root():
    return {"status": "ok", "message": "AI Object Detection API is running"}

@app.post("/detect")
async def detect_objects(file: UploadFile = File(...)):
    if detector is None:
        raise HTTPException(status_code=503, detail="Model is not initialized")

    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File provided is not an image")

    try:
        # Read image
        contents = await file.read()
        image = Image.open(io.BytesIO(contents))
        
        # Run detection
        # output format: [{'score': 0.99, 'label': 'cat', 'box': {'xmin': 23, 'ymin': 11, 'xmax': 200, 'ymax': 300}}]
        results = detector(image)
        
        # Log results for debugging
        logger.info(f"Detected {len(results)} objects in {file.filename}")
        
        return {"filename": file.filename, "detections": results}
        
    except Exception as e:
        logger.error(f"Error processing image: {e}")
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
