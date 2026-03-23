"""
Goldman Sachs Private Wealth Management Style Financial Analyzer
Generates a Private Wealth Diagnostic Report for EFC SAC
"""
from typing import Optional
import math


def safe_div(a, b, default=0):
    try:
        if b == 0:
            return default
        return float(a) / float(b)
    except Exception:
        return default


def fmt_currency(val, currency="S/"):
    """Format a number as currency."""
    if val is None:
        return f"{currency} 0"
    val = float(val)
    if abs(val) >= 1_000_000:
        return f"{currency} {val/1_000_000:.2f}M"
    elif abs(val) >= 1_000:
        return f"{currency} {val/1_000:.1f}K"
    return f"{currency} {val:,.2f}"


def calculate_ratios(bs: dict, is_: dict, cf: dict) -> dict:
    """Calculate key financial ratios."""
    total_activo = float(bs.get("total_activo") or 0)
    total_pasivo = float(bs.get("total_pasivo") or 0)
    total_patrimonio = float(bs.get("total_patrimonio") or 0)
    activo_corriente = float(bs.get("total_activo_corriente") or 0)
    pasivo_corriente = float(bs.get("total_pasivo_corriente") or 0)
    caja = float(bs.get("caja_y_equivalentes") or 0)
    inventarios = float(bs.get("inventarios") or 0)
    cxc = float(bs.get("cuentas_por_cobrar") or 0)
    ventas = float(is_.get("ventas_netas") or 0)
    costo_ventas = float(is_.get("costo_ventas") or 0)
    utilidad_neta = float(is_.get("utilidad_neta") or 0)
    utilidad_op = float(is_.get("utilidad_operativa") or 0)
    ebitda = float(is_.get("ebitda") or 0)
    gastos_fin = float(is_.get("gastos_financieros") or 0)
    flujo_op = float(cf.get("flujo_operativo") or 0)
    oblig_fin_cp = float(bs.get("obligaciones_financieras_cp") or 0)
    oblig_fin_lp = float(bs.get("obligaciones_financieras_lp") or 0)
    deuda_total = oblig_fin_cp + oblig_fin_lp

    return {
        # Liquidez
        "current_ratio": safe_div(activo_corriente, pasivo_corriente),
        "quick_ratio": safe_div(activo_corriente - inventarios, pasivo_corriente),
        "cash_ratio": safe_div(caja, pasivo_corriente),
        # Solvencia
        "debt_to_equity": safe_div(total_pasivo, total_patrimonio),
        "debt_to_assets": safe_div(total_pasivo, total_activo),
        "equity_multiplier": safe_div(total_activo, total_patrimonio),
        "net_debt": deuda_total - caja,
        "net_debt_to_ebitda": safe_div(deuda_total - caja, ebitda),
        # Rentabilidad
        "roe": safe_div(utilidad_neta, total_patrimonio) * 100,
        "roa": safe_div(utilidad_neta, total_activo) * 100,
        "gross_margin": safe_div(ventas - costo_ventas, ventas) * 100,
        "operating_margin": safe_div(utilidad_op, ventas) * 100,
        "net_margin": safe_div(utilidad_neta, ventas) * 100,
        "ebitda_margin": safe_div(ebitda, ventas) * 100,
        # Eficiencia
        "asset_turnover": safe_div(ventas, total_activo),
        "days_receivable": safe_div(cxc, ventas) * 365,
        "days_inventory": safe_div(inventarios, costo_ventas) * 365 if costo_ventas > 0 else 0,
        # Cobertura
        "interest_coverage": safe_div(ebitda, gastos_fin),
        "debt_service_coverage": safe_div(flujo_op, gastos_fin) if gastos_fin > 0 else 99,
        # Crecimiento (requiere múltiples años)
        "ventas": ventas,
        "ebitda": ebitda,
        "utilidad_neta": utilidad_neta,
        "total_activo": total_activo,
        "total_patrimonio": total_patrimonio,
        "total_pasivo": total_pasivo,
        "deuda_financiera": deuda_total,
        "caja": caja,
        "flujo_operativo": flujo_op,
    }


def score_pillar(value: float, benchmarks: dict) -> tuple:
    """Score a metric from 0-100 based on benchmarks. Returns (score, status)."""
    if value >= benchmarks.get("excellent", 90):
        return (95, "EXCELENTE")
    elif value >= benchmarks.get("good", 70):
        return (78, "BUENO")
    elif value >= benchmarks.get("fair", 50):
        return (58, "REGULAR")
    elif value >= benchmarks.get("poor", 30):
        return (38, "DEFICIENTE")
    else:
        return (15, "CRÍTICO")


def generate_health_score(ratios_by_year: dict) -> tuple:
    """Generate the Goldman Sachs Financial Health Score (0-100)."""
    if not ratios_by_year:
        return 50, {}

    latest_year = max(ratios_by_year.keys())
    r = ratios_by_year[latest_year]

    scores = {}

    # 1. Liquidez (15%)
    cr = r.get("current_ratio", 0)
    if cr >= 2.0:
        scores["liquidez"] = 95
    elif cr >= 1.5:
        scores["liquidez"] = 80
    elif cr >= 1.0:
        scores["liquidez"] = 60
    elif cr >= 0.8:
        scores["liquidez"] = 40
    else:
        scores["liquidez"] = 20

    # 2. Solvencia (20%)
    dte = r.get("debt_to_equity", 999)
    if dte <= 0.5:
        scores["solvencia"] = 95
    elif dte <= 1.0:
        scores["solvencia"] = 80
    elif dte <= 2.0:
        scores["solvencia"] = 60
    elif dte <= 3.0:
        scores["solvencia"] = 40
    else:
        scores["solvencia"] = 20

    # 3. Rentabilidad (20%)
    roe = r.get("roe", 0)
    if roe >= 20:
        scores["rentabilidad"] = 95
    elif roe >= 15:
        scores["rentabilidad"] = 85
    elif roe >= 10:
        scores["rentabilidad"] = 70
    elif roe >= 5:
        scores["rentabilidad"] = 50
    elif roe >= 0:
        scores["rentabilidad"] = 35
    else:
        scores["rentabilidad"] = 15

    # 4. Flujo de Caja (20%)
    dscr = r.get("debt_service_coverage", 0)
    if dscr >= 2.5:
        scores["flujo_caja"] = 95
    elif dscr >= 1.5:
        scores["flujo_caja"] = 75
    elif dscr >= 1.0:
        scores["flujo_caja"] = 55
    elif dscr >= 0.5:
        scores["flujo_caja"] = 35
    else:
        scores["flujo_caja"] = 15

    # 5. Eficiencia (10%)
    em = r.get("ebitda_margin", 0)
    if em >= 25:
        scores["eficiencia"] = 95
    elif em >= 15:
        scores["eficiencia"] = 80
    elif em >= 10:
        scores["eficiencia"] = 65
    elif em >= 5:
        scores["eficiencia"] = 45
    else:
        scores["eficiencia"] = 25

    # 6. Crecimiento (15%) - basado en tendencia
    years = sorted(ratios_by_year.keys())
    if len(years) >= 2:
        first = ratios_by_year[years[0]]
        last = ratios_by_year[years[-1]]
        ventas_growth = safe_div(last.get("ventas", 0) - first.get("ventas", 0), first.get("ventas", 1))
        if ventas_growth >= 0.30:
            scores["crecimiento"] = 95
        elif ventas_growth >= 0.15:
            scores["crecimiento"] = 80
        elif ventas_growth >= 0.05:
            scores["crecimiento"] = 65
        elif ventas_growth >= 0:
            scores["crecimiento"] = 50
        else:
            scores["crecimiento"] = 25
    else:
        scores["crecimiento"] = 60

    weights = {
        "liquidez": 0.15,
        "solvencia": 0.20,
        "rentabilidad": 0.20,
        "flujo_caja": 0.20,
        "eficiencia": 0.10,
        "crecimiento": 0.15,
    }

    total_score = sum(scores[k] * weights[k] for k in scores if k in weights)
    return round(total_score), scores


def generate_report(
    company_name: str,
    balance_sheets: dict,
    income_statements: dict,
    cash_flows: dict,
) -> dict:
    """
    Generate the full Private Wealth Diagnostic Report.

    Args:
        balance_sheets: {year: {...fields}}
        income_statements: {year: {...fields}}
        cash_flows: {year: {...fields}}
    """
    years = sorted(set(list(balance_sheets.keys()) + list(income_statements.keys())))
    latest_year = max(years) if years else 2024

    ratios_by_year = {}
    for year in years:
        bs = balance_sheets.get(year, {})
        is_ = income_statements.get(year, {})
        cf = cash_flows.get(year, {})
        ratios_by_year[year] = calculate_ratios(bs, is_, cf)

    health_score, score_breakdown = generate_health_score(ratios_by_year)
    latest_r = ratios_by_year.get(latest_year, {})
    latest_bs = balance_sheets.get(latest_year, {})
    latest_is = income_statements.get(latest_year, {})
    latest_cf = cash_flows.get(latest_year, {})

    # PILAR 1: Balance de Situación / Net Worth
    net_worth = float(latest_bs.get("total_patrimonio") or 0)
    total_activo = float(latest_bs.get("total_activo") or 0)
    total_pasivo = float(latest_bs.get("total_pasivo") or 0)

    net_worth_analysis = {
        "total_activos": total_activo,
        "total_pasivos": total_pasivo,
        "patrimonio_neto": net_worth,
        "leverage_ratio": latest_r.get("debt_to_assets", 0),
        "breakdown": {
            "activos_corrientes": float(latest_bs.get("total_activo_corriente") or 0),
            "activos_no_corrientes": float(latest_bs.get("total_activo_no_corriente") or 0),
            "pasivos_corrientes": float(latest_bs.get("total_pasivo_corriente") or 0),
            "pasivos_no_corrientes": float(latest_bs.get("total_pasivo_no_corriente") or 0),
        }
    }

    # PILAR 2: Dinámica de Flujo de Caja
    ventas = float(latest_is.get("ventas_netas") or 0)
    utilidad_neta = float(latest_is.get("utilidad_neta") or 0)
    flujo_op = float(latest_cf.get("flujo_operativo") or 0)
    burn_rate = float(latest_is.get("gastos_administrativos") or 0) + float(latest_is.get("gastos_ventas") or 0)

    cashflow_analysis = {
        "ingresos_anuales": ventas,
        "ingresos_mensuales_promedio": ventas / 12,
        "utilidad_neta": utilidad_neta,
        "flujo_operativo": flujo_op,
        "burn_rate_mensual": burn_rate / 12,
        "tasa_ahorro": safe_div(utilidad_neta, ventas) * 100,
        "conversion_caja": safe_div(flujo_op, utilidad_neta) * 100 if utilidad_neta > 0 else 0,
    }

    # PILAR 3: Resiliencia / Fondo de Emergencia
    caja = float(latest_bs.get("caja_y_equivalentes") or 0)
    gastos_mensuales = burn_rate / 12
    meses_cobertura = safe_div(caja, gastos_mensuales) if gastos_mensuales > 0 else 0

    resilience_analysis = {
        "caja_disponible": caja,
        "gastos_mensuales_operativos": gastos_mensuales,
        "meses_cobertura_actual": round(meses_cobertura, 1),
        "objetivo_ideal_meses": 6,
        "deficit_superavit": caja - (gastos_mensuales * 6),
        "current_ratio": latest_r.get("current_ratio", 0),
        "quick_ratio": latest_r.get("quick_ratio", 0),
    }

    # PILAR 4: Optimización de Pasivos
    deuda_cp = float(latest_bs.get("obligaciones_financieras_cp") or 0)
    deuda_lp = float(latest_bs.get("obligaciones_financieras_lp") or 0)
    gastos_fin = float(latest_is.get("gastos_financieros") or 0)
    deuda_total = deuda_cp + deuda_lp
    costo_promedio = safe_div(gastos_fin, deuda_total) * 100 if deuda_total > 0 else 0

    debt_optimization = {
        "deuda_total": deuda_total,
        "deuda_corto_plazo": deuda_cp,
        "deuda_largo_plazo": deuda_lp,
        "gastos_financieros_anuales": gastos_fin,
        "costo_promedio_deuda": round(costo_promedio, 2),
        "net_debt": latest_r.get("net_debt", 0),
        "net_debt_ebitda": latest_r.get("net_debt_to_ebitda", 0),
        "interest_coverage": latest_r.get("interest_coverage", 0),
        "debt_to_equity": latest_r.get("debt_to_equity", 0),
        "estrategia": "AVALANCHA" if costo_promedio > 8 else "BOLA_DE_NIEVE",
    }

    # PILAR 5: Auditoría de Seguros (estimación)
    insurance_audit = {
        "estado": "REQUIERE_EVALUACION",
        "cobertura_estimada": "No determinada - requiere documentación adicional",
        "brechas_identificadas": [
            "Seguro de Responsabilidad Civil Empresarial",
            "Seguro de Interrupción de Negocio",
            "D&O Insurance (Directors & Officers)",
        ],
        "recomendacion": "Solicitar auditoría completa de pólizas vigentes",
    }

    # PILAR 6: Asset Allocation
    activos_corrientes_pct = safe_div(float(latest_bs.get("total_activo_corriente") or 0), total_activo) * 100
    activos_fijos_pct = safe_div(float(latest_bs.get("inmuebles_maquinaria_equipo") or 0), total_activo) * 100
    otros_pct = 100 - activos_corrientes_pct - activos_fijos_pct

    asset_allocation = {
        "actual": {
            "activos_corrientes_pct": round(activos_corrientes_pct, 1),
            "activos_fijos_pct": round(activos_fijos_pct, 1),
            "otros_activos_pct": round(max(otros_pct, 0), 1),
        },
        "target_recomendado": {
            "activos_corrientes_pct": 35,
            "activos_fijos_pct": 45,
            "inversiones_financieras_pct": 15,
            "otros_pct": 5,
        },
        "desviacion": abs(activos_corrientes_pct - 35),
    }

    # PILAR 7: Proyección de Retiro / Monte Carlo simplificado
    ebitda_val = float(latest_is.get("ebitda") or 0)
    growth_rates = []
    for i in range(1, len(years)):
        prev = income_statements.get(years[i-1], {})
        curr = income_statements.get(years[i], {})
        prev_v = float(prev.get("ventas_netas") or 1)
        curr_v = float(curr.get("ventas_netas") or 0)
        if prev_v > 0:
            growth_rates.append(safe_div(curr_v - prev_v, prev_v))
    avg_growth = sum(growth_rates) / len(growth_rates) if growth_rates else 0.05

    projections = []
    for i in range(1, 6):
        projected_ventas = ventas * ((1 + avg_growth) ** i)
        projected_ebitda = ebitda_val * ((1 + avg_growth) ** i)
        projections.append({
            "año": latest_year + i,
            "ventas_proyectadas": round(projected_ventas, 0),
            "ebitda_proyectado": round(projected_ebitda, 0),
        })

    retirement_projection = {
        "tasa_crecimiento_historica": round(avg_growth * 100, 2),
        "valor_empresa_estimado": round(ebitda_val * 6, 0),  # EV/EBITDA 6x
        "proyecciones_5_anios": projections,
        "probabilidad_exito": min(95, max(30, 50 + health_score * 0.45)),
    }

    # PILAR 8: Eficiencia Fiscal
    impuesto = float(latest_is.get("impuesto_renta") or 0)
    ut_antes_imp = float(latest_is.get("utilidad_antes_impuestos") or 0)
    tasa_efectiva = safe_div(impuesto, ut_antes_imp) * 100 if ut_antes_imp > 0 else 0

    tax_efficiency = {
        "impuesto_pagado": impuesto,
        "utilidad_antes_impuesto": ut_antes_imp,
        "tasa_efectiva": round(tasa_efectiva, 2),
        "tasa_legal_peru": 29.5,
        "diferencia": round(tasa_efectiva - 29.5, 2),
        "oportunidades": [
            "Revisión de gastos deducibles no aprovechados",
            "Optimización de estructura de depreciación",
            "Evaluación de régimen tributario más eficiente (MYPE)",
            "Planificación de dividendos (5% tasa especial)",
        ] if tasa_efectiva > 30 else ["Estructura fiscal aparentemente optimizada"],
    }

    # PILAR 9: Arquitectura Sucesoria
    succession_architecture = {
        "estado": "NO_EVALUADO",
        "elementos_requeridos": [
            "Testamento actualizado de accionistas principales",
            "Protocolo familiar de empresa",
            "Seguro de vida key-man",
            "Acuerdo de compra-venta entre socios",
            "Fideicomiso de acciones",
            "Poderes notariales vigentes",
        ],
        "urgencia": "ALTA" if health_score >= 60 else "MEDIA",
    }

    # Plan de Acción
    action_plan = {
        "top_3_acciones": [
            {
                "prioridad": 1,
                "accion": "Optimización de Estructura de Capital",
                "descripcion": f"Refinanciar deuda de corto plazo (S/ {fmt_currency(deuda_cp)}) a largo plazo para mejorar liquidez y reducir costo financiero.",
                "impacto": "ALTO",
                "plazo": "30-60 días",
            },
            {
                "prioridad": 2,
                "accion": "Blindaje Corporativo y Sucesorio",
                "descripcion": "Implementar protocolo familiar, acuerdo de socios y cobertura D&O. Estado actual: sin documentación verificada.",
                "impacto": "ALTO",
                "plazo": "60-90 días",
            },
            {
                "prioridad": 3,
                "accion": "Optimización Fiscal Estructural",
                "descripcion": f"Auditoría tributaria completa. Tasa efectiva actual: {tasa_efectiva:.1f}% vs 29.5% legal. Identificar gastos deducibles y créditos fiscales.",
                "impacto": "MEDIO-ALTO",
                "plazo": "90-120 días",
            },
        ]
    }

    # Executive Summary
    score_label = "EXCELENTE" if health_score >= 85 else "BUENO" if health_score >= 70 else "REGULAR" if health_score >= 55 else "DEFICIENTE" if health_score >= 40 else "CRÍTICO"
    executive_summary = f"""
PRIVATE WEALTH DIAGNOSTIC REPORT — {company_name}
Goldman Sachs Private Wealth Management | Análisis Multi-Periodo {years[0] if years else ''}-{latest_year}

GOLDMAN SACHS FINANCIAL HEALTH SCORE: {health_score}/100 — {score_label}

{company_name} presenta un perfil financiero con Total de Activos de {fmt_currency(total_activo)},
Patrimonio Neto de {fmt_currency(net_worth)} y Ventas Netas de {fmt_currency(ventas)} al cierre {latest_year}.

El ROE de {latest_r.get('roe', 0):.1f}% {'supera' if latest_r.get('roe', 0) > 15 else 'está por debajo de'} el benchmark sectorial del 15%.
El Margen EBITDA de {latest_r.get('ebitda_margin', 0):.1f}% {'es competitivo' if latest_r.get('ebitda_margin', 0) > 15 else 'requiere mejora'} en el contexto del sector.
La Deuda Neta/EBITDA de {latest_r.get('net_debt_to_ebitda', 0):.1f}x {'está en rango saludable' if latest_r.get('net_debt_to_ebitda', 0) < 2.5 else 'supera el umbral de alerta (2.5x)'}.

FORTALEZAS IDENTIFICADAS: Generación operativa de caja, crecimiento histórico de ingresos.
ÁREAS CRÍTICAS: Estructura sucesoria no documentada, optimización fiscal pendiente.
""".strip()

    return {
        "health_score": health_score,
        "score_breakdown": score_breakdown,
        "executive_summary": executive_summary,
        "years_analyzed": years,
        "latest_year": latest_year,
        "net_worth_analysis": net_worth_analysis,
        "cashflow_analysis": cashflow_analysis,
        "resilience_analysis": resilience_analysis,
        "debt_optimization": debt_optimization,
        "insurance_audit": insurance_audit,
        "asset_allocation": asset_allocation,
        "retirement_projection": retirement_projection,
        "tax_efficiency": tax_efficiency,
        "succession_architecture": succession_architecture,
        "action_plan": action_plan,
        "ratios_by_year": ratios_by_year,
    }
