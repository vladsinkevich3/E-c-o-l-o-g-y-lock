/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Академическая расчетно-пояснительная записка по ГОСТ 2.105-95 / ЕСКД
 * Дисциплина «Инженерная экология» — Эколого-экономическое обоснование проектируемого промышленного объекта (БНТУ, ФЭС)
 */

import React from 'react';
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
} from './EcologyDiagrams';
import { Printer, Download, FileText, FileSpreadsheet, Lock, CheckCircle2, AlertTriangle } from 'lucide-react';

interface ReportPreviewProps {
  calc: FullCourseworkCalculation;
  onPrint: () => void;
  onExportPdf: () => void;
  onExportWord?: () => void;
  onExportExcel?: () => void;
  isWordLicensed?: boolean;
}

const TOTAL_PAGES = 11;

const ReportFigure: React.FC<{ svg: string; caption: string; testId?: string }> = ({
  svg,
  caption,
  testId,
}) => {
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <figure className="my-3 text-center break-inside-avoid bg-white" data-testid={testId}>
      <img
        src={dataUri}
        alt={caption}
        className="mx-auto max-w-full h-auto border border-gray-300 bg-white"
      />
      <figcaption className="text-xs mt-1.5 font-serif text-black">{caption}</figcaption>
    </figure>
  );
};

/** Основная надпись по ГОСТ 2.104-68 (Форма 1) для листа «ОГЛАВЛЕНИЕ» */
const BigEskdStamp: React.FC<{
  docCode: string;
  studentName: string;
  reviewerName: string;
  groupName: string;
  pageNum: number;
  totalPages: number;
}> = ({ docCode, studentName, reviewerName, groupName, pageNum, totalPages }) => (
  <div className="mt-8 pt-2">
    <table className="w-full border-collapse border border-black text-[9.5px] font-sans leading-tight">
      <tbody>
        <tr>
          <td className="border border-black px-1 py-0.5 w-8 text-center">Изм.</td>
          <td className="border border-black px-1 py-0.5 w-8 text-center">Лист</td>
          <td className="border border-black px-1 py-0.5 w-20 text-center">№ докум.</td>
          <td className="border border-black px-1 py-0.5 w-14 text-center">Подпись</td>
          <td className="border border-black px-1 py-0.5 w-12 text-center">Дата</td>
          <td className="border border-black px-2 py-1 text-center font-bold text-[10.5px]" colSpan={4} rowSpan={2}>
            {docCode}
          </td>
        </tr>
        <tr>
          <td className="border border-black px-1 py-0.5 h-4"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
        </tr>
        <tr>
          <td className="border border-black px-1.5 py-0.5" colSpan={2}>Разраб.</td>
          <td className="border border-black px-1.5 py-0.5 font-medium">{studentName || 'Синькевич В.А.'}</td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-2 py-1 text-center font-semibold" rowSpan={4}>
            Эколого-экономическое обоснование проектируемого промышленного объекта
            <div className="font-normal text-[9px] mt-0.5">Пояснительная записка</div>
          </td>
          <td className="border border-black px-1 py-0.5 text-center w-10">Лит.</td>
          <td className="border border-black px-1 py-0.5 text-center w-10">Лист</td>
          <td className="border border-black px-1 py-0.5 text-center w-12">Листов</td>
        </tr>
        <tr>
          <td className="border border-black px-1.5 py-0.5" colSpan={2}>Пров.</td>
          <td className="border border-black px-1.5 py-0.5 font-medium">{reviewerName || 'Золотарева И.М.'}</td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5 text-center font-bold">У</td>
          <td className="border border-black px-1 py-0.5 text-center font-bold">{pageNum}</td>
          <td className="border border-black px-1 py-0.5 text-center font-bold">{totalPages}</td>
        </tr>
        <tr>
          <td className="border border-black px-1.5 py-0.5" colSpan={2}>Н. контр.</td>
          <td className="border border-black px-1.5 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1.5 py-1 text-center font-semibold" colSpan={3} rowSpan={2}>
            БНТУ ФЭС каф. ТГВ
            <div className="font-normal text-[9px]">гр. {groupName || '11004224'}</div>
          </td>
        </tr>
        <tr>
          <td className="border border-black px-1.5 py-0.5" colSpan={2}>Утв.</td>
          <td className="border border-black px-1.5 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
        </tr>
      </tbody>
    </table>
  </div>
);

/** Последующая основная надпись по ГОСТ 2.104-68 (Форма 2а) для текстовых листов */
const EskdFooterStamp: React.FC<{ pageNum: number; docCode: string }> = ({ pageNum, docCode }) => (
  <div className="mt-8 pt-2">
    <table className="w-full border-collapse border border-black text-[10px] font-sans">
      <tbody>
        <tr>
          <td className="border border-black px-1.5 py-0.5 w-10 text-center">Изм.</td>
          <td className="border border-black px-1.5 py-0.5 w-10 text-center">Лист</td>
          <td className="border border-black px-1.5 py-0.5 w-24 text-center">№ докум.</td>
          <td className="border border-black px-1.5 py-0.5 w-16 text-center">Подпись</td>
          <td className="border border-black px-1.5 py-0.5 w-16 text-center">Дата</td>
          <td className="border border-black px-2 py-0.5 text-center font-semibold" rowSpan={2}>
            {docCode}
          </td>
          <td className="border border-black px-2 py-0.5 w-14 text-center">Лист</td>
        </tr>
        <tr>
          <td className="border border-black px-1.5 py-0.5 h-4"></td>
          <td className="border border-black px-1.5 py-0.5"></td>
          <td className="border border-black px-1.5 py-0.5"></td>
          <td className="border border-black px-1.5 py-0.5"></td>
          <td className="border border-black px-1.5 py-0.5"></td>
          <td className="border border-black px-2 py-0.5 text-center font-bold">{pageNum}</td>
        </tr>
      </tbody>
    </table>
  </div>
);

const GostSheet: React.FC<{
  children: React.ReactNode;
  pageNum?: number;
  docCode?: string;
  bigStamp?: {
    studentName: string;
    reviewerName: string;
    groupName: string;
    totalPages: number;
  };
  testId?: string;
}> = ({ children, pageNum, docCode, bigStamp, testId }) => (
  <section
    className="bg-white p-3 pl-8 sm:p-4 sm:pl-12 rounded-xl shadow-2xl border border-gray-300"
    data-testid={testId}
  >
    <div className="border-2 border-black p-5 sm:p-7 space-y-3.5" data-testid="gost-sheet-frame">
      {children}
      {pageNum !== undefined && docCode && bigStamp ? (
        <BigEskdStamp
          docCode={docCode}
          studentName={bigStamp.studentName}
          reviewerName={bigStamp.reviewerName}
          groupName={bigStamp.groupName}
          pageNum={pageNum}
          totalPages={bigStamp.totalPages}
        />
      ) : (
        pageNum !== undefined && docCode && <EskdFooterStamp pageNum={pageNum} docCode={docCode} />
      )}
    </div>
  </section>
);

const FormulaBlock: React.FC<{
  num: string;
  legend?: React.ReactNode;
  children: React.ReactNode;
}> = ({ num, legend, children }) => (
  <div className="space-y-1">
    <div className="grid grid-cols-[2.5rem_1fr_3.5rem] items-center gap-2 py-1 px-1 font-serif text-[12px] text-black">
      <span />
      <div className="overflow-x-auto text-center leading-relaxed">{children}</div>
      <span className="text-right font-serif text-xs shrink-0">({num})</span>
    </div>
    {legend && <p className="text-[11.5px] text-justify leading-snug">{legend}</p>}
  </div>
);

function fmtNum(val: number, decimals = 2): string {
  return val.toFixed(decimals).replace('.', ',');
}

function fmtTrim(val: number, maxDec = 4): string {
  return Number(val.toFixed(maxDec)).toString().replace('.', ',');
}

export const ReportPreview: React.FC<ReportPreviewProps> = ({
  calc,
  onPrint,
  onExportPdf,
  onExportWord,
  onExportExcel,
  isWordLicensed = false,
}) => {
  const { cipher, city, windRose, fuel, furnace, collector, inputs, section3, section4, section5, section6, section7 } =
    calc;

  const docCode = `БНТУ.ФЭС.${cipher.groupName || '11004224'}.ИЭ.ПЗ`;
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

  const windOnlySvg = generateWindRoseOnlySvg(calc, 'light');
  const boilerSvg = generateBoilerProcessSvg(calc, 'light');
  const kNo2Svg = generateKNo2ChartSvg(calc, 'light');
  const windRoseSzzSvg = generateWindRoseSzzSvg(calc, 'light');
  const axialSvg = generateDispersionProfileSvg(calc, 'light');
  const transPlanSvg = generateTransversePlanSvg(calc, 'light');
  const econSvg = generateEconomicsChartSvg(calc, 'light');

  const bestSzzRhomb = [...section5.szzRose].sort((a, b) => b.l_adopted - a.l_adopted)[0];
  const kopTerms = section3.pollutants
    .filter((p) => p.kopTerm > 0)
    .map((p) => `(${fmtNum(p.M_tpy, 2)} / ${fmtTrim(p.pdkSs, 3)})^${fmtTrim(POLLUTANTS_STANDARDS[p.id].alphaKop, 2)}`)
    .join(' + ');

  return (
    <div className="space-y-6">
      {/* Панель управления отчётом */}
      <div className="no-print bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <span>Пояснительная записка (ГОСТ 2.105-95 / ЕСКД)</span>
            {calc.summary.totalCompliance ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-950/80 border border-emerald-700/60 text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                ПДК и НДВ соблюдены
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-950/80 border border-amber-700/60 text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                Есть замечания ({calc.normativeWarnings.length})
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            г. {city.name} · {fuel.name} · {collector.shortName} · Эх = {fmtNum(section7.E_h, 1)} у.е./год
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPrint}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Печать</span>
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            className="px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF (ГОСТ)</span>
          </button>

          {onExportWord && (
            <button
              type="button"
              onClick={onExportWord}
              className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {!isWordLicensed && <Lock className="w-3.5 h-3.5 text-amber-300" />}
              <FileText className="w-3.5 h-3.5" />
              <span>Word (.docx)</span>
            </button>
          )}

          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {!isWordLicensed && <Lock className="w-3.5 h-3.5 text-amber-300" />}
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>
          )}
        </div>
      </div>

      {/* Листы пояснительной записки */}
      <div
        id="academic-report-document"
        className="space-y-8 max-w-4xl mx-auto text-black font-serif leading-relaxed"
      >
        {/* ЛИСТ 1: ТИТУЛЬНЫЙ ЛИСТ */}
        <GostSheet testId="gost-sheet-title">
          <div className="min-h-[820px] flex flex-col justify-between text-center py-4">
            <div className="space-y-1.5 text-xs uppercase tracking-wide">
              <p className="font-bold">Министерство образования Республики Беларусь</p>
              <p className="font-bold">Белорусский национальный технический университет</p>
              <p>Факультет энергетического строительства</p>
              <p>Кафедра «Теплогазоснабжение и вентиляция»</p>
            </div>

            <div className="space-y-4 my-10">
              <p className="text-sm uppercase tracking-widest font-semibold">Пояснительная записка</p>
              <p className="text-base font-bold uppercase">к курсовой работе по дисциплине «Инженерная экология»</p>
              <p className="text-lg font-bold">
                на тему: «Эколого-экономическое обоснование проектируемого промышленного объекта»
              </p>
              <div className="inline-block border border-black px-5 py-2.5 text-xs text-left space-y-1 mt-2">
                <p>
                  <strong>Шифр задания:</strong> {cipher.rawCipher}
                </p>
                <p>
                  <strong>Район строительства:</strong> г. {city.name} ({city.region})
                </p>
                <p>
                  <strong>Вид топлива:</strong> {fuel.name}
                </p>
                <p>
                  <strong>Топочное устройство:</strong> {furnace.name}
                </p>
                <p>
                  <strong>Газоочистное оборудование:</strong> {collector.name}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 text-xs text-left max-w-2xl mx-auto w-full pt-8">
              <div className="space-y-1.5">
                <p className="font-bold">Выполнил:</p>
                <p>Студент гр. {cipher.groupName || '11004224'}</p>
                <p className="border-b border-black pb-0.5 pt-1">
                  {cipher.studentName || '______________________'}
                </p>
                <p className="text-[10px] text-center text-gray-600">(подпись, дата)</p>
              </div>
              <div className="space-y-1.5">
                <p className="font-bold">Проверил:</p>
                <p>Преподаватель кафедры ТГВ</p>
                <p className="border-b border-black pb-0.5 pt-1">
                  {cipher.reviewerName || '______________________'}
                </p>
                <p className="text-[10px] text-center text-gray-600">(подпись, дата)</p>
              </div>
            </div>

            <div className="text-xs font-semibold pt-8">Минск {cipher.academicYear || '2026'}</div>
          </div>
        </GostSheet>

        {/* ЛИСТ 2: ОГЛАВЛЕНИЕ (СО ШТАМПОМ ФОРМЫ 1) */}
        <GostSheet
          pageNum={2}
          docCode={docCode}
          bigStamp={{
            studentName: cipher.studentName || 'Синькевич В.А.',
            reviewerName: cipher.reviewerName || 'Золотарева И.М.',
            groupName: cipher.groupName || '11004224',
            totalPages: TOTAL_PAGES,
          }}
          testId="gost-sheet-toc"
        >
          <h2 className="text-center font-bold text-sm uppercase tracking-wide">ОГЛАВЛЕНИЕ</h2>
          <div className="text-[11.5px] space-y-1.5 pb-4">
            {[
              ['ВВЕДЕНИЕ', '3', false],
              ['1 ИСХОДНЫЕ ДАННЫЕ ОБЪЕКТА ПРОЕКТИРОВАНИЯ', '3', false],
              ['2 ОПИСАНИЕ ТЕХНОЛОГИЧЕСКОГО ПРОЦЕССА ОБЪЕКТА ПРОЕКТИРОВАНИЯ', '4', false],
              ['3 РАСЧЕТ КОЛИЧЕСТВА ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ ПРИ СЖИГАНИИ ТОПЛИВА', '5', false],
              ['3.1 Расчет выбросов твердых частиц', '5', true],
              ['3.2 Расчет выбросов диоксида серы', '5', true],
              ['3.3 Расчет выбросов оксида углерода', '5', true],
              ['3.4 Расчет выбросов диоксида азота', '5', true],
              ...(v2o5Row ? [['3.5 Расчет выбросов пятиокиси ванадия', '5', true] as [string, string, boolean]] : []),
              ['4 АНАЛИЗ ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ', '6', false],
              ['4.1 Расчет расхода дымовых газов и параметров источника выбросов', '6', true],
              ['4.2 Определение концентраций в устье трубы и выбор ведущего фактора', '6', true],
              ['4.3 Расчет нормативов допустимых выбросов (НДВ)', '6', true],
              ['5 АНАЛИЗ ВЛИЯНИЯ ПРОЕКТИРУЕМОГО ОБЪЕКТА НА СОСТОЯНИЕ ОКРУЖАЮЩЕЙ СРЕДЫ', '7', false],
              ['5.1 Определение категории опасности предприятия (КОП)', '7', true],
              ['5.2 Выбор и расчет санитарно-защитной зоны (СЗЗ)', '7', true],
              ['5.3 Расчет приземных концентраций загрязняющих веществ по методике ОНД-86', '8', true],
              ['6 РАСЧЕТ ЭКОНОМИЧЕСКОГО УЩЕРБА ОТ ЗАГРЯЗНЕНИЯ АТМОСФЕРНОГО ВОЗДУХА ВЫБРОСАМИ ПРОЕКТИРУЕМОГО ОБЪЕКТА', '9', false],
              ['6.1 Расчет экономического ущерба до и после внедрения природоохранных мероприятий', '9', true],
              ['6.2 Расчет экологического налога, штрафов и предотвращенного ущерба', '9', true],
              ['7 РАСЧЕТ ЭКОНОМИЧЕСКОГО ЭФФЕКТА ОТ ПРИРОДООХРАННЫХ МЕРОПРИЯТИЙ', '10', false],
              ['ЗАКЛЮЧЕНИЕ', '11', false],
              ['СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ', '11', false],
            ].map(([title, pg, isSub]) => (
              <div
                key={String(title)}
                className={`flex items-baseline justify-between gap-2 ${isSub ? 'pl-5 text-[11px]' : 'font-semibold'}`}
              >
                <span>{title}</span>
                <span className="flex-1 border-b border-dotted border-gray-500 mx-1 min-w-[20px]" />
                <span className="font-semibold shrink-0">{pg}</span>
              </div>
            ))}
          </div>
        </GostSheet>

        {/* ЛИСТ 3: ВВЕДЕНИЕ И РАЗДЕЛ 1 */}
        <GostSheet pageNum={3} docCode={docCode} testId="gost-sheet-sec1">
          <h2 className="text-center font-bold text-sm uppercase">ВВЕДЕНИЕ</h2>
          <p className="text-xs text-justify indent-7">
            Охрана атмосферного воздуха от загрязнения промышленными выбросами теплоэнергетических объектов
            является одной из ключевых задач инженерной экологии. Работающие на органическом топливе котельные
            установки выбрасывают в атмосферу твёрдые частицы (летучую золу и сажу), диоксид серы (SO₂),
            оксид углерода (CO), оксиды азота (в пересчёте на NO₂){v2o5Row ? ' и пятиокись ванадия (V₂O₅)' : ''}.
            Целью курсовой работы является выполнение комплексного эколого-экономического обоснования работы
            проектируемой котельной установки с расчётом валовых и массовых выбросов, нормативов допустимых
            выбросов (НДВ), санитарно-защитной зоны (СЗЗ), рассеивания по методике ОНД-86, предотвращённого
            эколого-экономического ущерба и хозрасчётного экономического эффекта от внедрения газоочистного
            оборудования.
          </p>
          <p className="text-xs text-justify indent-7">
            Расчёты выполнены согласно методике учебного пособия Б. М. Хрусталёва «Теплоснабжение и
            вентиляция. Курсовое и дипломное проектирование» (Глава VI), требованиям методики ОНД-86,
            СНиП 23-01-99* «Строительная климатология» и действующим гигиеническим нормативам ПДК загрязняющих
            веществ в атмосферном воздухе населённых мест.
          </p>

          <h2 className="font-bold text-sm uppercase pt-2">1 ИСХОДНЫЕ ДАННЫЕ ОБЪЕКТА ПРОЕКТИРОВАНИЯ</h2>
          <p className="text-xs text-justify indent-7">
            Проектируемый объект — котельная установка, размещённая в г. {city.name} ({city.region}).
            Климатические характеристики района строительства по СНиП 23-01-99* и ОНД-86: коэффициент
            температурной стратификации атмосферы A = {fmtTrim(city.A, 0)}, расчётная температура наружного
            воздуха самого жаркого месяца tв = {fmtNum(city.t_v, 1)} °C, среднегодовая скорость ветра uср ={' '}
            {fmtNum(city.u_avg, 2)} м/с, коэффициент рельефа местности ηр = {fmtNum(city.eta_p, 2)}. В качестве
            топлива используется «{fuel.name}», топка — {furnace.name.toLowerCase()}, газоочистной аппарат —{' '}
            {collector.name.toLowerCase()}.
          </p>

          <p className="text-xs font-semibold">Таблица 1.1 — Исходные данные по объекту, топливу и оборудованию</p>
          <table className="w-full border-collapse border border-black text-[10.5px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-2 py-1 text-left">Показатель</th>
                <th className="border border-black px-2 py-1 text-center w-24">Обозначение</th>
                <th className="border border-black px-2 py-1 text-center w-28">Значение</th>
                <th className="border border-black px-2 py-1 text-center w-24">Ед. изм.</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Годовой расход топлива', 'Bт', fmtTrim(inputs.fuelAnnual, 2), fuelUnitAnnual],
                ['Годовая продолжительность работы котельной', 'τ', fmtTrim(inputs.operatingHours, 0), 'ч/год'],
                ['Высота дымовой трубы', 'H', fmtTrim(inputs.stackHeight, 1), 'м'],
                ['Скорость выхода дымовых газов из устья трубы', 'w₀', fmtTrim(inputs.gasVelocity, 2), 'м/с'],
                ['Температура дымовых газов на выходе', 'tд', fmtTrim(inputs.flueGasTemp, 1), '°C'],
                ['Координаты контрольной точки / Доля фона', 'X; Y / kф', `${fmtTrim(inputs.controlPointX, 0)}; ${fmtTrim(inputs.controlPointY, 0)} / ${fmtNum(inputs.backgroundFraction, 2)}`, 'м / —'],
                ['Влажность / Зольность / Сернистость топлива', 'Wᵖ / Aᵖ / Sᵖ', `${fmtNum(fuel.Wp, 1)} / ${fmtNum(fuel.Ap, 1)} / ${fmtNum(fuel.Sp, 2)}`, '%'],
                ['Низшая теплота сгорания топлива', 'Qнᵖ', fmtNum(fuel.Qnp, 2), fuelUnitHeat],
                ['Теоретический объём дымовых газов', 'Lг⁰', fmtNum(fuel.Lg0, 2), fuelUnitLg0],
                ['Коэффициент избытка воздуха в топке', 'α', fmtNum(furnace.alpha, 2), '—'],
                ['Доля уносимой золы / потери q₃ / q₄', 'f / q₃ / q₄', `${fmtTrim(furnace.f, 4)} / ${fmtNum(furnace.q3, 2)} / ${fmtNum(furnace.q4, 1)}`, '— / % / %'],
                ['КПД золоуловителя по золе / по SO₂', 'ηз / η"SO₂', `${fmtNum(collector.etaAsh * 100, 1)} / ${fmtNum(collector.etaSO2_collector * 100, 1)}`, '%'],
                ['Гидравлическое сопротивление / Капзатраты', 'ΔP / Зкап', `${fmtTrim(collector.deltaP, 0)} / ${fmtTrim(collector.capitalCost, 0)}`, 'Па / у.е.'],
              ].map(([name, sym, val, unit]) => (
                <tr key={name}>
                  <td className="border border-black px-2 py-0.5">{name}</td>
                  <td className="border border-black px-2 py-0.5 text-center">{sym}</td>
                  <td className="border border-black px-2 py-0.5 text-center font-semibold">{val}</td>
                  <td className="border border-black px-2 py-0.5 text-center">{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="text-xs font-semibold">Таблица 1.2 — Среднегодовая повторяемость направлений ветра для г. {city.name} (P₀ = 12,5%)</p>
          <table className="w-full border-collapse border border-black text-[10.5px] text-center">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1">Румб (откуда дует)</th>
                {WIND_DIRECTION_ORDER.map((d) => (
                  <th key={d} className="border border-black px-1.5 py-1">{WIND_DIRECTION_LABELS[d]}</th>
                ))}
                <th className="border border-black px-1.5 py-1">Сумма</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black px-1.5 py-1 font-semibold">Повторяемость P, %</td>
                {WIND_DIRECTION_ORDER.map((d) => (
                  <td key={d} className="border border-black px-1.5 py-1">{fmtNum(windRose[d], 1)}</td>
                ))}
                <td className="border border-black px-1.5 py-1 font-bold">{fmtNum(calc.windRoseSum, 1)}</td>
              </tr>
            </tbody>
          </table>

          <ReportFigure svg={windOnlySvg} caption={`Рисунок 1.1 — Роза ветров по 8 румбам для г. ${city.name}`} />
        </GostSheet>

        {/* ЛИСТ 4: РАЗДЕЛ 2 — ТЕХНОЛОГИЧЕСКИЙ ПРОЦЕСС */}
        <GostSheet pageNum={4} docCode={docCode} testId="gost-sheet-sec2">
          <h2 className="font-bold text-sm uppercase">2 ОПИСАНИЕ ТЕХНОЛОГИЧЕСКОГО ПРОЦЕССА ОБЪЕКТА ПРОЕКТИРОВАНИЯ</h2>
          <p className="text-xs text-justify indent-7">
            Проектируемая котельная установка предназначена для теплоснабжения производственных и
            жилищно-коммунальных потребителей с годовым числом часов использования установленной мощности
            τ = {fmtTrim(inputs.operatingHours, 0)} ч/год. В качестве основного энергетического ресурса принята
            подача топлива «{fuel.name}» с низшей теплотой сгорания Qнᵖ = {fmtNum(fuel.Qnp, 2)} {fuelUnitHeat}.
            Сжигание топлива организовано в топочном устройстве: {furnace.name.toLowerCase()}, работающем с
            коэффициентом избытка воздуха α = {fmtNum(furnace.alpha, 2)}.
          </p>
          <p className="text-xs text-justify indent-7">
            В процессе горения органической и минеральной части топлива образуются дымовые газы объёмом
            Lд = {fmtNum(section4.L_d, 3)} м³/с при температуре на выходе из газового тракта tд ={' '}
            {fmtTrim(inputs.flueGasTemp, 1)} °C. При химическом и механическом недожоге топлива
            (q₃ = {fmtNum(furnace.q3, 2)}%, q₄ = {fmtNum(furnace.q4, 1)}%) в дымовых газах формируются
            следующие загрязняющие вещества:
            {fuel.isGas
              ? ' оксид углерода CO и диоксид азота NO₂ (твёрдые частицы золы при сжигании природного газа отсутствуют).'
              : ` твёрдые частицы летучей золы (доля уноса f = ${fmtTrim(furnace.f, 4)}), диоксид серы SO₂ (от серы рабочей массы Sᵖ = ${fmtNum(fuel.Sp, 2)}%), оксид углерода CO, термические и топливные оксиды азота NO₂${v2o5Row ? ' и пятиокись ванадия V₂O₅' : ''}.`}
          </p>
          <p className="text-xs text-justify indent-7">
            Для снижения концентрации твёрдых частиц и вредных примесей перед дымовой трубой предусмотрена
            система газоочистки на базе аппарата: {collector.name.toLowerCase()} (степень очистки по твёрдым
            частицам ηз = {fmtNum(collector.etaAsh * 100, 1)}%, попутное улавливание диоксида серы
            η&quot;SO₂ = {fmtNum(collector.etaSO2_collector * 100, 1)}%, гидравлическое сопротивление
            ΔP = {fmtTrim(collector.deltaP, 0)} Па). Очищенные дымовые газы дымососом подаются в дымовую
            трубу высотой H = {fmtTrim(inputs.stackHeight, 1)} м с диаметром устья D ={' '}
            {fmtNum(section4.D_stack, 3)} м и скоростью выхода w₀ = {fmtTrim(inputs.gasVelocity, 2)} м/с, где
            рассеиваются в приземном слое атмосферы.
          </p>

          <ReportFigure svg={boilerSvg} caption="Рисунок 2.1 — Принципиальная технологическая схема котельной и газоочистки" />
        </GostSheet>

        {/* ЛИСТ 5: РАЗДЕЛ 3 — ВЫБРОСЫ ЗВ */}
        <GostSheet pageNum={5} docCode={docCode} testId="gost-sheet-sec3">
          <h2 className="font-bold text-sm uppercase">
            3 РАСЧЕТ КОЛИЧЕСТВА ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ ПРИ СЖИГАНИИ ТОПЛИВА
          </h2>
          <p className="text-xs text-justify indent-7">
            Предварительно по заданному годовому расходу топлива Bт = {fmtTrim(inputs.fuelAnnual, 2)} {fuelUnitAnnual}{' '}
            и годовому числу часов работы котельной τ = {fmtTrim(inputs.operatingHours, 0)} ч/год определяются
            секундный Bс, часовой Bч расходы топлива и расчётная тепловая мощность котлоагрегата Qp:
          </p>
          <FormulaBlock
            num="3.1"
            legend={
              <>
                где Bт = {fmtTrim(inputs.fuelAnnual, 2)} {fuelUnitAnnual} — годовой расход топлива; τ ={' '}
                {fmtTrim(inputs.operatingHours, 0)} ч/год — число часов работы котельной в году.
              </>
            }
          >
            B_с = (B_т · 10⁶) / (τ · 3600) = ({fmtTrim(inputs.fuelAnnual, 2)} · 10⁶) / ({fmtTrim(inputs.operatingHours, 0)} · 3600) ={' '}
            <strong>{fmtNum(section3.B_sec, 4)} {fuelUnitSec}</strong>
          </FormulaBlock>
          <FormulaBlock num="3.2">
            B_ч = (B_т · 10³) / τ = ({fmtTrim(inputs.fuelAnnual, 2)} · 10³) / {fmtTrim(inputs.operatingHours, 0)} ={' '}
            <strong>{fmtNum(section3.B_hour, 2)} {fuelUnitHour}</strong>
          </FormulaBlock>
          <FormulaBlock
            num="3.3"
            legend={
              <>
                где Qнᵖ = {fmtNum(fuel.Qnp, 2)} {fuelUnitHeat} — низшая теплота сгорания топлива.
              </>
            }
          >
            Q_p = Q_н^р · B_с = {fmtNum(fuel.Qnp, 2)} · {fmtNum(section3.B_sec, 2)} ={' '}
            <strong>{fmtNum(section3.Q_p_kW, 1)} кВт = {fmtNum(section3.Q_p_MW, 3)} МВт</strong>
          </FormulaBlock>

          {ashRow && (
            <>
              <h3 className="font-bold text-xs pt-1">3.1 Расчет выбросов твердых частиц</h3>
              <FormulaBlock
                num="3.4"
                legend={
                  <>
                    где Aᵖ = {fmtNum(fuel.Ap, 1)}% — зольность топлива; f = {fmtTrim(furnace.f, 4)} — доля уносимой
                    золы; ηз = {fmtNum(collector.etaAsh, 2)} — КПД золоуловителя ({collector.shortName}).
                  </>
                }
              >
                M_тв = B_с · A^р · f · (1 − η_з) = {fmtNum(section3.B_sec, 2)} · {fmtNum(fuel.Ap, 1)} · {fmtTrim(furnace.f, 4)} · (1 − {fmtNum(collector.etaAsh, 2)}) ={' '}
                <strong>{fmtNum(ashRow.M_gs, 4)} г/с</strong> ({fmtNum(ashRow.M_tpy, 2)} т/год)
              </FormulaBlock>
            </>
          )}

          {so2Row && (
            <>
              <h3 className="font-bold text-xs pt-1">3.2 Расчет выбросов диоксида серы</h3>
              <FormulaBlock
                num="3.5"
                legend={
                  <>
                    где Sᵖ = {fmtNum(fuel.Sp, 2)}% — содержание серы в рабочей массе топлива; η&apos;SO₂ ={' '}
                    {fmtNum(furnace.etaSO2_furnace, 2)} — связывание серы в топке; η&quot;SO₂ ={' '}
                    {fmtNum(collector.etaSO2_collector, 2)} — степень улавливания SO₂ в аппарате.
                  </>
                }
              >
                M_SO₂ = 0,02 · B_с · S^р · (1 − η&apos;_SO₂) · (1 − η&quot;_SO₂) = 0,02 · {fmtNum(section3.B_sec, 2)} · {fmtNum(fuel.Sp, 2)} · (1 − {fmtNum(furnace.etaSO2_furnace, 2)}) · (1 − {fmtNum(collector.etaSO2_collector, 2)}) ={' '}
                <strong>{fmtNum(so2Row.M_gs, 4)} г/с</strong> ({fmtNum(so2Row.M_tpy, 2)} т/год)
              </FormulaBlock>
            </>
          )}

          {coRow && (
            <>
              <h3 className="font-bold text-xs pt-1">3.3 Расчет выбросов оксида углерода</h3>
              <FormulaBlock
                num="3.6"
                legend={
                  <>
                    где q₃ = {fmtNum(furnace.q3, 2)}% — потеря теплоты от химической неполноты сгорания; R ={' '}
                    {fmtNum(furnace.R, 1)} — доля оксида углерода в продуктах неполного сгорания; q₄ ={' '}
                    {fmtNum(furnace.q4, 1)}% — потеря от механической неполноты сгорания.
                  </>
                }
              >
                C_CO = q₃ · R · Q_н^р = {fmtNum(furnace.q3, 2)} · {fmtNum(furnace.R, 1)} · {fmtNum(fuel.Qnp, 2)} ={' '}
                <strong>{fmtNum(section3.C_CO_kgPerT, 3)} кг/т</strong>;{' '}
                M_CO = 0,001 · {fmtNum(section3.B_sec, 2)} · {fmtNum(section3.C_CO_kgPerT, 3)} · (1 − {fmtNum(furnace.q4, 1)}/100) ={' '}
                <strong>{fmtNum(coRow.M_gs, 4)} г/с</strong> ({fmtNum(coRow.M_tpy, 2)} т/год)
              </FormulaBlock>
            </>
          )}

          {no2Row && (
            <>
              <h3 className="font-bold text-xs pt-1">3.4 Расчет выбросов диоксида азота</h3>
              <FormulaBlock
                num="3.7"
                legend={
                  <>
                    где K_NO₂ = {fmtNum(section3.K_NO2, 3)} кг/ГДж — удельный выброс оксидов азота по кривой{' '}
                    {fuel.kNo2Curve} рис. 6.2 при Qp = {fmtNum(section3.Q_p_MW, 2)} МВт; β ={' '}
                    {fmtNum(furnace.beta, 2)} — коэффициент снижения выброса NOx в топке.
                  </>
                }
              >
                M_NO₂ = 0,001 · B_с · Q_н^р · K_NO₂ · (1 − β) = 0,001 · {fmtNum(section3.B_sec, 2)} · {fmtNum(fuel.Qnp, 2)} · {fmtNum(section3.K_NO2, 3)} · (1 − {fmtNum(furnace.beta, 2)}) ={' '}
                <strong>{fmtNum(no2Row.M_gs, 4)} г/с</strong> ({fmtNum(no2Row.M_tpy, 2)} т/год)
              </FormulaBlock>
            </>
          )}

          {v2o5Row && (
            <>
              <h3 className="font-bold text-xs pt-1">3.5 Расчет выбросов пятиокиси ванадия</h3>
              <FormulaBlock num="3.8">
                M_V₂O₅ = (B_с · (95,4 · S^р − 31,6) · (1 − 0,5·η_з)) / 10⁶ ={' '}
                <strong>{fmtNum(v2o5Row.M_gs, 5)} г/с</strong> ({fmtNum(v2o5Row.M_tpy, 3)} т/год)
              </FormulaBlock>
            </>
          )}

          <ReportFigure svg={kNo2Svg} caption="Рисунок 3.1 — Определение удельного выброса K_NO₂ по тепловой мощности Q_p (рис. 6.2)" />

          <p className="text-xs font-semibold">Таблица 3.1 — Сводная ведомость выбросов загрязняющих веществ</p>
          <table className="w-full border-collapse border border-black text-[10.5px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Загрязняющее вещество</th>
                <th className="border border-black px-1.5 py-1 text-center">Класс</th>
                <th className="border border-black px-1.5 py-1 text-center">ПДКмр, мг/м³</th>
                <th className="border border-black px-1.5 py-1 text-center">ПДКсс, мг/м³</th>
                <th className="border border-black px-1.5 py-1 text-center">Без очистки, т/год</th>
                <th className="border border-black px-1.5 py-1 text-center">Выброс M, г/с</th>
                <th className="border border-black px-1.5 py-1 text-center">Валовый M&apos;, т/год</th>
              </tr>
            </thead>
            <tbody>
              {section3.pollutants.map((p) => (
                <tr key={p.id}>
                  <td className="border border-black px-1.5 py-1">{p.name} ({p.formula})</td>
                  <td className="border border-black px-1.5 py-1 text-center">{p.hazardClass}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtTrim(p.pdkMr, 3)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtTrim(p.pdkSs, 3)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.M_tpy_noCleanup, 2)}</td>
                  <td className="border border-black px-1.5 py-1 text-center font-semibold">{fmtNum(p.M_gs, 4)}</td>
                  <td className="border border-black px-1.5 py-1 text-center font-semibold">{fmtNum(p.M_tpy, 2)}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-bold">
                <td className="border border-black px-1.5 py-1" colSpan={4}>Итого выбросов по котельной</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section3.totalM_noCleanup_tpy, 2)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section3.totalM_gs, 4)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section3.totalM_tpy, 2)}</td>
              </tr>
            </tbody>
          </table>
        </GostSheet>

        {/* ЛИСТ 6: РАЗДЕЛ 4 — АНАЛИЗ ВЫБРОСОВ И НДВ */}
        <GostSheet pageNum={6} docCode={docCode} testId="gost-sheet-sec4">
          <h2 className="font-bold text-sm uppercase">4 АНАЛИЗ ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ</h2>
          <h3 className="font-bold text-xs">4.1 Расчет расхода дымовых газов и параметров источника выбросов</h3>
          <FormulaBlock
            num="4.1"
            legend={
              <>
                где α = {fmtNum(furnace.alpha, 2)} — коэффициент избытка воздуха; Lг⁰ = {fmtNum(fuel.Lg0, 2)}{' '}
                {fuelUnitLg0} — теоретический объём газов; tд = {fmtTrim(inputs.flueGasTemp, 1)} °C — температура
                дымовых газов.
              </>
            }
          >
            L_д = α · L_г⁰ · ((273 + t_д) / 293) · B_с · 10⁻³ = {fmtNum(furnace.alpha, 2)} · {fmtNum(fuel.Lg0, 2)} · ((273 + {fmtTrim(inputs.flueGasTemp, 1)}) / 293) · {fmtNum(section3.B_sec, 2)} · 10⁻³ ={' '}
            <strong>{fmtNum(section4.L_d, 3)} м³/с</strong>
          </FormulaBlock>
          <FormulaBlock
            num="4.2"
            legend={
              <>
                где w₀ = {fmtNum(inputs.gasVelocity, 2)} м/с — скорость выхода газовоздушной смеси из устья дымовой трубы.
              </>
            }
          >
            D = √(4 · L_д / (π · w₀)) = √(4 · {fmtNum(section4.L_d, 3)} / (3,1416 · {fmtNum(inputs.gasVelocity, 2)})) ={' '}
            <strong>{fmtNum(section4.D_stack, 3)} м</strong>
          </FormulaBlock>
          <FormulaBlock
            num="4.3"
            legend={
              <>
                где H = {fmtTrim(inputs.stackHeight, 1)} м — высота трубы; tв = {fmtNum(city.t_v, 1)} °C — расчётная температура наружного воздуха.
              </>
            }
          >
            Δt = t_д − t_в = <strong>{fmtNum(section4.deltaT, 1)} °C</strong>;{' '}
            f = (1000 · w₀² · D) / (H² · Δt) = <strong>{fmtNum(section4.f_param, 3)}</strong>;{' '}
            v_м = 0,65 · ∛(L_д · Δt / H) = <strong>{fmtNum(section4.v_m, 3)} м/с</strong>
          </FormulaBlock>
          <FormulaBlock num="4.4">
            m = 1 / (0,67 + 0,1·√f + 0,34·∛f) = <strong>{fmtNum(section4.m_coef, 3)}</strong>;{' '}
            n = <strong>{fmtNum(section4.n_coef, 3)}</strong>
          </FormulaBlock>

          <h3 className="font-bold text-xs pt-1">4.2 Определение концентраций в устье трубы и выбор ведущего фактора</h3>
          <p className="text-xs text-justify indent-7">
            Для каждого загрязняющего вещества определяются концентрация в устье трубы Cᵢ = 1000·Mᵢ/Lд,
            необходимый объём воздуха для разбавления Lпᵢ = 1000·Mᵢ/ПДКмрᵢ, кратность превышения ПДК на выходе
            Rᵢ = (D / (H + D)) · (Cᵢ / ПДКмрᵢ) и комплексный показатель опасности Πᵢ = Lпᵢ · Rᵢ. Для
            веществ, обладающих эффектом суммации (группа суммации №7: NO₂ + SO₂), приведение к диоксиду азота:
          </p>
          <FormulaBlock num="4.5">
            C_п = C_NO₂ + C_SO₂ · (ПДК_NO₂ / ПДК_SO₂) = <strong>{fmtNum(section4.group7.C_p_mgm3, 1)} мг/м³</strong>;{' '}
            M_п = <strong>{fmtNum(section4.group7.M_p_gs, 4)} г/с</strong> ({fmtNum(section4.group7.M_p_tpy, 2)} т/год);{' '}
            Π_п = <strong>{fmtNum(section4.group7.Pi_p, 0)} м³/с</strong>
          </FormulaBlock>
          <p className="text-xs text-justify indent-7">
            Ведущим фактором загрязнения атмосферного воздуха по максимальному значению показателя Πᵢ принимается{' '}
            <strong>{section4.dominant.name} ({section4.dominant.formula})</strong> с Πmax ={' '}
            <strong>{fmtNum(section4.dominant.Pi, 0)} м³/с</strong>.
          </p>

          <h3 className="font-bold text-xs pt-1">4.3 Расчет нормативов допустимых выбросов (НДВ)</h3>
          <FormulaBlock
            num="4.6"
            legend={
              <>
                где ПДКмрᵢ и Cфᵢ = {fmtNum(inputs.backgroundFraction, 2)}·ПДКмрᵢ — предельно допустимая и фоновая
                концентрации; A = {fmtTrim(city.A, 0)} — коэффициент стратификации; ηр = {fmtNum(city.eta_p, 2)} —
                коэффициент рельефа; Fᵢ — коэффициент оседания частиц.
              </>
            }
          >
            НДВ_i = ((ПДК_мрi − C_фi) · H² · ∛(L_д · Δt)) / (A · F_i · m · n · η_р)
          </FormulaBlock>

          <p className="text-xs font-semibold">Таблица 4.1 — Анализ выбросов и расчёт нормативов допустимых выбросов (НДВ)</p>
          <table className="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Вещество / Группа</th>
                <th className="border border-black px-1.5 py-1 text-center">C, мг/м³</th>
                <th className="border border-black px-1.5 py-1 text-center">Lп, м³/с</th>
                <th className="border border-black px-1.5 py-1 text-center">R</th>
                <th className="border border-black px-1.5 py-1 text-center">Π, м³/с</th>
                <th className="border border-black px-1.5 py-1 text-center">НДВ, г/с</th>
                <th className="border border-black px-1.5 py-1 text-center">НДВ&apos;, т/год</th>
                <th className="border border-black px-1.5 py-1 text-center">Вывод (M&apos; ≤ НДВ&apos;)</th>
              </tr>
            </thead>
            <tbody>
              {section3.pollutants.map((p) => (
                <tr key={p.id}>
                  <td className="border border-black px-1.5 py-1">{p.formula}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.C_mgm3, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.L_pi, 0)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.R_i, 2)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.Pi_i, 0)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.ndv_gs, 3)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.ndv_tpy, 2)}</td>
                  <td className="border border-black px-1.5 py-1 text-center font-semibold">
                    {p.isNdvCompliant ? 'Соблюдено' : `Превыш. +${fmtNum(p.excess_tpy, 2)}`}
                  </td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-semibold">
                <td className="border border-black px-1.5 py-1">Гр. №7 (NO₂+SO₂)</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section4.group7.C_p_mgm3, 1)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section4.group7.L_p, 0)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section4.group7.R_p, 2)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section4.group7.Pi_p, 0)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section4.group7.ndv_gs, 3)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section4.group7.ndv_tpy, 2)}</td>
                <td className="border border-black px-1.5 py-1 text-center">
                  {section4.group7.isNdvCompliant ? 'Соблюдено' : 'Превышение'}
                </td>
              </tr>
            </tbody>
          </table>
        </GostSheet>

        {/* ЛИСТ 7: РАЗДЕЛ 5 (ЧАСТЬ 1) — КОП И СЗЗ */}
        <GostSheet pageNum={7} docCode={docCode} testId="gost-sheet-sec5-szz">
          <h2 className="font-bold text-sm uppercase">
            5 АНАЛИЗ ВЛИЯНИЯ ПРОЕКТИРУЕМОГО ОБЪЕКТА НА СОСТОЯНИЕ ОКРУЖАЮЩЕЙ СРЕДЫ
          </h2>
          <h3 className="font-bold text-xs pt-1">5.1 Определение категории опасности предприятия (КОП)</h3>
          <p className="text-xs text-justify indent-7">
            Категория опасности предприятия рассчитывается по сумме отношений годовых валовых выбросов M&apos;ᵢ (т/год)
            к среднесуточным предельно допустимым концентрациям ПДКссᵢ (мг/м³) с учётом безразмерной константы класса
            опасности αᵢ (учитываются вещества с M&apos;ᵢ / ПДКссᵢ &gt; 1):
          </p>
          <FormulaBlock num="5.1">
            КОП = ∑ (M&apos;_i / ПДК_ссi)^αi = {kopTerms || '0'} = <strong>{fmtNum(section5.KOP, 1)}</strong> ⇒ Категория опасности:{' '}
            <strong>{section5.hazardCategory}</strong> (базовая СЗЗ l₀ = <strong>{section5.l0} м</strong>)
          </FormulaBlock>

          <h3 className="font-bold text-xs pt-1">5.2 Выбор и расчет санитарно-защитной зоны (СЗЗ)</h3>
          <p className="text-xs text-justify indent-7">
            Согласно методическим указаниям, табличная повторяемость розы ветров P (%) характеризует направление,{' '}
            <strong>откуда</strong> дует ветер, поэтому перенос дымового факела и расчётный размер СЗЗ
            откладываются в <strong>противоположном</strong> румбе (например, при ветре {bestSzzRhomb.windSourceLabel}{' '}
            P = {fmtNum(bestSzzRhomb.P_percent, 1)}% перенос факела и граница СЗЗ откладываются на румбе{' '}
            {bestSzzRhomb.label}: lр = {section5.l0} · {fmtNum(bestSzzRhomb.P_percent, 1)} / 12,5 ={' '}
            {fmtNum(bestSzzRhomb.l_p, 1)} м). При P ≤ P₀ принимается базовая СЗЗ lприн = l₀.
          </p>

          <p className="text-xs font-semibold">Таблица 5.1 — Расчёт размеров санитарно-защитной зоны (СЗЗ) на противоположных румбах</p>
          <table className="w-full border-collapse border border-black text-[10px] text-center">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1">Граница СЗЗ (румб)</th>
                <th className="border border-black px-1.5 py-1">Ветер ОТКУДА</th>
                <th className="border border-black px-1.5 py-1">P, %</th>
                <th className="border border-black px-1.5 py-1">P₀, %</th>
                <th className="border border-black px-1.5 py-1">Базовая l₀, м</th>
                <th className="border border-black px-1.5 py-1">Расчётная lр, м</th>
                <th className="border border-black px-1.5 py-1">Принятая lприн, м</th>
              </tr>
            </thead>
            <tbody>
              {section5.szzRose.map((row) => (
                <tr key={row.direction}>
                  <td className="border border-black px-1.5 py-1 font-semibold">{row.label}</td>
                  <td className="border border-black px-1.5 py-1">{row.windSourceLabel}</td>
                  <td className="border border-black px-1.5 py-1">{fmtNum(row.P_percent, 1)}</td>
                  <td className="border border-black px-1.5 py-1">{fmtNum(row.P0_percent, 1)}</td>
                  <td className="border border-black px-1.5 py-1">{fmtTrim(row.l0, 0)}</td>
                  <td className="border border-black px-1.5 py-1">{fmtNum(row.l_p, 1)}</td>
                  <td className="border border-black px-1.5 py-1 font-bold">{fmtNum(row.l_adopted, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportFigure svg={windRoseSzzSvg} caption="Рисунок 5.1 — Расчетная санитарно-защитная зона (СЗЗ) по направлениям переноса факела" />
        </GostSheet>

        {/* ЛИСТ 8: РАЗДЕЛ 5 (ЧАСТЬ 2) — РАССЕИВАНИЕ ПО ОНД-86 */}
        <GostSheet pageNum={8} docCode={docCode} testId="gost-sheet-sec5-ond86">
          <h3 className="font-bold text-xs">
            5.3 Расчет приземных концентраций загрязняющих веществ по методике ОНД-86 ({section4.dominant.formula})
          </h3>
          <p className="text-xs text-justify indent-7">
            Расчёт выполняется для ведущего фактора загрязнения — {section4.dominant.name} ({section4.dominant.formula})
            с приведённым выбросом M = {fmtNum(section4.dominant.M_gs, 4)} г/с, F = {fmtNum(section4.dominant.F, 1)},
            ПДКмр = {fmtNum(section4.dominant.pdkMr, 3)} мг/м³ и фоновой концентрацией Cф ={' '}
            {fmtNum(section4.dominant.cBackground, 4)} мг/м³:
          </p>
          <FormulaBlock num="5.2">
            u_м = <strong>{fmtNum(section5.u_m, 3)} м/с</strong>;{' '}
            d = <strong>{fmtNum(section5.d_coef, 3)}</strong>;{' '}
            X_м = ((5 − F) / 4) · d · H = ((5 − {fmtNum(section4.dominant.F, 1)}) / 4) · {fmtNum(section5.d_coef, 3)} · {fmtTrim(inputs.stackHeight, 1)} ={' '}
            <strong>{fmtNum(section5.X_m, 1)} м</strong>
          </FormulaBlock>
          <FormulaBlock num="5.3">
            C_м = (A · M · F · m · n · η_р) / (H² · ∛(L_д · Δt)) = ({fmtTrim(city.A, 0)} · {fmtNum(section4.dominant.M_gs, 4)} · {fmtNum(section4.dominant.F, 1)} · {fmtNum(section4.m_coef, 3)} · {fmtNum(section4.n_coef, 3)} · {fmtNum(city.eta_p, 2)}) / ({fmtTrim(inputs.stackHeight, 1)}² · ∛({fmtNum(section4.L_d, 3)} · {fmtNum(section4.deltaT, 1)})) ={' '}
            <strong>{fmtNum(section5.C_m, 4)} мг/м³</strong>
          </FormulaBlock>
          <FormulaBlock num="5.4">
            C_м + C_ф = {fmtNum(section5.C_m, 4)} + {fmtNum(section4.dominant.cBackground, 4)} ={' '}
            <strong>{fmtNum(section5.C_m_withBg, 4)} мг/м³</strong> {section5.isCmCompliant ? '≤' : '&gt;'} ПДК_мр ={' '}
            {fmtNum(section4.dominant.pdkMr, 3)} мг/м³
          </FormulaBlock>
          <FormulaBlock num="5.5">
            В контрольной точке (X = {fmtTrim(inputs.controlPointX, 0)} м; Y = {fmtTrim(inputs.controlPointY, 0)} м):{' '}
            X/X_м = {fmtNum(section5.xRatio, 3)}; S₁ = {fmtNum(section5.S1, 3)}; C_x = S₁ · C_м ={' '}
            <strong>{fmtNum(section5.C_x, 4)} мг/м³</strong>
          </FormulaBlock>
          <FormulaBlock num="5.6">
            t_y = u · Y² / X² = {fmtNum(section5.u_used_for_Cy, 2)} · {fmtTrim(inputs.controlPointY, 0)}² / {fmtTrim(inputs.controlPointX, 0)}² ={' '}
            {fmtNum(section5.t_y, 3)}; S₂ = {fmtNum(section5.S2, 3)}; C_y = S₂ · C_x ={' '}
            <strong>{fmtNum(section5.C_y, 4)} мг/м³</strong>
          </FormulaBlock>
          <FormulaBlock num="5.7">
            C_действ = C_y + C_ф = {fmtNum(section5.C_y, 4)} + {fmtNum(section4.dominant.cBackground, 4)} ={' '}
            <strong>{fmtNum(section5.C_actual, 4)} мг/м³</strong> ({fmtNum(section5.pdkRatioPercent, 1)}% от ПДК_мр —{' '}
            <strong>{section5.isPointCompliant ? 'условие выполнено' : 'превышение ПДК'}</strong>)
          </FormulaBlock>

          <ReportFigure svg={axialSvg} caption="Рисунок 5.2 — Осевой профиль приземных концентраций Cx(x) по ОНД-86" />
          <ReportFigure svg={transPlanSvg} caption="Рисунок 5.3 — Ситуационный план источника и поперечный профиль Cy(y)" />
        </GostSheet>

        {/* ЛИСТ 9: РАЗДЕЛ 6 — ЭКОНОМИЧЕСКИЙ УЩЕРБ */}
        <GostSheet pageNum={9} docCode={docCode} testId="gost-sheet-sec6">
          <h2 className="font-bold text-sm uppercase">
            6 РАСЧЕТ ЭКОНОМИЧЕСКОГО УЩЕРБА ОТ ЗАГРЯЗНЕНИЯ АТМОСФЕРНОГО ВОЗДУХА ВЫБРОСАМИ ПРОЕКТИРУЕМОГО ОБЪЕКТА
          </h2>
          <h3 className="font-bold text-xs">
            6.1 Расчет экономического ущерба до и после внедрения природоохранных мероприятий
          </h3>
          <p className="text-xs text-justify indent-7">
            Расчёт выполняется при константе удельного ущерба γ = {fmtNum(section6.gamma, 2)} у.е./усл.т и
            коэффициенте относительной опасности территории δ = {fmtNum(section6.delta, 2)} ({section6.zoneName}).
            Поправочный коэффициент на характер рассеивания примеси в атмосфере рассчитывается через безразмерную
            поправку φ и высоту источника H = {fmtTrim(inputs.stackHeight, 1)} м:
          </p>
          <FormulaBlock
            num="6.1"
            legend={
              <>
                где Δt = {fmtNum(section4.deltaT, 1)} °C — разность температур дымовых газов и наружного воздуха;
                расчётный коэффициент f_ущ = {fmtNum(section6.fDamage, 3)} (принято fтв = {fmtNum(section6.fSolid, 2)}, fгаз = {fmtNum(section6.fGas, 2)}).
              </>
            }
          >
            φ = 1 + Δt / 75 = 1 + {fmtNum(section4.deltaT, 1)} / 75 = <strong>{fmtNum(section6.phi, 3)}</strong>;{' '}
            f_ущ = 100 / (100 + φ · H) = 100 / (100 + {fmtNum(section6.phi, 3)} · {fmtTrim(inputs.stackHeight, 1)}) ={' '}
            <strong>{fmtNum(section6.fDamage, 3)}</strong>
          </FormulaBlock>
          <FormulaBlock num="6.2">
            M_прив = ∑ (M&apos;_i · A_i);{' '}
            У_в = γ · δ · f · M_прив.без = <strong>{fmtNum(section6.sumDamage_noCleanup, 1)} у.е./год</strong>;{' '}
            У_ф = γ · δ · f · M_прив.факт = <strong>{fmtNum(section6.sumDamage_actual, 1)} у.е./год</strong>
          </FormulaBlock>

          <h3 className="font-bold text-xs pt-1">
            6.2 Расчет экологического налога, штрафов и предотвращенного ущерба
          </h3>
          <FormulaBlock num="6.3">
            У_н = ∑ (M&apos;_i · n_i) = <strong>{fmtNum(section6.sumTaxes_actual, 1)} у.е./год</strong>;{' '}
            У_ш = {fmtTrim(section6.penaltyMultiplier, 0)} · ∑ (ΔM&apos;_i · n_i) ={' '}
            <strong>{fmtNum(section6.sumFines_actual, 1)} у.е./год</strong>
          </FormulaBlock>
          <FormulaBlock num="6.4">
            У_пред = ∑ У_в.полн − ∑ У_ф.полн = {fmtNum(section6.sumTotalDamage_noCleanup, 1)} − {fmtNum(section6.sumTotalDamage_actual, 1)} ={' '}
            <strong>{fmtNum(section6.preventedDamage, 1)} у.е./год</strong>
          </FormulaBlock>

          <p className="text-xs font-semibold">Таблица 6.1 — Расчёт экономического ущерба, налога и штрафов (у.е./год)</p>
          <table className="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Вещество</th>
                <th className="border border-black px-1.5 py-1 text-center">Ai</th>
                <th className="border border-black px-1.5 py-1 text-center">M&apos; без оч., т/г</th>
                <th className="border border-black px-1.5 py-1 text-center">M&apos; факт, т/г</th>
                <th className="border border-black px-1.5 py-1 text-center">Ув, у.е./г</th>
                <th className="border border-black px-1.5 py-1 text-center">Уф, у.е./г</th>
                <th className="border border-black px-1.5 py-1 text-center">Налог Ун</th>
                <th className="border border-black px-1.5 py-1 text-center">Штраф Уш</th>
                <th className="border border-black px-1.5 py-1 text-center">Полн. Уф.полн</th>
              </tr>
            </thead>
            <tbody>
              {section6.rows.map((r) => (
                <tr key={r.id}>
                  <td className="border border-black px-1.5 py-1">{r.formula}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(r.Ai, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(r.M_tpy_noCleanup, 2)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(r.M_tpy_actual, 2)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(r.damage_noCleanup, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(r.damage_actual, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(r.tax_actual, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(r.fine_actual, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center font-semibold">{fmtNum(r.totalDamage_actual, 1)}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-bold">
                <td className="border border-black px-1.5 py-1" colSpan={4}>Итого по котельной</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section6.sumDamage_noCleanup, 1)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section6.sumDamage_actual, 1)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section6.sumTaxes_actual, 1)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section6.sumFines_actual, 1)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section6.sumTotalDamage_actual, 1)}</td>
              </tr>
            </tbody>
          </table>
        </GostSheet>

        {/* ЛИСТ 10: РАЗДЕЛ 7 — ЭКОНОМИЧЕСКИЙ ЭФФЕКТ */}
        <GostSheet pageNum={10} docCode={docCode} testId="gost-sheet-sec7">
          <h2 className="font-bold text-sm uppercase">7 РАСЧЕТ ЭКОНОМИЧЕСКОГО ЭФФЕКТА ОТ ПРИРОДООХРАННЫХ МЕРОПРИЯТИЙ</h2>
          <p className="text-xs text-justify indent-7">
            Годовые эксплуатационные затраты на содержание и эксплуатацию газоочистного оборудования ({collector.name})
            включают затраты на электроэнергию для преодоления гидравлического сопротивления ΔP = {fmtTrim(collector.deltaP, 0)} Па,
            амортизационные отчисления (αа = {fmtNum(section7.amortizationRate, 3)}) и расходы на текущий ремонт
            (αр = {fmtNum(section7.repairRate, 3)}) от капитальных вложений Зкап = {fmtTrim(section7.Z_cap, 0)} у.е.:
          </p>
          <FormulaBlock num="7.1">
            N_у = (L_д · ΔP · k) / 1000 = ({fmtNum(section4.L_d, 3)} · {fmtTrim(collector.deltaP, 0)} · {fmtNum(section7.kFanReserve, 2)}) / 1000 ={' '}
            <strong>{fmtNum(section7.N_u_kW, 2)} кВт</strong>
          </FormulaBlock>
          <FormulaBlock num="7.2">
            N_г = N_у · τ = {fmtNum(section7.N_u_kW, 2)} · {fmtTrim(inputs.operatingHours, 0)} ={' '}
            <strong>{fmtNum(section7.N_g_kWh, 0)} кВт·ч/год</strong>;{' '}
            З_э = N_г · С_э = {fmtNum(section7.N_g_kWh, 0)} · {fmtNum(section7.electricityPrice, 3)} ={' '}
            <strong>{fmtNum(section7.Z_e, 1)} у.е./год</strong>
          </FormulaBlock>
          <FormulaBlock num="7.3">
            З_а = α_а · З_кап = <strong>{fmtNum(section7.Z_a, 1)} у.е./год</strong>;{' '}
            З_р = α_р · З_кап = <strong>{fmtNum(section7.Z_r, 1)} у.е./год</strong>;{' '}
            З_тек = З_э + З_а + З_р = <strong>{fmtNum(section7.Z_tek, 1)} у.е./год</strong>
          </FormulaBlock>
          <FormulaBlock num="7.4">
            Э_о = У_пред − З_тек = {fmtNum(section6.preventedDamage, 1)} − {fmtNum(section7.Z_tek, 1)} ={' '}
            <strong>{fmtNum(section7.E_o, 1)} у.е./год</strong>;{' '}
            Э_х = Э_о − k_н · З_кап = <strong>{fmtNum(section7.E_h, 1)} у.е./год</strong>
            {section7.paybackYears !== null ? `; T_ок = З_кап / Э_о = ${fmtNum(section7.paybackYears, 2)} лет` : ''}
          </FormulaBlock>

          <p className="text-xs font-semibold">Таблица 7.1 — Технико-экономические показатели принятого газоочистного оборудования</p>
          <table className="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Наименование показателя</th>
                <th className="border border-black px-1.5 py-1 text-center">Обозначение</th>
                <th className="border border-black px-1.5 py-1 text-center">Значение</th>
                <th className="border border-black px-1.5 py-1 text-center">Ед. изм.</th>
              </tr>
            </thead>
            <tbody>
              {[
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
              ].map(([name, sym, val, unit]) => (
                <tr key={name} className={sym === 'Эх' ? 'bg-blue-50 font-bold' : ''}>
                  <td className="border border-black px-1.5 py-1">{name}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{sym}</td>
                  <td className="border border-black px-1.5 py-1 text-center font-semibold">{val}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportFigure svg={econSvg} caption="Рисунок 7.1 — Эколого-экономические показатели принятого проекта (ущерб, затраты и эффект Эх)" />
        </GostSheet>

        {/* ЛИСТ 11: ЗАКЛЮЧЕНИЕ И СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ */}
        <GostSheet pageNum={TOTAL_PAGES} docCode={docCode} testId="gost-sheet-conclusion">
          <h2 className="text-center font-bold text-sm uppercase">ЗАКЛЮЧЕНИЕ</h2>
          <div className="text-xs space-y-2 text-justify">
            <p className="indent-7">
              1. Для проектируемой котельной в г. {city.name} при сжигании топлива «{fuel.name}» с годовым расходом{' '}
              {fmtTrim(inputs.fuelAnnual, 2)} {fuelUnitAnnual} и принятом газоочистном аппарате «{collector.name}»
              (ηз = {fmtNum(collector.etaAsh * 100, 1)}%) суммарный валовый выброс загрязняющих веществ снижен с{' '}
              {fmtNum(section3.totalM_noCleanup_tpy, 2)} т/год до {fmtNum(section3.totalM_tpy, 2)} т/год.
            </p>
            <p className="indent-7">
              2. Объёмный расход дымовых газов составил Lд = {fmtNum(section4.L_d, 3)} м³/с, диаметр устья
              дымовой трубы D = {fmtNum(section4.D_stack, 3)} м при высоте H = {fmtTrim(inputs.stackHeight, 1)} м.
              Ведущим фактором загрязнения атмосферы определена {section4.dominant.name} ({section4.dominant.formula})
              с показателем Π = {fmtNum(section4.dominant.Pi, 0)} м³/с.
            </p>
            <p className="indent-7">
              3. Категория опасности предприятия КОП = {fmtNum(section5.KOP, 1)} ({section5.hazardCategory} категория),
              базовая санитарно-защитная зона l₀ = {section5.l0} м. С учётом противоположного откладывания розы ветров
              максимальный размер СЗЗ составляет {fmtNum(section5.szzMax, 1)} м (румб {bestSzzRhomb.label}, от ветра{' '}
              {bestSzzRhomb.windSourceLabel} {fmtNum(bestSzzRhomb.P_percent, 1)}%).
            </p>
            <p className="indent-7">
              4. По методике ОНД-86 максимальная приземная концентрация на расстоянии Xм = {fmtNum(section5.X_m, 1)} м
              составляет Cм + Cф = {fmtNum(section5.C_m_withBg, 4)} мг/м³ (ПДКмр = {fmtNum(section4.dominant.pdkMr, 3)} мг/м³).
              В контрольной точке ({fmtTrim(inputs.controlPointX, 0)}; {fmtTrim(inputs.controlPointY, 0)}) м
              расчётная концентрация равна Cдейств = {fmtNum(section5.C_actual, 4)} мг/м³ ({fmtNum(section5.pdkRatioPercent, 1)}% от ПДКмр).
            </p>
            <p className="indent-7">
              5. Внедрение газоочистки обеспечивает предотвращённый эколого-экономический ущерб Упред ={' '}
              {fmtNum(section6.preventedDamage, 1)} у.е./год (при fущ = {fmtNum(section6.fDamage, 3)}) при годовых
              эксплуатационных затратах Зтек = {fmtNum(section7.Z_tek, 1)} у.е./год и капитальных вложениях Зкап ={' '}
              {fmtTrim(section7.Z_cap, 0)} у.е. Хозрасчётный экономический эффект составляет Эх ={' '}
              {fmtNum(section7.E_h, 1)} у.е./год ({section7.isEconomicallyEffective ? 'мероприятие экономически эффективно' : 'требуется оптимизация параметров'}).
            </p>
          </div>

          <h2 className="text-center font-bold text-sm uppercase pt-4">СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ</h2>
          <ol className="text-xs space-y-1.5 list-decimal pl-6">
            <li>
              Хрусталёв Б. М. Теплоснабжение и вентиляция. Курсовое и дипломное проектирование : учебное пособие /
              Б. М. Хрусталёв, Ю. Я. Кувшинов, В. М. Копко. — М. : Изд-во АСВ, 2008. — Глава VI.
            </li>
            <li>
              ОНД-86. Методика расчёта концентраций в атмосферном воздухе вредных веществ, содержащихся в
              выбросах предприятий. — Л. : Гидрометеоиздат, 1987.
            </li>
            <li>
              СНиП 23-01-99*. Строительная климатология. — М. : Госстрой России, 2003.
            </li>
            <li>
              СанПиН. Санитарно-защитные зоны и санитарная классификация предприятий, сооружений и иных объектов.
            </li>
            <li>
              ГОСТ 2.105-95. Единая система конструкторской документации. Общие требования к текстовым документам.
            </li>
          </ol>
        </GostSheet>
      </div>
    </div>
  );
};
