from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import crud, schemas, models
from ..config import settings

router = APIRouter(
    prefix="/bins",
    tags=["bins"]
)

def calculate_fill_rate(distance: float) -> float:
    """
    Converts distance measured by ultrasonic sensor to a fill rate percentage.
    Higher distance = less full.
    Lower distance = more full.
    """
    empty_dist = settings.EMPTY_BIN_DISTANCE_CM
    full_dist = settings.FULL_BIN_DISTANCE_CM
    
    if empty_dist <= full_dist:
        return 0.0
        
    # Scale distance linearly between full_dist (100%) and empty_dist (0%)
    fill_rate = ((empty_dist - distance) / (empty_dist - full_dist)) * 100.0
    # Bound between 0.0 and 100.0
    return max(0.0, min(100.0, fill_rate))

@router.get("/", response_model=List[schemas.BinOut])
def read_bins(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_bins(db, skip=skip, limit=limit)

@router.post("/", response_model=schemas.BinOut, status_code=status.HTTP_201_CREATED)
def create_bin(bin_in: schemas.BinCreate, db: Session = Depends(get_db)):
    db_bin = crud.get_bin_by_mac(db, bin_in.mac_address)
    if db_bin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bin with this MAC address already registered."
        )
    return crud.create_bin(db, bin_in)

@router.post("/telemetry", response_model=schemas.TelemetryLogOut, status_code=status.HTTP_201_CREATED)
def ingest_telemetry(payload: schemas.TelemetryInput, db: Session = Depends(get_db)):
    # 1. Fetch bin
    db_bin = crud.get_bin_by_mac(db, payload.mac_address)
    
    # Auto-register bin if it doesn't exist for seamless development & device bootstrapping
    if not db_bin:
        default_bin = schemas.BinCreate(
            mac_address=payload.mac_address,
            location_name=f"Auto-Registered Unit ({payload.mac_address})",
            latitude=5.6037,  # Default campus coordinates (e.g. University of Ghana campus)
            longitude=-0.1870,
            bin_type="Hostel"
        )
        db_bin = crud.create_bin(db, default_bin)

    # 2. Calculate fill rates
    organic_fill = calculate_fill_rate(payload.organic_distance)
    inorganic_fill = calculate_fill_rate(payload.inorganic_distance)

    # 3. Update the bin's current fill rates
    crud.update_bin_fill(db, db_bin.mac_address, organic_fill, inorganic_fill)

    # 4. Write telemetry record to historical log
    log_entry = crud.create_telemetry_log(
        db=db,
        bin_mac=db_bin.mac_address,
        organic_distance=payload.organic_distance,
        inorganic_distance=payload.inorganic_distance,
        organic_fill=organic_fill,
        inorganic_fill=inorganic_fill
    )
    return log_entry

@router.get("/telemetry", response_model=List[schemas.TelemetryLogOut])
def read_telemetry_logs(limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_telemetry_logs(db, limit=limit)
