from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Company, BalanceSheet, IncomeStatement, CashFlow, AnalysisReport
from services.financial_analyzer import generate_report
import json

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


def bs_to_dict(bs: BalanceSheet) -> dict:
    return {c.name: float(getattr(bs, c.name) or 0) for c in bs.__table__.columns if c.name not in ("id", "company_id", "year", "created_at")}


def is_to_dict(is_: IncomeStatement) -> dict:
    return {c.name: float(getattr(is_, c.name) or 0) for c in is_.__table__.columns if c.name not in ("id", "company_id", "year", "created_at")}


def cf_to_dict(cf: CashFlow) -> dict:
    return {c.name: float(getattr(cf, c.name) or 0) for c in cf.__table__.columns if c.name not in ("id", "company_id", "year", "created_at")}


@router.post("/generate/{company_id}")
def generate_analysis(company_id: int, db: Session = Depends(get_db)):
    """Generate the full Goldman Sachs Private Wealth Diagnostic Report."""
    company = db.query(Company).filter_by(id=company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    balance_sheets = {bs.year: bs_to_dict(bs) for bs in db.query(BalanceSheet).filter_by(company_id=company_id).all()}
    income_statements = {is_.year: is_to_dict(is_) for is_ in db.query(IncomeStatement).filter_by(company_id=company_id).all()}
    cash_flows = {cf.year: cf_to_dict(cf) for cf in db.query(CashFlow).filter_by(company_id=company_id).all()}

    if not balance_sheets and not income_statements:
        raise HTTPException(status_code=400, detail="No financial data found. Please upload EEFF files first.")

    report_data = generate_report(
        company_name=company.name,
        balance_sheets=balance_sheets,
        income_statements=income_statements,
        cash_flows=cash_flows,
    )

    # Save report
    existing = db.query(AnalysisReport).filter_by(company_id=company_id).order_by(AnalysisReport.generated_at.desc()).first()
    latest_year = report_data.get("latest_year")

    report = AnalysisReport(
        company_id=company_id,
        year=latest_year,
        health_score=report_data["health_score"],
        executive_summary=report_data["executive_summary"],
        net_worth_analysis=report_data["net_worth_analysis"],
        cashflow_analysis=report_data["cashflow_analysis"],
        resilience_analysis=report_data["resilience_analysis"],
        debt_optimization=report_data["debt_optimization"],
        insurance_audit=report_data["insurance_audit"],
        asset_allocation=report_data["asset_allocation"],
        retirement_projection=report_data["retirement_projection"],
        tax_efficiency=report_data["tax_efficiency"],
        succession_architecture=report_data["succession_architecture"],
        action_plan=report_data["action_plan"],
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return {**report_data, "report_id": report.id}


@router.get("/report/{company_id}")
def get_latest_report(company_id: int, db: Session = Depends(get_db)):
    """Get the latest analysis report for a company."""
    report = db.query(AnalysisReport).filter_by(company_id=company_id).order_by(AnalysisReport.generated_at.desc()).first()
    if not report:
        raise HTTPException(status_code=404, detail="No report found. Generate analysis first.")

    # Also include raw financial data
    balance_sheets = {bs.year: bs_to_dict(bs) for bs in db.query(BalanceSheet).filter_by(company_id=company_id).all()}
    income_statements = {is_.year: is_to_dict(is_) for is_ in db.query(IncomeStatement).filter_by(company_id=company_id).all()}
    cash_flows = {cf.year: cf_to_dict(cf) for cf in db.query(CashFlow).filter_by(company_id=company_id).all()}

    return {
        "report_id": report.id,
        "generated_at": report.generated_at.isoformat() if report.generated_at else None,
        "health_score": report.health_score,
        "executive_summary": report.executive_summary,
        "net_worth_analysis": report.net_worth_analysis,
        "cashflow_analysis": report.cashflow_analysis,
        "resilience_analysis": report.resilience_analysis,
        "debt_optimization": report.debt_optimization,
        "insurance_audit": report.insurance_audit,
        "asset_allocation": report.asset_allocation,
        "retirement_projection": report.retirement_projection,
        "tax_efficiency": report.tax_efficiency,
        "succession_architecture": report.succession_architecture,
        "action_plan": report.action_plan,
        "balance_sheets": balance_sheets,
        "income_statements": income_statements,
        "cash_flows": cash_flows,
    }


@router.get("/financials/{company_id}")
def get_financials(company_id: int, db: Session = Depends(get_db)):
    """Get raw financial data for all years."""
    balance_sheets = {str(bs.year): bs_to_dict(bs) for bs in db.query(BalanceSheet).filter_by(company_id=company_id).order_by(BalanceSheet.year).all()}
    income_statements = {str(is_.year): is_to_dict(is_) for is_ in db.query(IncomeStatement).filter_by(company_id=company_id).order_by(IncomeStatement.year).all()}
    cash_flows = {str(cf.year): cf_to_dict(cf) for cf in db.query(CashFlow).filter_by(company_id=company_id).order_by(CashFlow.year).all()}

    return {
        "balance_sheets": balance_sheets,
        "income_statements": income_statements,
        "cash_flows": cash_flows,
        "years_available": sorted(set(list(balance_sheets.keys()) + list(income_statements.keys()))),
    }
