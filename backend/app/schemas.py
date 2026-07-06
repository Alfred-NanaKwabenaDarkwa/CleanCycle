from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

# --- Telemetry Schemas ---
class TelemetryInput(BaseModel):
    mac_address: str = Field(..., description="Unique MAC address or Board ID of the ESP8266")
    organic_distance: float = Field(..., description="Measured distance in cm for organic compartment")
    inorganic_distance: float = Field(..., description="Measured distance in cm for inorganic compartment")

class TelemetryLogOut(BaseModel):
    id: int
    bin_mac: str
    organic_distance: float
    inorganic_distance: float
    organic_fill_rate: float
    inorganic_fill_rate: float
    timestamp: datetime

    class Config:
        from_attributes = True

# --- Bin Schemas ---
class BinBase(BaseModel):
    mac_address: str
    location_name: str
    latitude: float
    longitude: float
    bin_type: str = "Hostel"  # "Hostel" or "Department"

class BinCreate(BinBase):
    pass

class BinUpdate(BaseModel):
    location_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    bin_type: Optional[str] = None

class BinOut(BinBase):
    id: int
    organic_fill_rate: float
    inorganic_fill_rate: float
    last_updated: datetime

    class Config:
        from_attributes = True

# --- Worker Schemas ---
class WorkerBase(BaseModel):
    name: str
    vehicle_type: str = "Tricycle"  # "Tricycle" or "Truck"
    is_active: bool = True

class WorkerCreate(WorkerBase):
    pass

class WorkerLocationUpdate(BaseModel):
    latitude: float
    longitude: float
    is_active: Optional[bool] = None

class WorkerOut(WorkerBase):
    id: int
    current_latitude: Optional[float] = None
    current_longitude: Optional[float] = None

    class Config:
        from_attributes = True

# --- Routing Schemas ---
class Waypoint(BaseModel):
    bin_id: Optional[int] = None
    location_name: str
    latitude: float
    longitude: float
    organic_fill: Optional[float] = None
    inorganic_fill: Optional[float] = None
    type: str  # "bin", "depot", or "worker_start"

class OptimizeRouteResponse(BaseModel):
    worker_id: int
    worker_name: str
    vehicle_type: str
    total_distance_meters: float
    waypoints: List[Waypoint]

# --- Student Report Schemas ---
class StudentReportCreate(BaseModel):
    description: Optional[str] = None
    latitude: float
    longitude: float
    image_data: Optional[str] = None  # Base64-encoded image string
    location_name: Optional[str] = None

class StudentReportOut(BaseModel):
    id: int
    description: Optional[str] = None
    latitude: float
    longitude: float
    image_data: Optional[str] = None
    location_name: Optional[str] = None
    timestamp: datetime
    status: str

    class Config:
        from_attributes = True
