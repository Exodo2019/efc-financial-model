-- EFC Financial Model Database Schema

CREATE TABLE IF NOT EXISTS companies (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    ruc VARCHAR(20),
    sector VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financial_files (
    id SERIAL PRIMARY KEY,
    company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50) NOT NULL, -- 'eeff' | 'dj_anual'
    year INTEGER NOT NULL,
    file_path TEXT,
    raw_text TEXT,
    parsed_data JSONB,
    uploaded_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS balance_sheets (
    id SERIAL PRIMARY KEY,
    company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    -- Activo Corriente
    caja_y_equivalentes DECIMAL(15,2) DEFAULT 0,
    cuentas_por_cobrar DECIMAL(15,2) DEFAULT 0,
    inventarios DECIMAL(15,2) DEFAULT 0,
    otros_activos_corrientes DECIMAL(15,2) DEFAULT 0,
    total_activo_corriente DECIMAL(15,2) DEFAULT 0,
    -- Activo No Corriente
    inmuebles_maquinaria_equipo DECIMAL(15,2) DEFAULT 0,
    depreciacion_acumulada DECIMAL(15,2) DEFAULT 0,
    intangibles DECIMAL(15,2) DEFAULT 0,
    otros_activos_no_corrientes DECIMAL(15,2) DEFAULT 0,
    total_activo_no_corriente DECIMAL(15,2) DEFAULT 0,
    total_activo DECIMAL(15,2) DEFAULT 0,
    -- Pasivo Corriente
    obligaciones_financieras_cp DECIMAL(15,2) DEFAULT 0,
    cuentas_por_pagar DECIMAL(15,2) DEFAULT 0,
    otros_pasivos_corrientes DECIMAL(15,2) DEFAULT 0,
    total_pasivo_corriente DECIMAL(15,2) DEFAULT 0,
    -- Pasivo No Corriente
    obligaciones_financieras_lp DECIMAL(15,2) DEFAULT 0,
    otros_pasivos_no_corrientes DECIMAL(15,2) DEFAULT 0,
    total_pasivo_no_corriente DECIMAL(15,2) DEFAULT 0,
    total_pasivo DECIMAL(15,2) DEFAULT 0,
    -- Patrimonio
    capital_social DECIMAL(15,2) DEFAULT 0,
    reservas DECIMAL(15,2) DEFAULT 0,
    resultados_acumulados DECIMAL(15,2) DEFAULT 0,
    utilidad_ejercicio DECIMAL(15,2) DEFAULT 0,
    total_patrimonio DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(company_id, year)
);

CREATE TABLE IF NOT EXISTS income_statements (
    id SERIAL PRIMARY KEY,
    company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    ventas_netas DECIMAL(15,2) DEFAULT 0,
    costo_ventas DECIMAL(15,2) DEFAULT 0,
    utilidad_bruta DECIMAL(15,2) DEFAULT 0,
    gastos_administrativos DECIMAL(15,2) DEFAULT 0,
    gastos_ventas DECIMAL(15,2) DEFAULT 0,
    utilidad_operativa DECIMAL(15,2) DEFAULT 0,
    ebitda DECIMAL(15,2) DEFAULT 0,
    gastos_financieros DECIMAL(15,2) DEFAULT 0,
    otros_ingresos DECIMAL(15,2) DEFAULT 0,
    utilidad_antes_impuestos DECIMAL(15,2) DEFAULT 0,
    impuesto_renta DECIMAL(15,2) DEFAULT 0,
    utilidad_neta DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(company_id, year)
);

CREATE TABLE IF NOT EXISTS cash_flows (
    id SERIAL PRIMARY KEY,
    company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    flujo_operativo DECIMAL(15,2) DEFAULT 0,
    flujo_inversion DECIMAL(15,2) DEFAULT 0,
    flujo_financiero DECIMAL(15,2) DEFAULT 0,
    flujo_neto DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(company_id, year)
);

CREATE TABLE IF NOT EXISTS analysis_reports (
    id SERIAL PRIMARY KEY,
    company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
    year INTEGER,
    health_score INTEGER,
    executive_summary TEXT,
    net_worth_analysis JSONB,
    cashflow_analysis JSONB,
    resilience_analysis JSONB,
    debt_optimization JSONB,
    insurance_audit JSONB,
    asset_allocation JSONB,
    retirement_projection JSONB,
    tax_efficiency JSONB,
    succession_architecture JSONB,
    action_plan JSONB,
    full_report TEXT,
    generated_at TIMESTAMP DEFAULT NOW()
);

-- Insert EFC SAC as default company
INSERT INTO companies (name, ruc, sector)
VALUES ('EFC SAC', '20601234567', 'Servicios')
ON CONFLICT DO NOTHING;
