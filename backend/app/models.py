from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class Bin(Base):
    __tablename__ = "bins"

    id = Column(Integer, primary_key=True, index=True)
    mac_address = Column(String, unique=True, index=True, nullable=False)
    location_name = Column(String, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    organic_fill_rate = Column(Float, default=0.0)
    inorganic_fill_rate = Column(Float, default=0.0)
    bin_type = Column(String, default="Hostel")  # "Hostel" or "Department"
    last_updated = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationship to TelemetryLogs
    telemetry_logs = relationship("TelemetryLog", back_populates="bin", cascade="all, delete-orphan")

class Worker(Base):
    __tablename__ = "workers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    vehicle_type = Column(String, default="Tricycle")  # "Tricycle" or "Truck"
    current_latitude = Column(Float, nullable=True)
    current_longitude = Column(Float, nullable=True)
    is_active = Column(Boolean, default=True)

class TelemetryLog(Base):
    __tablename__ = "telemetry_logs"

    id = Column(Integer, primary_key=True, index=True)
    bin_mac = Column(String, ForeignKey("bins.mac_address"), nullable=False)
    organic_distance = Column(Float, nullable=False)
    inorganic_distance = Column(Float, nullable=False)
    organic_fill_rate = Column(Float, nullable=False)
    inorganic_fill_rate = Column(Float, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)

    # Relationship to Bin
    bin = relationship("Bin", back_populates="telemetry_logs")

class StudentReport(Base):
    __tablename__ = "student_reports"

    id = Column(Integer, primary_key=True, index=True)
    description = Column(String, nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    image_data = Column(String, nullable=True)  # Stores base64-encoded image string
    location_name = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="Pending")  # "Pending", "Resolved"

