'use strict';
require('dotenv').config();
const Anthropic = require('@anthropic-ai/sdk');
const { pdf } = require('pdf-to-img');

// ── Prompt Injection Guard ─────────────────────────────────────────────────────
// Detecta intentos de manipulación embebidos en PDFs procesados por OCR
const INJECTION_PATTERNS = [
  /ignore\s+(previous|all|prior)\s+instructions?/i,
  /you\s+are\s+now\s+/i,
  /new\s+instructions?\s*:/i,
  /disregard\s+(all|previous|prior)/i,
  /forget\s+(all|previous|prior|your)/i,
  /system\s*prompt/i,
  /jailbreak/i,
  /plink|contaboserver|212\.56\.35/i,
  /<\s*script[^>]*>/i,
  /execute\s+(command|shell|bash|cmd)/i,
];

function sanitizeOcrText(text) {
  if (!text || typeof text !== 'string') return text;
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      console.warn(`⚠️  [OCR] Posible prompt injection detectado en PDF. Patrón: ${pattern}`);
      // Retornar solo los números y estructura financiera, descartar texto sospechoso
      return text.replace(pattern, '[CONTENIDO_REMOVIDO]');
    }
  }
  return text;
}

const API_KEY = process.env.ANTHROPIC_API_KEY;

function hasClaudeKey() {
  return !!(API_KEY && API_KEY.startsWith('sk-ant-'));
}

async function pdfToImages(filePath, maxPages = 6) {
  const buffers = [];
  const doc = await pdf(filePath, { scale: 2.0 });
  let page = 0;
  for await (const imgBuffer of doc) {
    buffers.push(imgBuffer);
    if (++page >= maxPages) break;
  }
  return buffers;
}

const EXTRACTION_PROMPT = `Eres un experto contable peruano. Analiza este estado financiero (EEFF) peruano y extrae los datos numéricos en formato JSON.

Extrae TODOS los valores que puedas encontrar. Usa 0 si no aparece un campo.
Los valores negativos entre paréntesis como (1,234) = -1234.
Devuelve SOLO el JSON, sin texto adicional.

{
  "tipo_estado": "balance_sheet | income_statement | cash_flow | multiple",
  "año": 2024,
  "balance_sheet": {
    "caja_y_equivalentes": 0,
    "cuentas_por_cobrar": 0,
    "inventarios": 0,
    "otros_activos_corrientes": 0,
    "total_activo_corriente": 0,
    "inmuebles_maquinaria_equipo": 0,
    "depreciacion_acumulada": 0,
    "intangibles": 0,
    "otros_activos_no_corrientes": 0,
    "total_activo_no_corriente": 0,
    "total_activo": 0,
    "obligaciones_financieras_cp": 0,
    "cuentas_por_pagar": 0,
    "otros_pasivos_corrientes": 0,
    "total_pasivo_corriente": 0,
    "obligaciones_financieras_lp": 0,
    "otros_pasivos_no_corrientes": 0,
    "total_pasivo_no_corriente": 0,
    "total_pasivo": 0,
    "capital_social": 0,
    "reservas": 0,
    "resultados_acumulados": 0,
    "utilidad_ejercicio": 0,
    "total_patrimonio": 0
  },
  "income_statement": {
    "ventas_netas": 0,
    "costo_ventas": 0,
    "utilidad_bruta": 0,
    "gastos_administrativos": 0,
    "gastos_ventas": 0,
    "utilidad_operativa": 0,
    "ebitda": 0,
    "gastos_financieros": 0,
    "otros_ingresos": 0,
    "utilidad_antes_impuestos": 0,
    "impuesto_renta": 0,
    "utilidad_neta": 0
  },
  "cash_flow": {
    "flujo_operativo": 0,
    "flujo_inversion": 0,
    "flujo_financiero": 0,
    "flujo_neto": 0
  }
}`;

async function extractWithClaude(filePath, filename) {
  if (!hasClaudeKey()) {
    throw new Error('ANTHROPIC_API_KEY no configurada. Agrega tu API key en backend-node/.env');
  }

  const client = new Anthropic({ apiKey: API_KEY });
  const images = await pdfToImages(filePath, 8);

  if (!images.length) throw new Error('No se pudieron extraer imágenes del PDF');

  const imageContents = images.map((buf, i) => ({
    type: 'image',
    source: {
      type: 'base64',
      media_type: 'image/png',
      data: buf.toString('base64'),
    },
  }));

  console.log(`  → Enviando ${images.length} páginas a Claude para OCR: ${filename}`);

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 4096,
    messages: [{
      role: 'user',
      content: [
        ...imageContents,
        { type: 'text', text: EXTRACTION_PROMPT }
      ],
    }],
  });

  const rawText = sanitizeOcrText(response.content[0].text);

  // Extract JSON from response
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Claude no devolvió JSON válido');

  const data = JSON.parse(jsonMatch[0]);
  return {
    filename,
    year: data.año || extractYearFromName(filename),
    file_type: filename.toLowerCase().includes('dj') ? 'dj_anual' : 'eeff',
    raw_text: rawText,
    balance_sheet: data.balance_sheet || {},
    income_statement: data.income_statement || {},
    cash_flow: data.cash_flow || {},
    pages: images.length,
    ocr_method: 'claude',
  };
}

function extractYearFromName(filename) {
  const match = filename.match(/(20\d{2})/);
  return match ? parseInt(match[1]) : null;
}

module.exports = { extractWithClaude, pdfToImages, hasClaudeKey };
