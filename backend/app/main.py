# pyrefly: ignore [missing-import]
import uvicorn
# pyrefly: ignore [missing-import]
from fastapi import FastAPI
# pyrefly: ignore [missing-import]
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from .database import engine, Base, SessionLocal
# pyrefly: ignore [missing-import]
from .routers import bins, workers, routing
# pyrefly: ignore [missing-import]
from .config import settings
from . import models

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="CleanCycle - Smart Campus Waste Management Platform",
    description="IoT-enabled dual-compartment waste tracking, collection workforce location, and VRP route optimization.",
    version="1.0.0"
)

# CORS Middleware Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify front-end domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(bins.router, prefix="/api")
app.include_router(workers.router, prefix="/api")
app.include_router(routing.router, prefix="/api")

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "database": settings.DATABASE_URL.split("://")[0],
        "version": "1.0.0"
    }

# Startup event to seed mock data if db is empty
@app.on_event("startup")
def startup_event():
    db = SessionLocal()
    try:
        # 1. Seed Bins if none exist
        if db.query(models.Bin).count() == 0:
            sample_bins = [
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:01",
                    location_name="Balme Library",
                    latitude=5.6516,
                    longitude=-0.1870,
                    organic_fill_rate=78.0,
                    inorganic_fill_rate=55.0,
                    bin_type="Department"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:02",
                    location_name="Commonwealth Hall (Hostel)",
                    latitude=5.6540,
                    longitude=-0.1892,
                    organic_fill_rate=91.5,
                    inorganic_fill_rate=43.0,
                    bin_type="Hostel"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:03",
                    location_name="Great Hall Forecourt",
                    latitude=5.6491,
                    longitude=-0.1876,
                    organic_fill_rate=34.0,
                    inorganic_fill_rate=82.0,
                    bin_type="Department"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:04",
                    location_name="Volta Hall (Hostel)",
                    latitude=5.6548,
                    longitude=-0.1898,
                    organic_fill_rate=61.0,
                    inorganic_fill_rate=29.5,
                    bin_type="Hostel"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:05",
                    location_name="Department of Computer Science",
                    latitude=5.6503,
                    longitude=-0.1862,
                    organic_fill_rate=19.0,
                    inorganic_fill_rate=88.5,
                    bin_type="Department"
                ),
            ]
            db.add_all(sample_bins)
            db.commit()
            print("Successfully seeded 5 University of Ghana campus bins.")

        # 2. Seed Workers if none exist
        if db.query(models.Worker).count() == 0:
            sample_workers = [
                models.Worker(
                    name="Kwame Asante",
                    vehicle_type="Tricycle",
                    current_latitude=5.6480,
                    current_longitude=-0.1855,
                    is_active=True
                ),
                models.Worker(
                    name="Abena Osei",
                    vehicle_type="Truck",
                    current_latitude=5.6525,
                    current_longitude=-0.1910,
                    is_active=True
                ),
                models.Worker(
                    name="Kofi Boateng",
                    vehicle_type="Tricycle",
                    current_latitude=5.6510,
                    current_longitude=-0.1880,
                    is_active=False
                ),
            ]
            db.add_all(sample_workers)
            db.commit()
            print("Successfully seeded 3 fleet operators (2 active, 1 inactive).")
    finally:
        db.close()

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG
    )
