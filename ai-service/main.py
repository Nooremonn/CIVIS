import io         #python input output module
from pathlib import Path     #clean way to make file path
from fastapi import FastAPI, File, UploadFile #FastAPI to build web api, uploadfile to recive photo upload form frontend backend
from fastapi.responses import JSONResponse #send custom HTTP error messages
from PIL import Image, ImageOps  #pillow:to open the uploaded photo, fix phone camera rotation, and convert colors to standard RGB.
from ultralytics import YOLO #load and run our trained YOLOv8 model.

app = FastAPI(title="CIVIS AI Service")   # Creates the FastAPI web application
#finds our best.pt file and loads neural network in memory once
model = YOLO(str(Path(__file__).parent / "models" / "best.pt")) 


API_TYPE = { #it acts as a filter and categorize AI labels into the ones backend expects
    "pothole": "pothole",
    "crack": "crack",
    "manhole_open": "manhole_hazard",
    "manhole_loose": "manhole_hazard",
    "manhole_hazard": "manhole_hazard",      
    "streetlight_broken": "streetlight_broken",
}
BASE_SEVERITY = {   #assigns a starting danger score 
    "manhole_open": 2, "manhole_hazard": 2, "manhole_loose": 1,
    "pothole": 1, "streetlight_broken": 1, "crack": 0,
}
LEVELS = ["low", "medium", "high"] #convert numeric severity into readable words
LARGE_AREA_RATIO = 0.15       #•  if a hazard's bounding box covers more than 15% of the entire photo it  gets higher severity.
DEFAULT_CONF = 0.25 # fallback confidence threshold 
# custom perclass confidence thresholds tuned after testing
CLASS_CONF = {
     "streetlight_broken": 0.75,  
    "manhole_open": 0.30,        
    "manhole_loose": 0.35,        
    "manhole_good": 0.60,         
    "streetlight_working": 0.60,
}              

#this function calculates severity
def severity(cls, area_ratio):
    if cls not in BASE_SEVERITY:  #if class not in base severity like manhole good there is no severity
        return None
    level = BASE_SEVERITY[cls] + (1 if area_ratio > LARGE_AREA_RATIO else 0)  #Takes the base score nd adds +1 if box is larger than 15% of  image.
    return LEVELS[min(level, 2)] #prevents index crash

#builds a standard json structre even if hazard is not found
def reply(is_hazard, cls=None, conf=None, sev=None, box=None):
    return {
        "isHazard": is_hazard,
        "hazardType": API_TYPE.get(cls, cls),
        "confidenceScore": None if conf is None else round(conf, 3),
        "severity": sev,
        "detectedClass": cls,  
        "box": box,             
    }


@app.get("/health")  #create health url
def health():
    return {"status": "ok", "classes": model.names} # verify  AI server is alive and shows class labels inside best.pt


@app.post("/detect")
async def detect(photo: UploadFile = File(...)): #accepts only photos
    if not photo.content_type or not photo.content_type.startswith("image/"):
        return JSONResponse({"error": "File must be an image"}, status_code=400) #error if not photo
    try:
        raw = Image.open(io.BytesIO(await photo.read()))
        image = ImageOps.exif_transpose(raw).convert("RGB") #rotates smartphone photos to their true  position before the AI analyzes them and coverts to RGB which yolo accepts
    except Exception:
        return JSONResponse({"error": "Could not read image"}, status_code=400) #error if file is corrupt

    floor = min([DEFAULT_CONF, *CLASS_CONF.values()]) #Finds the lowest threshold across all classes
    result = model.predict(image, conf=floor, verbose=False)[0] #run Ai interface on image

    detections = []
    for b in result.boxes:  #loop through every box yolo found
        name = model.names[int(b.cls[0])] #covert numeric ids into names like pothole
        conf = float(b.conf[0]) #gets the confidence score
        if conf < CLASS_CONF.get(name, DEFAULT_CONF):
            continue #if conf too low skip that box
        x, y, w, h = [float(v) for v in b.xywhn[0]] #box cordinates scales between 0.0 and 1.0
        detections.append({"cls": name, "conf": conf, "area": w * h, "box": [x, y, w, h]})

    hazards = [d for d in detections if d["cls"] in API_TYPE] #filters detection to keep only real hazards
    if hazards: #If at least on hazard found picks most confident one and report ishazard = true
        top = max(hazards, key=lambda d: d["conf"])
        return reply(True, top["cls"], top["conf"], severity(top["cls"], top["area"]), top["box"])
     #if none found :
    if detections:   # only manhole_good / streetlight_working found
        top = max(detections, key=lambda d: d["conf"])
        out = reply(False)                # hazardType and confidence stay null
        out["detectedClass"] = top["cls"] # kept for debugging only
        return out

    return reply(False) #it runs if yolo found nothing at all