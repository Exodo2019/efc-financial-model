import os
import shutil
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Company, FinancialFile, BalanceSheet, IncomeStatement, CashFlow
from services.pdf_parser import parse_pdf_file, extract_year_from_filename

router = APIRouter(prefix="/api/upload", tags=["upload"])

UPLOAD_DIR = "./uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.post("/")
async def upload_financial_file(
    file: UploadFile = File(...),
    company_id: int = Form(1),
    file_type: str = Form("eeff"),
    year: int = Form(None),
    db: Session = Depends(get_db),
):
    """Upload a financial statement PDF and parse it into the database."""
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted")

    # Save file
    safe_name = file.filename.replace(" ", "_")
    file_path = os.path.join(UPLOAD_DIR, f"{company_id}_{safe_name}")
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Parse PDF
    parsed = parse_pdf_file(file_path, file.filename)
    detected_year = year or parsed.get("year")

    if not detected_year:
        raise HTTPException(status_code=400, detail="Cannot determine year from filename. Include year in filename (e.g., 'EEFF 2023.pdf')")

    # Save file record
    db_file = FinancialFile(
        company_id=company_id,
        file_name=file.filename,
        file_type=file_type or parsed.get("file_type", "eeff"),
        year=detected_year,
        file_path=file_path,
        raw_text=parsed.get("raw_text", "")[:10000],
        parsed_data=parsed,
    )
    db.add(db_file)

    # Upsert Balance Sheet
    if parsed.get("balance_sheet"):
        bs_data = parsed["balance_sheet"]
        existing_bs = db.query(BalanceSheet).filter_by(company_id=company_id, year=detected_year).first()
        if existing_bs:
            for k, v in bs_data.items():
                if hasattr(existing_bs, k):
                    setattr(existing_bs, k, v or 0)
        else:
            bs_obj = BalanceSheet(company_id=company_id, year=detected_year, **{k: v or 0 for k, v in bs_data.items() if k != 'error'})
            db.add(bs_obj)

    # Upsert Income Statement
    if parsed.get("income_statement"):
        is_data = parsed["income_statement"]
        existing_is = db.query(IncomeStatement).filter_by(company_id=company_id, year=detected_year).first()
        if existing_is:
            for k, v in is_data.items():
                if hasattr(existing_is, k):
                    setattr(existing_is, k, v or 0)
        else:
            is_obj = IncomeStatement(company_id=company_id, year=detected_year, **{k: v or 0 for k, v in is_data.items() if k != 'error'})
            db.add(is_obj)

    # Upsert Cash Flow
    if parsed.get("cash_flow"):
        cf_data = parsed["cash_flow"]
        existing_cf = db.query(CashFlow).filter_by(company_id=company_id, year=detected_year).first()
        if existing_cf:
            for k, v in cf_data.items():
                if hasattr(existing_cf, k):
                    setattr(existing_cf, k, v or 0)
        else:
            cf_obj = CashFlow(company_id=company_id, year=detected_year, **{k: v or 0 for k, v in cf_data.items() if k != 'error'})
            db.add(cf_obj)

    db.commit()

    return {
        "message": "File uploaded and parsed successfully",
        "file_id": db_file.id,
        "year": detected_year,
        "file_type": db_file.file_type,
        "pages": parsed.get("pages", 0),
        "parsed_data": {
            "balance_sheet_fields": len([v for v in parsed.get("balance_sheet", {}).values() if v]),
            "income_statement_fields": len([v for v in parsed.get("income_statement", {}).values() if v]),
            "cash_flow_fields": len([v for v in parsed.get("cash_flow", {}).values() if v]),
        }
    }


@router.get("/files/{company_id}")
def get_uploaded_files(company_id: int, db: Session = Depends(get_db)):
    files = db.query(FinancialFile).filter_by(company_id=company_id).order_by(FinancialFile.year.desc()).all()
    return [
        {
            "id": f.id,
            "file_name": f.file_name,
            "file_type": f.file_type,
            "year": f.year,
            "uploaded_at": f.uploaded_at.isoformat() if f.uploaded_at else None,
        }
        for f in files
    ]
