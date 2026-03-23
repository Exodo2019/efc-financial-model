from sqlalchemy import Column, Integer, String, Numeric, Text, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Company(Base):
    __tablename__ = "companies"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    ruc = Column(String(20))
    sector = Column(String(100))
    created_at = Column(DateTime, server_default=func.now())

    files = relationship("FinancialFile", back_populates="company")
    balance_sheets = relationship("BalanceSheet", back_populates="company")
    income_statements = relationship("IncomeStatement", back_populates="company")
    cash_flows = relationship("CashFlow", back_populates="company")
    reports = relationship("AnalysisReport", back_populates="company")


class FinancialFile(Base):
    __tablename__ = "financial_files"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"))
    file_name = Column(String(255), nullable=False)
    file_type = Column(String(50), nullable=False)
    year = Column(Integer, nullable=False)
    file_path = Column(Text)
    raw_text = Column(Text)
    parsed_data = Column(JSON)
    uploaded_at = Column(DateTime, server_default=func.now())

    company = relationship("Company", back_populates="files")


class BalanceSheet(Base):
    __tablename__ = "balance_sheets"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"))
    year = Column(Integer, nullable=False)
    caja_y_equivalentes = Column(Numeric(15, 2), default=0)
    cuentas_por_cobrar = Column(Numeric(15, 2), default=0)
    inventarios = Column(Numeric(15, 2), default=0)
    otros_activos_corrientes = Column(Numeric(15, 2), default=0)
    total_activo_corriente = Column(Numeric(15, 2), default=0)
    inmuebles_maquinaria_equipo = Column(Numeric(15, 2), default=0)
    depreciacion_acumulada = Column(Numeric(15, 2), default=0)
    intangibles = Column(Numeric(15, 2), default=0)
    otros_activos_no_corrientes = Column(Numeric(15, 2), default=0)
    total_activo_no_corriente = Column(Numeric(15, 2), default=0)
    total_activo = Column(Numeric(15, 2), default=0)
    obligaciones_financieras_cp = Column(Numeric(15, 2), default=0)
    cuentas_por_pagar = Column(Numeric(15, 2), default=0)
    otros_pasivos_corrientes = Column(Numeric(15, 2), default=0)
    total_pasivo_corriente = Column(Numeric(15, 2), default=0)
    obligaciones_financieras_lp = Column(Numeric(15, 2), default=0)
    otros_pasivos_no_corrientes = Column(Numeric(15, 2), default=0)
    total_pasivo_no_corriente = Column(Numeric(15, 2), default=0)
    total_pasivo = Column(Numeric(15, 2), default=0)
    capital_social = Column(Numeric(15, 2), default=0)
    reservas = Column(Numeric(15, 2), default=0)
    resultados_acumulados = Column(Numeric(15, 2), default=0)
    utilidad_ejercicio = Column(Numeric(15, 2), default=0)
    total_patrimonio = Column(Numeric(15, 2), default=0)
    created_at = Column(DateTime, server_default=func.now())

    company = relationship("Company", back_populates="balance_sheets")


class IncomeStatement(Base):
    __tablename__ = "income_statements"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"))
    year = Column(Integer, nullable=False)
    ventas_netas = Column(Numeric(15, 2), default=0)
    costo_ventas = Column(Numeric(15, 2), default=0)
    utilidad_bruta = Column(Numeric(15, 2), default=0)
    gastos_administrativos = Column(Numeric(15, 2), default=0)
    gastos_ventas = Column(Numeric(15, 2), default=0)
    utilidad_operativa = Column(Numeric(15, 2), default=0)
    ebitda = Column(Numeric(15, 2), default=0)
    gastos_financieros = Column(Numeric(15, 2), default=0)
    otros_ingresos = Column(Numeric(15, 2), default=0)
    utilidad_antes_impuestos = Column(Numeric(15, 2), default=0)
    impuesto_renta = Column(Numeric(15, 2), default=0)
    utilidad_neta = Column(Numeric(15, 2), default=0)
    created_at = Column(DateTime, server_default=func.now())

    company = relationship("Company", back_populates="income_statements")


class CashFlow(Base):
    __tablename__ = "cash_flows"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"))
    year = Column(Integer, nullable=False)
    flujo_operativo = Column(Numeric(15, 2), default=0)
    flujo_inversion = Column(Numeric(15, 2), default=0)
    flujo_financiero = Column(Numeric(15, 2), default=0)
    flujo_neto = Column(Numeric(15, 2), default=0)
    created_at = Column(DateTime, server_default=func.now())

    company = relationship("Company", back_populates="cash_flows")


class AnalysisReport(Base):
    __tablename__ = "analysis_reports"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"))
    year = Column(Integer)
    health_score = Column(Integer)
    executive_summary = Column(Text)
    net_worth_analysis = Column(JSON)
    cashflow_analysis = Column(JSON)
    resilience_analysis = Column(JSON)
    debt_optimization = Column(JSON)
    insurance_audit = Column(JSON)
    asset_allocation = Column(JSON)
    retirement_projection = Column(JSON)
    tax_efficiency = Column(JSON)
    succession_architecture = Column(JSON)
    action_plan = Column(JSON)
    full_report = Column(Text)
    generated_at = Column(DateTime, server_default=func.now())

    company = relationship("Company", back_populates="reports")
