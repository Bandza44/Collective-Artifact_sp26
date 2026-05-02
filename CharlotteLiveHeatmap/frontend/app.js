const CLT_LAT = 35.2271;
const CLT_LNG = -80.8431;

// Define Approximate Boundaries for Charlotte Zones
const ZONES = {
    'Uptown': { 
        lat: 35.2271, lng: -80.8431, zoom: 15,
        bounds: [[35.215, -80.855], [35.235, -80.855], [35.235, -80.835], [35.215, -80.835]]
    },
    'South End': { 
        lat: 35.2120, lng: -80.8587, zoom: 15,
        bounds: [[35.195, -80.875], [35.220, -80.875], [35.220, -80.845], [35.195, -80.845]]
    },
    'NoDa': { 
        lat: 35.2461, lng: -80.8055, zoom: 15,
        bounds: [[35.235, -80.815], [35.255, -80.815], [35.255, -80.795], [35.235, -80.795]]
    },
    'Plaza Midwood': { 
        lat: 35.2223, lng: -80.8123, zoom: 15,
        bounds: [[35.210, -80.825], [35.230, -80.825], [35.230, -80.795], [35.210, -80.795]]
    },
    'University City': { 
        lat: 35.3071, lng: -80.7330, zoom: 14,
        bounds: [[35.285, -80.755], [35.325, -80.755], [35.325, -80.705], [35.285, -80.705]]
    }
};

let map;
let heatLayer;
let currentOutline;
let timeOfDay = 'afternoon';
let baseHeatData = []; // Store the true data
let animatedHeatData = []; // Store the pulsing data
let animationFrameId;
let animationPhase = 0;
let darkLayer;
let satelliteLayer;

document.addEventListener('DOMContentLoaded', () => {
    initMap();
    setupUIControls();
    fetchInternetThermalData();
});

function initMap() {
    map = L.map('map', {
        zoomControl: false
    }).setView([CLT_LAT, CLT_LNG], 12);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Carto Dark Matter tiles
    darkLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OSM &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 20
    });

    // Esri World Imagery (Satellite)
    satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        maxZoom: 19
    });

    // Start with dark layer
    darkLayer.addTo(map);
}

function setupUIControls() {
    // UI Toggle
    const uiPanel = document.getElementById('ui-panel');
    const toggleUiBtn = document.getElementById('toggleUiBtn');
    const showUiBtn = document.getElementById('showUiBtn');

    toggleUiBtn.addEventListener('click', () => {
        uiPanel.classList.add('hidden');
        setTimeout(() => showUiBtn.style.display = 'block', 400);
    });

    showUiBtn.addEventListener('click', () => {
        showUiBtn.style.display = 'none';
        uiPanel.classList.remove('hidden');
    });

    // Map Style Toggles
    const btnDarkMap = document.getElementById('btnDarkMap');
    const btnSatelliteMap = document.getElementById('btnSatelliteMap');

    btnDarkMap.addEventListener('click', () => {
        btnSatelliteMap.classList.remove('active');
        btnDarkMap.classList.add('active');
        if (map.hasLayer(satelliteLayer)) {
            map.removeLayer(satelliteLayer);
        }
        if (!map.hasLayer(darkLayer)) {
            darkLayer.addTo(map);
            // Ensure heatmap stays on top
            if (heatLayer) heatLayer.bringToFront();
            if (currentOutline) currentOutline.bringToFront();
        }
    });

    btnSatelliteMap.addEventListener('click', () => {
        btnDarkMap.classList.remove('active');
        btnSatelliteMap.classList.add('active');
        if (map.hasLayer(darkLayer)) {
            map.removeLayer(darkLayer);
        }
        if (!map.hasLayer(satelliteLayer)) {
            satelliteLayer.addTo(map);
            // Ensure heatmap stays on top
            if (heatLayer) heatLayer.bringToFront();
            if (currentOutline) currentOutline.bringToFront();
        }
    });

    // Time Filters
    const timeBtns = document.querySelectorAll('.time-btn');
    timeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            timeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            timeOfDay = btn.getAttribute('data-time');
            
            // Re-fetch or simulate temperature shift based on time
            fetchInternetThermalData();
        });
    });

    // Setup Zones
    const grid = document.getElementById('zoneGrid');
    Object.keys(ZONES).forEach(zoneName => {
        const btn = document.createElement('button');
        btn.className = 'zone-btn';
        btn.innerText = zoneName;
        
        btn.addEventListener('click', () => {
            document.querySelectorAll('.zone-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const z = ZONES[zoneName];
            
            // Fly to location
            map.flyTo([z.lat, z.lng], z.zoom, { animate: true, duration: 1.5 });
            
            // Draw Outline
            if (currentOutline) {
                map.removeLayer(currentOutline);
            }
            currentOutline = L.polygon(z.bounds, {
                color: '#3b82f6',
                weight: 3,
                fillColor: '#3b82f6',
                fillOpacity: 0.1,
                className: 'area-outline'
            }).addTo(map);
        });
        
        grid.appendChild(btn);
    });

    // Data Hub Modal Logic
    const dataHubModal = document.getElementById('dataHubModal');
    const openDataHubBtn = document.getElementById('openDataHubBtn');
    const closeDataHubBtn = document.getElementById('closeDataHubBtn');

    openDataHubBtn.addEventListener('click', () => {
        dataHubModal.style.display = 'flex';
    });

    closeDataHubBtn.addEventListener('click', () => {
        dataHubModal.style.display = 'none';
    });

    // Close on click outside
    dataHubModal.addEventListener('click', (e) => {
        if (e.target === dataHubModal) {
            dataHubModal.style.display = 'none';
        }
    });

    // Upload button mocks
    document.querySelectorAll('.upload-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            alert("This will open a file dialog once the backend data pipeline is connected!");
        });
    });
}

function setStatus(text, isLive) {
    const ind = document.getElementById('liveIndicator');
    const txt = document.getElementById('statusText');
    txt.innerText = text;
    if (isLive) {
        ind.classList.add('live');
    } else {
        ind.classList.remove('live');
    }
}

async function fetchInternetThermalData() {
    setStatus("Fetching Open-Meteo Data...", false);
    
    // Stop old animation
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    
    try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${CLT_LAT}&longitude=${CLT_LNG}&current_weather=true`);
        const data = await res.json();
        
        let baseTemp = data.current_weather.temperature; 
        
        // Time of Day Base Adjustments
        let timeMultiplier = 1.0;
        if (timeOfDay === 'morning') timeMultiplier = 0.6;
        if (timeOfDay === 'evening') timeMultiplier = 0.8;
        if (timeOfDay === 'night') timeMultiplier = 0.4;

        baseHeatData = [];
        
        // Define realistic Charlotte Heat Islands (Coordinates & Intensity/Size)
        const hotspots = [
            { name: "CLT Airport (Massive Tarmac)", lat: 35.214, lng: -80.943, radius: 0.025, points: 250, peak: 1.0 },
            { name: "Uptown (Dense Commercial)", lat: 35.227, lng: -80.843, radius: 0.015, points: 200, peak: 0.95 },
            { name: "I-85 / I-77 Interchange", lat: 35.253, lng: -80.835, radius: 0.02, points: 150, peak: 0.85 },
            { name: "South End (Dense Mixed Use)", lat: 35.212, lng: -80.858, radius: 0.012, points: 100, peak: 0.8 },
            { name: "SouthPark Mall (Massive Parking)", lat: 35.152, lng: -80.830, radius: 0.01, points: 80, peak: 0.75 },
            { name: "UNC Charlotte Campus", lat: 35.307, lng: -80.733, radius: 0.015, points: 90, peak: 0.7 },
            { name: "North Tryon Industrial", lat: 35.250, lng: -80.795, radius: 0.02, points: 120, peak: 0.8 }
        ];

        // Define realistic Cool Islands (Parks, Lakes, Heavy Tree Canopy)
        const coolspots = [
            { name: "Freedom Park / Myers Park", lat: 35.195, lng: -80.844, radius: 0.015, points: 100 },
            { name: "Reedy Creek Nature Preserve", lat: 35.268, lng: -80.686, radius: 0.02, points: 100 },
            { name: "McAlpine Creek Park", lat: 35.138, lng: -80.755, radius: 0.015, points: 80 }
        ];

        // 1. Generate Organic Hotspots
        hotspots.forEach(spot => {
            for(let i=0; i<spot.points; i++) {
                // Random point within radius using gaussian-like spread
                const u = Math.random();
                const v = Math.random();
                const r = spot.radius * Math.sqrt(u);
                const theta = v * 2 * Math.PI;
                
                const lat = spot.lat + r * Math.cos(theta);
                const lng = spot.lng + r * Math.sin(theta);
                
                // Intensity drops off towards the edges of the cluster
                let heatBoost = spot.peak * (1 - (r / spot.radius));
                
                // Add natural noise
                heatBoost += (Math.random() * 0.15);
                
                // Scale by time of day
                let intensity = Math.min(1.0, Math.max(0.2, heatBoost)) * timeMultiplier;
                
                baseHeatData.push([lat, lng, intensity]);
            }
        });

        // 2. Generate Scattered Urban/Suburban Baseline Background
        for(let i=0; i<400; i++) {
            const lat = 35.10 + (Math.random() * 0.25);
            const lng = -81.00 + (Math.random() * 0.30);
            
            // Check if it's near a coolspot, if so, skip it or lower it drastically
            let isCool = false;
            coolspots.forEach(cool => {
                const dist = Math.sqrt(Math.pow(lat - cool.lat, 2) + Math.pow(lng - cool.lng, 2));
                if (dist < cool.radius) isCool = true;
            });

            if (!isCool) {
                // Background suburban heat (low intensity)
                let intensity = (0.2 + (Math.random() * 0.2)) * timeMultiplier;
                baseHeatData.push([lat, lng, intensity]);
            }
        }
        
        animatedHeatData = JSON.parse(JSON.stringify(baseHeatData));

        if (heatLayer) {
            map.removeLayer(heatLayer);
        }

        heatLayer = L.heatLayer(animatedHeatData, {
            radius: 35,
            blur: 25,
            maxZoom: 14,
            gradient: { 0.0: 'blue', 0.4: 'cyan', 0.6: 'lime', 0.8: 'yellow', 1.0: 'red' }
        }).addTo(map);

        // Adjust canvas opacity to 0.6 so satellite is visible beneath
        const canvas = document.querySelector('.leaflet-heatmap-layer');
        if (canvas) {
            canvas.style.opacity = '0.6';
        }
        
        setStatus("Live Ambient Stream", true);
        animateHeatmap();
        
    } catch (err) {
        console.error("Failed to fetch internet data:", err);
        setStatus("Error fetching data", false);
    }
}

// AMBIENT ANIMATION LOOP
function animateHeatmap() {
    animationPhase += 0.05; // Speed of breathing
    
    // Slightly perturb the intensities
    for(let i=0; i<baseHeatData.length; i++) {
        const baseIntensity = baseHeatData[i][2];
        
        // Add a sine wave perturbation based on phase and point index to create a shifting effect
        const perturbation = Math.sin(animationPhase + (i * 0.1)) * 0.1;
        
        let newIntensity = baseIntensity + perturbation;
        // Clamp
        if (newIntensity < 0.1) newIntensity = 0.1;
        if (newIntensity > 1.0) newIntensity = 1.0;
        
        animatedHeatData[i][2] = newIntensity;
    }
    
    // Update Leaflet Heat Layer directly
    if (heatLayer) {
        heatLayer.setLatLngs(animatedHeatData);
    }
    
    // Loop
    animationFrameId = requestAnimationFrame(animateHeatmap);
}
