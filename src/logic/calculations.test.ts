/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Автотесты математического ядра, справочников, векторной графики и экспорта Excel
 * по дисциплине «Инженерная экология» (БНТУ, методика Б. М. Хрусталёва Глава VI и ОНД-86).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  KHABAROVSK_DM_CIPHER,
  parseTaskCipher,
  formatCipherString,
} from './decodeCipher';
import { calculateCoursework } from './calculations';
import {
  CITIES_DATA,
  deleteCustomCity,
  getAllCitiesMap,
  normalizeWindRose,
  saveCustomCity,
} from '../data/climate';
import {
  COLLECTORS_CATALOG,
  FUELS_CATALOG,
  FURNACES_CATALOG,
  interpolateKNo2,
} from '../data/ecologyCatalog';
import {
  extractSvgDimensions,
  generateA3CourseworkSheetSvg,
  generateBoilerProcessSvg,
  generateDispersionProfileSvg,
  generateEconomicsChartSvg,
  generateKNo2ChartSvg,
  generateTransversePlanSvg,
  generateWindRoseOnlySvg,
  generateWindRoseSzzSvg,
} from '../components/EcologyDiagrams';
import {
  buildCourseworkWorkbook,
  buildCourseworkXlsxBuffer,
} from '../export/excelExport';
import { buildCourseworkDocxBuffer } from '../export/wordExport';
import { buildCourseworkDwgBuffer } from '../export/dwgExport';
import { scrubUnsupportedCssColorFunctions } from '../export/pdfExport';
import { DwgReader } from '@node-projects/acad-ts';

test('Справочники экологии: города (>=115, включая Кишинёв, РФ, Украину, Беларусь), топлива табл. 6.12 и роза ветров = 100%', () => {
  assert.ok(Object.keys(CITIES_DATA).length >= 115, `Ожидалось >= 115 городов, получено ${Object.keys(CITIES_DATA).length}`);
  assert.equal(CITIES_DATA['СЛЦ'], undefined, 'Слуцк должен оставаться пользовательским городом, а не встроенным');
  assert.equal(CITIES_DATA['ХАБ'].u_avg, 3.2);
  assert.equal(CITIES_DATA['ХАБ'].t_v, 26.8);
  assert.deepEqual(CITIES_DATA['ХАБ'].windRose, {
    N: 3,
    NE: 25,
    E: 17,
    SE: 5,
    S: 4,
    SW: 35,
    W: 7,
    NW: 4,
  });
  assert.ok(CITIES_DATA['ПЛЦ'] && CITIES_DATA['ПЛЦ'].name === 'Полоцк');
  assert.ok(CITIES_DATA['ЕРВ'] && CITIES_DATA['ЕРВ'].name === 'Ереван');
  assert.ok(CITIES_DATA['КИЕВ'] && CITIES_DATA['КИЕВ'].name === 'Киев');
  assert.ok(CITIES_DATA['БРН'] && CITIES_DATA['БРН'].name === 'Барановичи');
  assert.ok(CITIES_DATA['КЗН'] && CITIES_DATA['КЗН'].name === 'Казань');
  assert.ok(CITIES_DATA['АСТН'] && CITIES_DATA['АСТН'].name === 'Астана');
  assert.ok(CITIES_DATA['КИШ'] && CITIES_DATA['КИШ'].name === 'Кишинёв');
  assert.ok(CITIES_DATA['БЛЦ'] && CITIES_DATA['БЛЦ'].name === 'Бельцы');
  assert.ok(CITIES_DATA['ТРС'] && CITIES_DATA['ТРС'].name === 'Тирасполь');
  assert.ok(CITIES_DATA['ХРК'] && CITIES_DATA['ХРК'].name === 'Харьков');
  assert.ok(CITIES_DATA['ДНП'] && CITIES_DATA['ДНП'].name === 'Днепр');
  assert.ok(CITIES_DATA['ЛЬВ'] && CITIES_DATA['ЛЬВ'].name === 'Львов');
  assert.ok(CITIES_DATA['ТВР'] && CITIES_DATA['ТВР'].name === 'Тверь');
  assert.ok(CITIES_DATA['ЯРС'] && CITIES_DATA['ЯРС'].name === 'Ярославль');
  assert.ok(CITIES_DATA['ЖДН'] && CITIES_DATA['ЖДН'].name === 'Жодино');
  for (const city of Object.values(CITIES_DATA)) {
    const sum = Object.values(city.windRose).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 100) < 0.01, `Сумма розы ветров для ${city.name} должна быть 100%`);
  }
  assert.ok(FUELS_CATALOG.gorlovsky_dm);
  assert.ok(FUELS_CATALOG.donetsk_parsh);
  assert.ok(FUELS_CATALOG.donetsk_gconc);
  assert.ok(FUELS_CATALOG.donetsk_zhr);
  assert.ok(FUELS_CATALOG.kuznetsk_ss1ssm);
  assert.ok(FUELS_CATALOG.kuznetsk_osshlam);
  assert.ok(FUELS_CATALOG.karaganda_kssh);
  assert.ok(FUELS_CATALOG.karaganda_k);
  assert.ok(FUELS_CATALOG.chelyabinsk_g6r);
  assert.ok(FUELS_CATALOG.chelyabinsk_tr);
  assert.ok(FUELS_CATALOG.chelyabinsk_gr);
  assert.ok(FUELS_CATALOG.natural_gas);
  assert.ok(FUELS_CATALOG.mazut_high);
  assert.ok(FURNACES_CATALOG.pneumo_grate);
  assert.ok(COLLECTORS_CATALOG.cyclone_cn15);
  assert.ok(COLLECTORS_CATALOG.electrofilter);
});

test('Парсер и форматер шифра задания «Инженерная экология»', () => {
  const parsed = parseTaskCipher('Промкотельная – Калининград – ПАРШ – ТПР – БЦ – B2100 – T1800-H32');
  assert.equal(parsed.buildingType, 'Промкотельная');
  assert.equal(parsed.cityCode, 'КЛГ');
  assert.equal(parsed.wallCode, 'donetsk_parsh');
  assert.equal(parsed.roofCode, 'pneumo_grate');
  assert.equal(parsed.basementCode, 'battery_cyclone');
  assert.equal(parsed.overrides?.fuelAnnual, 2100);
  assert.equal(parsed.overrides?.operatingHours, 1800);
  assert.equal(parsed.overrides?.stackHeight, 32);

  const parsedRostov = parseTaskCipher('Котельная – Ростов – Гконц – ТПР – ЦН15 – B1500 – T2000-H30');
  assert.equal(parsedRostov.cityCode, 'РНД');
  assert.equal(parsedRostov.wallCode, 'donetsk_gconc');

  const parsedNvg = parseTaskCipher('Котельная – Новгород – ТР – ТПР – ЦН15 – B1200 – T1600-H25');
  assert.equal(parsedNvg.cityCode, 'НВГ');

  const parsedChisinau = parseTaskCipher('Котельная – Кишинев – ДМ – ТПР – ЦН15 – B1540 – T1600-H27');
  assert.equal(parsedChisinau.cityCode, 'КИШ');

  const parsedDnipro = parseTaskCipher('Котельная – Днепропетровск – ДМ – ТПР – ЦН15 – B1540 – T1600-H27');
  assert.equal(parsedDnipro.cityCode, 'ДНП');

  const parsedMogilev = parseTaskCipher('Котельная – Могилев – ДМ – ТПР – ЦН15 – B1540 – T1600-H27');
  assert.equal(parsedMogilev.cityCode, 'МГЛ');

  const formatted = formatCipherString(KHABAROVSK_DM_CIPHER);
  assert.ok(formatted.includes('ХАБ') && formatted.includes('ДМ') && formatted.includes('ЦН15'));
});

test('Эталонный расчёт: Хабаровск, уголь ДМ Горловский, циклон ЦН-15 (разделы 3–7)', () => {
  const calc = calculateCoursework(KHABAROVSK_DM_CIPHER);

  // Исходные параметры варианта ДМ (Хабаровск): w0 = 5.7 м/с, Y = 297 м
  assert.equal(calc.inputs.gasVelocity, 5.7);
  assert.equal(calc.inputs.controlPointY, 297);

  // Раздел 3
  assert.ok(Math.abs(calc.section3.B_sec - 267.3611) < 0.05);
  assert.ok(Math.abs(calc.section3.B_hour - 962.5) < 0.5);
  assert.ok(calc.section3.Q_p_MW > 6.0 && calc.section3.Q_p_MW < 7.0);
  assert.ok(calc.section3.K_NO2 > 0.2 && calc.section3.K_NO2 < 0.3);

  const ash = calc.section3.pollutants.find((p) => p.id === 'ash')!;
  const so2 = calc.section3.pollutants.find((p) => p.id === 'so2')!;
  const co = calc.section3.pollutants.find((p) => p.id === 'co')!;
  const no2 = calc.section3.pollutants.find((p) => p.id === 'no2')!;
  assert.ok(ash && so2 && co && no2);
  assert.equal(calc.section3.pollutants.length, 4); // для угля V2O5 нет
  assert.ok(ash.M_gs < ash.M_gs_noCleanup);
  assert.ok(Math.abs(ash.M_gs - ash.M_gs_noCleanup * (1 - 0.78)) < 1e-6);

  // Раздел 4 (проверка R_i и R_p без лишнего деления на 1000 + L_d_annual, K_p_gas, C_ndv_gm3)
  assert.ok(calc.section4.L_d > 3 && calc.section4.L_d < 12);
  assert.ok(Math.abs(calc.section4.L_d_annual - calc.section4.L_d * 3600 * calc.inputs.operatingHours) < 1e-3);
  assert.ok(calc.section4.K_p_gas > 0);
  assert.ok(ash.C_ndv_gm3 > 0 && Math.abs(ash.C_ndv_gm3 - ash.ndv_gs / calc.section4.L_d) < 1e-6);
  assert.ok(calc.section4.group7.C_ndv_gm3 > 0);
  assert.ok(calc.section4.D_stack > 0.8 && calc.section4.D_stack < 2.2);
  const expectedAshR =
    (calc.section4.D_stack / (calc.inputs.stackHeight + calc.section4.D_stack)) *
    (ash.C_mgm3 / ash.pdkMr);
  assert.ok(Math.abs(ash.R_i - expectedAshR) < 1e-6);
  assert.ok(ash.R_i > 10, `R_i золы должен иметь порядок десятков/сотен, получено ${ash.R_i}`);
  const expectedGp7R =
    (calc.section4.D_stack / (calc.inputs.stackHeight + calc.section4.D_stack)) *
    (calc.section4.group7.C_p_mgm3 / calc.section4.group7.pdkMr);
  assert.ok(Math.abs(calc.section4.group7.R_p - expectedGp7R) < 1e-6);
  assert.ok(calc.section4.group7.M_p_gs > no2.M_gs);
  assert.ok(['group7', 'ash', 'co'].includes(calc.section4.dominant.id));

  // Раздел 5 (КОП, СЗЗ противоположного румба, ОНД-86 и таблица 5.3 по всем веществам)
  assert.ok(calc.section5.KOP > 0);
  assert.equal(calc.section5.szzRose.length, 8);
  const neSzz = calc.section5.szzRose.find((r) => r.direction === 'NE')!;
  assert.equal(neSzz.windSourceDirection, 'SW');
  assert.equal(neSzz.P_percent, 35);
  assert.ok(Math.abs(neSzz.l_p - 840) < 0.5);
  assert.ok(Math.abs(neSzz.l_adopted - 840) < 0.5);
  assert.ok(calc.section5.szzMax >= calc.section5.l0);
  assert.ok(calc.section5.X_m > 100);
  assert.ok(calc.section5.C_m > 0);
  assert.ok(calc.section5.S1 > 0 && calc.section5.S1 <= 1.0001);
  assert.ok(calc.section5.S2 > 0 && calc.section5.S2 <= 1.0001);
  assert.ok(calc.section5.C_actual >= calc.section4.dominant.cBackground);
  assert.equal(calc.section5.pointConcentrations.length, calc.section3.pollutants.length + 1);
  assert.ok(calc.section5.pointConcentrations.some((item) => item.id === 'group7'));
  assert.ok(calc.section5.pointConcentrations.some((item) => item.isDominant));
  assert.ok(calc.section5.axialCurve.length > 20);
  assert.ok(calc.section5.transverseCurve.length > 20);

  // Проверка ОНД-86 для u_m (sqrt(f) при v_m > 2) и ветви S1 при X / X_m > 8 (F <= 1.5 и F > 1.5)
  if (calc.section4.v_m > 2.0) {
    const expectedUm = calc.section4.v_m * (1 + 0.12 * Math.sqrt(calc.section4.f_param));
    assert.ok(Math.abs(calc.section5.u_m - expectedUm) < 1e-6);
  }
  const farCalcF1 = calculateCoursework({
    ...KHABAROVSK_DM_CIPHER,
    overrides: {
      ...KHABAROVSK_DM_CIPHER.overrides,
      controlPointX: calc.section5.X_m * 10,
    },
  });
  assert.ok(farCalcF1.section5.xRatio > 8);
  const xr10 = farCalcF1.section5.xRatio;
  if (farCalcF1.section4.dominant.F <= 1.5) {
    const expectedS1LowF = xr10 / (3.58 * xr10 ** 2 - 35.2 * xr10 + 120);
    assert.ok(Math.abs(farCalcF1.section5.S1 - expectedS1LowF) < 1e-6);
  } else {
    const expectedS1HighF = 1 / (0.1 * xr10 ** 2 + 2.47 * xr10 - 17.8);
    assert.ok(Math.abs(farCalcF1.section5.S1 - expectedS1HighF) < 1e-6);
  }

  // Разделы 6–7 (без сравнения вариантов газоочистки — только принятый проект)
  assert.ok(calc.section6.phi > 1);
  assert.ok(calc.section6.fDamage > 0 && calc.section6.fDamage < 1);
  assert.ok(calc.section6.preventedDamage > 0);
  assert.ok(calc.section6.sumTotalDamage_noCleanup > calc.section6.sumTotalDamage_actual);
  assert.ok(calc.section7.Z_cap > 0);
  assert.ok(calc.section7.Z_tek > 0);
  assert.equal(
    calc.section7.E_h,
    calc.section7.E_o - calc.section7.Z_cap * calc.section7.normEfficiency
  );
});

test('Специфика видов топлива: природный газ (0 золы), сернистый мазут (V₂O₅) и 15-кратный штраф', () => {
  // Газ
  const gasCalc = calculateCoursework({
    ...KHABAROVSK_DM_CIPHER,
    cityCode: 'МНСК',
    wallCode: 'natural_gas',
    roofCode: 'gas_mazut_burner',
    basementCode: 'none',
    overrides: { ...KHABAROVSK_DM_CIPHER.overrides, fuelAnnual: 2200, operatingHours: 3200 },
  });
  const gasAsh = gasCalc.section3.pollutants.find((p) => p.id === 'ash')!;
  assert.equal(gasAsh.M_gs, 0);
  assert.equal(gasCalc.section3.pollutants.find((p) => p.id === 'v2o5'), undefined);

  // Мазут сернистый
  const mazutCalc = calculateCoursework({
    ...KHABAROVSK_DM_CIPHER,
    cityCode: 'ГМЛ',
    wallCode: 'mazut_high',
    roofCode: 'gas_mazut_burner',
    basementCode: 'none',
    overrides: { ...KHABAROVSK_DM_CIPHER.overrides, fuelAnnual: 1800, operatingHours: 2400 },
  });
  const v2o5 = mazutCalc.section3.pollutants.find((p) => p.id === 'v2o5');
  assert.ok(v2o5 && v2o5.M_gs > 0, 'Для сернистого мазута должен рассчитываться выброс V₂O₅');

  // Сверхнормативный выброс -> 15-кратный штраф
  const excessCalc = calculateCoursework({
    ...KHABAROVSK_DM_CIPHER,
    cityCode: 'КЛГ',
    wallCode: 'donetsk_parsh',
    basementCode: 'none',
    overrides: {
      ...KHABAROVSK_DM_CIPHER.overrides,
      fuelAnnual: 4000,
      operatingHours: 1600,
      stackHeight: 15,
    },
  });
  assert.ok(excessCalc.section6.sumFines_actual > 0, 'При превышении НДВ должен начисляться 15-кратный штраф');
  assert.ok(excessCalc.normativeWarnings.length > 0);
});

test('Интерполяция K_NO₂ по рис. 6.2 монотонно возрастает по тепловой мощности', () => {
  for (const curve of [1, 2, 3, 4] as const) {
    const kLow = interpolateKNo2(curve, 1);
    const kMid = interpolateKNo2(curve, 10);
    const kHigh = interpolateKNo2(curve, 60);
    assert.ok(kLow < kMid && kMid < kHigh);
  }
});

test('Генераторы 7 векторных диаграмм + сводный Лист А3 ЕСКД рисуются на белом фоне (#ffffff)', () => {
  const calc = calculateCoursework(KHABAROVSK_DM_CIPHER);
  const generators = [
    generateWindRoseOnlySvg,
    generateWindRoseSzzSvg,
    generateBoilerProcessSvg,
    generateKNo2ChartSvg,
    generateDispersionProfileSvg,
    generateTransversePlanSvg,
    generateEconomicsChartSvg,
    generateA3CourseworkSheetSvg,
  ];
  for (const gen of generators) {
    const darkSvg = gen(calc, 'dark');
    const lightSvg = gen(calc, 'light');
    assert.ok(darkSvg.startsWith('<svg') && darkSvg.endsWith('</svg>'));
    assert.ok(lightSvg.startsWith('<svg') && lightSvg.endsWith('</svg>'));
    assert.ok(darkSvg.includes('fill="#ffffff"'), 'Фон диаграммы должен быть белым (#ffffff)');
    assert.ok(lightSvg.includes('fill="#ffffff"'), 'Фон диаграммы должен быть белым (#ffffff)');
    const dims = extractSvgDimensions(lightSvg);
    assert.ok(dims.width >= 600 && dims.height >= 300, `Некорректные размеры SVG: ${dims.width}x${dims.height}`);
  }
  const a3Svg = generateA3CourseworkSheetSvg(calc, 'light');
  assert.ok(a3Svg.includes('КОП') && a3Svg.includes('Курсовая работа'));
  assert.ok(a3Svg.includes('width="1680"') && a3Svg.includes('height="1188"'), 'Лист А3 должен иметь явные числовые width/height для растрирования');
  assert.ok(!a3Svg.includes('width="100%"'), 'Лист А3 не должен иметь процентный width="100%"');
  assert.deepEqual(extractSvgDimensions(a3Svg), { width: 1680, height: 1188 });
});

test('Экспорт Word (.docx): валидный архив, таблицы 4.2/5.3, формулы OMML, легенды "где:" и отсутствие $ / LaTeX', async () => {
  const calc = calculateCoursework(KHABAROVSK_DM_CIPHER);
  const docxBuf = await buildCourseworkDocxBuffer(calc);
  assert.ok(docxBuf.byteLength > 5000);
  const zip = await JSZip.loadAsync(docxBuf);
  const docXmlFile = zip.file('word/document.xml');
  assert.ok(docXmlFile, 'В .docx архиве должен быть word/document.xml');
  const docXml = await docXmlFile.async('string');
  assert.ok(docXml.includes('Таблица 4.2') && docXml.includes('Таблица 5.3'));
  assert.ok(docXml.includes('где:'), 'В отчёте Word должны присутствовать подробные расшифровки "где:"');
  assert.ok(docXml.includes('<m:oMath'), 'В отчёте Word должны присутствовать формулы OMML');
  assert.ok(docXml.includes('landscape'), 'В .docx должен присутствовать альбомный раздел А3 для Приложения А');
  assert.ok(!docXml.includes('\\frac') && !docXml.includes('\\text{') && !docXml.includes('\\cdot'), 'В Word XML не должно быть сырого LaTeX');
  assert.ok(!docXml.includes('$'), 'В Word XML не должно быть маркеров $...$');
});

test('Экспорт Excel (.xlsx): 9 листов (без сравнения вариантов), чистые формулы и графики ОНД-86', async () => {
  const calc = calculateCoursework(KHABAROVSK_DM_CIPHER);
  const wb = await buildCourseworkWorkbook(calc);
  const sheetNames = wb.worksheets.map((w) => w.name);

  assert.equal(wb.worksheets.length, 9);
  assert.ok(!sheetNames.includes('Сравнение_Вариантов'), 'Лист сравнения вариантов должен быть удалён');

  for (const expected of [
    'Исходные_и_Климат',
    'Выбросы_ЗВ',
    'Анализ_и_НДВ',
    'КОП_СЗЗ_ОНД86',
    'Экономика_Разд6_7',
    'Справ_Города',
    'Справ_Топливо',
    'Справ_Оборудование',
    'Справ_ПДК',
  ]) {
    assert.ok(sheetNames.includes(expected), `В книге Excel должен быть лист "${expected}"`);
  }

  // Проверяем все формулы на отсутствие ведущего '=', TEXT() и XLOOKUP()
  for (const ws of wb.worksheets) {
    ws.eachRow((row) => {
      row.eachCell((cell) => {
        const val = cell.value as { formula?: string } | null;
        if (val && typeof val === 'object' && 'formula' in val && val.formula) {
          assert.ok(!val.formula.startsWith('='), `Формула без ведущего '=': ${val.formula}`);
          assert.ok(!/\bTEXT\s*\(/i.test(val.formula), `Запрещена функция TEXT(): ${val.formula}`);
          assert.ok(!/\bXLOOKUP\s*\(/i.test(val.formula), `Запрещена функция XLOOKUP(): ${val.formula}`);
        }
      });
    });
  }

  const xlsxBuf = await buildCourseworkXlsxBuffer(calc);
  const zip = await JSZip.loadAsync(xlsxBuf);
  assert.ok(zip.file('xl/workbook.xml'), 'В .xlsx архиве должен быть xl/workbook.xml');
  assert.ok(zip.file('xl/charts/chart1.xml'), 'В .xlsx архиве должен быть график Cx(x)');
  assert.ok(zip.file('xl/charts/chart2.xml'), 'В .xlsx архиве должен быть график Cy(y)');
});

test('Пользовательские города: создание, нормировка розы ветров, парсер шифра и расчёт + переносимость', () => {
  const store = new Map<string, string>();
  const origLocalStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
  };

  try {
    const norm = normalizeWindRose({ N: 10, NE: 20, E: 10, SE: 10, S: 10, SW: 20, W: 10, NW: 10 });
    assert.equal(Object.values(norm).reduce((a, b) => a + b, 0), 100);

    const saved = saveCustomCity({
      id: 'СЛЦ',
      name: 'Слуцк',
      region: 'Республика Беларусь (Минская обл.)',
      A: 160,
      t_v: 23.4,
      u_avg: 3.9,
      eta_p: 1.0,
      windRose: { N: 8, NE: 8, E: 10, SE: 14, S: 12, SW: 20, W: 18, NW: 10 },
    });
    assert.equal(saved.id, 'СЛЦ');
    assert.equal(saved.isCustom, true);

    const all = getAllCitiesMap();
    assert.ok(all['СЛЦ'] && all['СЛЦ'].name === 'Слуцк');

    const parsedCustom = parseTaskCipher('Котельная – Слуцк – ДМ – ТПР – ЦН15 – B1540 – T1600-H27');
    assert.equal(parsedCustom.cityCode, 'СЛЦ');

    const parsedBuiltin = parseTaskCipher('Котельная – Брянск – ДМ – ТПР – ЦН15 – B1540 – T1600-H27');
    assert.equal(parsedBuiltin.cityCode, 'БРНСК');

    const calc = calculateCoursework({
      ...KHABAROVSK_DM_CIPHER,
      cityCode: 'СЛЦ',
      overrides: { ...KHABAROVSK_DM_CIPHER.overrides, customCityData: saved },
    });
    assert.equal(calc.city.name, 'Слуцк');
    assert.equal(calc.city.t_v, 23.4);

    // Удаление из localStorage -> расчёт по снимку customCityData продолжает работать
    deleteCustomCity('СЛЦ');
    assert.equal(getAllCitiesMap()['СЛЦ'], undefined);
    const calcFromSnapshot = calculateCoursework({
      ...KHABAROVSK_DM_CIPHER,
      cityCode: 'СЛЦ',
      overrides: { ...KHABAROVSK_DM_CIPHER.overrides, customCityData: saved },
    });
    assert.equal(calcFromSnapshot.city.name, 'Слуцк');
  } finally {
    if (origLocalStorage === undefined) {
      delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as unknown as { localStorage: Storage }).localStorage = origLocalStorage;
    }
  }
});

test('Экспорт чертежей в AutoCAD (.dwg AC1021): Лист А3 ЕСКД и все 7 графиков валидно читаются DwgReader', () => {
  const calc = calculateCoursework(KHABAROVSK_DM_CIPHER);
  const a3Svg = generateA3CourseworkSheetSvg(calc, 'light');
  const a3Dwg = buildCourseworkDwgBuffer(a3Svg, 420);

  assert.ok(a3Dwg.byteLength > 10000, 'Файл Листа А3 .dwg должен содержать векторную геометрию');
  assert.equal(String.fromCharCode(...a3Dwg.slice(0, 6)), 'AC1021');

  const parsedA3 = new DwgReader(a3Dwg.slice().buffer).read();
  const entities = [...(parsedA3.entities ?? [])];
  assert.ok(entities.length > 80, `Ожидалось > 80 CAD-примитивов на Листе А3, получено ${entities.length}`);
  const textValues = entities
    .filter((e) => e.objectName === 'TEXT')
    .map((e) => (e as { value?: string }).value || '');
  assert.ok(
    textValues.some((v) => v.includes('Схема санитарно-защитной зоны')),
    'В DWG должна сохраняться кириллическая текстовая подпись'
  );
  assert.ok(
    textValues.some((v) => v.includes('Курсовая работа')),
    'В DWG должна присутствовать основная надпись ЕСКД'
  );

  for (const gen of [
    generateWindRoseOnlySvg,
    generateWindRoseSzzSvg,
    generateBoilerProcessSvg,
    generateKNo2ChartSvg,
    generateDispersionProfileSvg,
    generateTransversePlanSvg,
    generateEconomicsChartSvg,
  ]) {
    const dwgBytes = buildCourseworkDwgBuffer(gen(calc, 'light'));
    assert.equal(String.fromCharCode(...dwgBytes.slice(0, 6)), 'AC1021');
    const doc = new DwgReader(dwgBytes.slice().buffer).read();
    assert.ok([...(doc.entities ?? [])].length >= 10);
  }
});

test('Очистка Tailwind v4 CSS для PDF-экспорта: вложенные color-mix(...) и oklch(...) полностью удаляются', () => {
  const dirtyCss = [
    ':root { --color-amber-900: oklch(41.4% .112 45.904); }',
    '.shadow-test { --tw-shadow-color: color-mix(in oklab, color-mix(in oklab, var(--color-amber-900) 40%, transparent) var(--tw-shadow-alpha)); }',
    '.bg-test { background-color: oklch(0.95 0.02 220); color: oklab(0.2 0 0); }',
  ].join('\n');

  const cleanCss = scrubUnsupportedCssColorFunctions(dirtyCss, (fn) =>
    fn.includes('0.95') ? 'rgba(235, 245, 250, 1)' : 'rgba(15, 23, 42, 1)'
  );

  assert.ok(!/oklch\(|oklab\(|color-mix\(/i.test(cleanCss), `Остались неподдерживаемые функции: ${cleanCss}`);
  assert.ok(cleanCss.includes('rgba(235, 245, 250, 1)'));
});

