from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from .. import crud, schemas

router = APIRouter(
    prefix="/workers",
    tags=["workers"]
)

@router.get("/", response_model=List[schemas.WorkerOut])
def read_workers(active_only: bool = False, skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_workers(db, skip=skip, limit=limit, active_only=active_only)

@router.post("/", response_model=schemas.WorkerOut, status_code=status.HTTP_201_CREATED)
def create_worker(worker_in: schemas.WorkerCreate, db: Session = Depends(get_db)):
    return crud.create_worker(db, worker_in)

@router.post("/{worker_id}/location", response_model=schemas.WorkerOut)
def update_location(worker_id: int, payload: schemas.WorkerLocationUpdate, db: Session = Depends(get_db)):
    db_worker = crud.update_worker_location(
        db=db,
        worker_id=worker_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        is_active=payload.is_active
    )
    if not db_worker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Worker with ID {worker_id} not found."
        )
    return db_worker
