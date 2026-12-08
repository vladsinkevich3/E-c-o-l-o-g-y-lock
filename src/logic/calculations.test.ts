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
import {
  CRC,
  CRC8StreamHandler,
  DwgCheckSumCalculator,
  DwgLZ77AC18Decompressor,
  DwgReader,
  DwgReaderConfiguration,
  DwgSectionDefinition,
} from '@node-projects/acad-ts';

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

function verifyStrictOdaAc1024Binary(bytes: Uint8Array, label: string): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(String.fromCharCode(...bytes.slice(0, 6)), 'AC1024', `${label}: версия в заголовке должна быть AC1024`);
  assert.equal(bytes[0x11], 29, `${label}: байт dwgVersion (0x11) должен быть 29 для AC1024`);
  assert.equal(view.getUint16(0x13, true), 29, `${label}: codePage должен быть 29 (ANSI_1251)`);

  // Декодируем блок заголовка 0x80..0xEB (0x6C байт) и проверяем CRC32
  const headerEnc = bytes.subarray(0x80, 0x80 + 0x6c);
  const headerDec = new Uint8Array(0x6c);
  for (let i = 0; i < 0x6c; i++) {
    headerDec[i] = headerEnc[i] ^ DwgCheckSumCalculator.magicSequence[i];
  }
  assert.equal(
    String.fromCharCode(...headerDec.slice(0, 12)),
    'AcFssFcAJMB\0',
    `${label}: сигнатура AcFssFcAJMB повреждена`
  );
  const decView = new DataView(headerDec.buffer);
  const storedCrc32 = decView.getUint32(0x68, true);
  headerDec[0x68] = 0;
  headerDec[0x69] = 0;
  headerDec[0x6a] = 0;
  headerDec[0x6b] = 0;
  let crc = 0xffffffff;
  for (let i = 0; i < 0x6c; i++) {
    crc = ((crc >>> 8) ^ CRC.crc32Table[(crc ^ headerDec[i]) & 0xff]) >>> 0;
  }
  crc = (~crc) >>> 0;
  assert.equal(storedCrc32, crc, `${label}: CRC32 блока 0x6C не совпадает`);

  const lastSectionAddr = decView.getUint32(0x2c, true);
  const secondHeaderAddr = decView.getUint32(0x34, true);
  const pageMapAddress = decView.getUint32(0x54, true) + 256;
  const sectionMapId = decView.getUint32(0x5c, true);

  assert.equal(secondHeaderAddr + 0x6c, bytes.byteLength, `${label}: EOF должен оканчиваться ровно на secondHeaderAddr + 0x6C`);
  assert.deepEqual(
    bytes.subarray(secondHeaderAddr, secondHeaderAddr + 0x6c),
    headerEnc,
    `${label}: копия заголовка в EOF не совпадает с 0x80..0xEB`
  );
  assert.equal(lastSectionAddr + 256, secondHeaderAddr, `${label}: lastSectionAddr + 256 !== secondHeaderAddr`);
  assert.equal(pageMapAddress % 0x20, 0, `${label}: pageMapAddress должен быть выровнен по 0x20`);

  // Проверяем PageMap (0x41630E3B) и его Adler32 + выравнивание всех страниц
  assert.equal(view.getInt32(pageMapAddress, true), 0x41630e3b, `${label}: неверный тип страницы PageMap`);
  const pmDecompSize = view.getInt32(pageMapAddress + 4, true);
  const pmCompSize = view.getInt32(pageMapAddress + 8, true);
  const pmStoredChecksum = view.getUint32(pageMapAddress + 16, true);
  const pmHdrZero = bytes.slice(pageMapAddress, pageMapAddress + 20);
  pmHdrZero[16] = 0;
  pmHdrZero[17] = 0;
  pmHdrZero[18] = 0;
  pmHdrZero[19] = 0;
  let pmAdler = DwgCheckSumCalculator.calculate(0, pmHdrZero, 0, 20);
  pmAdler = DwgCheckSumCalculator.calculate(pmAdler, bytes, pageMapAddress + 20, pmCompSize);
  assert.equal(pmAdler, pmStoredChecksum, `${label}: контрольная сумма Adler32 PageMap неверна`);

  const pmDecomp = DwgLZ77AC18Decompressor.decompress(bytes, pageMapAddress + 20, pmDecompSize);
  const pmView = new DataView(pmDecomp.buffer, pmDecomp.byteOffset, pmDecomp.byteLength);
  const pageSeekers = new Map<number, { seeker: number; size: number }>();
  let runningAddr = 0x100;
  for (let off = 0; off < pmDecomp.length; off += 8) {
    const pageNum = pmView.getInt32(off, true);
    const pageSize = pmView.getInt32(off + 4, true);
    assert.ok(pageSize > 0 && pageSize % 0x20 === 0, `${label}: размер страницы ${pageNum} (${pageSize}) должен быть кратен 0x20`);
    assert.equal(runningAddr % 0x20, 0, `${label}: смещение страницы ${pageNum} должно быть кратно 0x20`);
    pageSeekers.set(pageNum, { seeker: runningAddr, size: pageSize });
    runningAddr += pageSize;
  }
  assert.equal(runningAddr, secondHeaderAddr, `${label}: 0x100 + sum(pageSizes) !== secondHeaderAddr`);

  // Проверяем SectionMap (0x4163003B) и его Adler32
  const secMapInfo = pageSeekers.get(sectionMapId);
  assert.ok(secMapInfo, `${label}: SectionMap отсутствует в PageMap`);
  assert.equal(view.getInt32(secMapInfo.seeker, true), 0x4163003b, `${label}: неверный тип страницы SectionMap`);
  const smDecompSize = view.getInt32(secMapInfo.seeker + 4, true);
  const smCompSize = view.getInt32(secMapInfo.seeker + 8, true);
  const smStoredChecksum = view.getUint32(secMapInfo.seeker + 16, true);
  const smHdrZero = bytes.slice(secMapInfo.seeker, secMapInfo.seeker + 20);
  smHdrZero[16] = 0;
  smHdrZero[17] = 0;
  smHdrZero[18] = 0;
  smHdrZero[19] = 0;
  let smAdler = DwgCheckSumCalculator.calculate(0, smHdrZero, 0, 20);
  smAdler = DwgCheckSumCalculator.calculate(smAdler, bytes, secMapInfo.seeker + 20, smCompSize);
  assert.equal(smAdler, smStoredChecksum, `${label}: контрольная сумма Adler32 SectionMap неверна`);

  const smDecomp = DwgLZ77AC18Decompressor.decompress(bytes, secMapInfo.seeker + 20, smDecompSize);
  const smView = new DataView(smDecomp.buffer, smDecomp.byteOffset, smDecomp.byteLength);
  const numDescs = smView.getInt32(0, true);
  let pos = 20;
  const sections = new Map<string, Uint8Array>();

  for (let d = 0; d < numDescs; d++) {
    const totalSecSize = smView.getUint32(pos, true);
    const pageCount = smView.getInt32(pos + 8, true);
    const maxDecomp = smView.getInt32(pos + 12, true);
    const compressedCode = smView.getInt32(pos + 20, true);
    const secNameBytes = smDecomp.subarray(pos + 32, pos + 96);
    const nullIdx = secNameBytes.indexOf(0);
    const secName = String.fromCharCode(...secNameBytes.subarray(0, nullIdx >= 0 ? nullIdx : 64));
    pos += 96;

    const fullBuf = new Uint8Array(Math.max(totalSecSize, pageCount * maxDecomp));
    for (let p = 0; p < pageCount; p++) {
      const pNum = smView.getInt32(pos, true);
      const pCompSize = smView.getInt32(pos + 4, true);
      const pStartOff = smView.getUint32(pos + 8, true);
      pos += 16;

      const pg = pageSeekers.get(pNum);
      assert.ok(pg, `${label}: страница ${pNum} секции ${secName} отсутствует в PageMap`);
      const hdr = bytes.slice(pg.seeker, pg.seeker + 32);
      const mask = (0x4164536b ^ pg.seeker) | 0;
      const maskBytes = new Uint8Array(4);
      new DataView(maskBytes.buffer).setInt32(0, mask, true);
      for (let i = 0; i < 32; i++) {
        hdr[i] ^= maskBytes[i % 4];
      }
      const hdrView = new DataView(hdr.buffer);
      assert.equal(hdrView.getInt32(0, true), 0x4163043b, `${label}: заголовок страницы ${pNum} повреждён`);
      const hdrCompSize = hdrView.getInt32(8, true);
      assert.equal(hdrCompSize, pCompSize, `${label}: несовпадение размера сжатой страницы ${pNum}`);
      const storedHeaderCrc = hdrView.getUint32(24, true);
      const storedDataOda = hdrView.getUint32(28, true);
      const dataStart = pg.seeker + 32;
      const calcOda = DwgCheckSumCalculator.calculate(0, bytes, dataStart, hdrCompSize);
      assert.equal(calcOda, storedDataOda, `${label}: неверный data ODA checksum на странице ${pNum}`);

      hdr[24] = 0;
      hdr[25] = 0;
      hdr[26] = 0;
      hdr[27] = 0;
      const calcHdrCrc = DwgCheckSumCalculator.calculate(calcOda, hdr, 0, 32);
      assert.equal(calcHdrCrc, storedHeaderCrc, `${label}: неверный header checksum на странице ${pNum}`);

      if (compressedCode === 2) {
        const decompPage = DwgLZ77AC18Decompressor.decompress(bytes, dataStart, maxDecomp);
        fullBuf.set(decompPage.subarray(0, Math.min(decompPage.length, fullBuf.length - pStartOff)), pStartOff);
      } else {
        const rawSlice = bytes.subarray(dataStart, dataStart + hdrCompSize);
        fullBuf.set(rawSlice.subarray(0, Math.min(rawSlice.length, fullBuf.length - pStartOff)), pStartOff);
      }
    }
    sections.set(secName, fullBuf.subarray(0, totalSecSize));
  }

  // Проверяем CRC-16 и сентинелы AcDb:Header и AcDb:Classes
  for (const secName of [DwgSectionDefinition.header, DwgSectionDefinition.classes]) {
    const sec = sections.get(secName);
    assert.ok(sec && sec.length > 40, `${label}: секция ${secName} отсутствует`);
    const startSentinel = DwgSectionDefinition.startSentinels.get(secName)!;
    const endSentinel = DwgSectionDefinition.endSentinels.get(secName)!;
    assert.deepEqual(sec.subarray(0, 16), startSentinel, `${label}: неверный start sentinel ${secName}`);
    const secView = new DataView(sec.buffer, sec.byteOffset, sec.byteLength);
    const dataLen = secView.getInt32(16, true);
    // Для AC1024 с maintenanceVersion > 3 после size идут 4 байта
    const headerSize = 4 + 4;
    const payloadEnd = 16 + headerSize + dataLen;
    const calcCrc = CRC8StreamHandler.getCRCValue(0xc0c1, sec, 16, headerSize + dataLen);
    const storedCrc = secView.getUint16(payloadEnd, true);
    assert.equal(storedCrc, calcCrc, `${label}: неверный CRC-16 секции ${secName}`);
    assert.deepEqual(
      sec.subarray(payloadEnd + 2, payloadEnd + 18),
      endSentinel,
      `${label}: неверный end sentinel ${secName}`
    );
  }

  // Проверяем AcDb:Handles (чанки, CRC-16 и карту хендлов)
  const handlesSec = sections.get(DwgSectionDefinition.handles);
  assert.ok(handlesSec && handlesSec.length > 4, `${label}: секция AcDb:Handles отсутствует`);
  const handleOffsets = new Map<number, number>();
  let hp = 0;
  let sawTerminatorChunk = false;
  while (hp < handlesSec.length) {
    const chunkLen = (handlesSec[hp] << 8) | handlesSec[hp + 1];
    assert.ok(chunkLen >= 2, `${label}: некорректный chunkLen в AcDb:Handles`);
    const calcCrc = CRC8StreamHandler.getCRCValue(0xc0c1, handlesSec, hp, chunkLen);
    const storedHandleCrc: number = (handlesSec[hp + chunkLen] << 8) | handlesSec[hp + chunkLen + 1];
    assert.equal(storedHandleCrc, calcCrc, `${label}: неверный CRC-16 чанка AcDb:Handles`);
    if (chunkLen === 2) {
      sawTerminatorChunk = true;
      hp += 4;
      break;
    }
    let cur = hp + 2;
    const chunkEnd = hp + chunkLen;
    let lastHandle = 0;
    let lastOffset = 0;
    while (cur < chunkEnd) {
      let hDelta = 0;
      let shift = 0;
      while (true) {
        const b = handlesSec[cur++];
        hDelta |= (b & 0x7f) << shift;
        if ((b & 0x80) === 0) break;
        shift += 7;
      }
      let oDelta = 0;
      let oShift = 0;
      let neg = false;
      while (true) {
        const b = handlesSec[cur++];
        if ((b & 0x80) !== 0) {
          oDelta |= (b & 0x7f) << oShift;
          oShift += 7;
        } else {
          neg = (b & 0x40) !== 0;
          oDelta |= (b & 0x3f) << oShift;
          break;
        }
      }
      if (neg) oDelta = -oDelta;
      lastHandle += hDelta;
      lastOffset += oDelta;
      handleOffsets.set(lastHandle, lastOffset);
    }
    hp += chunkLen + 2;
  }
  assert.ok(sawTerminatorChunk, `${label}: отсутствует завершающий чанк в AcDb:Handles`);
  assert.ok(handleOffsets.size > 15, `${label}: слишком мало записей в AcDb:Handles`);

  // Проверяем CRC-16 каждой отдельной записи объекта в AcDb:AcDbObjects
  const objsSec = sections.get(DwgSectionDefinition.acDbObjects);
  assert.ok(objsSec && objsSec.length > 4, `${label}: секция AcDb:AcDbObjects отсутствует`);
  const objsView = new DataView(objsSec.buffer, objsSec.byteOffset, objsSec.byteLength);
  assert.equal(objsView.getInt32(0, true), 0x0dca, `${label}: заголовок AcDb:AcDbObjects должен начинаться с 0x0DCA`);

  for (const [handle, offset] of handleOffsets) {
    let p = offset;
    const b0 = objsSec[p++];
    const b1 = objsSec[p++];
    let objSize: number;
    if ((b1 & 0x80) === 0) {
      objSize = b0 | (b1 << 8);
    } else {
      const b2 = objsSec[p++];
      const b3 = objsSec[p++];
      objSize = b0 | ((b1 & 0x7f) << 8) | (b2 << 15) | (b3 << 23);
    }
    assert.ok(objSize > 0, `${label}: нулевой размер объекта handle=${handle}`);
    // Пропускаем MC (sizeb) для R2010+
    while ((objsSec[p++] & 0x80) !== 0) {
      // continue reading modular char
    }
    const headerLen = p - offset;
    const calcObjCrc = CRC8StreamHandler.getCRCValue(0xc0c1, objsSec, offset, headerLen + objSize);
    const storedObjCrc = objsView.getUint16(offset + headerLen + objSize, true);
    assert.equal(storedObjCrc, calcObjCrc, `${label}: CRC-16 объекта handle=${handle} не совпадает`);
  }
}

test('Экспорт чертежей в AutoCAD (.dwg AC1024): строгая бинарная валидация ODA и чтение DwgReader (Лист А3 + 7 схем)', () => {
  const calc = calculateCoursework(KHABAROVSK_DM_CIPHER);
  const a3Svg = generateA3CourseworkSheetSvg(calc, 'light');
  const a3Dwg = buildCourseworkDwgBuffer(a3Svg, 420);

  assert.ok(a3Dwg.byteLength > 10000, 'Файл Листа А3 .dwg должен содержать векторную геометрию');
  verifyStrictOdaAc1024Binary(a3Dwg, 'Лист А3');

  const strictConfig = new DwgReaderConfiguration();
  strictConfig.crcCheck = true;
  strictConfig.failsafe = false;
  const parsedA3 = DwgReader.readFromStreamWithConfig(a3Dwg.slice().buffer, strictConfig);

  assert.equal((parsedA3.header?.codePage || '').toLowerCase(), 'ansi_1251');
  assert.ok((parsedA3.modelSpace?.layout?.handle ?? 0) > 0, 'ModelSpace должен быть привязан к Layout');
  assert.ok((parsedA3.paperSpace?.layout?.handle ?? 0) > 0, 'PaperSpace должен быть привязан к Layout');
  assert.ok([...(parsedA3.layouts ?? [])].length >= 2, 'В документе должны присутствовать Model и Layout1');
  const paperMinLim = parsedA3.paperSpace!.layout!.minLimits;
  const paperMaxLim = parsedA3.paperSpace!.layout!.maxLimits;
  assert.ok(
    paperMinLim.x !== paperMaxLim.x || paperMinLim.y !== paperMaxLim.y,
    'Layout.maxLimits должен отличаться от minLimits (исправление бага acad-ts)'
  );

  const entities = [...(parsedA3.entities ?? [])];
  assert.ok(entities.length > 80, `Ожидалось > 80 CAD-примитивов на Листе А3, получено ${entities.length}`);
  const maxEntityHandle = entities.reduce((m, e) => Math.max(m, e.handle), 0);
  assert.ok((parsedA3.header?.handleSeed ?? 0) > maxEntityHandle, 'header.handleSeed должен превышать максимальный handle');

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
  assert.ok(
    textValues.some((v) => v.includes('³') || v.includes('∑') || v.includes('°')),
    'В DWG должны сохраняться инженерные спецсимволы UTF-16LE (³, ∑, °)'
  );

  for (const [idx, gen] of [
    generateWindRoseOnlySvg,
    generateWindRoseSzzSvg,
    generateBoilerProcessSvg,
    generateKNo2ChartSvg,
    generateDispersionProfileSvg,
    generateTransversePlanSvg,
    generateEconomicsChartSvg,
  ].entries()) {
    const dwgBytes = buildCourseworkDwgBuffer(gen(calc, 'light'));
    verifyStrictOdaAc1024Binary(dwgBytes, `График #${idx + 1}`);
    const doc = DwgReader.readFromStreamWithConfig(dwgBytes.slice().buffer, strictConfig);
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

test('КПД золоуловителя (ηз) в шифре: форматирование, парсинг и приоритет в расчёте', () => {
  const defaultFormatted = formatCipherString(KHABAROVSK_DM_CIPHER);
  assert.ok(defaultFormatted.includes('η0.78'), `Ожидалось η0.78 в шифре: ${defaultFormatted}`);

  const customCipher = {
    ...KHABAROVSK_DM_CIPHER,
    overrides: {
      ...KHABAROVSK_DM_CIPHER.overrides,
      collectorEtaAsh: 0.915,
    },
  };
  const customFormatted = formatCipherString(customCipher);
  assert.ok(customFormatted.includes('η0.915'), `Ожидалось η0.915 в шифре: ${customFormatted}`);

  const p1 = parseTaskCipher('Котельная – ХАБ – ДМ – ТПР – ЦН15 – η0.85 – B1540 – T1600-H27');
  assert.equal(p1.overrides?.collectorEtaAsh, 0.85);

  const p2 = parseTaskCipher('Котельная – МНСК – ДМ – ТПР – ЦН15(ηз=88%) – B1540 – T1600-H27');
  assert.equal(p2.overrides?.collectorEtaAsh, 0.88);

  const p3 = parseTaskCipher('Котельная – ХАБ – ДМ – ТПР – БЦ – КПД=0.92 – B1540 – T1600-H27');
  assert.equal(p3.overrides?.collectorEtaAsh, 0.92);

  // ov.collectorEtaAsh имеет приоритет над устаревшим economicsOverrides.collectorEtaAsh
  const calcPriority = calculateCoursework({
    ...KHABAROVSK_DM_CIPHER,
    overrides: {
      ...KHABAROVSK_DM_CIPHER.overrides,
      collectorEtaAsh: 0.91,
      economicsOverrides: {
        ...KHABAROVSK_DM_CIPHER.overrides?.economicsOverrides,
        collectorEtaAsh: 0.65,
      },
    },
  });
  assert.equal(calcPriority.collector.etaAsh, 0.91);
});
