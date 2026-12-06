/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Генератор векторных инженерных схем и графиков для дисциплины «Инженерная экология»
 * Поддерживает тёмную тему интерфейса ('dark') и светлую ГОСТ-тему для отчётов Word/PDF ('light').
 */

import { FullCourseworkCalculation } from '../logic/calculations';
import { K_NO2_CURVES } from '../data/ecologyCatalog';
import { WIND_DIRECTION_ORDER } from '../data/climate';

export type DiagramTheme = 'dark' | 'light';

interface Palette {
  bg: string;
  panel: string;
  border: string;
  grid: string;
  axis: string;
  text: string;
  muted: string;
  primary: string;
  secondary: string;
  accent: string;
  danger: string;
  warning: string;
}

function getPalette(theme: DiagramTheme): Palette {
  if (theme === 'light') {
    return {
      bg: '#ffffff',
      panel: '#f8fafc',
      border: '#cbd5e1',
      grid: '#e2e8f0',
      axis: '#334155',
      text: '#0f172a',
      muted: '#475569',
      primary: '#1d4ed8',
      secondary: '#047857',
      accent: '#7c3aed',
      danger: '#dc2626',
      warning: '#d97706',
    };
  }
  return {
    bg: '#090f1d',
    panel: '#0f172a',
    border: '#1e293b',
    grid: '#1e293b',
    axis: '#94a3b8',
    text: '#f1f5f9',
    muted: '#94a3b8',
    primary: '#38bdf8',
    secondary: '#34d399',
    accent: '#a78bfa',
    danger: '#f87171',
    warning: '#fbbf24',
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Рисунок 1: Роза ветров и конфигурация санитарно-защитной зоны (СЗЗ) по 8 румбам
 */
export function generateWindRoseSzzSvg(
  calc: FullCourseworkCalculation,
  theme: DiagramTheme = 'dark'
): string {
  const p = getPalette(theme);
  const w = 680;
  const h = 440;
  const cx = 250;
  const cy = 225;
  const maxR = 160;

  const maxSzz = Math.max(calc.section5.szzMax, calc.section5.l0, 100);
  const scaleR = (val: number) => (val / maxSzz) * maxR;

  // Углы для 8 румбов: С = -90°, далее по часовой стрелке по 45°
  const angles = WIND_DIRECTION_ORDER.map((_, idx) => ((-90 + idx * 45) * Math.PI) / 180);

  const l0Points = calc.section5.szzRose
    .map((item, i) => {
      const r = scaleR(item.l0);
      return `${(cx + r * Math.cos(angles[i])).toFixed(1)},${(cy + r * Math.sin(angles[i])).toFixed(1)}`;
    })
    .join(' ');

  const adoptedPoints = calc.section5.szzRose
    .map((item, i) => {
      const r = scaleR(item.l_adopted);
      return `${(cx + r * Math.cos(angles[i])).toFixed(1)},${(cy + r * Math.sin(angles[i])).toFixed(1)}`;
    })
    .join(' ');

  const rings = [0.25, 0.5, 0.75, 1.0];

  const ringsSvg = rings
    .map((ratio) => {
      const r = maxR * ratio;
      const val = Math.round(maxSzz * ratio);
      return `
        <circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="${p.grid}" stroke-dasharray="3,3" stroke-width="1"/>
        <text x="${cx + 4}" y="${(cy - r + 11).toFixed(1)}" fill="${p.muted}" font-size="10" font-family="Arial, sans-serif">${val} м</text>
      `;
    })
    .join('');

  const spokesSvg = calc.section5.szzRose
    .map((item, i) => {
      const cos = Math.cos(angles[i]);
      const sin = Math.sin(angles[i]);
      const x2 = cx + maxR * cos;
      const y2 = cy + maxR * sin;
      const lx = cx + (maxR + 22) * cos;
      const ly = cy + (maxR + 22) * sin + 4;

      const rAd = scaleR(item.l_adopted);
      const px = cx + rAd * cos;
      const py = cy + rAd * sin;

      return `
        <line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${p.grid}" stroke-width="1"/>
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${p.text}" font-weight="bold" font-size="12" font-family="Arial, sans-serif">${escapeXml(item.label)} (${item.P_percent.toFixed(1)}%)</text>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="${p.secondary}" stroke="${p.bg}" stroke-width="1.5"/>
      `;
    })
    .join('');

  const tableRowsSvg = calc.section5.szzRose
    .map((item, idx) => {
      const y = 92 + idx * 28;
      return `
        <text x="455" y="${y}" fill="${p.text}" font-size="11" font-weight="bold" font-family="Arial, sans-serif">${escapeXml(item.label)}</text>
        <text x="515" y="${y}" fill="${p.muted}" font-size="11" text-anchor="end" font-family="monospace">${item.P_percent.toFixed(1)}%</text>
        <text x="580" y="${y}" fill="${p.primary}" font-size="11" text-anchor="end" font-family="monospace">${item.l0.toFixed(0)} м</text>
        <text x="652" y="${y}" fill="${p.secondary}" font-size="11" font-weight="bold" text-anchor="end" font-family="monospace">${item.l_adopted.toFixed(0)} м</text>
        <line x1="448" y1="${y + 8}" x2="658" y2="${y + 8}" stroke="${p.grid}" stroke-width="0.7"/>
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>
  <text x="20" y="28" fill="${p.text}" font-size="14" font-weight="bold" font-family="Arial, sans-serif">Роза ветров и границы СЗЗ (г. ${escapeXml(calc.city.name)}, категория ${calc.section5.hazardCategory})</text>

  ${ringsSvg}
  ${spokesSvg}

  <polygon points="${l0Points}" fill="${p.primary}" fill-opacity="0.10" stroke="${p.primary}" stroke-width="2" stroke-dasharray="6,4"/>
  <polygon points="${adoptedPoints}" fill="${p.secondary}" fill-opacity="0.22" stroke="${p.secondary}" stroke-width="2.5"/>
  <circle cx="${cx}" cy="${cy}" r="5" fill="${p.danger}"/>
  <text x="${cx + 8}" y="${cy + 4}" fill="${p.danger}" font-size="10" font-weight="bold" font-family="Arial, sans-serif">Труба</text>

  <rect x="440" y="45" width="224" height="285" rx="8" fill="${p.panel}" stroke="${p.border}" stroke-width="1"/>
  <text x="455" y="66" fill="${p.muted}" font-size="10" font-weight="bold" font-family="Arial, sans-serif">Румб</text>
  <text x="515" y="66" fill="${p.muted}" font-size="10" text-anchor="end" font-weight="bold" font-family="Arial, sans-serif">P, %</text>
  <text x="580" y="66" fill="${p.muted}" font-size="10" text-anchor="end" font-weight="bold" font-family="Arial, sans-serif">l₀</text>
  <text x="652" y="66" fill="${p.muted}" font-size="10" text-anchor="end" font-weight="bold" font-family="Arial, sans-serif">lприн</text>
  <line x1="448" y1="73" x2="658" y2="73" stroke="${p.border}" stroke-width="1"/>
  ${tableRowsSvg}

  <rect x="440" y="344" width="224" height="76" rx="8" fill="${p.panel}" stroke="${p.border}" stroke-width="1"/>
  <line x1="454" y1="366" x2="478" y2="366" stroke="${p.primary}" stroke-width="2" stroke-dasharray="5,3"/>
  <text x="485" y="370" fill="${p.text}" font-size="11" font-family="Arial, sans-serif">Базовая СЗЗ l₀ = ${calc.section5.l0} м</text>
  <line x1="454" y1="390" x2="478" y2="390" stroke="${p.secondary}" stroke-width="2.5"/>
  <text x="485" y="394" fill="${p.text}" font-size="11" font-family="Arial, sans-serif">Принятая СЗЗ (макс. ${calc.section5.szzMax.toFixed(0)} м)</text>
  <text x="454" y="412" fill="${p.muted}" font-size="10" font-family="Arial, sans-serif">КОП = ${calc.section5.KOP.toFixed(1)} · Среднее P₀ = 12.5%</text>
</svg>`;
}

/**
 * Рисунок 2: Принципиальная технологическая схема газоочистки котельной
 */
export function generateBoilerProcessSvg(
  calc: FullCourseworkCalculation,
  theme: DiagramTheme = 'dark'
): string {
  const p = getPalette(theme);
  const w = 720;
  const h = 320;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>
  <text x="20" y="28" fill="${p.text}" font-size="14" font-weight="bold" font-family="Arial, sans-serif">Принципиальная схема газоочистки и выброса дымовых газов котельной</text>

  <!-- 1. Котел -->
  <rect x="30" y="110" width="145" height="105" rx="8" fill="${p.panel}" stroke="${p.primary}" stroke-width="2"/>
  <text x="102" y="135" text-anchor="middle" fill="${p.primary}" font-size="12" font-weight="bold" font-family="Arial, sans-serif">КОТЕЛ / ТОПКА</text>
  <text x="102" y="154" text-anchor="middle" fill="${p.text}" font-size="10" font-family="Arial, sans-serif">${escapeXml(calc.fuel.mark)} (${escapeXml(calc.furnace.code)})</text>
  <text x="102" y="172" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">Bт = ${calc.inputs.fuelAnnual.toFixed(0)} ${calc.fuel.isGas ? 'тыс.м³' : 'т'}/г</text>
  <text x="102" y="188" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">Qp = ${calc.section3.Q_p_MW.toFixed(2)} МВт</text>
  <text x="102" y="204" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">α = ${calc.furnace.alpha.toFixed(2)}</text>

  <!-- Газоход 1 -> Золоуловитель -->
  <line x1="175" y1="162" x2="235" y2="162" stroke="${p.warning}" stroke-width="3"/>
  <polygon points="235,157 245,162 235,167" fill="${p.warning}"/>
  <text x="208" y="146" text-anchor="middle" fill="${p.warning}" font-size="10" font-family="monospace">Lд=${calc.section4.L_d.toFixed(2)}</text>
  <text x="208" y="178" text-anchor="middle" fill="${p.muted}" font-size="9" font-family="monospace">tд=${calc.inputs.flueGasTemp}°C</text>

  <!-- 2. Золоуловитель -->
  <path d="M 245 110 L 385 110 L 385 190 L 335 240 L 295 240 L 245 190 Z" fill="${p.panel}" stroke="${p.secondary}" stroke-width="2"/>
  <text x="315" y="136" text-anchor="middle" fill="${p.secondary}" font-size="12" font-weight="bold" font-family="Arial, sans-serif">ЗОЛОУЛОВИТЕЛЬ</text>
  <text x="315" y="153" text-anchor="middle" fill="${p.text}" font-size="10" font-family="Arial, sans-serif">${escapeXml(calc.collector.shortName)}</text>
  <text x="315" y="172" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">ηз = ${(calc.collector.etaAsh * 100).toFixed(0)}%</text>
  <text x="315" y="188" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">ΔP = ${calc.collector.deltaP} Па</text>
  <text x="315" y="220" text-anchor="middle" fill="${p.muted}" font-size="9" font-family="Arial, sans-serif">Уловлено золы:</text>
  <text x="315" y="265" text-anchor="middle" fill="${p.secondary}" font-size="10" font-weight="bold" font-family="monospace">${(calc.section3.pollutants[0].M_tpy_noCleanup - calc.section3.pollutants[0].M_tpy).toFixed(2)} т/г</text>
  <line x1="315" y1="240" x2="315" y2="253" stroke="${p.secondary}" stroke-width="1.5" stroke-dasharray="2,2"/>

  <!-- Газоход 2 -> Дымосос -->
  <line x1="385" y1="162" x2="435" y2="162" stroke="${p.primary}" stroke-width="3"/>
  <polygon points="435,157 445,162 435,167" fill="${p.primary}"/>

  <!-- 3. Дымосос -->
  <circle cx="475" cy="162" r="30" fill="${p.panel}" stroke="${p.accent}" stroke-width="2"/>
  <text x="475" y="159" text-anchor="middle" fill="${p.accent}" font-size="10" font-weight="bold" font-family="Arial, sans-serif">ДЫМОСОС</text>
  <text x="475" y="174" text-anchor="middle" fill="${p.text}" font-size="10" font-family="monospace">${calc.section7.N_u_kW.toFixed(2)} кВт</text>

  <!-- Газоход 3 -> Дымовая труба -->
  <line x1="505" y1="162" x2="555" y2="162" stroke="${p.primary}" stroke-width="3"/>
  <polygon points="555,157 565,162 555,167" fill="${p.primary}"/>

  <!-- 4. Дымовая труба -->
  <polygon points="572,240 608,240 600,72 580,72" fill="${p.panel}" stroke="${p.text}" stroke-width="2"/>
  <rect x="564" y="240" width="52" height="12" rx="2" fill="${p.axis}"/>
  <text x="590" y="272" text-anchor="middle" fill="${p.text}" font-size="11" font-weight="bold" font-family="Arial, sans-serif">H = ${calc.inputs.stackHeight.toFixed(1)} м</text>
  <text x="590" y="288" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">D = ${calc.section4.D_stack.toFixed(2)} м</text>
  <text x="590" y="303" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">w₀ = ${calc.inputs.gasVelocity.toFixed(1)} м/с</text>

  <!-- Выброс в атмосферу -->
  <path d="M 590 72 Q 615 48 688 52" fill="none" stroke="${p.danger}" stroke-width="2.5" stroke-dasharray="5,3"/>
  <polygon points="685,47 696,52 685,57" fill="${p.danger}"/>
  <rect x="618" y="66" width="90" height="82" rx="6" fill="${p.panel}" stroke="${p.border}" stroke-width="1"/>
  <text x="624" y="82" fill="${p.text}" font-size="9.5" font-weight="bold" font-family="Arial, sans-serif">Выброс (г/с):</text>
  ${calc.section3.pollutants
    .slice(0, 4)
    .map(
      (pol, idx) =>
        `<text x="624" y="${98 + idx * 14}" fill="${p.muted}" font-size="9.5" font-family="monospace">${escapeXml(pol.formula)}: ${pol.M_gs.toFixed(2)}</text>`
    )
    .join('')}
</svg>`;
}

/**
 * Рисунок 3: График определения удельного выделения NO₂ (K_NO2) по рис. 6.2 Хрусталева
 */
export function generateKNo2ChartSvg(
  calc: FullCourseworkCalculation,
  theme: DiagramTheme = 'dark'
): string {
  const p = getPalette(theme);
  const w = 680;
  const h = 360;
  const ml = 68;
  const mr = 28;
  const mt = 44;
  const mb = 52;
  const pw = w - ml - mr;
  const ph = h - mt - mb;

  const minLogX = Math.log10(0.5);
  const maxLogX = Math.log10(120);
  const xToPx = (qpMw: number) => {
    const clamped = Math.max(0.5, Math.min(120, qpMw));
    return ml + ((Math.log10(clamped) - minLogX) / (maxLogX - minLogX)) * pw;
  };
  const yToPx = (k: number) => {
    const clamped = Math.max(0, Math.min(0.45, k));
    return mt + ph - (clamped / 0.45) * ph;
  };

  const xTicks = [0.5, 1, 2, 5, 10, 20, 50, 100];
  const yTicks = [0, 0.1, 0.2, 0.3, 0.4];

  const curveColors: Record<1 | 2 | 3 | 4, string> = {
    1: p.secondary,
    2: p.accent,
    3: p.warning,
    4: p.primary,
  };

  const curvesSvg = ([1, 2, 3, 4] as const)
    .map((num) => {
      const pts = K_NO2_CURVES[num]
        .map((pt) => `${xToPx(pt.qpMw).toFixed(1)},${yToPx(pt.k).toFixed(1)}`)
        .join(' ');
      const active = calc.fuel.kNo2Curve === num;
      const last = K_NO2_CURVES[num][K_NO2_CURVES[num].length - 1];
      return `
        <polyline points="${pts}" fill="none" stroke="${curveColors[num]}" stroke-width="${active ? 3 : 1.7}" opacity="${active ? 1 : 0.7}"/>
        <text x="${(xToPx(last.qpMw) + 4).toFixed(1)}" y="${(yToPx(last.k) + 4).toFixed(1)}" fill="${curveColors[num]}" font-size="11" font-weight="bold" font-family="Arial, sans-serif">${num}</text>
      `;
    })
    .join('');

  const opX = xToPx(calc.section3.Q_p_MW);
  const opY = yToPx(calc.section3.K_NO2);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>
  <text x="20" y="26" fill="${p.text}" font-size="13.5" font-weight="bold" font-family="Arial, sans-serif">Зависимость удельного выделения NO₂ (K_NO₂, кг/ГДж) от мощности котла Qp (Рис. 6.2)</text>

  ${xTicks
    .map((xv) => {
      const px = xToPx(xv);
      return `
        <line x1="${px.toFixed(1)}" y1="${mt}" x2="${px.toFixed(1)}" y2="${mt + ph}" stroke="${p.grid}" stroke-dasharray="3,3"/>
        <text x="${px.toFixed(1)}" y="${mt + ph + 16}" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">${xv}</text>
      `;
    })
    .join('')}

  ${yTicks
    .map((yv) => {
      const py = yToPx(yv);
      return `
        <line x1="${ml}" y1="${py.toFixed(1)}" x2="${ml + pw}" y2="${py.toFixed(1)}" stroke="${p.grid}" stroke-dasharray="3,3"/>
        <text x="${ml - 8}" y="${(py + 3).toFixed(1)}" text-anchor="end" fill="${p.muted}" font-size="10" font-family="monospace">${yv.toFixed(2)}</text>
      `;
    })
    .join('')}

  <line x1="${ml}" y1="${mt}" x2="${ml}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1.5"/>
  <line x1="${ml}" y1="${mt + ph}" x2="${ml + pw}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1.5"/>

  <text x="${ml + pw / 2}" y="${h - 10}" text-anchor="middle" fill="${p.text}" font-size="11" font-family="Arial, sans-serif">Тепловая мощность котлоагрегата Qp, МВт (логарифмическая шкала)</text>
  <text x="16" y="${mt + ph / 2}" transform="rotate(-90 16 ${mt + ph / 2})" text-anchor="middle" fill="${p.text}" font-size="11" font-family="Arial, sans-serif">K_NO₂, кг/ГДж</text>

  ${curvesSvg}

  <line x1="${opX.toFixed(1)}" y1="${mt + ph}" x2="${opX.toFixed(1)}" y2="${opY.toFixed(1)}" stroke="${p.danger}" stroke-dasharray="4,3" stroke-width="1.5"/>
  <line x1="${ml}" y1="${opY.toFixed(1)}" x2="${opX.toFixed(1)}" y2="${opY.toFixed(1)}" stroke="${p.danger}" stroke-dasharray="4,3" stroke-width="1.5"/>
  <circle cx="${opX.toFixed(1)}" cy="${opY.toFixed(1)}" r="6" fill="${p.danger}" stroke="${p.bg}" stroke-width="2"/>
  <rect x="${Math.min(opX + 10, w - 195).toFixed(1)}" y="${Math.max(mt + 6, opY - 36).toFixed(1)}" width="182" height="32" rx="6" fill="${p.panel}" stroke="${p.danger}" stroke-width="1"/>
  <text x="${(Math.min(opX + 10, w - 195) + 8).toFixed(1)}" y="${(Math.max(mt + 6, opY - 36) + 13).toFixed(1)}" fill="${p.text}" font-size="10" font-weight="bold" font-family="monospace">Qp = ${calc.section3.Q_p_MW.toFixed(2)} МВт</text>
  <text x="${(Math.min(opX + 10, w - 195) + 8).toFixed(1)}" y="${(Math.max(mt + 6, opY - 36) + 26).toFixed(1)}" fill="${p.danger}" font-size="10" font-weight="bold" font-family="monospace">K_NO₂ = ${calc.section3.K_NO2.toFixed(3)} кг/ГДж</text>
</svg>`;
}

/**
 * Рисунок 4: Осевой профиль рассеивания загрязняющих веществ Cx(x) по ОНД-86
 */
export function generateDispersionProfileSvg(
  calc: FullCourseworkCalculation,
  theme: DiagramTheme = 'dark'
): string {
  const p = getPalette(theme);
  const w = 680;
  const h = 360;
  const ml = 68;
  const mr = 28;
  const mt = 44;
  const mb = 48;
  const pw = w - ml - mr;
  const ph = h - mt - mb;

  const curve = calc.section5.axialCurve;
  const maxX = curve[curve.length - 1]?.x || 2500;
  const maxC = Math.max(
    calc.section4.dominant.pdkMr * 1.15,
    calc.section5.C_m_withBg * 1.25,
    0.05
  );

  const xPx = (x: number) => ml + (Math.max(0, Math.min(maxX, x)) / maxX) * pw;
  const yPx = (c: number) => mt + ph - (Math.max(0, Math.min(maxC, c)) / maxC) * ph;

  const polyWithBg = curve
    .map((pt) => `${xPx(pt.x).toFixed(1)},${yPx(pt.CxWithBg).toFixed(1)}`)
    .join(' ');
  const polyCx = curve
    .map((pt) => `${xPx(pt.x).toFixed(1)},${yPx(pt.Cx).toFixed(1)}`)
    .join(' ');

  const pdkY = yPx(calc.section4.dominant.pdkMr);
  const bgY = yPx(calc.section4.dominant.cBackground);
  const xmX = xPx(calc.section5.X_m);
  const cmY = yPx(calc.section5.C_m_withBg);
  const ctrlX = xPx(calc.inputs.controlPointX);
  const ctrlY = yPx(calc.section5.C_x + calc.section4.dominant.cBackground);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>
  <text x="20" y="26" fill="${p.text}" font-size="13.5" font-weight="bold" font-family="Arial, sans-serif">Осевое распределение приземной концентрации Cx(x) (${escapeXml(calc.section4.dominant.formula)})</text>

  ${[0, 0.25, 0.5, 0.75, 1]
    .map((r) => {
      const xv = Math.round(maxX * r);
      const px = xPx(xv);
      const cv = maxC * r;
      const py = yPx(cv);
      return `
        <line x1="${px.toFixed(1)}" y1="${mt}" x2="${px.toFixed(1)}" y2="${mt + ph}" stroke="${p.grid}" stroke-dasharray="3,3"/>
        <text x="${px.toFixed(1)}" y="${mt + ph + 16}" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">${xv} м</text>
        <line x1="${ml}" y1="${py.toFixed(1)}" x2="${ml + pw}" y2="${py.toFixed(1)}" stroke="${p.grid}" stroke-dasharray="3,3"/>
        <text x="${ml - 8}" y="${(py + 3).toFixed(1)}" text-anchor="end" fill="${p.muted}" font-size="10" font-family="monospace">${cv.toFixed(3)}</text>
      `;
    })
    .join('')}

  <line x1="${ml}" y1="${mt}" x2="${ml}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1.5"/>
  <line x1="${ml}" y1="${mt + ph}" x2="${ml + pw}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1.5"/>

  <!-- Линия ПДКмр -->
  <line x1="${ml}" y1="${pdkY.toFixed(1)}" x2="${ml + pw}" y2="${pdkY.toFixed(1)}" stroke="${p.danger}" stroke-width="2" stroke-dasharray="7,4"/>
  <text x="${ml + pw - 6}" y="${(pdkY - 6).toFixed(1)}" text-anchor="end" fill="${p.danger}" font-size="10.5" font-weight="bold" font-family="monospace">ПДКмр = ${calc.section4.dominant.pdkMr.toFixed(3)} мг/м³</text>

  <!-- Линия фона Cф -->
  <line x1="${ml}" y1="${bgY.toFixed(1)}" x2="${ml + pw}" y2="${bgY.toFixed(1)}" stroke="${p.muted}" stroke-width="1.2" stroke-dasharray="3,3"/>
  <text x="${ml + 6}" y="${(bgY - 5).toFixed(1)}" fill="${p.muted}" font-size="10" font-family="monospace">Фон Cф = ${calc.section4.dominant.cBackground.toFixed(4)} мг/м³</text>

  <!-- Кривые Cx и Cx+Cф -->
  <polyline points="${polyCx}" fill="none" stroke="${p.secondary}" stroke-width="2" stroke-dasharray="4,3"/>
  <polyline points="${polyWithBg}" fill="none" stroke="${p.primary}" stroke-width="3"/>

  <!-- Точка Xm, Cm -->
  <circle cx="${xmX.toFixed(1)}" cy="${cmY.toFixed(1)}" r="5.5" fill="${p.warning}" stroke="${p.bg}" stroke-width="1.5"/>
  <text x="${(xmX + 8).toFixed(1)}" y="${(cmY - 8).toFixed(1)}" fill="${p.warning}" font-size="10.5" font-weight="bold" font-family="monospace">Xм=${calc.section5.X_m.toFixed(0)} м; Cм+Cф=${calc.section5.C_m_withBg.toFixed(4)}</text>

  <!-- Контрольная точка X -->
  <circle cx="${ctrlX.toFixed(1)}" cy="${ctrlY.toFixed(1)}" r="5.5" fill="${p.secondary}" stroke="${p.bg}" stroke-width="1.5"/>
  <text x="${Math.min(ctrlX + 8, w - 180).toFixed(1)}" y="${(ctrlY + 15).toFixed(1)}" fill="${p.secondary}" font-size="10" font-weight="bold" font-family="monospace">X=${calc.inputs.controlPointX} м (Cₓ+Cф=${(calc.section5.C_x + calc.section4.dominant.cBackground).toFixed(4)})</text>

  <text x="${ml + pw / 2}" y="${h - 8}" text-anchor="middle" fill="${p.text}" font-size="11" font-family="Arial, sans-serif">Расстояние от источника выброса X, м</text>
  <text x="16" y="${mt + ph / 2}" transform="rotate(-90 16 ${mt + ph / 2})" text-anchor="middle" fill="${p.text}" font-size="11" font-family="Arial, sans-serif">Концентрация C, мг/м³</text>
</svg>`;
}

/**
 * Рисунок 5: Ситуационная схема (план факела и контрольной точки) + поперечный профиль Cy(y)
 */
export function generateTransversePlanSvg(
  calc: FullCourseworkCalculation,
  theme: DiagramTheme = 'dark'
): string {
  const p = getPalette(theme);
  const w = 700;
  const h = 340;

  // Левая половина: ситуационный план (X, Y)
  const planX0 = 56;
  const planY0 = 185;
  const planW = 290;
  const maxXPlan = Math.max(1500, calc.inputs.controlPointX * 1.25);
  const maxYPlan = Math.max(450, calc.inputs.controlPointY * 1.5);
  const scaleX = (x: number) => planX0 + (x / maxXPlan) * planW;
  const scaleY = (y: number) => planY0 - (y / maxYPlan) * 110;

  const ptX = scaleX(calc.inputs.controlPointX);
  const ptY = scaleY(calc.inputs.controlPointY);

  // Правая половина: профиль Cy(y)
  const ml = 415;
  const pw = 250;
  const mt = 58;
  const ph = 225;
  const curve = calc.section5.transverseCurve;
  const minY = curve[0]?.y ?? -500;
  const maxY = curve[curve.length - 1]?.y ?? 500;
  const maxC = Math.max(calc.section5.C_x + calc.section4.dominant.cBackground, 0.02) * 1.2;

  const gX = (y: number) => ml + ((y - minY) / Math.max(1, maxY - minY)) * pw;
  const gY = (c: number) => mt + ph - (c / maxC) * ph;

  const transPoly = curve
    .map((pt) => `${gX(pt.y).toFixed(1)},${gY(pt.Ctotal).toFixed(1)}`)
    .join(' ');

  const pointCyX = gX(calc.inputs.controlPointY);
  const pointCyY = gY(calc.section5.C_actual);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>
  <text x="20" y="26" fill="${p.text}" font-size="13.5" font-weight="bold" font-family="Arial, sans-serif">Ситуационный план факела выбросов и поперечный профиль Cy(y)</text>

  <!-- Левая панель: план -->
  <rect x="18" y="42" width="340" height="280" rx="8" fill="${p.panel}" stroke="${p.border}" stroke-width="1"/>
  <text x="30" y="62" fill="${p.text}" font-size="11.5" font-weight="bold" font-family="Arial, sans-serif">План площадки (ось факела X, смещение Y)</text>

  <!-- Ось факела и конус рассеивания -->
  <polygon points="${planX0},${planY0} ${planX0 + planW},${planY0 - 90} ${planX0 + planW},${planY0 + 90}" fill="${p.primary}" fill-opacity="0.14"/>
  <line x1="${planX0}" y1="${planY0}" x2="${planX0 + planW}" y2="${planY0}" stroke="${p.axis}" stroke-dasharray="5,3" stroke-width="1.5"/>
  <line x1="${planX0}" y1="${planY0 - 105}" x2="${planX0}" y2="${planY0 + 105}" stroke="${p.axis}" stroke-width="1"/>

  <!-- Труба -->
  <circle cx="${planX0}" cy="${planY0}" r="6" fill="${p.danger}"/>
  <text x="${planX0 - 4}" y="${planY0 + 20}" fill="${p.danger}" font-size="10" font-weight="bold" font-family="Arial, sans-serif">Труба (0;0)</text>

  <!-- Пунктир координат к контрольной точке -->
  <line x1="${ptX.toFixed(1)}" y1="${planY0}" x2="${ptX.toFixed(1)}" y2="${ptY.toFixed(1)}" stroke="${p.secondary}" stroke-dasharray="3,2" stroke-width="1.5"/>
  <circle cx="${ptX.toFixed(1)}" cy="${ptY.toFixed(1)}" r="6" fill="${p.secondary}" stroke="${p.bg}" stroke-width="1.5"/>
  <text x="${Math.min(ptX - 55, 250).toFixed(1)}" y="${(ptY - 12).toFixed(1)}" fill="${p.secondary}" font-size="10" font-weight="bold" font-family="monospace">КТ (${calc.inputs.controlPointX}; ${calc.inputs.controlPointY})</text>
  <text x="${(planX0 + ptX) / 2}" y="${planY0 + 14}" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">X = ${calc.inputs.controlPointX} м</text>
  <text x="${(ptX + 8).toFixed(1)}" y="${((planY0 + ptY) / 2 + 4).toFixed(1)}" fill="${p.secondary}" font-size="10" font-family="monospace">Y=${calc.inputs.controlPointY} м</text>
  <text x="30" y="308" fill="${calc.section5.isPointCompliant ? p.secondary : p.danger}" font-size="11" font-weight="bold" font-family="monospace">Cдейств = ${calc.section5.C_actual.toFixed(4)} мг/м³ (${calc.section5.isPointCompliant ? '≤ ПДК' : '> ПДК'})</text>

  <!-- Правая панель: профиль Cy(y) -->
  <rect x="372" y="42" width="310" height="280" rx="8" fill="${p.panel}" stroke="${p.border}" stroke-width="1"/>
  <text x="386" y="62" fill="${p.text}" font-size="11.5" font-weight="bold" font-family="Arial, sans-serif">Поперечный профиль при X = ${calc.inputs.controlPointX} м</text>

  <line x1="${ml}" y1="${mt}" x2="${ml}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1"/>
  <line x1="${ml}" y1="${mt + ph}" x2="${ml + pw}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1"/>
  <line x1="${gX(0).toFixed(1)}" y1="${mt}" x2="${gX(0).toFixed(1)}" y2="${mt + ph}" stroke="${p.grid}" stroke-dasharray="3,3"/>

  <polyline points="${transPoly}" fill="none" stroke="${p.accent}" stroke-width="2.5"/>
  <circle cx="${pointCyX.toFixed(1)}" cy="${pointCyY.toFixed(1)}" r="5" fill="${p.secondary}" stroke="${p.bg}" stroke-width="1.5"/>
  <text x="${ml + pw / 2}" y="308" text-anchor="middle" fill="${p.muted}" font-size="10" font-family="monospace">S₂ = ${calc.section5.S2.toFixed(3)} · ty = ${calc.section5.t_y.toFixed(3)}</text>
</svg>`;
}

/**
 * Рисунок 6: Сравнительная диаграмма эколого-экономического ущерба и эффекта Эх по сценариям очистки
 */
export function generateEconomicsChartSvg(
  calc: FullCourseworkCalculation,
  theme: DiagramTheme = 'dark'
): string {
  const p = getPalette(theme);
  const w = 680;
  const h = 340;
  const ml = 76;
  const mr = 28;
  const mt = 52;
  const mb = 64;
  const pw = w - ml - mr;
  const ph = h - mt - mb;

  const scenarios = calc.section7.scenarios;
  const maxVal = Math.max(
    ...scenarios.map((s) => Math.max(s.totalEcoDamage, s.preventedDamage, Math.abs(s.netEffect_Eh))),
    100
  );

  const yPx = (val: number) => mt + ph - (Math.max(0, val) / maxVal) * ph;
  const groupW = pw / scenarios.length;
  const barW = Math.min(34, groupW * 0.22);

  const barsSvg = scenarios
    .map((sc, idx) => {
      const gx = ml + idx * groupW + groupW / 2;
      const metrics = [
        { val: sc.totalEcoDamage, color: p.danger, label: 'Уполн' },
        { val: sc.preventedDamage, color: p.primary, label: 'Упред' },
        { val: Math.max(0, sc.netEffect_Eh), color: p.secondary, label: 'Эх' },
      ];
      const bars = metrics
        .map((m, mi) => {
          const bx = gx + (mi - 1.5) * (barW + 4);
          const by = yPx(m.val);
          const bh = mt + ph - by;
          return `
            <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW}" height="${Math.max(1, bh).toFixed(1)}" rx="3" fill="${m.color}"/>
            <text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 5).toFixed(1)}" text-anchor="middle" fill="${m.color}" font-size="9" font-weight="bold" font-family="monospace">${Math.round(m.val)}</text>
          `;
        })
        .join('');

      return `
        ${bars}
        <text x="${gx.toFixed(1)}" y="${mt + ph + 16}" text-anchor="middle" fill="${p.text}" font-size="10.5" font-weight="${sc.isCurrent ? 'bold' : 'normal'}" font-family="Arial, sans-serif">${escapeXml(sc.collectorName)}</text>
        <text x="${gx.toFixed(1)}" y="${mt + ph + 30}" text-anchor="middle" fill="${p.muted}" font-size="9.5" font-family="monospace">ηз=${(sc.etaAsh * 100).toFixed(0)}% · Зкап=${sc.capitalCost}</text>
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>
  <text x="20" y="26" fill="${p.text}" font-size="13.5" font-weight="bold" font-family="Arial, sans-serif">Сравнение вариантов газоочистки (ущерб, предотвращённый ущерб, эффект Эх, у.е./год)</text>

  <!-- Легенда -->
  <rect x="20" y="34" width="10" height="10" rx="2" fill="${p.danger}"/>
  <text x="35" y="43" fill="${p.muted}" font-size="10" font-family="Arial, sans-serif">Полный ущерб Уполн</text>
  <rect x="175" y="34" width="10" height="10" rx="2" fill="${p.primary}"/>
  <text x="190" y="43" fill="${p.muted}" font-size="10" font-family="Arial, sans-serif">Предотвращённый ущерб Упред</text>
  <rect x="385" y="34" width="10" height="10" rx="2" fill="${p.secondary}"/>
  <text x="400" y="43" fill="${p.muted}" font-size="10" font-family="Arial, sans-serif">Хозрасчётный эффект Эх</text>

  ${[0, 0.25, 0.5, 0.75, 1]
    .map((r) => {
      const val = Math.round(maxVal * r);
      const py = yPx(val);
      return `
        <line x1="${ml}" y1="${py.toFixed(1)}" x2="${ml + pw}" y2="${py.toFixed(1)}" stroke="${p.grid}" stroke-dasharray="3,3"/>
        <text x="${ml - 8}" y="${(py + 3).toFixed(1)}" text-anchor="end" fill="${p.muted}" font-size="10" font-family="monospace">${val}</text>
      `;
    })
    .join('')}

  <line x1="${ml}" y1="${mt}" x2="${ml}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1.5"/>
  <line x1="${ml}" y1="${mt + ph}" x2="${ml + pw}" y2="${mt + ph}" stroke="${p.axis}" stroke-width="1.5"/>

  ${barsSvg}
</svg>`;
}

/**
 * Конвертация SVG-строки в PNG (Uint8Array) в браузере для вставки в отчёт Word (.docx)
 */
export async function svgStringToPngBytes(
  svgString: string,
  width: number,
  height: number
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    try {
      const scale = 2; // 2x Retina качество для Word
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }

      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) {
            resolve(null);
            return;
          }
          pngBlob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf))).catch(() => resolve(null));
        }, 'image/png');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}
