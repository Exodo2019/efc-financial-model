require('dotenv').config();
const path = require('path');
const fs = require('fs');

const DATABASE_URL = process.env.DATABASE_URL;
const USE_POSTGRES = !!(DATABASE_URL && !DATABASE_URL.includes('localhost_disabled'));

let pool, db;

// ─── SQLite (default, no setup needed) ────────────────────────────────────────
function initSQLite() {
  const Database = require('better-sqlite3');
  const dbPath = path.join(__dirname, 'efc_financial.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ruc TEXT,
      sector TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS financial_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      year INTEGER NOT NULL,
      file_path TEXT,
      raw_text TEXT,
      parsed_data TEXT,
      uploaded_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS balance_sheets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      caja_y_equivalentes REAL DEFAULT 0,
      cuentas_por_cobrar REAL DEFAULT 0,
      inventarios REAL DEFAULT 0,
      otros_activos_corrientes REAL DEFAULT 0,
      total_activo_corriente REAL DEFAULT 0,
      inmuebles_maquinaria_equipo REAL DEFAULT 0,
      depreciacion_acumulada REAL DEFAULT 0,
      intangibles REAL DEFAULT 0,
      otros_activos_no_corrientes REAL DEFAULT 0,
      total_activo_no_corriente REAL DEFAULT 0,
      total_activo REAL DEFAULT 0,
      obligaciones_financieras_cp REAL DEFAULT 0,
      cuentas_por_pagar REAL DEFAULT 0,
      otros_pasivos_corrientes REAL DEFAULT 0,
      total_pasivo_corriente REAL DEFAULT 0,
      obligaciones_financieras_lp REAL DEFAULT 0,
      otros_pasivos_no_corrientes REAL DEFAULT 0,
      total_pasivo_no_corriente REAL DEFAULT 0,
      total_pasivo REAL DEFAULT 0,
      capital_social REAL DEFAULT 0,
      reservas REAL DEFAULT 0,
      resultados_acumulados REAL DEFAULT 0,
      utilidad_ejercicio REAL DEFAULT 0,
      total_patrimonio REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(company_id, year)
    );
    CREATE TABLE IF NOT EXISTS income_statements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      ventas_netas REAL DEFAULT 0,
      costo_ventas REAL DEFAULT 0,
      utilidad_bruta REAL DEFAULT 0,
      gastos_administrativos REAL DEFAULT 0,
      gastos_ventas REAL DEFAULT 0,
      utilidad_operativa REAL DEFAULT 0,
      ebitda REAL DEFAULT 0,
      gastos_financieros REAL DEFAULT 0,
      otros_ingresos REAL DEFAULT 0,
      utilidad_antes_impuestos REAL DEFAULT 0,
      impuesto_renta REAL DEFAULT 0,
      utilidad_neta REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(company_id, year)
    );
    CREATE TABLE IF NOT EXISTS cash_flows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      flujo_operativo REAL DEFAULT 0,
      flujo_inversion REAL DEFAULT 0,
      flujo_financiero REAL DEFAULT 0,
      flujo_neto REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(company_id, year)
    );
    CREATE TABLE IF NOT EXISTS analysis_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
      year INTEGER,
      health_score INTEGER,
      executive_summary TEXT,
      net_worth_analysis TEXT,
      cashflow_analysis TEXT,
      resilience_analysis TEXT,
      debt_optimization TEXT,
      insurance_audit TEXT,
      asset_allocation TEXT,
      retirement_projection TEXT,
      tax_efficiency TEXT,
      succession_architecture TEXT,
      action_plan TEXT,
      generated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      microsoft_id TEXT,
      role TEXT NOT NULL DEFAULT 'finanzas',
      enabled INTEGER NOT NULL DEFAULT 0,
      last_login TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Seed company
  const existing = db.prepare('SELECT id FROM companies WHERE name=?').get('EFC SAC');
  if (!existing) {
    db.prepare('INSERT INTO companies (name, ruc, sector) VALUES (?,?,?)').run('EFC SAC', '20601234567', 'Servicios');
  }

  // Seed admin user
  const adminExists = db.prepare("SELECT id FROM users WHERE email=?").get('fdiaz@efc.com.pe');
  if (!adminExists) {
    db.prepare("INSERT INTO users (email, name, role, enabled) VALUES (?,?,?,?)").run('fdiaz@efc.com.pe', 'F. Diaz', 'admin', 1);
  }

  console.log('✅ Base de datos SQLite inicializada:', dbPath);
  return true;
}

// ─── Unified query interface ──────────────────────────────────────────────────
// Wraps both SQLite and PostgreSQL to expose the same async query() interface

function convertToSQLite(sql, params) {
  // Convert $1,$2... to ?,?,... for SQLite
  let i = 0;
  const converted = sql.replace(/\$\d+/g, () => '?');
  // Convert ON CONFLICT ... DO UPDATE SET with EXCLUDED to ON CONFLICT DO UPDATE SET without EXCLUDED
  // SQLite uses the same EXCLUDED syntax since 3.24, so it's fine
  return converted;
}

async function query(sql, params = []) {
  if (USE_POSTGRES) {
    return pool.query(sql, params);
  }

  // SQLite path
  const sqliteSQL = convertToSQLite(sql);
  const sqlUpper = sql.trim().toUpperCase();

  if (sqlUpper.startsWith('SELECT') || sqlUpper.startsWith('WITH')) {
    const rows = db.prepare(sqliteSQL).all(...params);
    return { rows };
  } else if (sqlUpper.startsWith('INSERT')) {
    // Check if RETURNING clause
    if (sqlUpper.includes('RETURNING')) {
      // Execute and then fetch
      const withoutReturning = sqliteSQL.replace(/\s+RETURNING\s+.*/i, '');
      const returningMatch = sql.match(/RETURNING\s+(.+)$/i);
      const info = db.prepare(withoutReturning).run(...params);
      const lastId = info.lastInsertRowid;
      // Get the inserted row from the table
      const tableMatch = sql.match(/INSERT INTO\s+(\w+)/i);
      if (tableMatch && lastId) {
        const row = db.prepare(`SELECT * FROM ${tableMatch[1]} WHERE id=?`).get(lastId);
        return { rows: row ? [row] : [] };
      }
      return { rows: [{ id: lastId }] };
    } else {
      const info = db.prepare(sqliteSQL).run(...params);
      return { rows: [], rowCount: info.changes };
    }
  } else {
    // UPDATE, DELETE, etc.
    const info = db.prepare(sqliteSQL).run(...params);
    return { rows: [], rowCount: info.changes };
  }
}

async function initDB() {
  if (USE_POSTGRES) {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: DATABASE_URL });
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS companies (id SERIAL PRIMARY KEY, name VARCHAR(255) NOT NULL, ruc VARCHAR(20), sector VARCHAR(100), created_at TIMESTAMP DEFAULT NOW());
        CREATE TABLE IF NOT EXISTS financial_files (id SERIAL PRIMARY KEY, company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE, file_name VARCHAR(255) NOT NULL, file_type VARCHAR(50) NOT NULL, year INTEGER NOT NULL, file_path TEXT, raw_text TEXT, parsed_data JSONB, uploaded_at TIMESTAMP DEFAULT NOW());
        CREATE TABLE IF NOT EXISTS balance_sheets (id SERIAL PRIMARY KEY, company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE, year INTEGER NOT NULL, caja_y_equivalentes DECIMAL(15,2) DEFAULT 0, cuentas_por_cobrar DECIMAL(15,2) DEFAULT 0, inventarios DECIMAL(15,2) DEFAULT 0, otros_activos_corrientes DECIMAL(15,2) DEFAULT 0, total_activo_corriente DECIMAL(15,2) DEFAULT 0, inmuebles_maquinaria_equipo DECIMAL(15,2) DEFAULT 0, depreciacion_acumulada DECIMAL(15,2) DEFAULT 0, intangibles DECIMAL(15,2) DEFAULT 0, otros_activos_no_corrientes DECIMAL(15,2) DEFAULT 0, total_activo_no_corriente DECIMAL(15,2) DEFAULT 0, total_activo DECIMAL(15,2) DEFAULT 0, obligaciones_financieras_cp DECIMAL(15,2) DEFAULT 0, cuentas_por_pagar DECIMAL(15,2) DEFAULT 0, otros_pasivos_corrientes DECIMAL(15,2) DEFAULT 0, total_pasivo_corriente DECIMAL(15,2) DEFAULT 0, obligaciones_financieras_lp DECIMAL(15,2) DEFAULT 0, otros_pasivos_no_corrientes DECIMAL(15,2) DEFAULT 0, total_pasivo_no_corriente DECIMAL(15,2) DEFAULT 0, total_pasivo DECIMAL(15,2) DEFAULT 0, capital_social DECIMAL(15,2) DEFAULT 0, reservas DECIMAL(15,2) DEFAULT 0, resultados_acumulados DECIMAL(15,2) DEFAULT 0, utilidad_ejercicio DECIMAL(15,2) DEFAULT 0, total_patrimonio DECIMAL(15,2) DEFAULT 0, created_at TIMESTAMP DEFAULT NOW(), UNIQUE(company_id, year));
        CREATE TABLE IF NOT EXISTS income_statements (id SERIAL PRIMARY KEY, company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE, year INTEGER NOT NULL, ventas_netas DECIMAL(15,2) DEFAULT 0, costo_ventas DECIMAL(15,2) DEFAULT 0, utilidad_bruta DECIMAL(15,2) DEFAULT 0, gastos_administrativos DECIMAL(15,2) DEFAULT 0, gastos_ventas DECIMAL(15,2) DEFAULT 0, utilidad_operativa DECIMAL(15,2) DEFAULT 0, ebitda DECIMAL(15,2) DEFAULT 0, gastos_financieros DECIMAL(15,2) DEFAULT 0, otros_ingresos DECIMAL(15,2) DEFAULT 0, utilidad_antes_impuestos DECIMAL(15,2) DEFAULT 0, impuesto_renta DECIMAL(15,2) DEFAULT 0, utilidad_neta DECIMAL(15,2) DEFAULT 0, created_at TIMESTAMP DEFAULT NOW(), UNIQUE(company_id, year));
        CREATE TABLE IF NOT EXISTS cash_flows (id SERIAL PRIMARY KEY, company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE, year INTEGER NOT NULL, flujo_operativo DECIMAL(15,2) DEFAULT 0, flujo_inversion DECIMAL(15,2) DEFAULT 0, flujo_financiero DECIMAL(15,2) DEFAULT 0, flujo_neto DECIMAL(15,2) DEFAULT 0, created_at TIMESTAMP DEFAULT NOW(), UNIQUE(company_id, year));
        CREATE TABLE IF NOT EXISTS analysis_reports (id SERIAL PRIMARY KEY, company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE, year INTEGER, health_score INTEGER, executive_summary TEXT, net_worth_analysis JSONB, cashflow_analysis JSONB, resilience_analysis JSONB, debt_optimization JSONB, insurance_audit JSONB, asset_allocation JSONB, retirement_projection JSONB, tax_efficiency JSONB, succession_architecture JSONB, action_plan JSONB, generated_at TIMESTAMP DEFAULT NOW());
        CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, email VARCHAR(255) UNIQUE NOT NULL, name VARCHAR(255), microsoft_id TEXT, role VARCHAR(50) NOT NULL DEFAULT 'finanzas', enabled BOOLEAN NOT NULL DEFAULT false, last_login TIMESTAMP, created_at TIMESTAMP DEFAULT NOW());
        INSERT INTO companies (name, ruc, sector) SELECT 'EFC SAC','20601234567','Servicios' WHERE NOT EXISTS (SELECT 1 FROM companies WHERE name='EFC SAC');
        INSERT INTO users (email, name, role, enabled) SELECT 'fdiaz@efc.com.pe','F. Diaz','admin',true WHERE NOT EXISTS (SELECT 1 FROM users WHERE email='fdiaz@efc.com.pe');
      `);
      console.log('✅ Base de datos PostgreSQL inicializada');
    } catch (err) {
      console.error('❌ PostgreSQL error:', err.message);
      throw err;
    }
  } else {
    initSQLite();
  }
}

module.exports = { query, initDB, USE_POSTGRES };
