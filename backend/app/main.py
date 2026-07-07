# pyrefly: ignore [missing-import]
import uvicorn
# pyrefly: ignore [missing-import]
from fastapi import FastAPI
# pyrefly: ignore [missing-import]
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from .database import engine, Base, SessionLocal
# pyrefly: ignore [missing-import]
from .routers import bins, workers, routing, student_reports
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
app.include_router(student_reports.router, prefix="/api")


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
                # ── 5 Additional UG Legon Locations ──
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:06",
                    location_name="Legon Hall (Akuafo)",
                    latitude=5.6558,
                    longitude=-0.1885,
                    organic_fill_rate=85.0,
                    inorganic_fill_rate=72.0,
                    bin_type="Hostel"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:07",
                    location_name="JQB Cafeteria & Canteen",
                    latitude=5.6497,
                    longitude=-0.1880,
                    organic_fill_rate=94.0,
                    inorganic_fill_rate=60.5,
                    bin_type="Canteen"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:08",
                    location_name="Institute of Statistical Sciences",
                    latitude=5.6512,
                    longitude=-0.1845,
                    organic_fill_rate=42.0,
                    inorganic_fill_rate=31.0,
                    bin_type="Department"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:09",
                    location_name="Mensah Sarbah Hall",
                    latitude=5.6530,
                    longitude=-0.1910,
                    organic_fill_rate=76.5,
                    inorganic_fill_rate=89.0,
                    bin_type="Hostel"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:10",
                    location_name="Pentagon Student Hostel",
                    latitude=5.6475,
                    longitude=-0.1900,
                    organic_fill_rate=58.0,
                    inorganic_fill_rate=22.0,
                    bin_type="Hostel"
                ),
                # ── 5 Additional UG Legon Locations (Batch 2) ──
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:11",
                    location_name="School of Law Library",
                    latitude=5.6522,
                    longitude=-0.1857,
                    organic_fill_rate=47.0,
                    inorganic_fill_rate=83.5,
                    bin_type="Department"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:12",
                    location_name="Jean Nelson Aka Hall",
                    latitude=5.6562,
                    longitude=-0.1875,
                    organic_fill_rate=88.5,
                    inorganic_fill_rate=71.0,
                    bin_type="Hostel"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:13",
                    location_name="University Hospital Canteen",
                    latitude=5.6488,
                    longitude=-0.1910,
                    organic_fill_rate=92.0,
                    inorganic_fill_rate=55.0,
                    bin_type="Canteen"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:14",
                    location_name="SRC Secretariat",
                    latitude=5.6509,
                    longitude=-0.1878,
                    organic_fill_rate=38.0,
                    inorganic_fill_rate=27.5,
                    bin_type="Department"
                ),
                models.Bin(
                    mac_address="AA:BB:CC:DD:EE:15",
                    location_name="Akuafo Hall Dining",
                    latitude=5.6545,
                    longitude=-0.1905,
                    organic_fill_rate=81.0,
                    inorganic_fill_rate=66.5,
                    bin_type="Canteen"
                ),
            ]
            db.add_all(sample_bins)
            db.commit()
            print("Successfully seeded 15 University of Ghana campus bins.")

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
        
        # 3. Ensure 'mybin' exists in the database
        mybin = db.query(models.Bin).filter(models.Bin.mac_address == "MY_BIN_MAC").first()
        if not mybin:
            mybin = models.Bin(
                mac_address="MY_BIN_MAC",
                location_name="mybin",
                latitude=5.6500,
                longitude=-0.1870,
                organic_fill_rate=0.0,
                inorganic_fill_rate=0.0,
                bin_type="Department"
            )
            db.add(mybin)
            db.commit()
            print("Successfully registered 'mybin' in the database.")
            
        # 4. Start ThingSpeak polling background loop
        import asyncio
        from .services.thingspeak import start_thingspeak_poller
        asyncio.create_task(start_thingspeak_poller())
    finally:
        db.close()

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG
    )
