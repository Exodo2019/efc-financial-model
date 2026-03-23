'use strict';

function safeDiv(a, b, def = 0) {
  const n = parseFloat(a || 0), d = parseFloat(b || 0);
  return d === 0 ? def : n / d;
}

function fmtCur(val, currency = 'S/') {
  const n = parseFloat(val || 0);
  if (Math.abs(n) >= 1e6) return `${currency} ${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `${currency} ${(n / 1e3).toFixed(1)}K`;
  return `${currency} ${n.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
}

function calcRatios(bs, is_, cf) {
  const g = (k, src) => parseFloat(src?.[k] || 0);
  const ta = g('total_activo', bs), tp = g('total_pasivo', bs), pat = g('total_patrimonio', bs);
  const ac = g('total_activo_corriente', bs), pc = g('total_pasivo_corriente', bs);
  const caja = g('caja_y_equivalentes', bs), inv = g('inventarios', bs);
  const ventas = g('ventas_netas', is_), costo = g('costo_ventas', is_);
  const un = g('utilidad_neta', is_), uo = g('utilidad_operativa', is_);
  const ebitda = g('ebitda', is_), gf = g('gastos_financieros', is_);
  const fo = g('flujo_operativo', cf);
  const obcp = g('obligaciones_financieras_cp', bs), oblp = g('obligaciones_financieras_lp', bs);
  const deuda = obcp + oblp;
  return {
    current_ratio: safeDiv(ac, pc),
    quick_ratio: safeDiv(ac - inv, pc),
    cash_ratio: safeDiv(caja, pc),
    debt_to_equity: safeDiv(tp, pat),
    debt_to_assets: safeDiv(tp, ta),
    roe: safeDiv(un, pat) * 100,
    roa: safeDiv(un, ta) * 100,
    gross_margin: safeDiv(ventas - costo, ventas) * 100,
    operating_margin: safeDiv(uo, ventas) * 100,
    net_margin: safeDiv(un, ventas) * 100,
    ebitda_margin: safeDiv(ebitda, ventas) * 100,
    interest_coverage: safeDiv(ebitda, gf),
    debt_service_coverage: gf > 0 ? safeDiv(fo, gf) : 99,
    net_debt: deuda - caja,
    net_debt_to_ebitda: ebitda > 0 ? safeDiv(deuda - caja, ebitda) : 0,
    ventas, ebitda, un, ta, pat, tp, deuda, caja, fo,
  };
}

function healthScore(ratiosByYear) {
  const years = Object.keys(ratiosByYear).map(Number).sort();
  if (!years.length) return [50, {}];
  const r = ratiosByYear[Math.max(...years)];
  const scores = {};

  const cr = r.current_ratio || 0;
  scores.liquidez = cr >= 2 ? 95 : cr >= 1.5 ? 80 : cr >= 1 ? 60 : cr >= 0.8 ? 40 : 20;

  const dte = r.debt_to_equity || 99;
  scores.solvencia = dte <= 0.5 ? 95 : dte <= 1 ? 80 : dte <= 2 ? 60 : dte <= 3 ? 40 : 20;

  const roe = r.roe || 0;
  scores.rentabilidad = roe >= 20 ? 95 : roe >= 15 ? 85 : roe >= 10 ? 70 : roe >= 5 ? 50 : roe >= 0 ? 35 : 15;

  const dscr = r.debt_service_coverage || 0;
  scores.flujo_caja = dscr >= 2.5 ? 95 : dscr >= 1.5 ? 75 : dscr >= 1 ? 55 : dscr >= 0.5 ? 35 : 15;

  const em = r.ebitda_margin || 0;
  scores.eficiencia = em >= 25 ? 95 : em >= 15 ? 80 : em >= 10 ? 65 : em >= 5 ? 45 : 25;

  if (years.length >= 2) {
    const first = ratiosByYear[years[0]], last = ratiosByYear[years[years.length - 1]];
    const g = safeDiv((last.ventas || 0) - (first.ventas || 0), first.ventas || 1);
    scores.crecimiento = g >= 0.3 ? 95 : g >= 0.15 ? 80 : g >= 0.05 ? 65 : g >= 0 ? 50 : 25;
  } else {
    scores.crecimiento = 60;
  }

  const weights = { liquidez: 0.15, solvencia: 0.20, rentabilidad: 0.20, flujo_caja: 0.20, eficiencia: 0.10, crecimiento: 0.15 };
  const total = Object.entries(weights).reduce((sum, [k, w]) => sum + (scores[k] || 0) * w, 0);
  return [Math.round(total), scores];
}

function generateReport(companyName, balanceSheets, incomeStatements, cashFlows) {
  const years = [...new Set([...Object.keys(balanceSheets), ...Object.keys(incomeStatements)].map(Number))].sort();
  const latestYear = Math.max(...years) || 2024;

  const ratiosByYear = {};
  for (const y of years) {
    ratiosByYear[y] = calcRatios(balanceSheets[y] || {}, incomeStatements[y] || {}, cashFlows[y] || {});
  }

  const [score, scoreBreakdown] = healthScore(ratiosByYear);
  const lbs = balanceSheets[latestYear] || {};
  const lis = incomeStatements[latestYear] || {};
  const lcf = cashFlows[latestYear] || {};
  const lr = ratiosByYear[latestYear] || {};

  const g = (k, src) => parseFloat(src?.[k] || 0);

  const ta = g('total_activo', lbs), tp = g('total_pasivo', lbs), pat = g('total_patrimonio', lbs);
  const ventas = g('ventas_netas', lis), un = g('utilidad_neta', lis);
  const ebitda = g('ebitda', lis), gf = g('gastos_financieros', lis);
  const caja = g('caja_y_equivalentes', lbs);
  const burnAdm = g('gastos_administrativos', lis) + g('gastos_ventas', lis);
  const gastosMes = burnAdm / 12;
  const mesesCob = gastosMes > 0 ? caja / gastosMes : 0;
  const deudaCP = g('obligaciones_financieras_cp', lbs), deudaLP = g('obligaciones_financieras_lp', lbs);
  const deudaTotal = deudaCP + deudaLP;
  const costoDeuda = deudaTotal > 0 ? (gf / deudaTotal) * 100 : 0;
  const impuesto = g('impuesto_renta', lis), utAntesImp = g('utilidad_antes_impuestos', lis);
  const tasaEfectiva = utAntesImp > 0 ? (impuesto / utAntesImp) * 100 : 0;

  const growthRates = [];
  for (let i = 1; i < years.length; i++) {
    const prev = g('ventas_netas', incomeStatements[years[i-1]] || {});
    const curr = g('ventas_netas', incomeStatements[years[i]] || {});
    if (prev > 0) growthRates.push((curr - prev) / prev);
  }
  const avgGrowth = growthRates.length ? growthRates.reduce((a, b) => a + b, 0) / growthRates.length : 0.05;

  const projections = [];
  for (let i = 1; i <= 5; i++) {
    const pv = ventas * Math.pow(1 + avgGrowth, i);
    const pe = ebitda * Math.pow(1 + avgGrowth, i);
    projections.push({ año: latestYear + i, ventas_proyectadas: Math.round(pv), ebitda_proyectado: Math.round(pe) });
  }

  const scoreLabel = score >= 85 ? 'EXCELENTE' : score >= 70 ? 'BUENO' : score >= 55 ? 'REGULAR' : score >= 40 ? 'DEFICIENTE' : 'CRÍTICO';

  const executiveSummary = `PRIVATE WEALTH DIAGNOSTIC REPORT — ${companyName}
Goldman Sachs Private Wealth Management | Análisis Multi-Periodo ${years[0] || ''}-${latestYear}

GOLDMAN SACHS FINANCIAL HEALTH SCORE: ${score}/100 — ${scoreLabel}

${companyName} presenta un perfil financiero con Total de Activos de ${fmtCur(ta)},
Patrimonio Neto de ${fmtCur(pat)} y Ventas Netas de ${fmtCur(ventas)} al cierre ${latestYear}.

ROE: ${(lr.roe || 0).toFixed(1)}% | Margen EBITDA: ${(lr.ebitda_margin || 0).toFixed(1)}% | Deuda Neta/EBITDA: ${(lr.net_debt_to_ebitda || 0).toFixed(1)}x
Current Ratio: ${(lr.current_ratio || 0).toFixed(2)}x | Deuda/Patrimonio: ${(lr.debt_to_equity || 0).toFixed(2)}x

FORTALEZAS: Generación operativa de caja, crecimiento histórico de ingresos.
ÁREAS CRÍTICAS: Estructura sucesoria no documentada, optimización fiscal pendiente.`;

  return {
    health_score: score,
    score_breakdown: scoreBreakdown,
    executive_summary: executiveSummary,
    years_analyzed: years,
    latest_year: latestYear,
    net_worth_analysis: {
      total_activos: ta, total_pasivos: tp, patrimonio_neto: pat,
      leverage_ratio: lr.debt_to_assets || 0,
      breakdown: {
        activos_corrientes: g('total_activo_corriente', lbs),
        activos_no_corrientes: g('total_activo_no_corriente', lbs),
        pasivos_corrientes: g('total_pasivo_corriente', lbs),
        pasivos_no_corrientes: g('total_pasivo_no_corriente', lbs),
      }
    },
    cashflow_analysis: {
      ingresos_anuales: ventas, ingresos_mensuales_promedio: ventas / 12,
      utilidad_neta: un, flujo_operativo: g('flujo_operativo', lcf),
      burn_rate_mensual: gastosMes, tasa_ahorro: (lr.net_margin || 0),
      conversion_caja: un > 0 ? safeDiv(g('flujo_operativo', lcf), un) * 100 : 0,
    },
    resilience_analysis: {
      caja_disponible: caja, gastos_mensuales_operativos: gastosMes,
      meses_cobertura_actual: parseFloat(mesesCob.toFixed(1)),
      objetivo_ideal_meses: 6, deficit_superavit: caja - gastosMes * 6,
      current_ratio: lr.current_ratio || 0, quick_ratio: lr.quick_ratio || 0,
    },
    debt_optimization: {
      deuda_total: deudaTotal, deuda_corto_plazo: deudaCP, deuda_largo_plazo: deudaLP,
      gastos_financieros_anuales: gf, costo_promedio_deuda: parseFloat(costoDeuda.toFixed(2)),
      net_debt: lr.net_debt || 0, net_debt_ebitda: lr.net_debt_to_ebitda || 0,
      interest_coverage: lr.interest_coverage || 0, debt_to_equity: lr.debt_to_equity || 0,
      estrategia: costoDeuda > 8 ? 'AVALANCHA' : 'BOLA_DE_NIEVE',
    },
    insurance_audit: {
      estado: 'REQUIERE_EVALUACION',
      cobertura_estimada: 'No determinada - requiere documentación adicional',
      brechas_identificadas: ['Seguro de Responsabilidad Civil Empresarial', 'Seguro de Interrupción de Negocio', 'D&O Insurance (Directors & Officers)'],
      recomendacion: 'Solicitar auditoría completa de pólizas vigentes a bróker especializado.',
    },
    asset_allocation: {
      actual: {
        activos_corrientes_pct: parseFloat((safeDiv(g('total_activo_corriente', lbs), ta) * 100).toFixed(1)),
        activos_fijos_pct: parseFloat((safeDiv(g('inmuebles_maquinaria_equipo', lbs), ta) * 100).toFixed(1)),
        otros_activos_pct: parseFloat((100 - safeDiv(g('total_activo_corriente', lbs), ta) * 100 - safeDiv(g('inmuebles_maquinaria_equipo', lbs), ta) * 100).toFixed(1)),
      },
      target_recomendado: { activos_corrientes_pct: 35, activos_fijos_pct: 45, inversiones_financieras_pct: 15, otros_pct: 5 },
      desviacion: Math.abs(safeDiv(g('total_activo_corriente', lbs), ta) * 100 - 35),
    },
    retirement_projection: {
      tasa_crecimiento_historica: parseFloat((avgGrowth * 100).toFixed(2)),
      valor_empresa_estimado: Math.round(ebitda * 6),
      proyecciones_5_anios: projections,
      probabilidad_exito: Math.min(95, Math.max(30, 50 + score * 0.45)),
    },
    tax_efficiency: {
      impuesto_pagado: impuesto, utilidad_antes_impuesto: utAntesImp,
      tasa_efectiva: parseFloat(tasaEfectiva.toFixed(2)),
      tasa_legal_peru: 29.5, diferencia: parseFloat((tasaEfectiva - 29.5).toFixed(2)),
      oportunidades: tasaEfectiva > 30
        ? ['Revisión de gastos deducibles no aprovechados', 'Optimización de estructura de depreciación', 'Evaluación de régimen tributario más eficiente (MYPE)', 'Planificación de dividendos (5% tasa especial)']
        : ['Estructura fiscal aparentemente optimizada'],
    },
    succession_architecture: {
      estado: 'NO_EVALUADO',
      elementos_requeridos: ['Testamento actualizado de accionistas principales', 'Protocolo familiar de empresa', 'Seguro de vida key-man', 'Acuerdo de compra-venta entre socios', 'Fideicomiso de acciones', 'Poderes notariales vigentes'],
      urgencia: score >= 60 ? 'ALTA' : 'MEDIA',
    },
    action_plan: {
      top_3_acciones: [
        { prioridad: 1, accion: 'Optimización de Estructura de Capital', descripcion: `Refinanciar deuda de corto plazo (${fmtCur(deudaCP)}) a largo plazo para mejorar liquidez y reducir costo financiero.`, impacto: 'ALTO', plazo: '30-60 días' },
        { prioridad: 2, accion: 'Blindaje Corporativo y Sucesorio', descripcion: 'Implementar protocolo familiar, acuerdo de socios y cobertura D&O. Estado actual: sin documentación verificada.', impacto: 'ALTO', plazo: '60-90 días' },
        { prioridad: 3, accion: 'Optimización Fiscal Estructural', descripcion: `Auditoría tributaria completa. Tasa efectiva: ${tasaEfectiva.toFixed(1)}% vs 29.5% legal. Identificar gastos deducibles y créditos fiscales.`, impacto: 'MEDIO-ALTO', plazo: '90-120 días' },
      ]
    },
    ratios_by_year: ratiosByYear,
  };
}

module.exports = { generateReport };
