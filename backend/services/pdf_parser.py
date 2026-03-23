import pdfplumber
import re
from typing import Optional


def clean_number(val: str) -> float:
    """Converts string like '1,234,567' or '(1,234)' to float."""
    if not val:
        return 0.0
    val = str(val).strip()
    negative = val.startswith('(') or val.startswith('-')
    val = re.sub(r'[(),\s]', '', val)
    val = val.replace(',', '')
    try:
        result = float(val)
        return -result if negative else result
    except ValueError:
        return 0.0


def find_value_by_label(lines: list, label: str, search_range: int = 3) -> float:
    """Find a numeric value near a label in extracted text lines."""
    label_lower = label.lower()
    for i, line in enumerate(lines):
        if label_lower in line.lower():
            # Check same line and next few lines for a number
            for j in range(i, min(i + search_range + 1, len(lines))):
                numbers = re.findall(r'[\(\-]?[\d,]+\.?\d*\)?', lines[j])
                for num in reversed(numbers):
                    val = clean_number(num)
                    if val != 0:
                        return val
    return 0.0


def parse_balance_sheet(text: str) -> dict:
    """Parse balance sheet (Estado de Situación Financiera) from PDF text."""
    lines = [l.strip() for l in text.split('\n') if l.strip()]

    def fv(label):
        return find_value_by_label(lines, label)

    return {
        "caja_y_equivalentes": fv("caja y bancos") or fv("efectivo y equivalentes") or fv("caja"),
        "cuentas_por_cobrar": fv("cuentas por cobrar comerciales") or fv("cuentas por cobrar"),
        "inventarios": fv("inventarios") or fv("existencias") or fv("mercaderías"),
        "otros_activos_corrientes": fv("otros activos corrientes") or fv("gastos pagados por anticipado"),
        "total_activo_corriente": fv("total activo corriente") or fv("total del activo corriente"),
        "inmuebles_maquinaria_equipo": fv("inmuebles maquinaria") or fv("propiedad planta") or fv("activo fijo"),
        "depreciacion_acumulada": fv("depreciación acumulada") or fv("depreciacion"),
        "intangibles": fv("intangibles") or fv("activos intangibles"),
        "otros_activos_no_corrientes": fv("otros activos no corrientes"),
        "total_activo_no_corriente": fv("total activo no corriente") or fv("total del activo no corriente"),
        "total_activo": fv("total activo") or fv("total del activo") or fv("total activos"),
        "obligaciones_financieras_cp": fv("obligaciones financieras") or fv("préstamos bancarios") or fv("deudas financieras corto"),
        "cuentas_por_pagar": fv("cuentas por pagar comerciales") or fv("cuentas por pagar"),
        "otros_pasivos_corrientes": fv("otros pasivos corrientes") or fv("otras cuentas por pagar"),
        "total_pasivo_corriente": fv("total pasivo corriente") or fv("total del pasivo corriente"),
        "obligaciones_financieras_lp": fv("deudas largo plazo") or fv("obligaciones largo") or fv("deudas financieras largo"),
        "otros_pasivos_no_corrientes": fv("otros pasivos no corrientes"),
        "total_pasivo_no_corriente": fv("total pasivo no corriente") or fv("total del pasivo no corriente"),
        "total_pasivo": fv("total pasivo") or fv("total del pasivo") or fv("total pasivos"),
        "capital_social": fv("capital social") or fv("capital"),
        "reservas": fv("reservas") or fv("reserva legal"),
        "resultados_acumulados": fv("resultados acumulados") or fv("utilidades acumuladas"),
        "utilidad_ejercicio": fv("utilidad del ejercicio") or fv("resultado del ejercicio") or fv("utilidad neta"),
        "total_patrimonio": fv("total patrimonio") or fv("total del patrimonio") or fv("patrimonio neto"),
    }


def parse_income_statement(text: str) -> dict:
    """Parse income statement (Estado de Resultados) from PDF text."""
    lines = [l.strip() for l in text.split('\n') if l.strip()]

    def fv(label):
        return find_value_by_label(lines, label)

    ventas = fv("ventas netas") or fv("ingresos de actividades") or fv("ingresos") or fv("ventas")
    costo = fv("costo de ventas") or fv("costo de servicios") or fv("costo")
    utilidad_bruta = fv("utilidad bruta") or (ventas - abs(costo))
    gastos_adm = fv("gastos administrativos") or fv("gastos de administración")
    gastos_vta = fv("gastos de ventas") or fv("gastos de venta")
    utilidad_op = fv("utilidad operativa") or fv("utilidad de operación") or fv("resultado operativo")
    gastos_fin = fv("gastos financieros") or fv("gastos por intereses")
    otros_ing = fv("otros ingresos") or fv("ingresos financieros")
    ut_antes_imp = fv("utilidad antes de impuesto") or fv("resultado antes de impuesto")
    impuesto = fv("impuesto a la renta") or fv("impuesto a las ganancias")
    utilidad_neta = fv("utilidad neta") or fv("resultado neto") or fv("utilidad del ejercicio")

    # EBITDA estimation
    depreciation = fv("depreciación") or fv("depreciacion") or 0
    ebitda = (utilidad_op or 0) + abs(depreciation)

    return {
        "ventas_netas": ventas,
        "costo_ventas": abs(costo),
        "utilidad_bruta": utilidad_bruta,
        "gastos_administrativos": abs(gastos_adm),
        "gastos_ventas": abs(gastos_vta),
        "utilidad_operativa": utilidad_op,
        "ebitda": ebitda,
        "gastos_financieros": abs(gastos_fin),
        "otros_ingresos": otros_ing,
        "utilidad_antes_impuestos": ut_antes_imp,
        "impuesto_renta": abs(impuesto),
        "utilidad_neta": utilidad_neta,
    }


def parse_cash_flow(text: str) -> dict:
    """Parse cash flow statement (Estado de Flujos de Efectivo)."""
    lines = [l.strip() for l in text.split('\n') if l.strip()]

    def fv(label):
        return find_value_by_label(lines, label)

    return {
        "flujo_operativo": fv("actividades de operación") or fv("flujos de operación") or fv("efectivo neto de operación"),
        "flujo_inversion": fv("actividades de inversión") or fv("flujos de inversión") or fv("efectivo neto de inversión"),
        "flujo_financiero": fv("actividades de financiación") or fv("flujos de financiamiento") or fv("efectivo neto financiero"),
        "flujo_neto": fv("aumento neto") or fv("disminución neta") or fv("variación neta de efectivo"),
    }


def extract_year_from_filename(filename: str) -> Optional[int]:
    """Extract year from filename like 'EEFF 2023.pdf'."""
    match = re.search(r'(20\d{2})', filename)
    if match:
        return int(match.group(1))
    return None


def determine_statement_type(text: str, filename: str) -> str:
    """Determine if the PDF contains balance sheet, income statement, or cash flow."""
    text_lower = text.lower()
    filename_lower = filename.lower()

    if 'dj' in filename_lower or 'declaración jurada' in text_lower or 'declaracion jurada' in text_lower:
        return 'dj_anual'
    if 'eeff' in filename_lower or 'estado financiero' in text_lower:
        return 'eeff'
    return 'eeff'


def parse_pdf_file(file_path: str, filename: str) -> dict:
    """Main function to parse a PDF and extract financial data."""
    result = {
        "filename": filename,
        "year": extract_year_from_filename(filename),
        "file_type": "eeff",
        "raw_text": "",
        "balance_sheet": {},
        "income_statement": {},
        "cash_flow": {},
        "pages": 0,
    }

    try:
        with pdfplumber.open(file_path) as pdf:
            result["pages"] = len(pdf.pages)
            full_text = ""
            for page in pdf.pages:
                text = page.extract_text() or ""
                full_text += text + "\n"

            result["raw_text"] = full_text
            result["file_type"] = determine_statement_type(full_text, filename)

            # Parse all statement types from the full text
            result["balance_sheet"] = parse_balance_sheet(full_text)
            result["income_statement"] = parse_income_statement(full_text)
            result["cash_flow"] = parse_cash_flow(full_text)

    except Exception as e:
        result["error"] = str(e)

    return result
