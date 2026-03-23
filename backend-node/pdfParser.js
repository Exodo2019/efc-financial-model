const pdfParse = require('pdf-parse');
const fs = require('fs');

function cleanNumber(val) {
  if (!val) return 0;
  let s = String(val).trim();
  const negative = s.startsWith('(') || s.startsWith('-');
  s = s.replace(/[(),\s]/g, '').replace(/,/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : (negative ? -Math.abs(n) : n);
}

function findValueByLabel(lines, label, searchRange = 4) {
  const labelLower = label.toLowerCase();
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].toLowerCase().includes(labelLower)) {
      for (let j = i; j < Math.min(i + searchRange + 1, lines.length); j++) {
        const nums = lines[j].match(/[\(\-]?[\d,]+\.?\d*\)?/g) || [];
        for (let k = nums.length - 1; k >= 0; k--) {
          const v = cleanNumber(nums[k]);
          if (v !== 0) return v;
        }
      }
    }
  }
  return 0;
}

function parseBalanceSheet(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const fv = (label) => findValueByLabel(lines, label);
  return {
    caja_y_equivalentes: fv('caja y bancos') || fv('efectivo y equivalentes') || fv('caja'),
    cuentas_por_cobrar: fv('cuentas por cobrar comerciales') || fv('cuentas por cobrar'),
    inventarios: fv('inventarios') || fv('existencias') || fv('mercaderías') || fv('mercancias'),
    otros_activos_corrientes: fv('otros activos corrientes') || fv('gastos pagados'),
    total_activo_corriente: fv('total activo corriente') || fv('total del activo corriente'),
    inmuebles_maquinaria_equipo: fv('inmuebles maquinaria') || fv('propiedad planta') || fv('activo fijo'),
    depreciacion_acumulada: fv('depreciación acumulada') || fv('depreciacion acumulada'),
    intangibles: fv('intangibles') || fv('activos intangibles'),
    otros_activos_no_corrientes: fv('otros activos no corrientes'),
    total_activo_no_corriente: fv('total activo no corriente') || fv('total del activo no corriente'),
    total_activo: fv('total activo') || fv('total del activo') || fv('total activos'),
    obligaciones_financieras_cp: fv('obligaciones financieras') || fv('préstamos bancarios') || fv('prestamos bancarios'),
    cuentas_por_pagar: fv('cuentas por pagar comerciales') || fv('cuentas por pagar'),
    otros_pasivos_corrientes: fv('otros pasivos corrientes') || fv('otras cuentas por pagar'),
    total_pasivo_corriente: fv('total pasivo corriente') || fv('total del pasivo corriente'),
    obligaciones_financieras_lp: fv('deudas largo plazo') || fv('obligaciones largo'),
    otros_pasivos_no_corrientes: fv('otros pasivos no corrientes'),
    total_pasivo_no_corriente: fv('total pasivo no corriente') || fv('total del pasivo no corriente'),
    total_pasivo: fv('total pasivo') || fv('total del pasivo') || fv('total pasivos'),
    capital_social: fv('capital social') || fv('capital'),
    reservas: fv('reservas') || fv('reserva legal'),
    resultados_acumulados: fv('resultados acumulados') || fv('utilidades acumuladas'),
    utilidad_ejercicio: fv('utilidad del ejercicio') || fv('resultado del ejercicio'),
    total_patrimonio: fv('total patrimonio') || fv('total del patrimonio') || fv('patrimonio neto'),
  };
}

function parseIncomeStatement(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const fv = (label) => findValueByLabel(lines, label);
  const ventas = fv('ventas netas') || fv('ingresos de actividades') || fv('ingresos') || fv('ventas');
  const costo = Math.abs(fv('costo de ventas') || fv('costo de servicios') || fv('costo'));
  const utilidad_op = fv('utilidad operativa') || fv('utilidad de operación') || fv('resultado operativo');
  const gastos_adm = Math.abs(fv('gastos administrativos') || fv('gastos de administración'));
  const depreciation = Math.abs(fv('depreciación') || fv('depreciacion') || 0);
  const ebitda = (utilidad_op || 0) + depreciation;
  return {
    ventas_netas: ventas,
    costo_ventas: costo,
    utilidad_bruta: fv('utilidad bruta') || (ventas - costo),
    gastos_administrativos: gastos_adm,
    gastos_ventas: Math.abs(fv('gastos de ventas') || fv('gastos de venta')),
    utilidad_operativa: utilidad_op,
    ebitda,
    gastos_financieros: Math.abs(fv('gastos financieros') || fv('gastos por intereses')),
    otros_ingresos: fv('otros ingresos') || fv('ingresos financieros'),
    utilidad_antes_impuestos: fv('utilidad antes de impuesto') || fv('resultado antes de impuesto'),
    impuesto_renta: Math.abs(fv('impuesto a la renta') || fv('impuesto a las ganancias')),
    utilidad_neta: fv('utilidad neta') || fv('resultado neto') || fv('utilidad del ejercicio'),
  };
}

function parseCashFlow(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const fv = (label) => findValueByLabel(lines, label);
  return {
    flujo_operativo: fv('actividades de operación') || fv('flujos de operación') || fv('efectivo neto de operación'),
    flujo_inversion: fv('actividades de inversión') || fv('flujos de inversión') || fv('actividades de inversion'),
    flujo_financiero: fv('actividades de financiación') || fv('flujos de financiamiento') || fv('financiamiento'),
    flujo_neto: fv('aumento neto') || fv('disminución neta') || fv('variación neta'),
  };
}

function extractYear(filename) {
  const match = filename.match(/(20\d{2})/);
  return match ? parseInt(match[1]) : null;
}

async function parsePDF(filePath, filename) {
  const result = {
    filename,
    year: extractYear(filename),
    file_type: filename.toLowerCase().includes('dj') ? 'dj_anual' : 'eeff',
    raw_text: '',
    balance_sheet: {},
    income_statement: {},
    cash_flow: {},
    pages: 0,
    ocr_method: 'none',
  };

  try {
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(buffer);
    result.pages = data.numpages;

    const text = data.text || '';
    const isScanned = text.trim().length < 100;

    if (!isScanned) {
      // Normal text-based PDF
      result.raw_text = text;
      result.ocr_method = 'text';
      result.balance_sheet = parseBalanceSheet(text);
      result.income_statement = parseIncomeStatement(text);
      result.cash_flow = parseCashFlow(text);
    } else {
      // Scanned PDF - try Claude OCR if key is available
      try {
        const { extractWithClaude, hasClaudeKey } = require('./claudeOCR');
        if (hasClaudeKey()) {
          console.log(`  → PDF escaneado detectado, usando Claude OCR: ${filename}`);
          const claudeResult = await extractWithClaude(filePath, filename);
          return claudeResult;
        } else {
          result.ocr_method = 'scanned_no_key';
          result.raw_text = '[PDF ESCANEADO - Configura ANTHROPIC_API_KEY en .env para extracción automática]';
          console.warn(`  ⚠️  PDF escaneado: ${filename}. Agrega ANTHROPIC_API_KEY en .env para OCR automático.`);
        }
      } catch (ocrErr) {
        result.ocr_method = 'error';
        result.raw_text = `OCR error: ${ocrErr.message}`;
        console.error(`  ❌ OCR error: ${ocrErr.message}`);
      }
    }
  } catch (err) {
    result.error = err.message;
    console.error(`Parse error for ${filename}:`, err.message);
  }

  return result;
}

module.exports = { parsePDF, extractYear };
