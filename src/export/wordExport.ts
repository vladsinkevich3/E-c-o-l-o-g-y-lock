/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Генератор пояснительной записки в формате Microsoft Word (.docx)
 * по требованиям ГОСТ 2.105-95 / ЕСКД и структуре методического примера 18.11.2026.pdf
 * для курсовой работы «Инженерная экология» (БНТУ).
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBorderDisplay,
  PageBorderOffsetFrom,
  PageBorderZOrder,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { FullCourseworkCalculation } from '../logic/calculations';
import { WIND_DIRECTION_LABELS, WIND_DIRECTION_ORDER } from '../data/climate';
import { POLLUTANTS_STANDARDS } from '../data/ecologyCatalog';
import {
  generateBoilerProcessSvg,
  generateDispersionProfileSvg,
  generateEconomicsChartSvg,
  generateKNo2ChartSvg,
  generateTransversePlanSvg,
  generateWindRoseOnlySvg,
  generateWindRoseSzzSvg,
  svgStringToPngBytes,
} from '../components/EcologyDiagrams';
import { buildWordMathFromFormula } from './wordMath';

const FONT_FAMILY = 'Times New Roman';

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
  left: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
  right: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

function fmtNum(val: number | undefined | null, decimals = 2): string {
  if (val === undefined || val === null || Number.isNaN(val)) return '—';
  return val.toFixed(decimals).replace('.', ',');
}

function fmtTrim(val: number | undefined | null, maxDec = 4): string {
  if (val === undefined || val === null || Number.isNaN(val)) return '—';
  return Number(val.toFixed(maxDec)).toString().replace('.', ',');
}

function pText(
  text: string,
  opts?: {
    bold?: boolean;
    italic?: boolean;
    sizePt?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    indentFirstLineTwips?: number;
    spaceBeforeTwips?: number;
    spaceAfterTwips?: number;
    lineTwips?: number;
    keepNext?: boolean;
    color?: string;
  }
): Paragraph {
  const sizeHalfPt = (opts?.sizePt ?? 13) * 2;
  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.JUSTIFIED,
    keepNext: opts?.keepNext,
    indent:
      opts?.indentFirstLineTwips !== undefined
        ? { firstLine: opts.indentFirstLineTwips }
        : { firstLine: 709 },
    spacing: {
      before: opts?.spaceBeforeTwips ?? 40,
      after: opts?.spaceAfterTwips ?? 60,
      line: opts?.lineTwips ?? 360,
    },
    children: [
      new TextRun({
        text,
        font: FONT_FAMILY,
        size: sizeHalfPt,
        bold: opts?.bold,
        italics: opts?.italic,
        color: opts?.color ?? '000000',
      }),
    ],
  });
}

function pHeading(text: string, level: 1 | 2 | 3 = 1): Paragraph {
  return new Paragraph({
    heading:
      level === 1
        ? HeadingLevel.HEADING_1
        : level === 2
        ? HeadingLevel.HEADING_2
        : HeadingLevel.HEADING_3,
    alignment: level === 1 ? AlignmentType.CENTER : AlignmentType.LEFT,
    keepNext: true,
    indent: level === 1 ? { firstLine: 0 } : { firstLine: 709 },
    spacing: {
      before: level === 1 ? 260 : level === 2 ? 180 : 140,
      after: level === 1 ? 120 : level === 2 ? 90 : 70,
      line: 300,
    },
    children: [
      new TextRun({
        text,
        font: FONT_FAMILY,
        size: level === 1 ? 28 : level === 2 ? 26 : 24,
        bold: true,
        color: '000000',
      }),
    ],
  });
}

function pFormula(
  formulaText: string,
  formulaNumber: string,
  explanation?: string
): (Paragraph | Table)[] {
  const formulaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 8, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 40, bottom: 40, left: 0, right: 0 },
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: 80, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 50, bottom: 50, left: 40, right: 40 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 20, after: 20, line: 260 },
                children: [buildWordMathFromFormula(formulaText)],
              }),
            ],
          }),
          new TableCell({
            width: { size: 12, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 40, bottom: 40, left: 40, right: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 20, after: 20, line: 260 },
                children: [
                  new TextRun({
                    text: formulaNumber,
                    font: FONT_FAMILY,
                    size: 24,
                    color: '000000',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const res: (Paragraph | Table)[] = [formulaTable];
  if (explanation) {
    res.push(
      pText(explanation, {
        sizePt: 12,
        indentFirstLineTwips: 0,
        spaceBeforeTwips: 20,
        spaceAfterTwips: 80,
        lineTwips: 320,
      })
    );
  }
  return res;
}

function pTableCaption(caption: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    keepNext: true,
    indent: { firstLine: 0 },
    spacing: { before: 150, after: 60, line: 280 },
    children: [
      new TextRun({
        text: caption,
        font: FONT_FAMILY,
        size: 24,
        color: '000000',
      }),
    ],
  });
}

function makeCell(
  text: string,
  opts?: {
    bold?: boolean;
    header?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    colSpan?: number;
    rowSpan?: number;
    sizePt?: number;
    widthPct?: number;
  }
): TableCell {
  return new TableCell({
    width:
      opts?.widthPct !== undefined
        ? { size: opts.widthPct, type: WidthType.PERCENTAGE }
        : undefined,
    columnSpan: opts?.colSpan,
    rowSpan: opts?.rowSpan,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 50, bottom: 50, left: 70, right: 70 },
    children: [
      new Paragraph({
        alignment: opts?.align ?? AlignmentType.CENTER,
        spacing: { before: 15, after: 15, line: 240 },
        children: [
          new TextRun({
            text,
            font: FONT_FAMILY,
            size: (opts?.sizePt ?? 10.5) * 2,
            bold: opts?.bold || opts?.header,
            color: '000000',
          }),
        ],
      }),
    ],
  });
}

async function makeDrawingBlocks(
  svg: string,
  caption: string,
  widthPx = 680,
  heightPx = 340
): Promise<Paragraph[]> {
  if (typeof document === 'undefined') {
    return [];
  }
  try {
    const pngBytes = await svgStringToPngBytes(svg, widthPx, heightPx);
    if (!pngBytes) return [];
    const targetWidthPt = 480;
    const targetHeightPt = Math.round((targetWidthPt * heightPx) / widthPx);
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: true,
        spacing: { before: 120, after: 40 },
        children: [
          new ImageRun({
            type: 'png',
            data: pngBytes,
            transformation: {
              width: targetWidthPt,
              height: targetHeightPt,
            },
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 20, after: 120, line: 260 },
        children: [
          new TextRun({
            text: caption,
            font: FONT_FAMILY,
            size: 24,
            color: '000000',
          }),
        ],
      }),
    ];
  } catch {
    return [];
  }
}

export async function buildCourseworkWordDocument(
  calc: FullCourseworkCalculation
): Promise<Document> {
  const { cipher, city, windRose, fuel, furnace, collector, inputs, section3, section4, section5, section6, section7 } =
    calc;

  const fuelUnitAnnual = fuel.isGas ? 'тыс. м³/год' : 'т/год';
  const fuelUnitHour = fuel.isGas ? 'м³/ч' : 'кг/ч';
  const fuelUnitSec = fuel.isGas ? 'дм³/с' : 'г/с';
  const fuelUnitHeat = fuel.isGas ? 'МДж/м³' : 'МДж/кг';
  const fuelUnitLg0 = fuel.isGas ? 'м³/м³' : 'м³/кг';

  const ashRow = section3.pollutants.find((p) => p.id === 'ash');
  const so2Row = section3.pollutants.find((p) => p.id === 'so2');
  const coRow = section3.pollutants.find((p) => p.id === 'co');
  const no2Row = section3.pollutants.find((p) => p.id === 'no2');
  const v2o5Row = section3.pollutants.find((p) => p.id === 'v2o5');

  const bestSzzRhomb = [...section5.szzRose].sort((a, b) => b.l_adopted - a.l_adopted)[0];
  const kopTerms = section3.pollutants
    .filter((p) => p.kopTerm > 0)
    .map((p) => `(${fmtNum(p.M_tpy, 2)} / ${fmtTrim(p.pdkSs, 3)})^${fmtTrim(POLLUTANTS_STANDARDS[p.id].alphaKop, 2)}`)
    .join(' + ');

  const windOnlyDrawing = await makeDrawingBlocks(
    generateWindRoseOnlySvg(calc, 'light'),
    `Рисунок 1.1 — Роза ветров по 8 румбам для г. ${city.name}`,
    680,
    430
  );
  const boilerDrawing = await makeDrawingBlocks(
    generateBoilerProcessSvg(calc, 'light'),
    'Рисунок 2.1 — Принципиальная технологическая схема котельной и газоочистки',
    680,
    290
  );
  const kNo2Drawing = await makeDrawingBlocks(
    generateKNo2ChartSvg(calc, 'light'),
    'Рисунок 3.1 — Определение удельного выброса K_NO₂ по рис. 6.2 Хрусталёва',
    680,
    340
  );
  const roseSzzDrawing = await makeDrawingBlocks(
    generateWindRoseSzzSvg(calc, 'light'),
    'Рисунок 5.1 — Расчетная санитарно-защитная зона (СЗЗ) по направлениям переноса факела',
    680,
    440
  );
  const axialDrawing = await makeDrawingBlocks(
    generateDispersionProfileSvg(calc, 'light'),
    'Рисунок 5.2 — Осевой профиль приземной концентрации Cx(x) по ОНД-86',
    680,
    330
  );
  const transDrawing = await makeDrawingBlocks(
    generateTransversePlanSvg(calc, 'light'),
    'Рисунок 5.3 — Ситуационный план источника и поперечный профиль Cy(y)',
    680,
    330
  );
  const econDrawing = await makeDrawingBlocks(
    generateEconomicsChartSvg(calc, 'light'),
    'Рисунок 7.1 — Эколого-экономические показатели принятого проекта (ущерб, затраты и эффект Эх)',
    680,
    340
  );

  const tocItems: [string, boolean][] = [
    ['ВВЕДЕНИЕ', false],
    ['1 ИСХОДНЫЕ ДАННЫЕ ОБЪЕКТА ПРОЕКТИРОВАНИЯ', false],
    ['2 ОПИСАНИЕ ТЕХНОЛОГИЧЕСКОГО ПРОЦЕССА ОБЪЕКТА ПРОЕКТИРОВАНИЯ', false],
    ['3 РАСЧЕТ КОЛИЧЕСТВА ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ ПРИ СЖИГАНИИ ТОПЛИВА', false],
    ['3.1 Расчет выбросов твердых частиц', true],
    ['3.2 Расчет выбросов диоксида серы', true],
    ['3.3 Расчет выбросов оксида углерода', true],
    ['3.4 Расчет выбросов диоксида азота', true],
    ...(v2o5Row ? [['3.5 Расчет выбросов пятиокиси ванадия', true] as [string, boolean]] : []),
    ['4 АНАЛИЗ ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ', false],
    ['4.1 Расчет расхода дымовых газов и параметров источника выбросов', true],
    ['4.2 Определение концентраций в устье трубы и выбор ведущего фактора', true],
    ['4.3 Расчет нормативов допустимых выбросов (НДВ)', true],
    ['5 АНАЛИЗ ВЛИЯНИЯ ПРОЕКТИРУЕМОГО ОБЪЕКТА НА СОСТОЯНИЕ ОКРУЖАЮЩЕЙ СРЕДЫ', false],
    ['5.1 Определение категории опасности предприятия (КОП)', true],
    ['5.2 Выбор и расчет санитарно-защитной зоны (СЗЗ)', true],
    ['5.3 Расчет приземных концентраций загрязняющих веществ по методике ОНД-86', true],
    ['6 РАСЧЕТ ЭКОНОМИЧЕСКОГО УЩЕРБА ОТ ЗАГРЯЗНЕНИЯ АТМОСФЕРНОГО ВОЗДУХА ВЫБРОСАМИ ПРОЕКТИРУЕМОГО ОБЪЕКТА', false],
    ['6.1 Расчет экономического ущерба до и после внедрения природоохранных мероприятий', true],
    ['6.2 Расчет экологического налога, штрафов и предотвращенного ущерба', true],
    ['7 РАСЧЕТ ЭКОНОМИЧЕСКОГО ЭФФЕКТА ОТ ПРИРОДООХРАННЫХ МЕРОПРИЯТИЙ', false],
    ['ЗАКЛЮЧЕНИЕ', false],
    ['СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ', false],
  ];

  const children: (Paragraph | Table)[] = [
    // ==================== ТИТУЛЬНЫЙ ЛИСТ ====================
    pText('МИНИСТЕРСТВО ОБРАЗОВАНИЯ РЕСПУБЛИКИ БЕЛАРУСЬ', {
      bold: true,
      sizePt: 12,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceAfterTwips: 40,
    }),
    pText('БЕЛОРУССКИЙ НАЦИОНАЛЬНЫЙ ТЕХНИЧЕСКИЙ УНИВЕРСИТЕТ', {
      bold: true,
      sizePt: 12,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceAfterTwips: 40,
    }),
    pText('Факультет энергетического строительства', {
      sizePt: 12,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceAfterTwips: 40,
    }),
    pText('Кафедра «Теплогазоснабжение и вентиляция»', {
      sizePt: 12,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceAfterTwips: 500,
    }),
    pText('ПОЯСНИТЕЛЬНАЯ ЗАПИСКА', {
      bold: true,
      sizePt: 16,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceAfterTwips: 120,
    }),
    pText('к курсовой работе по дисциплине «Инженерная экология»', {
      bold: true,
      sizePt: 14,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceAfterTwips: 100,
    }),
    pText('Тема: «Эколого-экономическое обоснование проектируемого промышленного объекта»', {
      bold: true,
      sizePt: 14,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceAfterTwips: 240,
    }),
    pText(
      `Шифр задания: ${cipher.rawCipher} | г. ${city.name} | Топливо: ${fuel.name} | Топка: ${furnace.name} | Газоочистка: ${collector.name}`,
      {
        sizePt: 11,
        align: AlignmentType.CENTER,
        indentFirstLineTwips: 0,
        spaceAfterTwips: 600,
      }
    ),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          children: [
            makeCell(
              `Выполнил: студент гр. ${cipher.groupName || '11004224'}\n${cipher.studentName || '______________________'}\n(подпись, дата)`,
              { align: AlignmentType.LEFT, sizePt: 12, widthPct: 50 }
            ),
            makeCell(
              `Проверил: преподаватель каф. ТГВ\n${cipher.reviewerName || '______________________'}\n(подпись, дата)`,
              { align: AlignmentType.LEFT, sizePt: 12, widthPct: 50 }
            ),
          ],
        }),
      ],
    }),
    pText(`Минск ${cipher.academicYear || '2026'}`, {
      bold: true,
      sizePt: 12,
      align: AlignmentType.CENTER,
      indentFirstLineTwips: 0,
      spaceBeforeTwips: 700,
    }),
    new Paragraph({ children: [new PageBreak()] }),

    // ==================== ОГЛАВЛЕНИЕ ====================
    pHeading('ОГЛАВЛЕНИЕ', 1),
    ...tocItems.map(([title, isSub]) =>
      pText(title, {
        bold: !isSub,
        sizePt: isSub ? 12 : 12.5,
        align: AlignmentType.LEFT,
        indentFirstLineTwips: isSub ? 450 : 0,
        spaceBeforeTwips: isSub ? 15 : 40,
        spaceAfterTwips: isSub ? 15 : 40,
        lineTwips: 280,
      })
    ),
    new Paragraph({ children: [new PageBreak()] }),

    // ==================== ВВЕДЕНИЕ ====================
    pHeading('ВВЕДЕНИЕ', 1),
    pText(
      `Охрана атмосферного воздуха от загрязнения промышленными выбросами теплоэнергетических объектов является одной из важнейших задач инженерной экологии. Работающие на органическом топливе котельные установки выбрасывают в атмосферу твёрдые частицы (летучую золу и сажу), диоксид серы (SO₂), оксид углерода (CO), диоксид азота (NO₂)${v2o5Row ? ' и пятиокись ванадия (V₂O₅)' : ''}. Целью настоящей курсовой работы является выполнение комплексного эколого-экономического обоснования работы котельной в г. ${city.name} при сжигании топлива «${fuel.name}».`
    ),
    pText(
      `Расчёты выполнены согласно методике учебного пособия Б. М. Хрусталёва «Теплоснабжение и вентиляция. Курсовое и дипломное проектирование» (Глава VI) и методике ОНД-86. В процессе работы определяются массовые и валовые выбросы ЗВ, анализируется загрязнение приземного слоя атмосферы с учётом эффекта суммации, устанавливаются нормативы допустимых выбросов (НДВ), категория опасности предприятия (КОП), санитарно-защитная зона (СЗЗ) и хозрасчётный экономический эффект от внедрения газоочистки.`
    ),

    // ==================== РАЗДЕЛ 1 ====================
    pHeading('1 ИСХОДНЫЕ ДАННЫЕ ОБЪЕКТА ПРОЕКТИРОВАНИЯ', 1),
    pText(
      `Район размещения проектируемой котельной — г. ${city.name} (${city.region}). По СНиП 23-01-99* и ОНД-86 приняты климатические параметры: коэффициент температурной стратификации атмосферы A = ${fmtTrim(city.A, 0)}, расчётная температура наружного воздуха самого жаркого месяца t_в = ${fmtNum(city.t_v, 1)} °C, среднегодовая скорость ветра u_ср = ${fmtNum(city.u_avg, 2)} м/с, коэффициент рельефа η_р = ${fmtNum(city.eta_p, 2)}.`
    ),
    pTableCaption('Таблица 1.1 — Исходные данные по объекту, топливу и оборудованию'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            makeCell('Наименование параметра', { header: true, widthPct: 50 }),
            makeCell('Обозначение', { header: true, widthPct: 18 }),
            makeCell('Значение', { header: true, widthPct: 18 }),
            makeCell('Ед. изм.', { header: true, widthPct: 14 }),
          ],
        }),
        ...[
          ['Годовой расход топлива', 'Bт', fmtTrim(inputs.fuelAnnual, 2), fuelUnitAnnual],
          ['Число часов работы котельной в году', 'τ', fmtTrim(inputs.operatingHours, 0), 'ч/год'],
          ['Высота дымовой трубы', 'H', fmtTrim(inputs.stackHeight, 1), 'м'],
          ['Скорость выхода дымовых газов', 'w₀', fmtTrim(inputs.gasVelocity, 2), 'м/с'],
          ['Температура дымовых газов', 'tд', fmtTrim(inputs.flueGasTemp, 1), '°C'],
          ['Координаты контрольной точки / Фон', 'X; Y / kф', `${fmtTrim(inputs.controlPointX, 0)}; ${fmtTrim(inputs.controlPointY, 0)} / ${fmtNum(inputs.backgroundFraction, 2)}`, 'м / —'],
          ['Влажность / Зольность / Сернистость топлива', 'Wᵖ / Aᵖ / Sᵖ', `${fmtNum(fuel.Wp, 1)} / ${fmtNum(fuel.Ap, 1)} / ${fmtNum(fuel.Sp, 2)}`, '%'],
          ['Низшая теплота сгорания топлива', 'Qнᵖ', fmtNum(fuel.Qnp, 2), fuelUnitHeat],
          ['Теоретический объём дымовых газов', 'Lг⁰', fmtNum(fuel.Lg0, 2), fuelUnitLg0],
          ['Коэффициент избытка воздуха в топке', 'α', fmtNum(furnace.alpha, 2), '—'],
          ['Доля уноса золы / Потери q₃ / q₄', 'f / q₃ / q₄', `${fmtTrim(furnace.f, 4)} / ${fmtNum(furnace.q3, 2)} / ${fmtNum(furnace.q4, 1)}`, '— / % / %'],
          ['КПД золоуловителя по золе / по SO₂', 'ηз / η"SO₂', `${fmtNum(collector.etaAsh * 100, 1)} / ${fmtNum(collector.etaSO2_collector * 100, 1)}`, '%'],
          ['Сопротивление / Капзатраты', 'ΔP / Зкап', `${fmtTrim(collector.deltaP, 0)} / ${fmtTrim(collector.capitalCost, 0)}`, 'Па / у.е.'],
        ].map(
          ([name, sym, val, unit]) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell(name, { align: AlignmentType.LEFT }),
                makeCell(sym),
                makeCell(val, { bold: true }),
                makeCell(unit),
              ],
            })
        ),
      ],
    }),
    pTableCaption(`Таблица 1.2 — Среднегодовая повторяемость направлений ветра для г. ${city.name} (P₀ = 12,5%)`),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Румб (откуда дует)', { header: true }),
            ...WIND_DIRECTION_ORDER.map((d) => makeCell(WIND_DIRECTION_LABELS[d], { header: true })),
            makeCell('Сумма', { header: true }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('P, %', { bold: true }),
            ...WIND_DIRECTION_ORDER.map((d) => makeCell(fmtNum(windRose[d], 1))),
            makeCell(fmtNum(calc.windRoseSum, 1), { bold: true }),
          ],
        }),
      ],
    }),
    ...windOnlyDrawing,

    // ==================== РАЗДЕЛ 2 ====================
    pHeading('2 ОПИСАНИЕ ТЕХНОЛОГИЧЕСКОГО ПРОЦЕССА ОБЪЕКТА ПРОЕКТИРОВАНИЯ', 1),
    pText(
      `Проектируемая котельная установка работает с годовым числом часов использования установленной мощности τ = ${fmtTrim(inputs.operatingHours, 0)} ч/год. В качестве топлива используется «${fuel.name}» с низшей теплотой сгорания Qнᵖ = ${fmtNum(fuel.Qnp, 2)} ${fuelUnitHeat}. Сжигание топлива осуществляется в топочном устройстве: ${furnace.name.toLowerCase()} при коэффициенте избытка воздуха α = ${fmtNum(furnace.alpha, 2)}.`
    ),
    pText(
      `Образующиеся дымовые газы в объёме L_д = ${fmtNum(section4.L_d, 3)} м³/с с температурой t_д = ${fmtTrim(inputs.flueGasTemp, 1)} °C содержат загрязняющие вещества и направляются в газоочистное устройство «${collector.name}» (эффективность улавливания твёрдых частиц η_з = ${fmtNum(collector.etaAsh * 100, 1)}%, попутное улавливание диоксида серы η"_SO₂ = ${fmtNum(collector.etaSO2_collector * 100, 1)}%, гидравлическое сопротивление ΔP = ${fmtTrim(collector.deltaP, 0)} Па). После очистки газы через дымовую трубу высотой H = ${fmtTrim(inputs.stackHeight, 1)} м и диаметром устья D = ${fmtNum(section4.D_stack, 3)} м со скоростью w₀ = ${fmtTrim(inputs.gasVelocity, 2)} м/с выбрасываются в атмосферу.`
    ),
    ...boilerDrawing,

    // ==================== РАЗДЕЛ 3 ====================
    pHeading('3 РАСЧЕТ КОЛИЧЕСТВА ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ ПРИ СЖИГАНИИ ТОПЛИВА', 1),
    pText(
      `По годовому расходу топлива B_т = ${fmtTrim(inputs.fuelAnnual, 2)} ${fuelUnitAnnual} и годовому фонду времени τ = ${fmtTrim(inputs.operatingHours, 0)} ч/год определяются секундный B_с, часовой B_ч расходы топлива и тепловая мощность Q_p:`
    ),
    ...pFormula(
      `B_с = (B_т · 10^6) / (τ · 3600) = (${fmtTrim(inputs.fuelAnnual, 2)} · 10^6) / (${fmtTrim(inputs.operatingHours, 0)} · 3600) = ${fmtNum(section3.B_sec, 4)} ${fuelUnitSec}`,
      '(3.1)',
      `где B_т = ${fmtTrim(inputs.fuelAnnual, 2)} ${fuelUnitAnnual} — годовой расход топлива; τ = ${fmtTrim(inputs.operatingHours, 0)} ч/год — число часов работы котельной в году.`
    ),
    ...pFormula(
      `B_ч = (B_т · 10^3) / τ = (${fmtTrim(inputs.fuelAnnual, 2)} · 10^3) / ${fmtTrim(inputs.operatingHours, 0)} = ${fmtNum(section3.B_hour, 2)} ${fuelUnitHour}`,
      '(3.2)'
    ),
    ...pFormula(
      `Q_p = Q_н^р · B_с = ${fmtNum(fuel.Qnp, 2)} · ${fmtNum(section3.B_sec, 2)} = ${fmtNum(section3.Q_p_kW, 1)} кВт = ${fmtNum(section3.Q_p_MW, 3)} МВт`,
      '(3.3)',
      `где Q_н^р = ${fmtNum(fuel.Qnp, 2)} ${fuelUnitHeat} — низшая теплота сгорания рабочей массы топлива.`
    ),

    ...(ashRow
      ? [
          pHeading('3.1 Расчет выбросов твердых частиц', 2),
          ...pFormula(
            `M_тв = B_с · A^р · f · (1 − η_з) = ${fmtNum(section3.B_sec, 2)} · ${fmtNum(fuel.Ap, 1)} · ${fmtTrim(furnace.f, 4)} · (1 − ${fmtNum(collector.etaAsh, 2)}) = ${fmtNum(ashRow.M_gs, 4)} г/с`,
            '(3.4)',
            `где A^р = ${fmtNum(fuel.Ap, 1)}% — зольность топлива; f = ${fmtTrim(furnace.f, 4)} — доля уносимой золы; η_з = ${fmtNum(collector.etaAsh, 2)} — КПД золоуловителя. Годовой валовый выброс твёрдых частиц: M'_тв = ${fmtNum(ashRow.M_tpy, 2)} т/год (без очистки ${fmtNum(ashRow.M_tpy_noCleanup, 2)} т/год).`
          ),
        ]
      : []),

    ...(so2Row
      ? [
          pHeading('3.2 Расчет выбросов диоксида серы', 2),
          ...pFormula(
            `M_SO2 = 0,02 · B_с · S^р · (1 − η'_SO2) · (1 − η"_SO2) = 0,02 · ${fmtNum(section3.B_sec, 2)} · ${fmtNum(fuel.Sp, 2)} · (1 − ${fmtNum(furnace.etaSO2_furnace, 2)}) · (1 − ${fmtNum(collector.etaSO2_collector, 2)}) = ${fmtNum(so2Row.M_gs, 4)} г/с`,
            '(3.5)',
            `где S^р = ${fmtNum(fuel.Sp, 2)}% — содержание серы; η'_SO₂ = ${fmtNum(furnace.etaSO2_furnace, 2)} — связывание в топке; η"_SO₂ = ${fmtNum(collector.etaSO2_collector, 2)} — улавливание в аппарате. Валовый выброс: M'_SO₂ = ${fmtNum(so2Row.M_tpy, 2)} т/год.`
          ),
        ]
      : []),

    ...(coRow
      ? [
          pHeading('3.3 Расчет выбросов оксида углерода', 2),
          ...pFormula(
            `C_CO = q_3 · R · Q_н^р = ${fmtNum(furnace.q3, 2)} · ${fmtNum(furnace.R, 1)} · ${fmtNum(fuel.Qnp, 2)} = ${fmtNum(section3.C_CO_kgPerT, 3)} кг/т`,
            '(3.6)',
            `где q₃ = ${fmtNum(furnace.q3, 2)}% — потери от химической неполноты сгорания; R = ${fmtNum(furnace.R, 1)} — доля CO в продуктах недожога.`
          ),
          ...pFormula(
            `M_CO = 0,001 · B_с · C_CO · (1 − q_4 / 100) = 0,001 · ${fmtNum(section3.B_sec, 2)} · ${fmtNum(section3.C_CO_kgPerT, 3)} · (1 − ${fmtNum(furnace.q4, 1)} / 100) = ${fmtNum(coRow.M_gs, 4)} г/с`,
            '(3.7)',
            `где q₄ = ${fmtNum(furnace.q4, 1)}% — потери от механической неполноты сгорания. Годовой валовый выброс оксида углерода: M'_CO = ${fmtNum(coRow.M_tpy, 2)} т/год.`
          ),
        ]
      : []),

    ...(no2Row
      ? [
          pHeading('3.4 Расчет выбросов диоксида азота', 2),
          ...pFormula(
            `M_NO2 = 0,001 · B_с · Q_н^р · K_NO2 · (1 − β) = 0,001 · ${fmtNum(section3.B_sec, 2)} · ${fmtNum(fuel.Qnp, 2)} · ${fmtNum(section3.K_NO2, 3)} · (1 − ${fmtNum(furnace.beta, 2)}) = ${fmtNum(no2Row.M_gs, 4)} г/с`,
            '(3.8)',
            `где K_NO₂ = ${fmtNum(section3.K_NO2, 3)} кг/ГДж (рис. 6.2, кривая ${fuel.kNo2Curve}); β = ${fmtNum(furnace.beta, 2)} — коэффициент снижения выбросов NOx. Годовой валовый выброс диоксида азота: M'_NO₂ = ${fmtNum(no2Row.M_tpy, 2)} т/год.`
          ),
        ]
      : []),

    ...(v2o5Row
      ? [
          pHeading('3.5 Расчет выбросов пятиокиси ванадия', 2),
          ...pFormula(
            `M_V2O5 = (B_с · q_V2O5 · (1 − 0,5 · η_з)) / 10^6 = ${fmtNum(v2o5Row.M_gs, 5)} г/с`,
            '(3.9)',
            `Годовой валовый выброс пятиокиси ванадия: M'_V₂O₅ = ${fmtNum(v2o5Row.M_tpy, 3)} т/год.`
          ),
        ]
      : []),

    ...kNo2Drawing,
    pTableCaption('Таблица 3.1 — Сводная ведомость выбросов загрязняющих веществ'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Вещество', { header: true, widthPct: 30 }),
            makeCell('Кл.', { header: true, widthPct: 7 }),
            makeCell('ПДКмр, мг/м³', { header: true, widthPct: 12 }),
            makeCell('ПДКсс, мг/м³', { header: true, widthPct: 12 }),
            makeCell('Без очист., т/г', { header: true, widthPct: 13 }),
            makeCell('M, г/с', { header: true, widthPct: 13 }),
            makeCell("M', т/год", { header: true, widthPct: 13 }),
          ],
        }),
        ...section3.pollutants.map(
          (p) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell(`${p.name} (${p.formula})`, { align: AlignmentType.LEFT, sizePt: 9.5 }),
                makeCell(`${p.hazardClass}`, { sizePt: 9.5 }),
                makeCell(fmtTrim(p.pdkMr, 3), { sizePt: 9.5 }),
                makeCell(fmtTrim(p.pdkSs, 3), { sizePt: 9.5 }),
                makeCell(fmtNum(p.M_tpy_noCleanup, 2), { sizePt: 9.5 }),
                makeCell(fmtNum(p.M_gs, 4), { bold: true, sizePt: 9.5 }),
                makeCell(fmtNum(p.M_tpy, 2), { bold: true, sizePt: 9.5 }),
              ],
            })
        ),
        new TableRow({
          children: [
            makeCell('Итого по котельной', { bold: true, align: AlignmentType.LEFT, colSpan: 4 }),
            makeCell(fmtNum(section3.totalM_noCleanup_tpy, 2), { bold: true }),
            makeCell(fmtNum(section3.totalM_gs, 4), { bold: true }),
            makeCell(fmtNum(section3.totalM_tpy, 2), { bold: true }),
          ],
        }),
      ],
    }),

    // ==================== РАЗДЕЛ 4 ====================
    pHeading('4 АНАЛИЗ ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ', 1),
    pHeading('4.1 Расчет расхода дымовых газов и параметров источника выбросов', 2),
    ...pFormula(
      `L_д = α · L_г^0 · ((273 + t_д) / 293) · B_с · 10^-3 = ${fmtNum(furnace.alpha, 2)} · ${fmtNum(fuel.Lg0, 2)} · ((273 + ${fmtTrim(inputs.flueGasTemp, 1)}) / 293) · ${fmtNum(section3.B_sec, 2)} · 10^-3 = ${fmtNum(section4.L_d, 3)} м³/с`,
      '(4.1)',
      `где α = ${fmtNum(furnace.alpha, 2)} — коэффициент избытка воздуха; L_г⁰ = ${fmtNum(fuel.Lg0, 2)} ${fuelUnitLg0} — теоретический объём газов; t_д = ${fmtTrim(inputs.flueGasTemp, 1)} °C — температура уходящих газов.`
    ),
    ...pFormula(
      `D = √((4 · L_д) / (π · w_0)) = √((4 · ${fmtNum(section4.L_d, 3)}) / (3,1416 · ${fmtNum(inputs.gasVelocity, 2)})) = ${fmtNum(section4.D_stack, 3)} м`,
      '(4.2)',
      `где w₀ = ${fmtNum(inputs.gasVelocity, 2)} м/с — скорость выхода газовоздушной смеси из устья дымовой трубы.`
    ),
    ...pFormula(
      `Δt = t_д − t_в = ${fmtTrim(inputs.flueGasTemp, 1)} − ${fmtNum(city.t_v, 1)} = ${fmtNum(section4.deltaT, 1)} °C;   f = (1000 · w_0^2 · D) / (H^2 · Δt) = ${fmtNum(section4.f_param, 3)}`,
      '(4.3)'
    ),
    ...pFormula(
      `v_м = 0,65 · ((L_д · Δt) / H)^(1/3) = ${fmtNum(section4.v_m, 3)} м/с;   m = ${fmtNum(section4.m_coef, 3)};   n = ${fmtNum(section4.n_coef, 3)}`,
      '(4.4)'
    ),

    pHeading('4.2 Определение концентраций в устье трубы и выбор ведущего фактора', 2),
    ...pFormula(
      `C_п = C_NO2 + C_SO2 · (ПДК_NO2 / ПДК_SO2) = ${fmtNum(section4.group7.C_p_mgm3, 1)} мг/м³;   M_п = ${fmtNum(section4.group7.M_p_gs, 4)} г/с`,
      '(4.5)',
      `Для группы суммации №7 (NO₂ + SO₂) комплексный показатель составляет Π_п = ${fmtNum(section4.group7.Pi_p, 0)} м³/с. Ведущим фактором загрязнения атмосферы по максимальному критерию Π_i принята позиция: ${section4.dominant.name} (${section4.dominant.formula}) с показателем Π = ${fmtNum(section4.dominant.Pi, 0)} м³/с.`
    ),

    pHeading('4.3 Расчет нормативов допустимых выбросов (НДВ)', 2),
    ...pFormula(
      `НДВ_i = ((ПДК_мрi − C_фi) · H^2 · (L_д · Δt)^(1/3)) / (A · F_i · m · n · η_р)`,
      '(4.6)',
      `Сводные результаты расчёта концентраций в устье трубы, показателей разбавления и сравнения фактических выбросов с нормативами НДВ приведены в таблице 4.1.`
    ),
    pTableCaption('Таблица 4.1 — Анализ выбросов и расчёт нормативов допустимых выбросов (НДВ)'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Вещество / Группа', { header: true, widthPct: 20 }),
            makeCell('C, мг/м³', { header: true, widthPct: 11 }),
            makeCell('Lп, м³/с', { header: true, widthPct: 12 }),
            makeCell('R', { header: true, widthPct: 10 }),
            makeCell('Π, м³/с', { header: true, widthPct: 12 }),
            makeCell('НДВ, г/с', { header: true, widthPct: 11 }),
            makeCell("НДВ', т/г", { header: true, widthPct: 11 }),
            makeCell('Статус', { header: true, widthPct: 13 }),
          ],
        }),
        ...section3.pollutants.map(
          (p) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell(p.formula, { align: AlignmentType.LEFT, sizePt: 9.5 }),
                makeCell(fmtNum(p.C_mgm3, 1), { sizePt: 9.5 }),
                makeCell(fmtNum(p.L_pi, 0), { sizePt: 9.5 }),
                makeCell(fmtNum(p.R_i, 2), { sizePt: 9.5 }),
                makeCell(fmtNum(p.Pi_i, 0), { sizePt: 9.5 }),
                makeCell(fmtNum(p.ndv_gs, 3), { sizePt: 9.5 }),
                makeCell(fmtNum(p.ndv_tpy, 2), { sizePt: 9.5 }),
                makeCell(p.isNdvCompliant ? 'Собл.' : 'Превыш.', { bold: true, sizePt: 9.5 }),
              ],
            })
        ),
        new TableRow({
          children: [
            makeCell('Гр. №7 (NO₂+SO₂)', { align: AlignmentType.LEFT, bold: true, sizePt: 9.5 }),
            makeCell(fmtNum(section4.group7.C_p_mgm3, 1), { sizePt: 9.5 }),
            makeCell(fmtNum(section4.group7.L_p, 0), { sizePt: 9.5 }),
            makeCell(fmtNum(section4.group7.R_p, 2), { sizePt: 9.5 }),
            makeCell(fmtNum(section4.group7.Pi_p, 0), { sizePt: 9.5 }),
            makeCell(fmtNum(section4.group7.ndv_gs, 3), { sizePt: 9.5 }),
            makeCell(fmtNum(section4.group7.ndv_tpy, 2), { sizePt: 9.5 }),
            makeCell(section4.group7.isNdvCompliant ? 'Собл.' : 'Превыш.', { bold: true, sizePt: 9.5 }),
          ],
        }),
      ],
    }),

    // ==================== РАЗДЕЛ 5 ====================
    pHeading('5 АНАЛИЗ ВЛИЯНИЯ ПРОЕКТИРУЕМОГО ОБЪЕКТА НА СОСТОЯНИЕ ОКРУЖАЮЩЕЙ СРЕДЫ', 1),
    pHeading('5.1 Определение категории опасности предприятия (КОП)', 2),
    ...pFormula(
      `КОП = ∑ (M'_i / ПДК_ссi)^αi = ${kopTerms || '0'} = ${fmtNum(section5.KOP, 1)}`,
      '(5.1)',
      `По величине КОП = ${fmtNum(section5.KOP, 1)} предприятию присваивается ${section5.hazardCategory} категория опасности, базовая санитарно-защитная зона l₀ = ${section5.l0} м.`
    ),

    pHeading('5.2 Выбор и расчет санитарно-защитной зоны (СЗЗ)', 2),
    pText(
      `Поскольку роза ветров показывает направление, откуда дует ветер, перенос факела и граница СЗЗ по каждому румбу рассчитываются по повторяемости противоположного румба. Например, для румба СЗЗ ${bestSzzRhomb.label} учитывается ветер со стороны ${bestSzzRhomb.windSourceLabel} (P = ${fmtNum(bestSzzRhomb.P_percent, 1)}%), при этом l_р = ${section5.l0} · ${fmtNum(bestSzzRhomb.P_percent, 1)} / 12,5 = ${fmtNum(bestSzzRhomb.l_p, 1)} м.`
    ),
    pTableCaption('Таблица 5.1 — Расчёт размеров санитарно-защитной зоны (СЗЗ) по 8 румбам (противоположное направление переноса)'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Граница СЗЗ', { header: true }),
            makeCell('Ветер ОТКУДА', { header: true }),
            makeCell('P, %', { header: true }),
            makeCell('P₀, %', { header: true }),
            makeCell('l₀, м', { header: true }),
            makeCell('lр, м', { header: true }),
            makeCell('lприн, м', { header: true }),
          ],
        }),
        ...section5.szzRose.map(
          (row) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell(row.label, { bold: true }),
                makeCell(row.windSourceLabel),
                makeCell(fmtNum(row.P_percent, 1)),
                makeCell(fmtNum(row.P0_percent, 1)),
                makeCell(fmtTrim(row.l0, 0)),
                makeCell(fmtNum(row.l_p, 1)),
                makeCell(fmtNum(row.l_adopted, 1), { bold: true }),
              ],
            })
        ),
      ],
    }),
    ...roseSzzDrawing,

    pHeading('5.3 Расчет приземных концентраций загрязняющих веществ по методике ОНД-86', 2),
    ...pFormula(
      `u_м = ${fmtNum(section5.u_m, 3)} м/с;   d = ${fmtNum(section5.d_coef, 3)};   X_м = ((5 − F) / 4) · d · H = ${fmtNum(section5.X_m, 1)} м`,
      '(5.2)'
    ),
    ...pFormula(
      `C_м = (A · M · F · m · n · η_р) / (H^2 · (L_д · Δt)^(1/3)) = ${fmtNum(section5.C_m, 4)} мг/м³`,
      '(5.3)',
      `С учётом фоновой концентрации Cм + Cф = ${fmtNum(section5.C_m_withBg, 4)} мг/м³ (ПДКмр = ${fmtNum(section4.dominant.pdkMr, 3)} мг/м³).`
    ),
    ...pFormula(
      `C_x = S_1 · C_м = ${fmtNum(section5.S1, 3)} · ${fmtNum(section5.C_m, 4)} = ${fmtNum(section5.C_x, 4)} мг/м³`,
      '(5.4)',
      `При X = ${fmtTrim(inputs.controlPointX, 0)} м: X / X_м = ${fmtNum(section5.xRatio, 3)}, S₁ = ${fmtNum(section5.S1, 3)}.`
    ),
    ...pFormula(
      `C_действ = S_2 · C_x + C_ф = ${fmtNum(section5.S2, 3)} · ${fmtNum(section5.C_x, 4)} + ${fmtNum(section4.dominant.cBackground, 4)} = ${fmtNum(section5.C_actual, 4)} мг/м³`,
      '(5.5)',
      `Контрольная точка (${fmtTrim(inputs.controlPointX, 0)}; ${fmtTrim(inputs.controlPointY, 0)}) м: t_y = ${fmtNum(section5.t_y, 3)}, S₂ = ${fmtNum(section5.S2, 3)}, концентрация составляет ${fmtNum(section5.pdkRatioPercent, 1)}% от ПДКмр (${section5.isPointCompliant ? 'условие выполнено' : 'превышение ПДК'}).`
    ),
    ...axialDrawing,
    ...transDrawing,

    // ==================== РАЗДЕЛ 6 ====================
    pHeading('6 РАСЧЕТ ЭКОНОМИЧЕСКОГО УЩЕРБА ОТ ЗАГРЯЗНЕНИЯ АТМОСФЕРНОГО ВОЗДУХА ВЫБРОСАМИ ПРОЕКТИРУЕМОГО ОБЪЕКТА', 1),
    pHeading('6.1 Расчет экономического ущерба до и после внедрения природоохранных мероприятий', 2),
    ...pFormula(
      `φ = 1 + Δt / 75 = 1 + ${fmtNum(section4.deltaT, 1)} / 75 = ${fmtNum(section6.phi, 3)};   f_ущ = 100 / (100 + φ · H) = ${fmtNum(section6.fDamage, 3)}`,
      '(6.1)',
      `Приняты параметры: γ = ${fmtNum(section6.gamma, 2)} у.е./усл.т, δ = ${fmtNum(section6.delta, 2)} (${section6.zoneName}), fтв = ${fmtNum(section6.fSolid, 2)}, fгаз = ${fmtNum(section6.fGas, 2)}.`
    ),
    pHeading('6.2 Расчет экологического налога, штрафов и предотвращенного ущерба', 2),
    ...pFormula(
      `У_пред = ∑ У_в.полн − ∑ У_ф.полн = ${fmtNum(section6.sumTotalDamage_noCleanup, 1)} − ${fmtNum(section6.sumTotalDamage_actual, 1)} = ${fmtNum(section6.preventedDamage, 1)} у.е./год`,
      '(6.2)',
      `Суммарный экологический налог У_н = ${fmtNum(section6.sumTaxes_actual, 1)} у.е./год, штраф при превышении НДВ (k_ш = ${fmtTrim(section6.penaltyMultiplier, 0)}) У_ш = ${fmtNum(section6.sumFines_actual, 1)} у.е./год.`
    ),
    pTableCaption('Таблица 6.1 — Эколого-экономический ущерб, налог и штраф по веществам (у.е./год)'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Вещество', { header: true, widthPct: 16 }),
            makeCell('Ai', { header: true, widthPct: 9 }),
            makeCell("M'факт, т/г", { header: true, widthPct: 12 }),
            makeCell('Ув, у.е./г', { header: true, widthPct: 13 }),
            makeCell('Уф, у.е./г', { header: true, widthPct: 13 }),
            makeCell('Налог Ун', { header: true, widthPct: 12 }),
            makeCell('Штраф Уш', { header: true, widthPct: 12 }),
            makeCell('Полн. Уф.полн', { header: true, widthPct: 13 }),
          ],
        }),
        ...section6.rows.map(
          (r) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell(r.formula, { align: AlignmentType.LEFT, sizePt: 9.5 }),
                makeCell(fmtNum(r.Ai, 1), { sizePt: 9.5 }),
                makeCell(fmtNum(r.M_tpy_actual, 2), { sizePt: 9.5 }),
                makeCell(fmtNum(r.damage_noCleanup, 1), { sizePt: 9.5 }),
                makeCell(fmtNum(r.damage_actual, 1), { sizePt: 9.5 }),
                makeCell(fmtNum(r.tax_actual, 1), { sizePt: 9.5 }),
                makeCell(fmtNum(r.fine_actual, 1), { sizePt: 9.5 }),
                makeCell(fmtNum(r.totalDamage_actual, 1), { bold: true, sizePt: 9.5 }),
              ],
            })
        ),
        new TableRow({
          children: [
            makeCell('Итого по котельной', { bold: true, align: AlignmentType.LEFT, colSpan: 3 }),
            makeCell(fmtNum(section6.sumDamage_noCleanup, 1), { bold: true }),
            makeCell(fmtNum(section6.sumDamage_actual, 1), { bold: true }),
            makeCell(fmtNum(section6.sumTaxes_actual, 1), { bold: true }),
            makeCell(fmtNum(section6.sumFines_actual, 1), { bold: true }),
            makeCell(fmtNum(section6.sumTotalDamage_actual, 1), { bold: true }),
          ],
        }),
      ],
    }),

    // ==================== РАЗДЕЛ 7 ====================
    pHeading('7 РАСЧЕТ ЭКОНОМИЧЕСКОГО ЭФФЕКТА ОТ ПРИРОДООХРАННЫХ МЕРОПРИЯТИЙ', 1),
    ...pFormula(
      `N_у = (L_д · ΔP · k) / 1000 = (${fmtNum(section4.L_d, 3)} · ${fmtTrim(collector.deltaP, 0)} · ${fmtNum(section7.kFanReserve, 2)}) / 1000 = ${fmtNum(section7.N_u_kW, 2)} кВт;   N_г = N_у · τ = ${fmtNum(section7.N_g_kWh, 0)} кВт·ч/год`,
      '(7.1)'
    ),
    ...pFormula(
      `З_э = N_г · С_э = ${fmtNum(section7.Z_e, 1)} у.е./год;   З_а = ${fmtNum(section7.Z_a, 1)};   З_р = ${fmtNum(section7.Z_r, 1)};   З_тек = ${fmtNum(section7.Z_tek, 1)} у.е./год`,
      '(7.2)'
    ),
    ...pFormula(
      `Э_о = У_пред − З_тек = ${fmtNum(section7.E_o, 1)} у.е./год;   Э_х = Э_о − k_н · З_кап = ${fmtNum(section7.E_h, 1)} у.е./год`,
      '(7.3)',
      section7.paybackYears !== null
        ? `Срок окупаемости капитальных вложений составляет T_ок = З_кап / Э_о = ${fmtNum(section7.paybackYears, 2)} лет.`
        : undefined
    ),
    pTableCaption('Таблица 7.1 — Технико-экономические показатели принятого газоочистного оборудования'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Наименование показателя', { header: true, widthPct: 48 }),
            makeCell('Обозначение', { header: true, widthPct: 14 }),
            makeCell('Значение', { header: true, widthPct: 22 }),
            makeCell('Ед. изм.', { header: true, widthPct: 16 }),
          ],
        }),
        ...[
          ['Принятый газоочистной аппарат', '—', collector.name, '—'],
          ['КПД улавливания твёрдых частиц', 'ηз', fmtNum(collector.etaAsh * 100, 1), '%'],
          ['Гидравлическое сопротивление', 'ΔP', fmtTrim(collector.deltaP, 0), 'Па'],
          ['Капитальные вложения на газоочистку', 'Зкап', fmtTrim(section7.Z_cap, 0), 'у.е.'],
          ['Установленная мощность вентилятора', 'Nу', fmtNum(section7.N_u_kW, 2), 'кВт'],
          ['Годовой расход электроэнергии', 'Nг', fmtNum(section7.N_g_kWh, 0), 'кВт·ч/год'],
          ['Годовые затраты на электроэнергию', 'Зэ', fmtNum(section7.Z_e, 1), 'у.е./год'],
          ['Амортизационные отчисления', 'За', fmtNum(section7.Z_a, 1), 'у.е./год'],
          ['Затраты на текущий ремонт', 'Зр', fmtNum(section7.Z_r, 1), 'у.е./год'],
          ['Суммарные эксплуатационные затраты', 'Зтек', fmtNum(section7.Z_tek, 1), 'у.е./год'],
          ['Предотвращённый экономический ущерб', 'Упред', fmtNum(section6.preventedDamage, 1), 'у.е./год'],
          ['Общий экономический эффект', 'Эо', fmtNum(section7.E_o, 1), 'у.е./год'],
          ['Хозрасчётный экономический эффект', 'Эх', fmtNum(section7.E_h, 1), 'у.е./год'],
          [
            'Срок окупаемости капитальных вложений',
            'Ток',
            section7.paybackYears !== null ? fmtNum(section7.paybackYears, 2) : 'не окупается',
            section7.paybackYears !== null ? 'лет' : '—',
          ],
        ].map(
          ([name, sym, val, unit]) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell(name, { align: AlignmentType.LEFT, sizePt: 9.5, bold: sym === 'Эх' }),
                makeCell(sym, { sizePt: 9.5 }),
                makeCell(val, { bold: true, sizePt: 9.5 }),
                makeCell(unit, { sizePt: 9.5 }),
              ],
            })
        ),
      ],
    }),
    ...econDrawing,

    // ==================== ЗАКЛЮЧЕНИЕ И ИСТОЧНИКИ ====================
    pHeading('ЗАКЛЮЧЕНИЕ', 1),
    pText(
      `1. Для котельной в г. ${city.name} на топливе «${fuel.name}» при установке золоуловителя «${collector.name}» (η_з = ${fmtNum(collector.etaAsh * 100, 1)}%) валовый выброс ЗВ снижен с ${fmtNum(section3.totalM_noCleanup_tpy, 2)} т/год до ${fmtNum(section3.totalM_tpy, 2)} т/год.`
    ),
    pText(
      `2. Объёмный расход дымовых газов составил L_д = ${fmtNum(section4.L_d, 3)} м³/с, диаметр устья трубы D = ${fmtNum(section4.D_stack, 3)} м. Ведущий фактор загрязнения атмосферы — ${section4.dominant.name} (${section4.dominant.formula}).`
    ),
    pText(
      `3. Категория опасности предприятия КОП = ${fmtNum(section5.KOP, 1)} (${section5.hazardCategory} категория), максимальная СЗЗ по противоположному откладыванию розы ветров — ${fmtNum(section5.szzMax, 1)} м (румб ${bestSzzRhomb.label}, от ветра ${bestSzzRhomb.windSourceLabel} ${fmtNum(bestSzzRhomb.P_percent, 1)}%). По методике ОНД-86 C_м + C_ф = ${fmtNum(section5.C_m_withBg, 4)} мг/м³, концентрация в контрольной точке C_действ = ${fmtNum(section5.C_actual, 4)} мг/м³ (${fmtNum(section5.pdkRatioPercent, 1)}% от ПДК_мр).`
    ),
    pText(
      `4. Предотвращённый эколого-экономический ущерб равен У_пред = ${fmtNum(section6.preventedDamage, 1)} у.е./год (f_ущ = ${fmtNum(section6.fDamage, 3)}), хозрасчётный экономический эффект составляет Э_х = ${fmtNum(section7.E_h, 1)} у.е./год (${section7.isEconomicallyEffective ? 'вариант экономически эффективен' : 'требуется корректировка оборудования'}).`
    ),
    pHeading('СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ', 1),
    pText(
      '1. Хрусталёв Б. М. Теплоснабжение и вентиляция. Курсовое и дипломное проектирование : учеб. пособие / Б. М. Хрусталёв, Ю. Я. Кувшинов, В. М. Копко. – М. : Изд-во АСВ, 2008. – Глава VI.'
    ),
    pText(
      '2. ОНД-86. Методика расчёта концентраций в атмосферном воздухе вредных веществ, содержащихся в выбросах предприятий. – Л. : Гидрометеоиздат, 1987.'
    ),
    pText('3. СНиП 23-01-99*. Строительная климатология. – М. : Госстрой России, 2003.'),
    pText('4. ГОСТ 2.105-95. Единая система конструкторской документации. Общие требования к текстовым документам.'),
  ];

  return new Document({
    creator: 'БНТУ Инженерная экология',
    title: `Пояснительная записка БНТУ — ${city.name} (${cipher.rawCipher})`,
    description: 'Эколого-экономическое обоснование проектируемого промышленного объекта (Хрусталёв Глава VI, ОНД-86)',
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 709,
              bottom: 709,
              left: 1417,
              right: 567,
            },
            borders: {
              pageBorders: {
                display: PageBorderDisplay.ALL_PAGES,
                offsetFrom: PageBorderOffsetFrom.TEXT,
                zOrder: PageBorderZOrder.FRONT,
              },
              pageBorderTop: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 12 },
              pageBorderBottom: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 12 },
              pageBorderLeft: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 12 },
              pageBorderRight: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 12 },
            },
          },
        },
        children,
      },
    ],
  });
}

export async function buildCourseworkDocxBuffer(
  calc: FullCourseworkCalculation
): Promise<Uint8Array> {
  const doc = await buildCourseworkWordDocument(calc);
  const u8 = await Packer.toBuffer(doc);
  return new Uint8Array(u8);
}

export async function exportCourseworkToWord(calc: FullCourseworkCalculation): Promise<void> {
  const doc = await buildCourseworkWordDocument(calc);
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeCity = calc.city.name.replace(/[^\wа-яА-ЯёЁ-]+/g, '_');
  link.href = url;
  link.download = `ПЗ_Экология_БНТУ_${safeCity}_${calc.cipher.wallCode}_${calc.cipher.roofCode}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
