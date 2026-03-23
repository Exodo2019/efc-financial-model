from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Company
from pydantic import BaseModel
from typing import Optional

router = APIRouter(prefix="/api/companies", tags=["companies"])


class CompanyCreate(BaseModel):
    name: str
    ruc: Optional[str] = None
    sector: Optional[str] = None


@router.get("/")
def list_companies(db: Session = Depends(get_db)):
    companies = db.query(Company).all()
    return [{"id": c.id, "name": c.name, "ruc": c.ruc, "sector": c.sector} for c in companies]


@router.post("/")
def create_company(data: CompanyCreate, db: Session = Depends(get_db)):
    company = Company(name=data.name, ruc=data.ruc, sector=data.sector)
    db.add(company)
    db.commit()
    db.refresh(company)
    return {"id": company.id, "name": company.name, "ruc": company.ruc}


@router.get("/{company_id}")
def get_company(company_id: int, db: Session = Depends(get_db)):
    company = db.query(Company).filter_by(id=company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return {"id": company.id, "name": company.name, "ruc": company.ruc, "sector": company.sector}
