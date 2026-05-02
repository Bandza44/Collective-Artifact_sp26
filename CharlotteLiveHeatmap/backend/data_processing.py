import numpy as np

# Synthetic constants for Charlotte approximate bounds
# BOUND_NORTH = 35.35, BOUND_SOUTH = 35.10
# BOUND_WEST = -81.00, BOUND_EAST = -80.70

# Create a mock grid of 100x100
GRID_SIZE = 100

def generate_synthetic_data(time_of_day: str):
    """
    Generates synthetic raster data for the pipeline to prove the architecture.
    Once real GeoTIFFs are uploaded, this will be replaced with rasterio reads.
    """
    # Create base grids
    x, y = np.meshgrid(np.linspace(-81.00, -80.70, GRID_SIZE), np.linspace(35.10, 35.35, GRID_SIZE))
    
    # Simulate an Urban Center (Uptown)
    center_lat = 35.2271
    center_lng = -80.8431
    distance_from_center = np.sqrt((x - center_lng)**2 + (y - center_lat)**2)
    
    # 1. Simulate LST (Land Surface Temp in Celsius)
    # Hotter closer to center. Cooler in suburbs.
    base_temp = 25.0
    if time_of_day == "afternoon":
        base_temp = 32.0
    elif time_of_day == "night":
        base_temp = 18.0
        
    lst = base_temp + (10.0 * np.exp(-distance_from_center * 15)) + np.random.normal(0, 1.0, (GRID_SIZE, GRID_SIZE))
    
    # 2. Simulate NDVI
    # Lower near the center (urban/concrete), higher in suburbs (trees/parks)
    ndvi = 0.8 - (0.6 * np.exp(-distance_from_center * 20)) + np.random.normal(0, 0.05, (GRID_SIZE, GRID_SIZE))
    ndvi = np.clip(ndvi, -1, 1)
    
    # 3. Compute vegetation proportion (Pv)
    # Pv = ((NDVI - min) / (max - min))^2
    ndvi_min = np.min(ndvi)
    ndvi_max = np.max(ndvi)
    pv = ((ndvi - ndvi_min) / (ndvi_max - ndvi_min)) ** 2
    
    # 4. Compute Emissivity (E)
    # E = 0.004 * Pv + 0.986
    emissivity = 0.004 * pv + 0.986
    
    # 5. Compute SUHI
    # SUHI = LST_pixel - LST_rural_baseline
    # We define rural baseline as the 10th percentile of LST
    lst_rural_baseline = np.percentile(lst, 10)
    suhi = lst - lst_rural_baseline
    
    return {
        "lats": y,
        "lngs": x,
        "lst": lst,
        "ndvi": ndvi,
        "pv": pv,
        "emissivity": emissivity,
        "suhi": suhi,
        "rural_baseline": lst_rural_baseline
    }

def get_point_data(lat: float, lng: float, time_of_day: str):
    data = generate_synthetic_data(time_of_day)
    
    # Find closest pixel
    lat_idx = (np.abs(data['lats'][:, 0] - lat)).argmin()
    lng_idx = (np.abs(data['lngs'][0, :] - lng)).argmin()
    
    lst_val = data['lst'][lat_idx, lng_idx]
    ndvi_val = data['ndvi'][lat_idx, lng_idx]
    suhi_val = data['suhi'][lat_idx, lng_idx]
    
    # Map NDVI to land cover type roughly
    land_type = "Urban/Concrete"
    if ndvi_val > 0.5:
        land_type = "Dense Vegetation"
    elif ndvi_val > 0.2:
        land_type = "Sparse Vegetation/Suburban"
        
    return {
        "temperature_c": float(lst_val),
        "temperature_f": float((lst_val * 9/5) + 32),
        "ndvi": float(ndvi_val),
        "suhi_intensity": float(suhi_val),
        "land_type": land_type,
        "city_avg_f": float((np.mean(data['lst']) * 9/5) + 32)
    }

def get_heatmap_points(time_of_day: str, layer: str):
    data = generate_synthetic_data(time_of_day)
    
    points = []
    # Subsample for Leaflet performance
    step = 3 
    
    for i in range(0, GRID_SIZE, step):
        for j in range(0, GRID_SIZE, step):
            lat = float(data['lats'][i, j])
            lng = float(data['lngs'][i, j])
            
            val = 0
            if layer == "heatmap":
                # Normalize SUHI for intensity [0, 1]
                max_suhi = np.max(data['suhi'])
                val = float(data['suhi'][i, j] / max_suhi) if max_suhi > 0 else 0
            elif layer == "ndvi":
                val = float(data['ndvi'][i, j]) # [-1, 1]
            
            points.append([lat, lng, val])
            
    return points
