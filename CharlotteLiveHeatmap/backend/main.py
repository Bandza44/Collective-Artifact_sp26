from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from data_processing import get_heatmap_points, get_point_data
import os

app = FastAPI(title="Charlotte UHI Explorer API")

# Allow CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/heatmap")
def api_get_heatmap(time_of_day: str = "afternoon", layer: str = "heatmap"):
    """
    Returns heatmap point data [lat, lng, intensity] based on the selected layer and time.
    """
    points = get_heatmap_points(time_of_day, layer)
    return {"data": points}

@app.get("/api/point")
def api_get_point(lat: float, lng: float, time_of_day: str = "afternoon"):
    """
    Returns specific data for a coordinate point (Temperature, NDVI, SUHI, etc.)
    """
    return get_point_data(lat, lng, time_of_day)

# Serve Frontend static files
# We mount this last so the /api routes take precedence
frontend_path = "/frontend"
if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")
else:
    print("WARNING: /frontend directory not found. Static files will not be served.")

