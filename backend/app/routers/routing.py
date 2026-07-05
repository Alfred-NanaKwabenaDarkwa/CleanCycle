from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import crud, schemas, models
from ..services.router_engine import solve_vrp_ortools, DEPOT_LAT, DEPOT_LNG

router = APIRouter(
    prefix="/routing",
    tags=["routing"]
)

@router.get("/optimize", response_model=schemas.OptimizeRouteResponse)
def get_optimized_route(
    worker_id: int = Query(..., description="ID of the worker to generate route for"),
    fill_threshold: float = Query(70.0, description="Minimum fill rate percentage to warrant collection"),
    db: Session = Depends(get_db)
):
    # 1. Fetch worker
    worker = crud.get_worker(db, worker_id)
    if not worker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Worker with ID {worker_id} not found."
        )
        
    if not worker.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Worker '{worker.name}' is currently inactive."
        )

    # Determine starting coordinates (fallback to depot if worker has no GPS coordinates yet)
    start_lat = worker.current_latitude if worker.current_latitude is not None else DEPOT_LAT
    start_lng = worker.current_longitude if worker.current_longitude is not None else DEPOT_LNG

    # 2. Fetch all bins
    all_bins = db.query(models.Bin).all()

    # 3. Filter bins that exceed the fill rate threshold in either compartment
    critical_bins = [
        b for b in all_bins 
        if b.organic_fill_rate >= fill_threshold or b.inorganic_fill_rate >= fill_threshold
    ]

    # 4. Refine by vehicle compatibility
    # Tricycles handle "Hostel" (narrower pathways & standard dual-bins)
    # Heavy Trucks handle "Department" (bulk campus waste containers)
    compatible_bins = []
    for b in critical_bins:
        if worker.vehicle_type.lower() == "tricycle" and b.bin_type.lower() == "hostel":
            compatible_bins.append(b)
        elif worker.vehicle_type.lower() == "truck" and b.bin_type.lower() == "department":
            compatible_bins.append(b)
        elif worker.vehicle_type.lower() not in ["tricycle", "truck"]:
            # Fallback: if vehicle type is generic, collect all
            compatible_bins.append(b)

    # 5. Generate routing
    waypoints, total_dist = solve_vrp_ortools(worker, compatible_bins, start_lat, start_lng)

    return schemas.OptimizeRouteResponse(
        worker_id=worker.id,
        worker_name=worker.name,
        vehicle_type=worker.vehicle_type,
        total_distance_meters=round(total_dist, 2),
        waypoints=waypoints
    )
