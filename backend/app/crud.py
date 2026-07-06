from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Optional
from . import models, schemas

# --- Bin CRUD ---
def get_bin_by_mac(db: Session, mac_address: str) -> Optional[models.Bin]:
    return db.query(models.Bin).filter(models.Bin.mac_address == mac_address).first()

def get_bins(db: Session, skip: int = 0, limit: int = 100) -> List[models.Bin]:
    return db.query(models.Bin).offset(skip).limit(limit).all()

def create_bin(db: Session, bin_in: schemas.BinCreate) -> models.Bin:
    db_bin = models.Bin(
        mac_address=bin_in.mac_address,
        location_name=bin_in.location_name,
        latitude=bin_in.latitude,
        longitude=bin_in.longitude,
        bin_type=bin_in.bin_type,
        organic_fill_rate=0.0,
        inorganic_fill_rate=0.0
    )
    db.add(db_bin)
    db.commit()
    db.refresh(db_bin)
    return db_bin

def update_bin_fill(db: Session, mac_address: str, organic_fill: float, inorganic_fill: float) -> Optional[models.Bin]:
    db_bin = get_bin_by_mac(db, mac_address)
    if db_bin:
        db_bin.organic_fill_rate = organic_fill
        db_bin.inorganic_fill_rate = inorganic_fill
        db_bin.last_updated = datetime.utcnow()
        db.commit()
        db.refresh(db_bin)
    return db_bin

# --- Telemetry CRUD ---
def create_telemetry_log(
    db: Session, 
    bin_mac: str, 
    organic_distance: float, 
    inorganic_distance: float, 
    organic_fill: float, 
    inorganic_fill: float
) -> models.TelemetryLog:
    log_entry = models.TelemetryLog(
        bin_mac=bin_mac,
        organic_distance=organic_distance,
        inorganic_distance=inorganic_distance,
        organic_fill_rate=organic_fill,
        inorganic_fill_rate=inorganic_fill
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry

def get_telemetry_logs(db: Session, limit: int = 100) -> List[models.TelemetryLog]:
    return db.query(models.TelemetryLog).order_by(models.TelemetryLog.timestamp.desc()).limit(limit).all()

# --- Worker CRUD ---
def get_worker(db: Session, worker_id: int) -> Optional[models.Worker]:
    return db.query(models.Worker).filter(models.Worker.id == worker_id).first()

def get_workers(db: Session, skip: int = 0, limit: int = 100, active_only: bool = False) -> List[models.Worker]:
    query = db.query(models.Worker)
    if active_only:
        query = query.filter(models.Worker.is_active == True)
    return query.offset(skip).limit(limit).all()

def create_worker(db: Session, worker_in: schemas.WorkerCreate) -> models.Worker:
    db_worker = models.Worker(
        name=worker_in.name,
        vehicle_type=worker_in.vehicle_type,
        is_active=worker_in.is_active
    )
    db.add(db_worker)
    db.commit()
    db.refresh(db_worker)
    return db_worker

def update_worker_location(
    db: Session, 
    worker_id: int, 
    latitude: float, 
    longitude: float, 
    is_active: Optional[bool] = None
) -> Optional[models.Worker]:
    db_worker = get_worker(db, worker_id)
    if db_worker:
        db_worker.current_latitude = latitude
        db_worker.current_longitude = longitude
        if is_active is not None:
            db_worker.is_active = is_active
        db.commit()
        db.refresh(db_worker)
    return db_worker

# --- Student Report CRUD ---
def create_student_report(
    db: Session,
    report_in: schemas.StudentReportCreate
) -> models.StudentReport:
    db_report = models.StudentReport(
        description=report_in.description,
        latitude=report_in.latitude,
        longitude=report_in.longitude,
        image_data=report_in.image_data,
        location_name=report_in.location_name,
        status="Pending"
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)
    return db_report

def get_student_reports(
    db: Session,
    skip: int = 0,
    limit: int = 100
) -> List[models.StudentReport]:
    return (
        db.query(models.StudentReport)
        .order_by(models.StudentReport.timestamp.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

def update_student_report_status(
    db: Session,
    report_id: int,
    status: str
) -> Optional[models.StudentReport]:
    db_report = db.query(models.StudentReport).filter(models.StudentReport.id == report_id).first()
    if db_report:
        db_report.status = status
        db.commit()
        db.refresh(db_report)
    return db_report

