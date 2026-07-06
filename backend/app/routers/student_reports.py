from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import crud, schemas

router = APIRouter(
    prefix="/student-reports",
    tags=["student-reports"]
)

@router.post("/", response_model=schemas.StudentReportOut, status_code=status.HTTP_201_CREATED)
def create_report(
    report_in: schemas.StudentReportCreate,
    db: Session = Depends(get_db)
):
    """Submit a new rubbish area report from a student."""
    return crud.create_student_report(db, report_in)

@router.get("/", response_model=List[schemas.StudentReportOut])
def list_reports(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Retrieve all student rubbish reports (admin view)."""
    return crud.get_student_reports(db, skip=skip, limit=limit)

@router.patch("/{report_id}/status", response_model=schemas.StudentReportOut)
def update_report_status(
    report_id: int,
    status_update: str,
    db: Session = Depends(get_db)
):
    """Update the resolution status of a student report (Pending/Resolved)."""
    allowed = {"Pending", "Resolved"}
    if status_update not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Status must be one of: {', '.join(allowed)}"
        )
    db_report = crud.update_student_report_status(db, report_id, status_update)
    if not db_report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report with ID {report_id} not found."
        )
    return db_report
