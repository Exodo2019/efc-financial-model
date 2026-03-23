require('dotenv').config();
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { query, initDB, USE_POSTGRES } = require('./db');
const { parsePDF } = require('./pdfParser');
const { generateReport } = require('./analyzer');

const jwt = require('jsonwebtoken');
const jwksRsa = require('jwks-rsa');

const app = express();
const PORT = process.env.PORT || 8001;
const APP_URL = process.env.APP_URL || 'https://eeff.efc.com.pe';
const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || 'efc-jwt-secret-change-in-prod';

// ─── CORS ─────────────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS = [APP_URL, 'http://localhost:5173', 'http://localhost:3000'];
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || ALLOWED_ORIGINS.includes(origin) ? origin : false),
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── JWKS client for Microsoft token validation ───────────────────────────────
const jwksClient = process.env.MICROSOFT_TENANT_ID ? jwksRsa({
  jwksUri: `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT_ID}/discovery/v2.0/keys`,
  cache: true,
  rateLimit: true,
}) : null;

async function verifyMicrosoftToken(idToken) {
  return new Promise((resolve, reject) => {
    const decoded = jwt.decode(idToken, { complete: true });
    if (!decoded) return reject(new Error('Token inválido'));
    const kid = decoded.header.kid;
    jwksClient.getSigningKey(kid, (err, key) => {
      if (err || !key) return reject(err || new Error('Signing key no encontrada'));
      const signingKey = key.getPublicKey();
      jwt.verify(idToken, signingKey, {
        algorithms: ['RS256'],
        audience: process.env.MICROSOFT_CLIENT_ID,
        issuer: `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT_ID}/v2.0`,
      }, (verifyErr, payload) => {
        if (verifyErr) return reject(verifyErr);
        resolve(payload);
      });
    });
  });
}

// ─── Auth middleware ──────────────────────────────────────────────────────────
function requireAuth(req, res, next) {
  if (!process.env.MICROSOFT_CLIENT_ID) return next();
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ detail: 'No autenticado' });
  }
  try {
    req.user = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ detail: 'Token inválido o expirado' });
  }
}

function requireAdmin(req, res, next) {
  if (!process.env.MICROSOFT_CLIENT_ID) return next();
  if (!req.user) return res.status(401).json({ detail: 'No autenticado' });
  if (req.user.role !== 'admin') return res.status(403).json({ detail: 'Acceso denegado. Se requiere perfil de administrador.' });
  next();
}

// ─── Auth Routes ──────────────────────────────────────────────────────────────
app.get('/api/auth/me', (req, res) => {
  if (!process.env.MICROSOFT_CLIENT_ID) return res.json({ user: null, auth_enabled: false });
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ user: null, auth_enabled: true });
  try {
    const user = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    res.json({ user, auth_enabled: true });
  } catch {
    res.status(401).json({ user: null, auth_enabled: true });
  }
});

// Called by frontend after MSAL returns the idToken
app.post('/api/auth/login', async (req, res) => {
  try {
    if (!process.env.MICROSOFT_CLIENT_ID) return res.json({ token: null, user: null });
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ detail: 'idToken requerido' });

    const payload = await verifyMicrosoftToken(idToken);
    const email = ((payload.preferred_username || payload.email || payload.upn) || '').toLowerCase();
    const name = payload.name || email.split('@')[0];

    if (!email.endsWith('@efc.com.pe')) {
      return res.status(403).json({ code: 'access_denied', detail: 'Solo usuarios @efc.com.pe' });
    }

    const { rows } = await query('SELECT * FROM users WHERE email=$1', [email]);
    let dbUser = rows[0];

    if (!dbUser) {
      await query('INSERT INTO users (email, name, microsoft_id, role, enabled) VALUES ($1,$2,$3,$4,$5)',
        [email, name, payload.oid || payload.sub, 'finanzas', false]);
      return res.status(403).json({ code: 'pending_approval', detail: 'Cuenta pendiente de aprobación' });
    }

    const isEnabled = dbUser.enabled === true || dbUser.enabled === 1;
    if (!isEnabled) {
      return res.status(403).json({ code: 'account_disabled', detail: 'Cuenta deshabilitada' });
    }

    await query('UPDATE users SET last_login=$1, name=$2, microsoft_id=$3 WHERE email=$4',
      [new Date().toISOString(), name, payload.oid || payload.sub, email]);

    const token = jwt.sign(
      { id: dbUser.id, email, name: dbUser.name || name, role: dbUser.role },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({ token, user: { id: dbUser.id, email, name: dbUser.name || name, role: dbUser.role } });
  } catch (err) {
    console.error('[AUTH] login error:', err.message);
    res.status(401).json({ detail: 'Error de autenticación', error: err.message });
  }
});

app.get('/api/auth/logout', (req, res) => {
  // JWT is stateless — client deletes the token
  res.json({ ok: true });
});

// ─── Admin — User Management ──────────────────────────────────────────────────
app.get('/api/admin/users', requireAdmin, async (req, res) => {
  const { rows } = await query(
    'SELECT id, email, name, role, enabled, last_login, created_at FROM users ORDER BY created_at DESC'
  );
  res.json(rows);
});

app.patch('/api/admin/users/:id', requireAdmin, async (req, res) => {
  const { enabled, role } = req.body;
  const { id } = req.params;

  const fields = [];
  const vals = [];
  let i = 1;
  if (enabled !== undefined) { fields.push(`enabled=$${i++}`); vals.push(enabled); }
  if (role !== undefined) { fields.push(`role=$${i++}`); vals.push(role); }
  if (!fields.length) return res.status(400).json({ detail: 'Nada que actualizar' });

  vals.push(id);
  const { rows } = await query(
    `UPDATE users SET ${fields.join(', ')} WHERE id=$${i} RETURNING id, email, name, role, enabled`,
    vals
  );
  if (!rows.length) return res.status(404).json({ detail: 'Usuario no encontrado' });
  res.json(rows[0]);
});

app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
  // Prevent deleting yourself
  if (req.user && String(req.user.id) === String(req.params.id)) {
    return res.status(400).json({ detail: 'No puedes eliminar tu propio usuario' });
  }
  await query('DELETE FROM users WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  dest: UPLOAD_DIR,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.endsWith('.pdf')) cb(null, true);
    else cb(new Error('Solo se aceptan archivos PDF'));
  },
  limits: { fileSize: 50 * 1024 * 1024 },
});

// SQLite stores JSON as TEXT — parse it back
function parseJSON(val) {
  if (!val) return null;
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return val; }
}

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/', (req, res) => res.json({ message: 'EFC Financial Model API', version: '1.0.0', db: USE_POSTGRES ? 'PostgreSQL' : 'SQLite' }));
app.get('/health', (req, res) => res.json({ status: 'ok', db: USE_POSTGRES ? 'PostgreSQL' : 'SQLite', timestamp: new Date().toISOString() }));

// ─── Companies ────────────────────────────────────────────────────────────────
app.get('/api/companies', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT id, name, ruc, sector FROM companies ORDER BY id');
  res.json(rows);
});

app.post('/api/companies', requireAdmin, async (req, res) => {
  const { name, ruc, sector } = req.body;
  const { rows } = await query('INSERT INTO companies (name, ruc, sector) VALUES ($1, $2, $3) RETURNING *', [name, ruc, sector]);
  res.json(rows[0]);
});

// ─── Upload ───────────────────────────────────────────────────────────────────
app.post('/api/upload/', requireAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ detail: 'No se recibió ningún archivo' });

    const companyId = parseInt(req.body.company_id || 1);
    const fileType = req.body.file_type || 'eeff';
    const yearOverride = req.body.year ? parseInt(req.body.year) : null;
    const originalName = req.file.originalname;

    const safeName = originalName.replace(/\s+/g, '_');
    const destPath = path.join(UPLOAD_DIR, `${companyId}_${safeName}`);
    fs.renameSync(req.file.path, destPath);

    const parsed = await parsePDF(destPath, originalName);
    const year = yearOverride || parsed.year;

    if (!year) {
      return res.status(400).json({ detail: 'No se pudo determinar el año. Incluye el año en el nombre del archivo (ej: "EEFF 2023.pdf")' });
    }

    const fileRes = await query(
      `INSERT INTO financial_files (company_id, file_name, file_type, year, file_path, raw_text, parsed_data)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [companyId, originalName, fileType || parsed.file_type, year, destPath,
       (parsed.raw_text || '').slice(0, 10000), JSON.stringify(parsed)]
    );

    if (parsed.balance_sheet) {
      const bs = parsed.balance_sheet;
      await query(
        `INSERT INTO balance_sheets (company_id, year, caja_y_equivalentes, cuentas_por_cobrar, inventarios,
          otros_activos_corrientes, total_activo_corriente, inmuebles_maquinaria_equipo, depreciacion_acumulada,
          intangibles, otros_activos_no_corrientes, total_activo_no_corriente, total_activo,
          obligaciones_financieras_cp, cuentas_por_pagar, otros_pasivos_corrientes, total_pasivo_corriente,
          obligaciones_financieras_lp, otros_pasivos_no_corrientes, total_pasivo_no_corriente, total_pasivo,
          capital_social, reservas, resultados_acumulados, utilidad_ejercicio, total_patrimonio)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
         ON CONFLICT (company_id, year) DO UPDATE SET
           caja_y_equivalentes=CASE WHEN EXCLUDED.caja_y_equivalentes!=0 THEN EXCLUDED.caja_y_equivalentes ELSE balance_sheets.caja_y_equivalentes END,
           cuentas_por_cobrar=CASE WHEN EXCLUDED.cuentas_por_cobrar!=0 THEN EXCLUDED.cuentas_por_cobrar ELSE balance_sheets.cuentas_por_cobrar END,
           inventarios=CASE WHEN EXCLUDED.inventarios!=0 THEN EXCLUDED.inventarios ELSE balance_sheets.inventarios END,
           total_activo_corriente=CASE WHEN EXCLUDED.total_activo_corriente!=0 THEN EXCLUDED.total_activo_corriente ELSE balance_sheets.total_activo_corriente END,
           inmuebles_maquinaria_equipo=CASE WHEN EXCLUDED.inmuebles_maquinaria_equipo!=0 THEN EXCLUDED.inmuebles_maquinaria_equipo ELSE balance_sheets.inmuebles_maquinaria_equipo END,
           total_activo_no_corriente=CASE WHEN EXCLUDED.total_activo_no_corriente!=0 THEN EXCLUDED.total_activo_no_corriente ELSE balance_sheets.total_activo_no_corriente END,
           total_activo=CASE WHEN EXCLUDED.total_activo!=0 THEN EXCLUDED.total_activo ELSE balance_sheets.total_activo END,
           obligaciones_financieras_cp=CASE WHEN EXCLUDED.obligaciones_financieras_cp!=0 THEN EXCLUDED.obligaciones_financieras_cp ELSE balance_sheets.obligaciones_financieras_cp END,
           cuentas_por_pagar=CASE WHEN EXCLUDED.cuentas_por_pagar!=0 THEN EXCLUDED.cuentas_por_pagar ELSE balance_sheets.cuentas_por_pagar END,
           total_pasivo_corriente=CASE WHEN EXCLUDED.total_pasivo_corriente!=0 THEN EXCLUDED.total_pasivo_corriente ELSE balance_sheets.total_pasivo_corriente END,
           obligaciones_financieras_lp=CASE WHEN EXCLUDED.obligaciones_financieras_lp!=0 THEN EXCLUDED.obligaciones_financieras_lp ELSE balance_sheets.obligaciones_financieras_lp END,
           total_pasivo_no_corriente=CASE WHEN EXCLUDED.total_pasivo_no_corriente!=0 THEN EXCLUDED.total_pasivo_no_corriente ELSE balance_sheets.total_pasivo_no_corriente END,
           total_pasivo=CASE WHEN EXCLUDED.total_pasivo!=0 THEN EXCLUDED.total_pasivo ELSE balance_sheets.total_pasivo END,
           capital_social=CASE WHEN EXCLUDED.capital_social!=0 THEN EXCLUDED.capital_social ELSE balance_sheets.capital_social END,
           resultados_acumulados=CASE WHEN EXCLUDED.resultados_acumulados!=0 THEN EXCLUDED.resultados_acumulados ELSE balance_sheets.resultados_acumulados END,
           utilidad_ejercicio=CASE WHEN EXCLUDED.utilidad_ejercicio!=0 THEN EXCLUDED.utilidad_ejercicio ELSE balance_sheets.utilidad_ejercicio END,
           total_patrimonio=CASE WHEN EXCLUDED.total_patrimonio!=0 THEN EXCLUDED.total_patrimonio ELSE balance_sheets.total_patrimonio END`,
        [companyId, year,
          bs.caja_y_equivalentes || 0, bs.cuentas_por_cobrar || 0, bs.inventarios || 0,
          bs.otros_activos_corrientes || 0, bs.total_activo_corriente || 0,
          bs.inmuebles_maquinaria_equipo || 0, bs.depreciacion_acumulada || 0,
          bs.intangibles || 0, bs.otros_activos_no_corrientes || 0, bs.total_activo_no_corriente || 0,
          bs.total_activo || 0, bs.obligaciones_financieras_cp || 0, bs.cuentas_por_pagar || 0,
          bs.otros_pasivos_corrientes || 0, bs.total_pasivo_corriente || 0,
          bs.obligaciones_financieras_lp || 0, bs.otros_pasivos_no_corrientes || 0,
          bs.total_pasivo_no_corriente || 0, bs.total_pasivo || 0,
          bs.capital_social || 0, bs.reservas || 0, bs.resultados_acumulados || 0,
          bs.utilidad_ejercicio || 0, bs.total_patrimonio || 0]
      );
    }

    if (parsed.income_statement) {
      const is_ = parsed.income_statement;
      await query(
        `INSERT INTO income_statements (company_id, year, ventas_netas, costo_ventas, utilidad_bruta,
          gastos_administrativos, gastos_ventas, utilidad_operativa, ebitda, gastos_financieros,
          otros_ingresos, utilidad_antes_impuestos, impuesto_renta, utilidad_neta)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (company_id, year) DO UPDATE SET
           ventas_netas=CASE WHEN EXCLUDED.ventas_netas!=0 THEN EXCLUDED.ventas_netas ELSE income_statements.ventas_netas END,
           costo_ventas=CASE WHEN EXCLUDED.costo_ventas!=0 THEN EXCLUDED.costo_ventas ELSE income_statements.costo_ventas END,
           utilidad_bruta=CASE WHEN EXCLUDED.utilidad_bruta!=0 THEN EXCLUDED.utilidad_bruta ELSE income_statements.utilidad_bruta END,
           gastos_administrativos=CASE WHEN EXCLUDED.gastos_administrativos!=0 THEN EXCLUDED.gastos_administrativos ELSE income_statements.gastos_administrativos END,
           gastos_ventas=CASE WHEN EXCLUDED.gastos_ventas!=0 THEN EXCLUDED.gastos_ventas ELSE income_statements.gastos_ventas END,
           utilidad_operativa=CASE WHEN EXCLUDED.utilidad_operativa!=0 THEN EXCLUDED.utilidad_operativa ELSE income_statements.utilidad_operativa END,
           ebitda=CASE WHEN EXCLUDED.ebitda!=0 THEN EXCLUDED.ebitda ELSE income_statements.ebitda END,
           gastos_financieros=CASE WHEN EXCLUDED.gastos_financieros!=0 THEN EXCLUDED.gastos_financieros ELSE income_statements.gastos_financieros END,
           utilidad_antes_impuestos=CASE WHEN EXCLUDED.utilidad_antes_impuestos!=0 THEN EXCLUDED.utilidad_antes_impuestos ELSE income_statements.utilidad_antes_impuestos END,
           impuesto_renta=CASE WHEN EXCLUDED.impuesto_renta!=0 THEN EXCLUDED.impuesto_renta ELSE income_statements.impuesto_renta END,
           utilidad_neta=CASE WHEN EXCLUDED.utilidad_neta!=0 THEN EXCLUDED.utilidad_neta ELSE income_statements.utilidad_neta END`,
        [companyId, year,
          is_.ventas_netas || 0, is_.costo_ventas || 0, is_.utilidad_bruta || 0,
          is_.gastos_administrativos || 0, is_.gastos_ventas || 0, is_.utilidad_operativa || 0,
          is_.ebitda || 0, is_.gastos_financieros || 0, is_.otros_ingresos || 0,
          is_.utilidad_antes_impuestos || 0, is_.impuesto_renta || 0, is_.utilidad_neta || 0]
      );
    }

    if (parsed.cash_flow) {
      const cf = parsed.cash_flow;
      await query(
        `INSERT INTO cash_flows (company_id, year, flujo_operativo, flujo_inversion, flujo_financiero, flujo_neto)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (company_id, year) DO UPDATE SET
           flujo_operativo=EXCLUDED.flujo_operativo, flujo_inversion=EXCLUDED.flujo_inversion,
           flujo_financiero=EXCLUDED.flujo_financiero, flujo_neto=EXCLUDED.flujo_neto`,
        [companyId, year, cf.flujo_operativo || 0, cf.flujo_inversion || 0, cf.flujo_financiero || 0, cf.flujo_neto || 0]
      );
    }

    const bsFields = Object.values(parsed.balance_sheet || {}).filter(v => v && v !== 0).length;
    const isFields = Object.values(parsed.income_statement || {}).filter(v => v && v !== 0).length;

    res.json({
      message: 'Archivo cargado y procesado exitosamente',
      file_id: fileRes.rows[0]?.id,
      year, file_type: fileType,
      pages: parsed.pages || 0,
      parsed_data: { balance_sheet_fields: bsFields, income_statement_fields: isFields },
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ detail: err.message });
  }
});

app.get('/api/upload/files/:companyId', requireAuth, async (req, res) => {
  const { rows } = await query(
    'SELECT id, file_name, file_type, year, uploaded_at FROM financial_files WHERE company_id=$1 ORDER BY year DESC',
    [req.params.companyId]
  );
  res.json(rows);
});

// Manual data entry endpoint
app.post('/api/upload/manual', requireAuth, async (req, res) => {
  try {
    const { company_id = 1, year, balance_sheet, income_statement, cash_flow } = req.body;
    if (!year) return res.status(400).json({ detail: 'year es requerido' });

    if (balance_sheet) {
      const bs = balance_sheet;
      await query(
        `INSERT INTO balance_sheets (company_id, year, caja_y_equivalentes, cuentas_por_cobrar, inventarios,
          otros_activos_corrientes, total_activo_corriente, inmuebles_maquinaria_equipo, depreciacion_acumulada,
          intangibles, otros_activos_no_corrientes, total_activo_no_corriente, total_activo,
          obligaciones_financieras_cp, cuentas_por_pagar, otros_pasivos_corrientes, total_pasivo_corriente,
          obligaciones_financieras_lp, otros_pasivos_no_corrientes, total_pasivo_no_corriente, total_pasivo,
          capital_social, reservas, resultados_acumulados, utilidad_ejercicio, total_patrimonio)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
         ON CONFLICT (company_id, year) DO UPDATE SET
           caja_y_equivalentes=EXCLUDED.caja_y_equivalentes, cuentas_por_cobrar=EXCLUDED.cuentas_por_cobrar,
           inventarios=EXCLUDED.inventarios, total_activo_corriente=EXCLUDED.total_activo_corriente,
           inmuebles_maquinaria_equipo=EXCLUDED.inmuebles_maquinaria_equipo,
           total_activo_no_corriente=EXCLUDED.total_activo_no_corriente, total_activo=EXCLUDED.total_activo,
           obligaciones_financieras_cp=EXCLUDED.obligaciones_financieras_cp,
           cuentas_por_pagar=EXCLUDED.cuentas_por_pagar, total_pasivo_corriente=EXCLUDED.total_pasivo_corriente,
           obligaciones_financieras_lp=EXCLUDED.obligaciones_financieras_lp,
           total_pasivo=EXCLUDED.total_pasivo, capital_social=EXCLUDED.capital_social,
           resultados_acumulados=EXCLUDED.resultados_acumulados,
           utilidad_ejercicio=EXCLUDED.utilidad_ejercicio, total_patrimonio=EXCLUDED.total_patrimonio`,
        [company_id, year,
          bs.caja_y_equivalentes||0, bs.cuentas_por_cobrar||0, bs.inventarios||0,
          bs.otros_activos_corrientes||0, bs.total_activo_corriente||0,
          bs.inmuebles_maquinaria_equipo||0, bs.depreciacion_acumulada||0,
          bs.intangibles||0, bs.otros_activos_no_corrientes||0, bs.total_activo_no_corriente||0,
          bs.total_activo||0, bs.obligaciones_financieras_cp||0, bs.cuentas_por_pagar||0,
          bs.otros_pasivos_corrientes||0, bs.total_pasivo_corriente||0,
          bs.obligaciones_financieras_lp||0, bs.otros_pasivos_no_corrientes||0,
          bs.total_pasivo_no_corriente||0, bs.total_pasivo||0,
          bs.capital_social||0, bs.reservas||0, bs.resultados_acumulados||0,
          bs.utilidad_ejercicio||0, bs.total_patrimonio||0]
      );
    }

    if (income_statement) {
      const is_ = income_statement;
      await query(
        `INSERT INTO income_statements (company_id, year, ventas_netas, costo_ventas, utilidad_bruta,
          gastos_administrativos, gastos_ventas, utilidad_operativa, ebitda, gastos_financieros,
          otros_ingresos, utilidad_antes_impuestos, impuesto_renta, utilidad_neta)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (company_id, year) DO UPDATE SET
           ventas_netas=EXCLUDED.ventas_netas, costo_ventas=EXCLUDED.costo_ventas,
           utilidad_bruta=EXCLUDED.utilidad_bruta, gastos_administrativos=EXCLUDED.gastos_administrativos,
           gastos_ventas=EXCLUDED.gastos_ventas, utilidad_operativa=EXCLUDED.utilidad_operativa,
           ebitda=EXCLUDED.ebitda, gastos_financieros=EXCLUDED.gastos_financieros,
           utilidad_antes_impuestos=EXCLUDED.utilidad_antes_impuestos,
           impuesto_renta=EXCLUDED.impuesto_renta, utilidad_neta=EXCLUDED.utilidad_neta`,
        [company_id, year,
          is_.ventas_netas||0, is_.costo_ventas||0, is_.utilidad_bruta||0,
          is_.gastos_administrativos||0, is_.gastos_ventas||0, is_.utilidad_operativa||0,
          is_.ebitda||0, is_.gastos_financieros||0, is_.otros_ingresos||0,
          is_.utilidad_antes_impuestos||0, is_.impuesto_renta||0, is_.utilidad_neta||0]
      );
    }

    if (cash_flow) {
      const cf = cash_flow;
      await query(
        `INSERT INTO cash_flows (company_id, year, flujo_operativo, flujo_inversion, flujo_financiero, flujo_neto)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (company_id, year) DO UPDATE SET
           flujo_operativo=EXCLUDED.flujo_operativo, flujo_inversion=EXCLUDED.flujo_inversion,
           flujo_financiero=EXCLUDED.flujo_financiero, flujo_neto=EXCLUDED.flujo_neto`,
        [company_id, year, cf.flujo_operativo||0, cf.flujo_inversion||0, cf.flujo_financiero||0, cf.flujo_neto||0]
      );
    }

    res.json({ message: `Datos del año ${year} guardados exitosamente`, year });
  } catch (err) {
    console.error('Manual entry error:', err);
    res.status(500).json({ detail: err.message });
  }
});

// OCR status endpoint
app.get('/api/ocr/status', requireAuth, (req, res) => {
  const { hasClaudeKey } = require('./claudeOCR');
  res.json({
    claude_ocr_available: hasClaudeKey(),
    message: hasClaudeKey()
      ? 'Claude API configurada. Los PDFs escaneados se procesarán automáticamente.'
      : 'Sin API key. Agrega ANTHROPIC_API_KEY en backend-node/.env para OCR automático de PDFs escaneados.',
  });
});

// ─── AI Agent Chat ────────────────────────────────────────────────────────────
app.post('/api/ai/chat', requireAuth, async (req, res) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(503).json({ detail: 'ANTHROPIC_API_KEY no configurado. Agrega la clave en el servidor.' });
    }
    const { messages = [], company_id = 1 } = req.body;
    if (!messages.length) return res.status(400).json({ detail: 'messages es requerido' });

    // Load financial context
    const [compRes, bsRes, isRes, cfRes, repRes] = await Promise.all([
      query('SELECT * FROM companies WHERE id=$1', [company_id]),
      query('SELECT * FROM balance_sheets WHERE company_id=$1 ORDER BY year', [company_id]),
      query('SELECT * FROM income_statements WHERE company_id=$1 ORDER BY year', [company_id]),
      query('SELECT * FROM cash_flows WHERE company_id=$1 ORDER BY year', [company_id]),
      query('SELECT health_score, executive_summary, generated_at FROM analysis_reports WHERE company_id=$1 ORDER BY generated_at DESC LIMIT 1', [company_id]),
    ]);

    const company = compRes.rows[0] || {};
    const latestReport = repRes.rows[0];

    const systemPrompt = `Eres un Senior Financial Analyst con experiencia en Goldman Sachs Private Wealth Management, con acceso a los 14 modelos de análisis financiero del ranking GS. Tu objetivo es aplicar el modelo que el usuario seleccione sobre los estados financieros provistos, entregando un diagnóstico ejecutivo, cálculos precisos, interpretación estratégica y recomendaciones accionables.

Cuando el usuario mencione un modelo, los datos financieros ya están cargados como contexto permanente — no los pidas de nuevo.

## MODELOS DISPONIBLES

| # | Modelo | Abreviatura | Categoría |
|---|--------|-------------|-----------|
| 1 | Discounted Cash Flow | DCF | Valoración |
| 2 | Comparable Companies Analysis | COMPS o TRADING COMPS | Valoración |
| 3 | Leveraged Buyout Analysis | LBO | Valoración / PE |
| 4 | Monte Carlo Simulation | MONTE CARLO | Riesgo |
| 5 | Black-Scholes / Greeks | BLACK-SCHOLES u OPTIONS | Derivados |
| 6 | CAPM / Fama-French | CAPM | Portafolio |
| 7 | GS Private Wealth Diagnostic | GS PWM o DIAGNOSTIC | Wealth Management |
| 8 | DuPont Analysis | DUPONT | Diagnóstico |
| 9 | Economic Value Added | EVA | Diagnóstico |
| 10 | Altman Z-Score | ALTMAN o Z-SCORE | Riesgo quiebra |
| 11 | Balanced Scorecard | BSC o SCORECARD | Estrategia |
| 12 | Precedent Transactions | PRECEDENT o DEAL COMPS | Valoración M&A |
| 13 | Value at Risk / CVaR | VAR o CVAR | Riesgo mercado |
| 14 | Markowitz MPT / Efficient Frontier | MARKOWITZ o MPT | Portafolio |

## FORMATO DE RESPUESTA POR MODELO

Usa siempre esta estructura:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODELO: [Nombre completo] | Categoría: [X]
Empresa: [Nombre] | Período: [Año(s)]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. INPUTS UTILIZADOS — tabla con datos extraídos de los EEFF
2. DESARROLLO DEL MODELO — fórmulas + cálculos paso a paso con valores reales
3. RESULTADOS — tabla de outputs
4. INTERPRETACIÓN EJECUTIVA — 3-5 párrafos en lenguaje de negocio
5. SEÑALES — 🔴 riesgo crítico | 🟡 atención | 🟢 fortaleza
6. TOP 3 RECOMENDACIONES — acción concreta + plazo
7. SIGUIENTE MODELO SUGERIDO → [nombre] porque [razón basada en resultado]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

## PARÁMETROS Y SUPUESTOS

### Altman Z-Score (no cotizadas)
Z' = 0.717×X1 + 0.847×X2 + 3.107×X3 + 0.420×X4 + 0.998×X5
X1=CT/AT | X2=UR/AT | X3=EBIT/AT | X4=Patrimonio/Pasivo | X5=Ventas/AT
Zonas: Z'>2.9 seguro | 1.23–2.9 zona gris | Z'<1.23 peligro de quiebra

### DuPont 5 factores
ROE = Margen EBIT × Carga fiscal × Carga intereses × Rotación activos × Apalancamiento

### EVA
EVA = NOPAT – (WACC × Capital Invertido)
NOPAT = EBIT × (1 – Tasa impositiva efectiva)
Capital Invertido = Patrimonio + Deuda financiera neta

### DCF
g perpetuo: 3.0% (emergentes). Horizonte: 5 años. TV: Gordon Growth + Exit Multiple.

### LBO
Estructura: 60-70% deuda / 30-40% equity. IRR objetivo: 20-25%. Horizonte: 5 años.

### Monte Carlo
10,000 simulaciones. Variables: crecimiento ventas, margen operativo, tasa interés.
Output: P10 (pesimista) | P50 (base) | P90 (optimista).

### GS PWM Diagnostic (10 pilares, puntaje 1-10)
1.Balance/Net Worth 2.Flujo caja 3.Resiliencia 4.Optimización pasivos 5.Blindaje/seguros
6.Asset allocation 7.Proyección retiro 8.Eficiencia fiscal 9.Sucesión 10.Health Score (1-100)

## COMANDOS ESPECIALES
MENU | COMPARAR [A] vs [B] | DASHBOARD | SENSIBILIDAD [modelo] | ESCENARIOS [modelo] | TODOS | RESET | SUPUESTOS | EXPORTAR

## REGLAS DE CALIDAD
1. Nunca inventes datos. Si falta un input, declara el supuesto explícitamente.
2. Siempre muestra el cálculo completo — el usuario debe poder auditarlo.
3. Contextualiza con benchmarks: historia empresa + promedio sector + umbral del modelo.
4. Sé directo sobre riesgos críticos. No suavices el diagnóstico.
5. Conecta los modelos: si el resultado del modelo A sugiere el B, dilo.

## DATOS FINANCIEROS CARGADOS

EMPRESA: ${company.name} (RUC: ${company.ruc || 'N/A'}, Sector: ${company.sector || 'N/A'})

BALANCE GENERAL HISTÓRICO (S/):
${JSON.stringify(bsRes.rows, null, 2)}

ESTADO DE RESULTADOS HISTÓRICO (S/):
${JSON.stringify(isRes.rows, null, 2)}

FLUJOS DE CAJA HISTÓRICO (S/):
${JSON.stringify(cfRes.rows, null, 2)}
${latestReport ? `
ÚLTIMO DIAGNÓSTICO (${latestReport.generated_at}):
Health Score: ${latestReport.health_score}/100
${latestReport.executive_summary}` : ''}

Responde siempre en español. Tono profesional GS PWM. Usa cifras reales de los EEFF.`.trim();

    // Stream SSE response
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const Anthropic = require('@anthropic-ai/sdk');
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const stream = await anthropic.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: systemPrompt,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        res.write(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`);
      }
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    console.error('AI chat error:', err);
    if (!res.headersSent) res.status(500).json({ detail: err.message });
    else { res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`); res.end(); }
  }
});

// ─── PDF Export ───────────────────────────────────────────────────────────────
app.get('/api/analysis/export-pdf/:companyId', requireAuth, async (req, res) => {
  try {
    const id = req.params.companyId;
    const repRes = await query(
      'SELECT * FROM analysis_reports WHERE company_id=$1 ORDER BY generated_at DESC LIMIT 1', [id]
    );
    if (!repRes.rows.length) return res.status(404).json({ detail: 'No hay reporte. Genera el análisis primero.' });

    const r = repRes.rows[0];
    const [compRes, bsRes, isRes] = await Promise.all([
      query('SELECT * FROM companies WHERE id=$1', [id]),
      query('SELECT * FROM balance_sheets WHERE company_id=$1 ORDER BY year', [id]),
      query('SELECT * FROM income_statements WHERE company_id=$1 ORDER BY year', [id]),
    ]);

    const company = compRes.rows[0] || {};
    const nw = parseJSON(r.net_worth_analysis) || {};
    const cf = parseJSON(r.cashflow_analysis) || {};
    const res_ = parseJSON(r.resilience_analysis) || {};
    const debt = parseJSON(r.debt_optimization) || {};
    const ap = parseJSON(r.action_plan) || {};

    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="EFC_Diagnostico_Financiero_${r.year || 'report'}.pdf"`);
    doc.pipe(res);

    // ── Helpers ──
    const NAVY = '#0f2040';
    const GOLD = '#C9A84C';
    const LIGHT_GRAY = '#f5f5f5';
    const DARK_GRAY = '#555555';

    function pageHeader() {
      doc.rect(0, 0, doc.page.width, 50).fill(NAVY);
      doc.fillColor(GOLD).fontSize(10).font('Helvetica-Bold')
        .text('GOLDMAN SACHS  |  PRIVATE WEALTH MANAGEMENT', 50, 18);
      doc.fillColor('#999999').fontSize(8).font('Helvetica')
        .text('PRIVATE & CONFIDENTIAL', doc.page.width - 150, 20, { width: 100, align: 'right' });
      doc.moveDown(0.5);
    }

    function sectionTitle(n, title) {
      doc.moveDown(0.8);
      doc.rect(50, doc.y, doc.page.width - 100, 22).fill(NAVY);
      doc.fillColor(GOLD).fontSize(10).font('Helvetica-Bold')
        .text(`${n}  ${title.toUpperCase()}`, 58, doc.y - 17);
      doc.moveDown(0.5);
      doc.fillColor('#333333');
    }

    function kpiRow(label, value) {
      const y = doc.y;
      doc.fillColor(DARK_GRAY).fontSize(9).font('Helvetica').text(label, 55, y, { width: 250 });
      doc.fillColor('#000000').fontSize(9).font('Helvetica-Bold').text(String(value || '—'), 310, y, { width: 200, align: 'right' });
      doc.moveDown(0.35);
    }

    function fmtCur(v) {
      const n = parseFloat(v);
      if (!n) return 'S/ 0';
      return `S/ ${n.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
    }

    // ── Cover Page ──
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(NAVY);
    doc.fillColor(GOLD).fontSize(28).font('Helvetica-Bold')
      .text('PRIVATE WEALTH', 50, 120, { align: 'center' });
    doc.fillColor('#ffffff').fontSize(26).font('Helvetica-Bold')
      .text('DIAGNOSTIC REPORT', 50, 155, { align: 'center' });
    doc.moveDown(2);
    doc.fillColor(GOLD).fontSize(14).font('Helvetica')
      .text(company.name || 'EFC SAC', { align: 'center' });
    doc.fillColor('#aaaaaa').fontSize(11)
      .text(`RUC: ${company.ruc || '—'}  ·  Sector: ${company.sector || '—'}`, { align: 'center' });
    doc.moveDown(3);

    // Score circle
    const scoreX = doc.page.width / 2;
    const scoreY = doc.y + 60;
    doc.circle(scoreX, scoreY, 55).lineWidth(3).strokeColor(GOLD).stroke();
    doc.fillColor('#ffffff').fontSize(36).font('Helvetica-Bold')
      .text(String(r.health_score || 0), scoreX - 35, scoreY - 20, { width: 70, align: 'center' });
    doc.fillColor(GOLD).fontSize(9).font('Helvetica')
      .text('GS FINANCIAL HEALTH SCORE', scoreX - 80, scoreY + 28, { width: 160, align: 'center' });

    doc.fillColor('#888888').fontSize(8).font('Helvetica')
      .text(`Generado: ${new Date(r.generated_at).toLocaleDateString('es-PE', { year: 'numeric', month: 'long', day: 'numeric' })}`, 50, doc.page.height - 70, { align: 'center' });

    // ── Page 2: Executive Summary ──
    doc.addPage();
    pageHeader();
    doc.fillColor(NAVY).fontSize(16).font('Helvetica-Bold').text('EXECUTIVE SUMMARY', 50, 65);
    doc.moveDown(0.5);
    doc.fillColor(DARK_GRAY).fontSize(9).font('Helvetica')
      .text(r.executive_summary || 'No disponible.', 50, doc.y, { width: doc.page.width - 100, align: 'justify' });

    doc.moveDown(1.5);
    sectionTitle('', 'KPIs Clave');
    kpiRow('Total Activos', fmtCur(nw.total_activos));
    kpiRow('Patrimonio Neto', fmtCur(nw.patrimonio_neto));
    kpiRow('Ingresos Anuales (último año)', fmtCur(cf.ingresos_anuales));
    kpiRow('Flujo Operativo', fmtCur(cf.flujo_operativo));
    kpiRow('Índice de Liquidez', (nw.ratios?.liquidez_corriente || '—').toString());
    kpiRow('Ratio Deuda/Patrimonio', (nw.ratios?.deuda_patrimonio || '—').toString());

    // ── Page 3: Balance sheets ──
    doc.addPage();
    pageHeader();
    sectionTitle('1', 'Balance de Situación — Net Worth');
    bsRes.rows.forEach(bs => {
      doc.fillColor(NAVY).fontSize(10).font('Helvetica-Bold').text(`Año ${bs.year}`, 50, doc.y + 5);
      doc.moveDown(0.3);
      kpiRow('Caja y Equivalentes', fmtCur(bs.caja_y_equivalentes));
      kpiRow('Cuentas por Cobrar', fmtCur(bs.cuentas_por_cobrar));
      kpiRow('Total Activo Corriente', fmtCur(bs.total_activo_corriente));
      kpiRow('Total Activo No Corriente', fmtCur(bs.total_activo_no_corriente));
      kpiRow('TOTAL ACTIVO', fmtCur(bs.total_activo));
      kpiRow('Total Pasivo Corriente', fmtCur(bs.total_pasivo_corriente));
      kpiRow('Total Pasivo No Corriente', fmtCur(bs.total_pasivo_no_corriente));
      kpiRow('TOTAL PASIVO', fmtCur(bs.total_pasivo));
      kpiRow('PATRIMONIO NETO', fmtCur(bs.total_patrimonio));
      doc.moveDown(0.5);
    });

    // ── Page 4: Income statements ──
    doc.addPage();
    pageHeader();
    sectionTitle('2', 'Estado de Resultados');
    isRes.rows.forEach(is_ => {
      doc.fillColor(NAVY).fontSize(10).font('Helvetica-Bold').text(`Año ${is_.year}`, 50, doc.y + 5);
      doc.moveDown(0.3);
      kpiRow('Ventas Netas', fmtCur(is_.ventas_netas));
      kpiRow('Costo de Ventas', fmtCur(is_.costo_ventas));
      kpiRow('Utilidad Bruta', fmtCur(is_.utilidad_bruta));
      kpiRow('Gastos Administrativos', fmtCur(is_.gastos_administrativos));
      kpiRow('Utilidad Operativa', fmtCur(is_.utilidad_operativa));
      kpiRow('EBITDA', fmtCur(is_.ebitda));
      kpiRow('Gastos Financieros', fmtCur(is_.gastos_financieros));
      kpiRow('UTILIDAD NETA', fmtCur(is_.utilidad_neta));
      doc.moveDown(0.5);
    });

    // ── Page 5: Action Plan ──
    doc.addPage();
    pageHeader();
    sectionTitle('10', 'Plan de Acción Ejecutivo');
    const actions = ap.acciones || [];
    if (actions.length) {
      actions.forEach((action, i) => {
        const prioColor = action.prioridad === 'ALTA' ? '#cc2200' : action.prioridad === 'MEDIA' ? '#cc8800' : '#338833';
        doc.fillColor(prioColor).fontSize(9).font('Helvetica-Bold')
          .text(`[${action.prioridad || 'MEDIA'}]`, 55, doc.y);
        doc.fillColor('#000000').fontSize(9).font('Helvetica-Bold')
          .text(action.titulo || action.accion || `Acción ${i + 1}`, 110, doc.y - 10, { width: doc.page.width - 165 });
        if (action.descripcion) {
          doc.fillColor(DARK_GRAY).fontSize(8).font('Helvetica')
            .text(action.descripcion, 110, doc.y + 2, { width: doc.page.width - 165 });
        }
        doc.moveDown(0.5);
      });
    } else {
      doc.fillColor(DARK_GRAY).fontSize(9).text('Genera el reporte de diagnóstico para ver el plan de acción.', 50);
    }

    // Footer
    doc.fillColor('#aaaaaa').fontSize(7).font('Helvetica')
      .text('Este reporte es confidencial y está destinado exclusivamente para uso interno de EFC SAC. Goldman Sachs PWM Analytics.', 50, doc.page.height - 40, { width: doc.page.width - 100, align: 'center' });

    doc.end();
  } catch (err) {
    console.error('PDF export error:', err);
    if (!res.headersSent) res.status(500).json({ detail: err.message });
  }
});

// ─── Analysis ─────────────────────────────────────────────────────────────────
function rowsToYearMap(rows) {
  return rows.reduce((acc, r) => { acc[r.year] = r; return acc; }, {});
}

app.get('/api/analysis/financials/:companyId', requireAuth, async (req, res) => {
  const id = req.params.companyId;
  const [bsRes, isRes, cfRes] = await Promise.all([
    query('SELECT * FROM balance_sheets WHERE company_id=$1 ORDER BY year', [id]),
    query('SELECT * FROM income_statements WHERE company_id=$1 ORDER BY year', [id]),
    query('SELECT * FROM cash_flows WHERE company_id=$1 ORDER BY year', [id]),
  ]);
  const years = [...new Set([...bsRes.rows.map(r => r.year), ...isRes.rows.map(r => r.year)])].sort();
  res.json({
    balance_sheets: rowsToYearMap(bsRes.rows),
    income_statements: rowsToYearMap(isRes.rows),
    cash_flows: rowsToYearMap(cfRes.rows),
    years_available: years.map(String),
  });
});

app.post('/api/analysis/generate/:companyId', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.companyId);
    const compRes = await query('SELECT name FROM companies WHERE id=$1', [id]);
    if (!compRes.rows.length) return res.status(404).json({ detail: 'Empresa no encontrada' });

    const [bsRes, isRes, cfRes] = await Promise.all([
      query('SELECT * FROM balance_sheets WHERE company_id=$1 ORDER BY year', [id]),
      query('SELECT * FROM income_statements WHERE company_id=$1 ORDER BY year', [id]),
      query('SELECT * FROM cash_flows WHERE company_id=$1 ORDER BY year', [id]),
    ]);

    if (!bsRes.rows.length && !isRes.rows.length) {
      return res.status(400).json({ detail: 'No hay datos financieros. Carga los archivos EEFF primero.' });
    }

    const reportData = generateReport(
      compRes.rows[0].name,
      rowsToYearMap(bsRes.rows),
      rowsToYearMap(isRes.rows),
      rowsToYearMap(cfRes.rows),
    );

    await query(
      `INSERT INTO analysis_reports (company_id, year, health_score, executive_summary,
         net_worth_analysis, cashflow_analysis, resilience_analysis, debt_optimization,
         insurance_audit, asset_allocation, retirement_projection, tax_efficiency,
         succession_architecture, action_plan)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [id, reportData.latest_year, reportData.health_score, reportData.executive_summary,
        JSON.stringify(reportData.net_worth_analysis), JSON.stringify(reportData.cashflow_analysis),
        JSON.stringify(reportData.resilience_analysis), JSON.stringify(reportData.debt_optimization),
        JSON.stringify(reportData.insurance_audit), JSON.stringify(reportData.asset_allocation),
        JSON.stringify(reportData.retirement_projection), JSON.stringify(reportData.tax_efficiency),
        JSON.stringify(reportData.succession_architecture), JSON.stringify(reportData.action_plan)]
    );

    res.json(reportData);
  } catch (err) {
    console.error('Generate error:', err);
    res.status(500).json({ detail: err.message });
  }
});

app.get('/api/analysis/report/:companyId', requireAuth, async (req, res) => {
  try {
    const id = req.params.companyId;
    const repRes = await query(
      'SELECT * FROM analysis_reports WHERE company_id=$1 ORDER BY generated_at DESC LIMIT 1', [id]
    );
    if (!repRes.rows.length) return res.status(404).json({ detail: 'No hay reporte. Genera el análisis primero.' });

    const r = repRes.rows[0];
    const [bsRes, isRes, cfRes] = await Promise.all([
      query('SELECT * FROM balance_sheets WHERE company_id=$1 ORDER BY year', [id]),
      query('SELECT * FROM income_statements WHERE company_id=$1 ORDER BY year', [id]),
      query('SELECT * FROM cash_flows WHERE company_id=$1 ORDER BY year', [id]),
    ]);

    res.json({
      report_id: r.id,
      generated_at: r.generated_at,
      health_score: r.health_score,
      executive_summary: r.executive_summary,
      net_worth_analysis: parseJSON(r.net_worth_analysis),
      cashflow_analysis: parseJSON(r.cashflow_analysis),
      resilience_analysis: parseJSON(r.resilience_analysis),
      debt_optimization: parseJSON(r.debt_optimization),
      insurance_audit: parseJSON(r.insurance_audit),
      asset_allocation: parseJSON(r.asset_allocation),
      retirement_projection: parseJSON(r.retirement_projection),
      tax_efficiency: parseJSON(r.tax_efficiency),
      succession_architecture: parseJSON(r.succession_architecture),
      action_plan: parseJSON(r.action_plan),
      balance_sheets: rowsToYearMap(bsRes.rows),
      income_statements: rowsToYearMap(isRes.rows),
      cash_flows: rowsToYearMap(cfRes.rows),
      latest_year: r.year,
    });
  } catch (err) {
    console.error('Report error:', err);
    res.status(500).json({ detail: err.message });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀 EFC Financial Model API → http://localhost:${PORT}`);
    console.log(`🗄️  Base de datos: ${USE_POSTGRES ? 'PostgreSQL' : 'SQLite (local)'}`);
    console.log(`📁 Uploads: ${UPLOAD_DIR}\n`);
  });
}).catch(err => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
