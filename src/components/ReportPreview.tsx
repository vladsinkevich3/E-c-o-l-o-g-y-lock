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
  generateA3CourseworkSheetSvg,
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

const TOTAL_PAGES = 13;

const ReportFigure: React.FC<{ svg: string; caption: string; testId?: string }> = ({
  svg,
  caption,
  testId,
}) => {
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <figure className="my-2.5 text-center break-inside-avoid bg-white" data-testid={testId}>
      <img
        src={dataUri}
        alt={caption}
        className="mx-auto max-w-full h-auto border border-gray-300 bg-white"
      />
      <figcaption className="text-[11px] mt-1 font-serif text-black">{caption}</figcaption>
    </figure>
  );
};

/** Чистая вертикальная дробь для академического HTML/PDF отчёта (без LaTeX) */
const Frac: React.FC<{ num: React.ReactNode; den: React.ReactNode }> = ({ num, den }) => (
  <span className="inline-flex flex-col items-center align-middle mx-0.5 text-[11px] leading-tight">
    <span className="border-b border-black px-1 pb-0.5">{num}</span>
    <span className="px-1 pt-0.5">{den}</span>
  </span>
);

/** Основная надпись по ГОСТ 2.104-2006 (Форма 1) для листа «ОГЛАВЛЕНИЕ» */
const BigEskdStamp: React.FC<{
  docCode: string;
  studentName: string;
  reviewerName: string;
  groupName: string;
  cityName: string;
  pageNum: number;
  totalPages: number;
}> = ({ docCode, studentName, reviewerName, groupName, cityName, pageNum, totalPages }) => (
  <div className="mt-6 pt-2">
    <table className="w-full table-fixed border-collapse border border-black text-[9.5px] font-sans leading-tight">
      <colgroup>
        <col style={{ width: '5%' }} />
        <col style={{ width: '5%' }} />
        <col style={{ width: '14%' }} />
        <col style={{ width: '9%' }} />
        <col style={{ width: '8%' }} />
        <col style={{ width: '38%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: '7%' }} />
      </colgroup>
      <tbody>
        <tr>
          <td className="border border-black px-1 py-0.5 text-center">Изм.</td>
          <td className="border border-black px-1 py-0.5 text-center">Лист</td>
          <td className="border border-black px-1 py-0.5 text-center">№ докум.</td>
          <td className="border border-black px-1 py-0.5 text-center">Подпись</td>
          <td className="border border-black px-1 py-0.5 text-center">Дата</td>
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
          <td className="border border-black px-1.5 py-0.5 font-medium truncate">{studentName || 'Синькевич В.А.'}</td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-1 py-0.5"></td>
          <td className="border border-black px-2 py-1 text-center font-semibold" rowSpan={4}>
            Эколого-экономическое обоснование проектируемого промышленного объекта (г. {cityName})
            <div className="font-normal text-[9px] mt-0.5">Пояснительная записка</div>
          </td>
          <td className="border border-black px-1 py-0.5 text-center">Лит.</td>
          <td className="border border-black px-1 py-0.5 text-center">Лист</td>
          <td className="border border-black px-1 py-0.5 text-center">Листов</td>
        </tr>
        <tr>
          <td className="border border-black px-1.5 py-0.5" colSpan={2}>Пров.</td>
          <td className="border border-black px-1.5 py-0.5 font-medium truncate">{reviewerName || 'Золотарева И.М.'}</td>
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

/** Последующая основная надпись по ГОСТ 2.104-2006 (Форма 2а) для текстовых листов */
const EskdFooterStamp: React.FC<{ pageNum: number; docCode: string }> = ({ pageNum, docCode }) => (
  <div className="mt-6 pt-2">
    <table className="w-full table-fixed border-collapse border border-black text-[10px] font-sans">
      <colgroup>
        <col style={{ width: '7%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: '16%' }} />
        <col style={{ width: '11%' }} />
        <col style={{ width: '11%' }} />
        <col style={{ width: '38%' }} />
        <col style={{ width: '10%' }} />
      </colgroup>
      <tbody>
        <tr>
          <td className="border border-black px-1.5 py-0.5 text-center">Изм.</td>
          <td className="border border-black px-1.5 py-0.5 text-center">Лист</td>
          <td className="border border-black px-1.5 py-0.5 text-center">№ докум.</td>
          <td className="border border-black px-1.5 py-0.5 text-center">Подпись</td>
          <td className="border border-black px-1.5 py-0.5 text-center">Дата</td>
          <td className="border border-black px-2 py-0.5 text-center font-semibold" rowSpan={2}>
            {docCode}
          </td>
          <td className="border border-black px-2 py-0.5 text-center">Лист</td>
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
    cityName: string;
    totalPages: number;
  };
  pageFormat?: 'a4-portrait' | 'a3-landscape';
  testId?: string;
}> = ({ children, pageNum, docCode, bigStamp, pageFormat = 'a4-portrait', testId }) => {
  const isA3 = pageFormat === 'a3-landscape';
  return (
    <section
      className="bg-white p-3 pl-8 sm:p-4 sm:pl-12 rounded-xl shadow-2xl border border-gray-300"
      data-page-format={pageFormat}
      data-testid={testId}
    >
      <div
        className={isA3 ? 'space-y-2' : 'border-2 border-black p-5 sm:p-7 space-y-3'}
        data-testid="gost-sheet-frame"
        data-no-frame={isA3 ? '1' : undefined}
      >
        {children}
        {!isA3 && pageNum !== undefined && docCode && bigStamp ? (
          <BigEskdStamp
            docCode={docCode}
            studentName={bigStamp.studentName}
            reviewerName={bigStamp.reviewerName}
            groupName={bigStamp.groupName}
            cityName={bigStamp.cityName}
            pageNum={pageNum}
            totalPages={bigStamp.totalPages}
          />
        ) : (
          !isA3 && pageNum !== undefined && docCode && <EskdFooterStamp pageNum={pageNum} docCode={docCode} />
        )}
      </div>
    </section>
  );
};

const FormulaBlock: React.FC<{
  num: string;
  legend?: React.ReactNode;
  children: React.ReactNode;
}> = ({ num, legend, children }) => (
  <div className="space-y-1">
    <div className="grid grid-cols-[2rem_1fr_3.5rem] items-center gap-2 py-1 px-1 font-serif text-[12px] text-black">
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
  const a3SheetSvg = generateA3CourseworkSheetSvg(calc, 'light');
  const a3SheetDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(a3SheetSvg)}`;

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
            <span>PDF (ГОСТ + А3)</span>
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
              <p className="text-lg font-bold uppercase tracking-wider">КУРСОВАЯ РАБОТА</p>
              <p className="text-sm font-bold">по дисциплине «Инженерная экология»</p>
              <p className="text-base font-bold max-w-xl mx-auto">
                Эколого-экономическое обоснование проектируемого промышленного объекта в г. {city.name}
              </p>
              <div className="inline-block border border-black px-5 py-2.5 text-xs text-left space-y-1 mt-3">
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

            <div className="space-y-8 text-xs text-left max-w-2xl mx-auto w-full pt-6">
              <div className="grid grid-cols-2 gap-8 items-end">
                <div>
                  <p className="font-semibold">Выполнил:</p>
                  <p>студент группы {cipher.groupName || '11004224'}</p>
                </div>
                <div className="text-center">
                  <p className="pb-4 font-medium">{cipher.studentName || 'Синькевич Владислав Андреевич'}</p>
                  <p className="border-t border-black pt-0.5 text-[10px]">(подпись)</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-8 items-end">
                <div>
                  <p className="font-semibold">Проверил:</p>
                  <p>старший преподаватель</p>
                </div>
                <div className="text-center">
                  <p className="pb-4 font-medium">{cipher.reviewerName || 'Золотарева Ирина Михайловна'}</p>
                  <p className="border-t border-black pt-0.5 text-[10px]">(подпись)</p>
                </div>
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
            cityName: city.name,
            totalPages: TOTAL_PAGES,
          }}
          testId="gost-sheet-toc"
        >
          <h2 className="text-center font-bold text-sm uppercase tracking-wide">ОГЛАВЛЕНИЕ</h2>
          <div className="text-[11px] space-y-1 pb-2">
            {[
              ['ВВЕДЕНИЕ', '3', false],
              ['1 ИСХОДНЫЕ ДАННЫЕ ОБЪЕКТА ПРОЕКТИРОВАНИЯ', '3', false],
              ['2 ОПИСАНИЕ ТЕХНОЛОГИЧЕСКОГО ПРОЦЕССА ОБЪЕКТА ПРОЕКТИРОВАНИЯ', '4', false],
              ['3 РАСЧЕТ КОЛИЧЕСТВА ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ ПРИ СЖИГАНИИ ТОПЛИВА', '5', false],
              ['3.1 Расчёт выбросов твёрдых частиц (зола)', '5', true],
              ['3.2 Расчёт выбросов диоксида серы (SO₂)', '5', true],
              ['3.3 Расчёт выбросов оксида углерода (CO)', '5', true],
              ['3.4 Расчёт выбросов диоксида азота (NO₂)', '5', true],
              ...(v2o5Row ? [['3.5 Расчёт выбросов пятиокиси ванадия (V₂O₅)', '5', true] as [string, string, boolean]] : []),
              ['4 АНАЛИЗ ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ', '6', false],
              [
                '4.1 Выявление веществ, обладающих эффектом суммации вредного воздействия, определение для них приведенных концентраций и валового выброса',
                '6',
                true,
              ],
              ['4.2 Определение доминирующего загрязняющего вещества', '6', true],
              ['4.3 Расчет нормативно допустимого выброса (НДВ)', '7', true],
              ['5 АНАЛИЗ ВЛИЯНИЯ ПРОЕКТИРУЕМОГО ОБЪЕКТА НА СОСТОЯНИЕ ОКРУЖАЮЩЕЙ СРЕДЫ', '8', false],
              ['5.1 Определение коэффициента опасности предприятия (КОП)', '8', true],
              ['5.2 Выбор и расчет санитарно-защитной зоны (СЗЗ)', '8', true],
              ['5.3 Расчет концентрации доминирующего вредного вещества в заданной точке местности', '9', true],
              ['6 РАСЧЕТ ЭКОНОМИЧЕСКОГО УЩЕРБА ОТ ЗАГРЯЗНЕНИЯ АТМОСФЕРНОГО ВОЗДУХА ВЫБРОСАМИ ПРОЕКТИРУЕМОГО ОБЪЕКТА', '10', false],
              ['6.1 Определение возможного ущерба народному хозяйству. Расчет возможного количества налогов и штрафов', '10', true],
              ['6.2 Определение фактического ущерба народному хозяйству с учетом природоохранных мероприятий', '10', true],
              ['7 РАСЧЕТ ЭКОНОМИЧЕСКОГО ЭФФЕКТА ОТ ПРИРОДООХРАННЫХ МЕРОПРИЯТИЙ', '11', false],
              ['ЗАКЛЮЧЕНИЕ', '12', false],
              ['СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ', '12', false],
              ['ПРИЛОЖЕНИЕ А. Графическая часть курсовой работы (Лист А3)', '13', false],
            ].map(([title, pg, isSub]) => (
              <div
                key={String(title)}
                className={`flex items-baseline justify-between gap-2 ${isSub ? 'pl-5 text-[10.5px]' : 'font-semibold'}`}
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
            является одной из ключевых задач инженерной экологии [1, с. 475]. Работающие на органическом топливе
            котельные установки выбрасывают в атмосферу твёрдые частицы (летучую золу и сажу), диоксид серы (SO₂),
            оксид углерода (CO), диоксид азота (NO₂){v2o5Row ? ' и пятиокись ванадия (V₂O₅)' : ''}. Целью
            курсовой работы является выполнение комплексного эколого-экономического обоснования проектируемой
            котельной установки в г. {city.name} с расчётом массовых и валовых выбросов, нормативов допустимых
            выбросов (НДВ), санитарно-защитной зоны (СЗЗ), полей приземных концентраций по ОНД-86,
            предотвращённого ущерба и хозрасчётного экономического эффекта от газоочистных мероприятий.
          </p>
          <p className="text-xs text-justify indent-7">
            Расчёты выполнены в соответствии с методикой учебного пособия Б. М. Хрусталёва «Теплоснабжение и
            вентиляция. Курсовое и дипломное проектирование» (Глава VI) [1], методикой ОНД-86 [2], СНиП II-33-75 /
            СНиП 23-01-99* [3] и гигиеническими нормативами ПДК загрязняющих веществ в воздухе населённых мест [4].
          </p>

          <h2 className="font-bold text-sm uppercase pt-1">1 ИСХОДНЫЕ ДАННЫЕ ОБЪЕКТА ПРОЕКТИРОВАНИЯ</h2>
          <p className="text-xs text-justify indent-7">
            Проектируемый объект — котельная установка, размещённая в г. {city.name} ({city.region}).
            Климатические характеристики района строительства приняты по СНиП II-33-75 и ОНД-86 [2; 3]:
            коэффициент температурной стратификации атмосферы A = {fmtTrim(city.A, 0)}, расчётная температура
            наружного воздуха самого жаркого месяца t<sub>в</sub> = {fmtNum(city.t_v, 1)} °C, среднегодовая
            скорость ветра u<sub>ср</sub> = {fmtNum(city.u_avg, 2)} м/с, коэффициент рельефа местности η<sub>р</sub> ={' '}
            {fmtNum(city.eta_p, 2)}. Топливо — «{fuel.name}» [1, табл. 6.12, с. 478], топка — {furnace.name.toLowerCase()},
            принятый газоочистной аппарат — {collector.name.toLowerCase()}.
          </p>

          <p className="text-xs font-semibold">Таблица 1.1 — Исходные данные по объекту, топливу и оборудованию</p>
          <table className="w-full table-fixed border-collapse border border-black text-[10px]">
            <colgroup>
              <col style={{ width: '50%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '19%' }} />
              <col style={{ width: '15%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-2 py-1 text-left">Показатель</th>
                <th className="border border-black px-2 py-1 text-center">Обозначение</th>
                <th className="border border-black px-2 py-1 text-center">Значение</th>
                <th className="border border-black px-2 py-1 text-center">Ед. изм.</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Годовой расход топлива', 'Bт', fmtTrim(inputs.fuelAnnual, 2), fuelUnitAnnual],
                ['Годовая продолжительность работы котельной', 'τ', fmtTrim(inputs.operatingHours, 0), 'ч/год'],
                ['Высота дымовой трубы', 'H', fmtTrim(inputs.stackHeight, 1), 'м'],
                ['Скорость выхода дымовых газов из устья трубы', 'w₀', fmtTrim(inputs.gasVelocity, 2), 'м/с'],
                ['Температура дымовых газов на выходе', 'tд', fmtTrim(inputs.flueGasTemp, 1), '°C'],
                [
                  'Координаты контрольной точки / Доля фона',
                  'X; Y / kф',
                  `${fmtTrim(inputs.controlPointX, 0)}; ${fmtTrim(inputs.controlPointY, 0)} / ${fmtNum(inputs.backgroundFraction, 2)}`,
                  'м / —',
                ],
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
                  <td className="border border-black px-2 py-0.5 text-center whitespace-nowrap">{sym}</td>
                  <td className="border border-black px-2 py-0.5 text-center font-semibold whitespace-nowrap">{val}</td>
                  <td className="border border-black px-2 py-0.5 text-center whitespace-nowrap">{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="text-xs font-semibold">
            Таблица 1.2 — Повторяемость направлений ветра в июле для г. {city.name} (СНиП II-33-75, P₀ = 12,5%) [3]
          </p>
          <table className="w-full table-fixed border-collapse border border-black text-[10px] text-center">
            <colgroup>
              <col style={{ width: '20%' }} />
              {WIND_DIRECTION_ORDER.map((d) => (
                <col key={d} style={{ width: '8.75%' }} />
              ))}
              <col style={{ width: '10%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1 py-1">Румб (откуда дует)</th>
                {WIND_DIRECTION_ORDER.map((d) => (
                  <th key={d} className="border border-black px-1 py-1">{WIND_DIRECTION_LABELS[d]}</th>
                ))}
                <th className="border border-black px-1 py-1">Сумма</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black px-1 py-1 font-semibold">Повторяемость P, %</td>
                {WIND_DIRECTION_ORDER.map((d) => (
                  <td key={d} className="border border-black px-1 py-1 whitespace-nowrap">{fmtNum(windRose[d], 1)}</td>
                ))}
                <td className="border border-black px-1 py-1 font-bold whitespace-nowrap">{fmtNum(calc.windRoseSum, 1)}</td>
              </tr>
            </tbody>
          </table>

          <ReportFigure svg={windOnlySvg} caption={`Рисунок 1.1 — Роза ветров по 8 румбам для г. ${city.name}`} />
        </GostSheet>

        {/* ЛИСТ 4: РАЗДЕЛ 2 — ТЕХНОЛОГИЧЕСКИЙ ПРОЦЕСС */}
        <GostSheet pageNum={4} docCode={docCode} testId="gost-sheet-sec2">
          <h2 className="font-bold text-sm uppercase">2 ОПИСАНИЕ ТЕХНОЛОГИЧЕСКОГО ПРОЦЕССА ОБЪЕКТА ПРОЕКТИРОВАНИЯ</h2>
          <p className="text-xs text-justify indent-7">
            Проектируемая котельная установка предназначена для теплоснабжения промышленных и жилищно-коммунальных
            потребителей с годовой продолжительностью работы τ = {fmtTrim(inputs.operatingHours, 0)} ч/год. В качестве
            топлива принято «{fuel.name}» с низшей теплотой сгорания Q<sub>н</sub><sup>р</sup> = {fmtNum(fuel.Qnp, 2)}{' '}
            {fuelUnitHeat} и теоретическим выходом дымовых газов L<sub>г</sub><sup>0</sup> = {fmtNum(fuel.Lg0, 2)}{' '}
            {fuelUnitLg0} [1, табл. 6.12]. Годовой расход топлива составляет B<sub>т</sub> = {fmtTrim(inputs.fuelAnnual, 2)}{' '}
            {fuelUnitAnnual}, расчётная тепловая мощность котельной — Q<sub>р</sub> = {fmtNum(section3.Q_p_MW, 3)} МВт.
          </p>
          <p className="text-xs text-justify indent-7">
            Сжигание топлива организовано в топочном устройстве ({furnace.name.toLowerCase()}) при коэффициенте избытка
            воздуха α = {fmtNum(furnace.alpha, 2)}. При горении органической и минеральной массы топлива образуются
            дымовые газы объёмным расходом L<sub>д</sub> = {fmtNum(section4.L_d, 3)} м³/с (при температуре t<sub>д</sub> ={' '}
            {fmtTrim(inputs.flueGasTemp, 1)} °C). Вследствие химического и механического недожога (q₃ ={' '}
            {fmtNum(furnace.q3, 2)}%, q₄ = {fmtNum(furnace.q4, 1)}%) в газовый тракт поступают:
            {fuel.isGas
              ? ' оксид углерода (CO) и диоксид азота (NO₂); твёрдые частицы золы при сжигании природного газа не образуются.'
              : ` летучая зола (доля уноса f = ${fmtTrim(furnace.f, 4)}), диоксид серы SO₂ (Sᵖ = ${fmtNum(fuel.Sp, 2)}%), оксид углерода CO, оксиды азота в пересчёте на NO₂${v2o5Row ? ' и пятиокись ванадия V₂O₅' : ''}.`}
          </p>
          <p className="text-xs text-justify indent-7">
            Для снижения антропогенной нагрузки на атмосферу перед дымососом установлен газоочистной аппарат:{' '}
            {collector.name.toLowerCase()} (степень улавливания твёрдых частиц η<sub>з</sub> ={' '}
            {fmtNum(collector.etaAsh * 100, 1)}%, попутное улавливание SO₂ η&quot;<sub>SO₂</sub> ={' '}
            {fmtNum(collector.etaSO2_collector * 100, 1)}%, гидравлическое сопротивление ΔP ={' '}
            {fmtTrim(collector.deltaP, 0)} Па). Очищенные дымовые газы выбрасываются через дымовую трубу высотой
            H = {fmtTrim(inputs.stackHeight, 1)} м, диаметром устья D = {fmtNum(section4.D_stack, 3)} м со скоростью
            w₀ = {fmtTrim(inputs.gasVelocity, 2)} м/с.
          </p>

          <ReportFigure svg={boilerSvg} caption="Рисунок 2.1 — Принципиальная технологическая схема котельной и газоочистки" />
        </GostSheet>

        {/* ЛИСТ 5: РАЗДЕЛ 3 — ВЫБРОСЫ ЗВ */}
        <GostSheet pageNum={5} docCode={docCode} testId="gost-sheet-sec3">
          <h2 className="font-bold text-sm uppercase">
            3 РАСЧЕТ КОЛИЧЕСТВА ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ ПРИ СЖИГАНИИ ТОПЛИВА
          </h2>
          <p className="text-xs text-justify indent-7">
            Расчёт массовых (г/с) и валовых (т/год) выбросов загрязняющих веществ выполнен балансовым методом [1, с. 476–480].
            Предварительно определяются секундный B<sub>с</sub>, часовой B<sub>ч</sub> расходы топлива и тепловая
            производительность котлоагрегата Q<sub>p</sub>:
          </p>
          <FormulaBlock
            num="3.1"
            legend={
              <>
                где B<sub>т</sub> = {fmtTrim(inputs.fuelAnnual, 2)} {fuelUnitAnnual} — годовой расход топлива;
                τ = {fmtTrim(inputs.operatingHours, 0)} ч/год — годовой фонд рабочего времени котельной.
              </>
            }
          >
            B<sub>с</sub> = <Frac num={<>B<sub>т</sub> · 10⁶</>} den={<>τ · 3600</>} /> ={' '}
            <Frac num={<>{fmtTrim(inputs.fuelAnnual, 2)} · 10⁶</>} den={<>{fmtTrim(inputs.operatingHours, 0)} · 3600</>} /> ={' '}
            <strong>{fmtNum(section3.B_sec, 4)} {fuelUnitSec}</strong>;{' '}
            B<sub>ч</sub> = <Frac num={<>B<sub>т</sub> · 10³</>} den="τ" /> ={' '}
            <strong>{fmtNum(section3.B_hour, 2)} {fuelUnitHour}</strong>
          </FormulaBlock>
          <FormulaBlock
            num="3.2"
            legend={
              <>
                где Q<sub>н</sub><sup>р</sup> = {fmtNum(fuel.Qnp, 2)} {fuelUnitHeat} — низшая теплота сгорания топлива на рабочую массу [1, с. 478].
              </>
            }
          >
            Q<sub>p</sub> = Q<sub>н</sub><sup>р</sup> · B<sub>с</sub> = {fmtNum(fuel.Qnp, 2)} · {fmtNum(section3.B_sec, 2)} ={' '}
            <strong>{fmtNum(section3.Q_p_kW, 1)} кВт = {fmtNum(section3.Q_p_MW, 3)} МВт</strong>
          </FormulaBlock>

          {ashRow && (
            <>
              <h3 className="font-bold text-xs pt-0.5">3.1 Расчёт выбросов твёрдых частиц (зола)</h3>
              <FormulaBlock
                num="3.3"
                legend={
                  <>
                    где A<sup>р</sup> = {fmtNum(fuel.Ap, 1)}% — зольность рабочей массы топлива; f = {fmtTrim(furnace.f, 4)} —
                    доля летучей золы, уносимой дымовыми газами; η<sub>з</sub> = {fmtNum(collector.etaAsh, 2)} —
                    степень очистки газов в аппарате ({collector.shortName}) [1, с. 477].
                  </>
                }
              >
                M<sub>тв</sub> = B<sub>с</sub> · A<sup>р</sup> · f · (1 − η<sub>з</sub>) ={' '}
                {fmtNum(section3.B_sec, 2)} · {fmtNum(fuel.Ap, 1)} · {fmtTrim(furnace.f, 4)} · (1 − {fmtNum(collector.etaAsh, 2)}) ={' '}
                <strong>{fmtNum(ashRow.M_gs, 4)} г/с</strong>;{' '}
                M&apos;<sub>тв</sub> = <strong>{fmtNum(ashRow.M_tpy, 2)} т/год</strong> (без очистки{' '}
                {fmtNum(ashRow.M_tpy_noCleanup, 2)} т/год)
              </FormulaBlock>
            </>
          )}

          {so2Row && (
            <>
              <h3 className="font-bold text-xs pt-0.5">3.2 Расчёт выбросов диоксида серы (SO₂)</h3>
              <FormulaBlock
                num="3.4"
                legend={
                  <>
                    где S<sup>р</sup> = {fmtNum(fuel.Sp, 2)}% — содержание серы в топливе; η&apos;<sub>SO₂</sub> ={' '}
                    {fmtNum(furnace.etaSO2_furnace, 2)} — доля оксидов серы, связываемых летучей золой в топке;
                    η&quot;<sub>SO₂</sub> = {fmtNum(collector.etaSO2_collector, 2)} — доля SO₂, улавливаемая в газоочистке [1, с. 477].
                  </>
                }
              >
                M<sub>SO₂</sub> = 0,02 · B<sub>с</sub> · S<sup>р</sup> · (1 − η&apos;<sub>SO₂</sub>) · (1 − η&quot;<sub>SO₂</sub>) ={' '}
                0,02 · {fmtNum(section3.B_sec, 2)} · {fmtNum(fuel.Sp, 2)} · (1 − {fmtNum(furnace.etaSO2_furnace, 2)}) · (1 − {fmtNum(collector.etaSO2_collector, 2)}) ={' '}
                <strong>{fmtNum(so2Row.M_gs, 4)} г/с</strong>;{' '}
                M&apos;<sub>SO₂</sub> = <strong>{fmtNum(so2Row.M_tpy, 2)} т/год</strong>
              </FormulaBlock>
            </>
          )}

          {coRow && (
            <>
              <h3 className="font-bold text-xs pt-0.5">3.3 Расчёт выбросов оксида углерода (CO)</h3>
              <FormulaBlock
                num="3.5"
                legend={
                  <>
                    где q₃ = {fmtNum(furnace.q3, 2)}% — потери теплоты вследствие химической неполноты сгорания;
                    R = {fmtNum(furnace.R, 1)} — коэффициент доли потерь от CO; q₄ = {fmtNum(furnace.q4, 1)}% —
                    потери от механической неполноты сгорания [1, с. 479].
                  </>
                }
              >
                C<sub>CO</sub> = q₃ · R · Q<sub>н</sub><sup>р</sup> = {fmtNum(furnace.q3, 2)} · {fmtNum(furnace.R, 1)} · {fmtNum(fuel.Qnp, 2)} ={' '}
                <strong>{fmtNum(section3.C_CO_kgPerT, 3)} кг/т</strong>;{' '}
                M<sub>CO</sub> = 0,001 · {fmtNum(section3.B_sec, 2)} · {fmtNum(section3.C_CO_kgPerT, 3)} · (1 − <Frac num={fmtNum(furnace.q4, 1)} den="100" />) ={' '}
                <strong>{fmtNum(coRow.M_gs, 4)} г/с</strong> (<strong>{fmtNum(coRow.M_tpy, 2)} т/год</strong>)
              </FormulaBlock>
            </>
          )}

          {no2Row && (
            <>
              <h3 className="font-bold text-xs pt-0.5">3.4 Расчёт выбросов диоксида азота (NO₂)</h3>
              <FormulaBlock
                num="3.6"
                legend={
                  <>
                    где K<sub>NO₂</sub> = {fmtNum(section3.K_NO2, 3)} кг/ГДж — удельный параметр образования оксидов азота
                    по рис. 6.2 (кривая {fuel.kNo2Curve}) при Q<sub>p</sub> = {fmtNum(section3.Q_p_MW, 2)} МВт; β ={' '}
                    {fmtNum(furnace.beta, 2)} — коэффициент снижения выбросов NOₓ [1, с. 480].
                  </>
                }
              >
                M<sub>NO₂</sub> = 0,001 · B<sub>с</sub> · Q<sub>н</sub><sup>р</sup> · K<sub>NO₂</sub> · (1 − β) ={' '}
                0,001 · {fmtNum(section3.B_sec, 2)} · {fmtNum(fuel.Qnp, 2)} · {fmtNum(section3.K_NO2, 3)} · (1 − {fmtNum(furnace.beta, 2)}) ={' '}
                <strong>{fmtNum(no2Row.M_gs, 4)} г/с</strong>;{' '}
                M&apos;<sub>NO₂</sub> = <strong>{fmtNum(no2Row.M_tpy, 2)} т/год</strong>
              </FormulaBlock>
            </>
          )}

          {v2o5Row && (
            <>
              <h3 className="font-bold text-xs pt-0.5">3.5 Расчёт выбросов пятиокиси ванадия (V₂O₅)</h3>
              <FormulaBlock num="3.7">
                M<sub>V₂O₅</sub> = <Frac num={<>B<sub>с</sub> · q<sub>V₂O₅</sub> · (1 − 0,5·η<sub>з</sub>)</>} den="10⁶" /> ={' '}
                <strong>{fmtNum(v2o5Row.M_gs, 5)} г/с</strong> (<strong>{fmtNum(v2o5Row.M_tpy, 3)} т/год</strong>)
              </FormulaBlock>
            </>
          )}

          <ReportFigure svg={kNo2Svg} caption="Рисунок 3.1 — Определение удельного выброса K_NO₂ по тепловой мощности Q_p (рис. 6.2) [1]" />

          <p className="text-xs font-semibold">Таблица 3.1 — Сводная ведомость выбросов загрязняющих веществ</p>
          <table className="w-full table-fixed border-collapse border border-black text-[10px]">
            <colgroup>
              <col style={{ width: '28%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '13%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Загрязняющее вещество</th>
                <th className="border border-black px-1 py-1 text-center">Класс</th>
                <th className="border border-black px-1 py-1 text-center">ПДКмр, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">ПДКсс, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">Без оч., т/год</th>
                <th className="border border-black px-1 py-1 text-center">M, г/с</th>
                <th className="border border-black px-1 py-1 text-center">M&apos;, т/год</th>
              </tr>
            </thead>
            <tbody>
              {section3.pollutants.map((p) => (
                <tr key={p.id}>
                  <td className="border border-black px-1.5 py-1">{p.name} ({p.formula})</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{p.hazardClass}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtTrim(p.pdkMr, 3)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtTrim(p.pdkSs, 3)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.M_tpy_noCleanup, 2)}</td>
                  <td className="border border-black px-1 py-1 text-center font-semibold whitespace-nowrap">{fmtNum(p.M_gs, 4)}</td>
                  <td className="border border-black px-1 py-1 text-center font-semibold whitespace-nowrap">{fmtNum(p.M_tpy, 2)}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-bold">
                <td className="border border-black px-1.5 py-1" colSpan={4}>Итого выбросов по котельной</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section3.totalM_noCleanup_tpy, 2)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section3.totalM_gs, 4)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section3.totalM_tpy, 2)}</td>
              </tr>
            </tbody>
          </table>
        </GostSheet>

        {/* ЛИСТ 6: РАЗДЕЛ 4 (4.1 и 4.2) */}
        <GostSheet pageNum={6} docCode={docCode} testId="gost-sheet-sec4-part1">
          <h2 className="font-bold text-sm uppercase">4 АНАЛИЗ ВЫБРОСОВ ЗАГРЯЗНЯЮЩИХ ВЕЩЕСТВ В АТМОСФЕРУ</h2>
          <h3 className="font-bold text-xs">
            4.1 Выявление веществ, обладающих эффектом суммации вредного воздействия, определение для них приведенных концентраций и валового выброса
          </h3>
          <p className="text-xs text-justify indent-7">
            Для анализа условий рассеивания выбросов предварительно определяются гигиенические нормативы всех
            ингредиентов (таблица 4.1), а также секундный и годовой объёмный расход дымовых газов L<sub>д</sub> и
            L<sub>д.год</sub> [1, с. 481; 4]:
          </p>

          <p className="text-xs font-semibold">Таблица 4.1 — Гигиенические нормативы и параметры загрязняющих веществ</p>
          <table className="w-full table-fixed border-collapse border border-black text-[10px]">
            <colgroup>
              <col style={{ width: '28%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '15%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Загрязняющее вещество</th>
                <th className="border border-black px-1 py-1 text-center">Кл. оп.</th>
                <th className="border border-black px-1 py-1 text-center">ПДКмр, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">ПДКсс, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">Cф, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">Коэф. F</th>
              </tr>
            </thead>
            <tbody>
              {section3.pollutants.map((p) => (
                <tr key={p.id}>
                  <td className="border border-black px-1.5 py-1">{p.name} ({p.formula})</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{p.hazardClass}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtTrim(p.pdkMr, 3)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtTrim(p.pdkSs, 3)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.cBackground, 4)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.F, 1)}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-semibold">
                <td className="border border-black px-1.5 py-1">Гр. суммации №7 (NO₂ + SO₂)</td>
                <td className="border border-black px-1 py-1 text-center">2+3</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtTrim(section4.group7.pdkMr, 3)}</td>
                <td className="border border-black px-1 py-1 text-center">—</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.cBackground, 4)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">1,0</td>
              </tr>
            </tbody>
          </table>

          <FormulaBlock
            num="4.1"
            legend={
              <>
                где α = {fmtNum(furnace.alpha, 2)} — коэффициент избытка воздуха; L<sub>г</sub><sup>0</sup> = {fmtNum(fuel.Lg0, 2)}{' '}
                {fuelUnitLg0} — теоретический объём дымовых газов; t<sub>д</sub> = {fmtTrim(inputs.flueGasTemp, 1)} °C —
                температура уходящих газов.
              </>
            }
          >
            L<sub>д</sub> = α · L<sub>г</sub><sup>0</sup> · <Frac num={<>273 + t<sub>д</sub></>} den="293" /> · B<sub>с</sub> · 10⁻³ ={' '}
            <strong>{fmtNum(section4.L_d, 3)} м³/с</strong>;{' '}
            L<sub>д.год</sub> = 3600 · τ · L<sub>д</sub> = <strong>{fmtNum(section4.L_d_annual, 0)} м³/год</strong>
          </FormulaBlock>
          <FormulaBlock
            num="4.2"
            legend={
              <>
                где C<sub>i</sub> = 1000 · M<sub>i</sub> / L<sub>д</sub> — начальная концентрация вещества в устье
                дымовой трубы, мг/м³ (или M<sub>i</sub> / L<sub>д</sub>, г/м³). Среди продуктов сгорания эффектом
                суммации вредного воздействия обладает группа №7 (диоксид азота NO₂ и диоксид серы SO₂) [1; 2].
              </>
            }
          >
            C<sub>п</sub> = C<sub>NO₂</sub> + C<sub>SO₂</sub> · <Frac num={<>ПДК<sub>NO₂</sub></>} den={<>ПДК<sub>SO₂</sub></>} /> ={' '}
            {no2Row ? fmtNum(no2Row.C_mgm3, 1) : '0'} + {so2Row ? fmtNum(so2Row.C_mgm3, 1) : '0'} · <Frac num="0,085" den="0,5" /> ={' '}
            <strong>{fmtNum(section4.group7.C_p_mgm3, 1)} мг/м³</strong> (<strong>{fmtNum(section4.group7.C_p_gm3, 4)} г/м³</strong>)
          </FormulaBlock>
          <FormulaBlock num="4.3">
            M<sub>п</sub> = M<sub>NO₂</sub> + M<sub>SO₂</sub> · <Frac num="0,085" den="0,5" /> ={' '}
            <strong>{fmtNum(section4.group7.M_p_gs, 4)} г/с</strong>;{' '}
            M&apos;<sub>п</sub> = 3,6 · 10⁻³ · M<sub>п</sub> · τ = <strong>{fmtNum(section4.group7.M_p_tpy, 2)} т/год</strong>
          </FormulaBlock>

          <h3 className="font-bold text-xs pt-1">4.2 Определение доминирующего загрязняющего вещества</h3>
          <p className="text-xs text-justify indent-7">
            Оценка относительной опасности выбросов выполняется по необходимому расходу воздуха на разбавление
            L<sub>пi</sub>, кратности превышения ПДК в устье трубы R<sub>i</sub> и комплексному показателю Π<sub>i</sub>:
          </p>
          <FormulaBlock
            num="4.4"
            legend={
              <>
                где w₀ = {fmtNum(inputs.gasVelocity, 2)} м/с — скорость газов на выходе из трубы; H = {fmtTrim(inputs.stackHeight, 1)} м —
                высота трубы; D = {fmtNum(section4.D_stack, 3)} м — расчётный диаметр устья трубы.
              </>
            }
          >
            D = <Frac num="2" den="1" /> · √(<Frac num={<>L<sub>д</sub></>} den={<>π · w₀</>} />) ={' '}
            <strong>{fmtNum(section4.D_stack, 3)} м</strong>;{' '}
            L<sub>пi</sub> = <Frac num={<>1000 · M<sub>i</sub></>} den={<>ПДК<sub>мрi</sub></>} />;{' '}
            R<sub>i</sub> = <Frac num="D" den="H + D" /> · <Frac num={<>C<sub>i</sub></>} den={<>ПДК<sub>мрi</sub></>} />;{' '}
            Π<sub>i</sub> = L<sub>пi</sub> · R<sub>i</sub>
          </FormulaBlock>
          <p className="text-xs text-justify indent-7">
            В результате сопоставления комплексных показателей Π<sub>i</sub> по отдельным веществам и группе
            суммации №7 (таблица 4.2) доминирующим загрязняющим веществом принимается{' '}
            <strong>{section4.dominant.name} ({section4.dominant.formula})</strong> с максимальным значением
            Π<sub>max</sub> = <strong>{fmtNum(section4.dominant.Pi, 0)} м³/с</strong>.
          </p>
        </GostSheet>

        {/* ЛИСТ 7: РАЗДЕЛ 4 (4.3 — НДВ И ТАБЛИЦА 4.2) */}
        <GostSheet pageNum={7} docCode={docCode} testId="gost-sheet-sec4-ndv">
          <h3 className="font-bold text-xs">4.3 Расчет нормативно допустимого выброса (НДВ)</h3>
          <p className="text-xs text-justify indent-7">
            Расчёт нормативов допустимого выброса выполняется по формулам методики ОНД-86 [1, с. 482; 2]:
          </p>
          <FormulaBlock
            num="4.5"
            legend={
              <>
                где t<sub>д</sub> = {fmtTrim(inputs.flueGasTemp, 1)} °C — температура дымовых газов; t<sub>в</sub> ={' '}
                {fmtNum(city.t_v, 1)} °C — температура наружного воздуха самого жаркого месяца; Δt = {fmtNum(section4.deltaT, 1)} °C.
              </>
            }
          >
            Δt = t<sub>д</sub> − t<sub>в</sub> = {fmtTrim(inputs.flueGasTemp, 1)} − {fmtNum(city.t_v, 1)} ={' '}
            <strong>{fmtNum(section4.deltaT, 1)} °C</strong>;{' '}
            f = <Frac num={<>1000 · w₀² · D</>} den={<>H² · Δt</>} /> = <strong>{fmtNum(section4.f_param, 3)}</strong>;{' '}
            v<sub>м</sub> = 0,65 · ∛(<Frac num={<>L<sub>д</sub> · Δt</>} den="H" />) = <strong>{fmtNum(section4.v_m, 3)} м/с</strong>
          </FormulaBlock>
          <FormulaBlock
            num="4.6"
            legend={
              <>
                где m = {fmtNum(section4.m_coef, 3)} и n = {fmtNum(section4.n_coef, 3)} — безразмерные коэффициенты
                условий выхода газовоздушной смеси; A = {fmtTrim(city.A, 0)} — коэффициент стратификации атмосферы;
                η<sub>р</sub> = {fmtNum(city.eta_p, 2)} — коэффициент рельефа; K<sub>р</sub> = {fmtNum(section4.K_p_gas, 3)} —
                комплексный показатель условий рассеивания при F = 1,0.
              </>
            }
          >
            m = <Frac num="1" den={<>0,67 + 0,1·√f + 0,34·∛f</>} /> = <strong>{fmtNum(section4.m_coef, 3)}</strong>;{' '}
            n = <strong>{fmtNum(section4.n_coef, 3)}</strong>;{' '}
            K<sub>р</sub> = <Frac num={<>H² · ∛(L<sub>д</sub> · Δt)</>} den={<>A · m · n · η<sub>р</sub></>} /> ={' '}
            <strong>{fmtNum(section4.K_p_gas, 3)}</strong>
          </FormulaBlock>
          <FormulaBlock
            num="4.7"
            legend={
              <>
                где ПДК<sub>мрi</sub> и C<sub>фi</sub> = {fmtNum(inputs.backgroundFraction, 2)}·ПДК<sub>мрi</sub> —
                предельно допустимая и фоновая концентрации; F<sub>i</sub> — безразмерный коэффициент оседания частиц;
                C<sub>НДВ,i</sub> = НДВ<sub>i</sub> / L<sub>д</sub> — допустимая концентрация в устье дымовой трубы, г/м³.
              </>
            }
          >
            НДВ<sub>i</sub> = <Frac num={<>(ПДК<sub>мрi</sub> − C<sub>фi</sub>) · H² · ∛(L<sub>д</sub> · Δt)</>} den={<>A · F<sub>i</sub> · m · n · η<sub>р</sub></>} />;{' '}
            НДВ&apos;<sub>i</sub> = 3,6 · 10⁻³ · НДВ<sub>i</sub> · τ;{' '}
            C<sub>НДВ,i</sub> = <Frac num={<>НДВ<sub>i</sub></>} den={<>L<sub>д</sub></>} />
          </FormulaBlock>

          <p className="text-xs font-semibold">Таблица 4.2 — Сравнительный анализ фактических выбросов и нормативов допустимого выброса (НДВ)</p>
          <table className="w-full table-fixed border-collapse border border-black text-[9.5px]">
            <colgroup>
              <col style={{ width: '16%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1 py-1 text-left">Вещество</th>
                <th className="border border-black px-1 py-1 text-center">M, г/с</th>
                <th className="border border-black px-1 py-1 text-center">C, г/м³</th>
                <th className="border border-black px-1 py-1 text-center">Lп, м³/с</th>
                <th className="border border-black px-1 py-1 text-center">Π, м³/с</th>
                <th className="border border-black px-1 py-1 text-center">НДВ, г/с</th>
                <th className="border border-black px-1 py-1 text-center">НДВ&apos;, т/г</th>
                <th className="border border-black px-1 py-1 text-center">Cндв, г/м³</th>
                <th className="border border-black px-1 py-1 text-center">Собл. НДВ</th>
              </tr>
            </thead>
            <tbody>
              {section3.pollutants.map((p) => (
                <tr key={p.id}>
                  <td className="border border-black px-1 py-1 font-medium">{p.formula}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.M_gs, 4)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.C_gm3, 4)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.L_pi, 0)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.Pi_i, 0)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.ndv_gs, 3)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.ndv_tpy, 2)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(p.C_ndv_gm3, 3)}</td>
                  <td className="border border-black px-1 py-1 text-center font-semibold whitespace-nowrap">
                    {p.isNdvCompliant ? 'Соблюдено' : `+${fmtNum(p.excess_tpy, 2)} т/г`}
                  </td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-semibold">
                <td className="border border-black px-1 py-1">Гр. №7 (NO₂+SO₂)</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.M_p_gs, 4)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.C_p_gm3, 4)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.L_p, 0)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.Pi_p, 0)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.ndv_gs, 3)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.ndv_tpy, 2)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section4.group7.C_ndv_gm3, 3)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">
                  {section4.group7.isNdvCompliant ? 'Соблюдено' : 'Превышено'}
                </td>
              </tr>
            </tbody>
          </table>
        </GostSheet>

        {/* ЛИСТ 8: РАЗДЕЛ 5 (5.1 КОП И 5.2 СЗЗ) */}
        <GostSheet pageNum={8} docCode={docCode} testId="gost-sheet-sec5-szz">
          <h2 className="font-bold text-sm uppercase">
            5 АНАЛИЗ ВЛИЯНИЯ ПРОЕКТИРУЕМОГО ОБЪЕКТА НА СОСТОЯНИЕ ОКРУЖАЮЩЕЙ СРЕДЫ
          </h2>
          <h3 className="font-bold text-xs">5.1 Определение коэффициента опасности предприятия (КОП)</h3>
          <p className="text-xs text-justify indent-7">
            Категория опасности предприятия рассчитывается по сумме отношений годовых валовых выбросов M&apos;<sub>i</sub> (т/год)
            к среднесуточным предельно допустимым концентрациям ПДК<sub>ссi</sub> (мг/м³) с учётом безразмерной константы
            класса опасности α<sub>i</sub> (учитываются вещества при M&apos;<sub>i</sub> / ПДК<sub>ссi</sub> &gt; 1) [1, с. 483]:
          </p>
          <FormulaBlock num="5.1">
            КОП = ∑ (<Frac num={<>M&apos;<sub>i</sub></>} den={<>ПДК<sub>ссi</sub></>} />)<sup>α<sub>i</sub></sup> = {kopTerms || '0'} ={' '}
            <strong>{fmtNum(section5.KOP, 1)}</strong> ⇒ <strong>{section5.hazardCategory} категория</strong> (базовая СЗЗ l₀ ={' '}
            <strong>{section5.l0} м</strong>)
          </FormulaBlock>

          <p className="text-xs font-semibold">Таблица 5.1 — Классификация категорий опасности предприятия и базовая СЗЗ [4]</p>
          <table className="w-full table-fixed border-collapse border border-black text-[9.5px] text-center">
            <colgroup>
              <col style={{ width: '25%' }} />
              <col style={{ width: '25%' }} />
              <col style={{ width: '25%' }} />
              <col style={{ width: '25%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-0.5">Категория опасности</th>
                <th className="border border-black px-1.5 py-0.5">Значение КОП</th>
                <th className="border border-black px-1.5 py-0.5">Базовая СЗЗ l₀, м</th>
                <th className="border border-black px-1.5 py-0.5">Принято по объекту</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['I категория', 'КОП > 10⁶', '1000', section5.hazardCategory === 'I'],
                ['II категория', '10⁴ < КОП ≤ 10⁶', '500', section5.hazardCategory === 'II'],
                ['III категория', '10³ < КОП ≤ 10⁴', '300', section5.hazardCategory === 'III'],
                ['IV категория', 'КОП ≤ 10³', '100', section5.hazardCategory === 'IV'],
              ].map(([cat, rng, l0val, isCur]) => (
                <tr key={String(cat)} className={isCur ? 'bg-blue-50 font-bold' : ''}>
                  <td className="border border-black px-1.5 py-0.5">{cat}</td>
                  <td className="border border-black px-1.5 py-0.5 whitespace-nowrap">{rng}</td>
                  <td className="border border-black px-1.5 py-0.5 whitespace-nowrap">{l0val}</td>
                  <td className="border border-black px-1.5 py-0.5">{isCur ? `Да (КОП = ${fmtNum(section5.KOP, 1)})` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3 className="font-bold text-xs pt-0.5">5.2 Выбор и расчет санитарно-защитной зоны (СЗЗ)</h3>
          <p className="text-xs text-justify indent-7">
            Повторяемость розы ветров P (%) характеризует направление, <strong>откуда</strong> дует ветер [3], поэтому
            перенос дымового факела и граница СЗЗ откладываются в <strong>противоположном</strong> румбе: при ветре со
            стороны «{bestSzzRhomb.windSourceLabel}» (P = {fmtNum(bestSzzRhomb.P_percent, 1)}%) расчётная граница на румбе{' '}
            «{bestSzzRhomb.label}» равна l<sub>р</sub> = {section5.l0} · {fmtNum(bestSzzRhomb.P_percent, 1)} / 12,5 ={' '}
            {fmtNum(bestSzzRhomb.l_p, 1)} м. При P ≤ P₀ (12,5%) принимается l<sub>прин</sub> = l₀ [1, с. 484].
          </p>

          <p className="text-xs font-semibold">Таблица 5.2 — Расчёт размеров санитарно-защитной зоны (СЗЗ) на противоположных румбах</p>
          <table className="w-full table-fixed border-collapse border border-black text-[9.5px] text-center">
            <colgroup>
              <col style={{ width: '16%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '15%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1 py-0.5">Граница СЗЗ</th>
                <th className="border border-black px-1 py-0.5">Ветер ОТКУДА</th>
                <th className="border border-black px-1 py-0.5">P, %</th>
                <th className="border border-black px-1 py-0.5">P₀, %</th>
                <th className="border border-black px-1 py-0.5">Базовая l₀, м</th>
                <th className="border border-black px-1 py-0.5">Расч. lр, м</th>
                <th className="border border-black px-1 py-0.5">Прин. lприн, м</th>
              </tr>
            </thead>
            <tbody>
              {section5.szzRose.map((row) => (
                <tr key={row.direction}>
                  <td className="border border-black px-1 py-0.5 font-semibold">{row.label}</td>
                  <td className="border border-black px-1 py-0.5">{row.windSourceLabel}</td>
                  <td className="border border-black px-1 py-0.5 whitespace-nowrap">{fmtNum(row.P_percent, 1)}</td>
                  <td className="border border-black px-1 py-0.5 whitespace-nowrap">{fmtNum(row.P0_percent, 1)}</td>
                  <td className="border border-black px-1 py-0.5 whitespace-nowrap">{fmtTrim(row.l0, 0)}</td>
                  <td className="border border-black px-1 py-0.5 whitespace-nowrap">{fmtNum(row.l_p, 1)}</td>
                  <td className="border border-black px-1 py-0.5 font-bold whitespace-nowrap">{fmtNum(row.l_adopted, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportFigure svg={windRoseSzzSvg} caption="Рисунок 5.1 — Расчетная санитарно-защитная зона (СЗЗ) по направлениям переноса факела" />
        </GostSheet>

        {/* ЛИСТ 9: РАЗДЕЛ 5 (5.3 — РАССЕИВАНИЕ ПО ОНД-86) */}
        <GostSheet pageNum={9} docCode={docCode} testId="gost-sheet-sec5-ond86">
          <h3 className="font-bold text-xs">
            5.3 Расчет концентрации доминирующего вредного вещества в заданной точке местности ({section4.dominant.formula})
          </h3>
          <p className="text-xs text-justify indent-7">
            Расчёт приземных концентраций выполняется по методике ОНД-86 [2] для ведущего фактора загрязнения —{' '}
            {section4.dominant.name} ({section4.dominant.formula}) при M = {fmtNum(section4.dominant.M_gs, 4)} г/с,
            F = {fmtNum(section4.dominant.F, 1)}, ПДК<sub>мр</sub> = {fmtNum(section4.dominant.pdkMr, 3)} мг/м³, C<sub>ф</sub> ={' '}
            {fmtNum(section4.dominant.cBackground, 4)} мг/м³, а также для всех выбрасываемых веществ в контрольной точке
            (X = {fmtTrim(inputs.controlPointX, 0)} м; Y = {fmtTrim(inputs.controlPointY, 0)} м) (таблица 5.3):
          </p>
          <FormulaBlock num="5.2">
            u<sub>м</sub> = <strong>{fmtNum(section5.u_m, 3)} м/с</strong>;{' '}
            d = <strong>{fmtNum(section5.d_coef, 3)}</strong>;{' '}
            X<sub>м</sub> = <Frac num="5 − F" den="4" /> · d · H ={' '}
            <Frac num={<>5 − {fmtNum(section4.dominant.F, 1)}</>} den="4" /> · {fmtNum(section5.d_coef, 3)} · {fmtTrim(inputs.stackHeight, 1)} ={' '}
            <strong>{fmtNum(section5.X_m, 1)} м</strong>
          </FormulaBlock>
          <FormulaBlock num="5.3">
            C<sub>м</sub> = <Frac num={<>A · M · F · m · n · η<sub>р</sub></>} den={<>H² · ∛(L<sub>д</sub> · Δt)</>} /> ={' '}
            <Frac
              num={<>{fmtTrim(city.A, 0)} · {fmtNum(section4.dominant.M_gs, 4)} · {fmtNum(section4.dominant.F, 1)} · {fmtNum(section4.m_coef, 3)} · {fmtNum(section4.n_coef, 3)} · {fmtNum(city.eta_p, 2)}</>}
              den={<>{fmtTrim(inputs.stackHeight, 1)}² · ∛({fmtNum(section4.L_d, 3)} · {fmtNum(section4.deltaT, 1)})</>}
            /> = <strong>{fmtNum(section5.C_m, 4)} мг/м³</strong>;{' '}
            C<sub>м</sub> + C<sub>ф</sub> = <strong>{fmtNum(section5.C_m_withBg, 4)} мг/м³</strong>{' '}
            {section5.isCmCompliant ? '≤' : '>'} ПДК<sub>мр</sub> = {fmtNum(section4.dominant.pdkMr, 3)} мг/м³
          </FormulaBlock>
          <FormulaBlock num="5.4">
            <Frac num="X" den={<>X<sub>м</sub></>} /> = {fmtNum(section5.xRatio, 3)}; S₁ = {fmtNum(section5.S1, 3)};{' '}
            C<sub>x</sub> = S₁ · C<sub>м</sub> = <strong>{fmtNum(section5.C_x, 4)} мг/м³</strong>;{' '}
            t<sub>y</sub> = <Frac num={<>u · Y²</>} den="X²" /> = {fmtNum(section5.t_y, 3)}; S₂ = {fmtNum(section5.S2, 3)};{' '}
            C<sub>действ</sub> = S₂ · C<sub>x</sub> + C<sub>ф</sub> = <strong>{fmtNum(section5.C_actual, 4)} мг/м³</strong> ({fmtNum(section5.pdkRatioPercent, 1)}% ПДК)
          </FormulaBlock>

          <p className="text-xs font-semibold">
            Таблица 5.3 — Приземные концентрации в точке местности ({fmtTrim(inputs.controlPointX, 0)}; {fmtTrim(inputs.controlPointY, 0)}) м по всем веществам
          </p>
          <table className="w-full table-fixed border-collapse border border-black text-[9.5px]">
            <colgroup>
              <col style={{ width: '17%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1 py-1 text-left">Вещество</th>
                <th className="border border-black px-1 py-1 text-center">Cм, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">Xм, м</th>
                <th className="border border-black px-1 py-1 text-center">Cx, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">Cy, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">Cф, мг/м³</th>
                <th className="border border-black px-1 py-1 text-center">Cдейств</th>
                <th className="border border-black px-1 py-1 text-center">ПДКмр</th>
                <th className="border border-black px-1 py-1 text-center">Доля ПДК</th>
              </tr>
            </thead>
            <tbody>
              {section5.pointConcentrations.map((row) => (
                <tr key={row.id} className={row.isDominant ? 'bg-blue-50 font-semibold' : ''}>
                  <td className="border border-black px-1 py-0.5">{row.formula}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtNum(row.C_m, 4)}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtNum(row.X_m, 1)}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtNum(row.C_x, 4)}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtNum(row.C_y, 4)}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtNum(row.cBackground, 4)}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtNum(row.C_actual, 4)}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtTrim(row.pdkMr, 3)}</td>
                  <td className="border border-black px-1 py-0.5 text-center whitespace-nowrap">{fmtNum(row.pdkRatioPercent, 1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportFigure svg={axialSvg} caption="Рисунок 5.2 — Осевой профиль приземных концентраций Cx(x) по ОНД-86" />
          <ReportFigure svg={transPlanSvg} caption="Рисунок 5.3 — Ситуационный план источника и поперечный профиль Cy(y)" />
        </GostSheet>

        {/* ЛИСТ 10: РАЗДЕЛ 6 — ЭКОНОМИЧЕСКИЙ УЩЕРБ */}
        <GostSheet pageNum={10} docCode={docCode} testId="gost-sheet-sec6">
          <h2 className="font-bold text-sm uppercase">
            6 РАСЧЕТ ЭКОНОМИЧЕСКОГО УЩЕРБА ОТ ЗАГРЯЗНЕНИЯ АТМОСФЕРНОГО ВОЗДУХА ВЫБРОСАМИ ПРОЕКТИРУЕМОГО ОБЪЕКТА
          </h2>
          <h3 className="font-bold text-xs">
            6.1 Определение возможного ущерба народному хозяйству. Расчет возможного количества налогов и штрафов
          </h3>
          <p className="text-xs text-justify indent-7">
            Расчёт экономического ущерба выполнен согласно методике Б. М. Хрусталёва [1, с. 486–489] при константе
            удельного ущерба γ = {fmtNum(section6.gamma, 2)} у.е./усл.т и коэффициенте относительной опасности территории
            δ = {fmtNum(section6.delta, 2)} ({section6.zoneName}). Поправочный коэффициент рассеивания примесей в атмосфере
            f<sub>ущ</sub> определяется по температурной поправке φ и высоте трубы H = {fmtTrim(inputs.stackHeight, 1)} м:
          </p>
          <FormulaBlock
            num="6.1"
            legend={
              <>
                где Δt = {fmtNum(section4.deltaT, 1)} °C — разность температур дымовых газов и наружного воздуха;
                расчётный коэффициент f<sub>ущ</sub> = {fmtNum(section6.fDamage, 3)} (для твёрдых примесей принят f<sub>тв</sub> ={' '}
                {fmtNum(section6.fSolid, 2)}, для газообразных f<sub>газ</sub> = {fmtNum(section6.fGas, 2)}).
              </>
            }
          >
            φ = 1 + <Frac num="Δt" den="75" /> = 1 + <Frac num={fmtNum(section4.deltaT, 1)} den="75" /> ={' '}
            <strong>{fmtNum(section6.phi, 3)}</strong>;{' '}
            f<sub>ущ</sub> = <Frac num="100" den="100 + φ · H" /> = <Frac num="100" den={<>100 + {fmtNum(section6.phi, 3)} · {fmtTrim(inputs.stackHeight, 1)}</>} /> ={' '}
            <strong>{fmtNum(section6.fDamage, 3)}</strong>
          </FormulaBlock>
          <FormulaBlock
            num="6.2"
            legend={
              <>
                где A<sub>i</sub> — коэффициент относительной агрессивности i-го вещества, усл.т/т; n<sub>i</sub> —
                ставка экологического налога, у.е./т; k<sub>ш</sub> = {fmtTrim(section6.penaltyMultiplier, 0)} —
                коэффициент кратности штрафа за сверхнормативный выброс (M&apos;<sub>i</sub> &gt; НДВ&apos;<sub>i</sub>).
              </>
            }
          >
            У<sub>в</sub> = γ · δ · f · ∑(M&apos;<sub>без оч.,i</sub> · A<sub>i</sub>) ={' '}
            <strong>{fmtNum(section6.sumDamage_noCleanup, 1)} у.е./год</strong>;{' '}
            У<sub>в.полн</sub> = У<sub>в</sub> + У<sub>н.без</sub> + У<sub>ш.без</sub> ={' '}
            <strong>{fmtNum(section6.sumTotalDamage_noCleanup, 1)} у.е./год</strong>
          </FormulaBlock>

          <h3 className="font-bold text-xs pt-1">
            6.2 Определение фактического ущерба народному хозяйству с учетом природоохранных мероприятий
          </h3>
          <FormulaBlock num="6.3">
            У<sub>ф</sub> = γ · δ · f · ∑(M&apos;<sub>факт,i</sub> · A<sub>i</sub>) ={' '}
            <strong>{fmtNum(section6.sumDamage_actual, 1)} у.е./год</strong>;{' '}
            У<sub>н</sub> = <strong>{fmtNum(section6.sumTaxes_actual, 1)} у.е./год</strong>;{' '}
            У<sub>ш</sub> = <strong>{fmtNum(section6.sumFines_actual, 1)} у.е./год</strong>
          </FormulaBlock>
          <FormulaBlock num="6.4">
            У<sub>пред</sub> = У<sub>в.полн</sub> − У<sub>ф.полн</sub> ={' '}
            {fmtNum(section6.sumTotalDamage_noCleanup, 1)} − {fmtNum(section6.sumTotalDamage_actual, 1)} ={' '}
            <strong>{fmtNum(section6.preventedDamage, 1)} у.е./год</strong>
          </FormulaBlock>

          <p className="text-xs font-semibold">Таблица 6.1 — Расчёт экономического ущерба, налога и штрафов (у.е./год)</p>
          <table className="w-full table-fixed border-collapse border border-black text-[9.5px]">
            <colgroup>
              <col style={{ width: '13%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1 py-1 text-left">Вещество</th>
                <th className="border border-black px-1 py-1 text-center">Ai</th>
                <th className="border border-black px-1 py-1 text-center">M&apos;без оч.</th>
                <th className="border border-black px-1 py-1 text-center">M&apos;факт</th>
                <th className="border border-black px-1 py-1 text-center">Ув, у.е./г</th>
                <th className="border border-black px-1 py-1 text-center">Уф, у.е./г</th>
                <th className="border border-black px-1 py-1 text-center">Налог Ун</th>
                <th className="border border-black px-1 py-1 text-center">Штраф Уш</th>
                <th className="border border-black px-1 py-1 text-center">Полн. Уф.полн</th>
              </tr>
            </thead>
            <tbody>
              {section6.rows.map((r) => (
                <tr key={r.id}>
                  <td className="border border-black px-1 py-1">{r.formula}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(r.Ai, 1)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(r.M_tpy_noCleanup, 2)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(r.M_tpy_actual, 2)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(r.damage_noCleanup, 1)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(r.damage_actual, 1)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(r.tax_actual, 1)}</td>
                  <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(r.fine_actual, 1)}</td>
                  <td className="border border-black px-1 py-1 text-center font-semibold whitespace-nowrap">{fmtNum(r.totalDamage_actual, 1)}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-bold">
                <td className="border border-black px-1 py-1" colSpan={4}>Итого по котельной</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section6.sumDamage_noCleanup, 1)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section6.sumDamage_actual, 1)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section6.sumTaxes_actual, 1)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section6.sumFines_actual, 1)}</td>
                <td className="border border-black px-1 py-1 text-center whitespace-nowrap">{fmtNum(section6.sumTotalDamage_actual, 1)}</td>
              </tr>
            </tbody>
          </table>
        </GostSheet>

        {/* ЛИСТ 11: РАЗДЕЛ 7 — ЭКОНОМИЧЕСКИЙ ЭФФЕКТ */}
        <GostSheet pageNum={11} docCode={docCode} testId="gost-sheet-sec7">
          <h2 className="font-bold text-sm uppercase">7 РАСЧЕТ ЭКОНОМИЧЕСКОГО ЭФФЕКТА ОТ ПРИРОДООХРАННЫХ МЕРОПРИЯТИЙ</h2>
          <p className="text-xs text-justify indent-7">
            Годовые эксплуатационные затраты на содержание и эксплуатацию газоочистного оборудования ({collector.name})
            включают затраты на электроэнергию для преодоления гидравлического сопротивления ΔP = {fmtTrim(collector.deltaP, 0)} Па,
            амортизационные отчисления (α<sub>а</sub> = {fmtNum(section7.amortizationRate, 3)}) и расходы на текущий ремонт
            (α<sub>р</sub> = {fmtNum(section7.repairRate, 4)}) от капитальных вложений З<sub>кап</sub> ={' '}
            {fmtTrim(section7.Z_cap, 0)} у.е. [1, с. 490]:
          </p>
          <FormulaBlock
            num="7.1"
            legend={
              <>
                где L<sub>д</sub> = {fmtNum(section4.L_d, 3)} м³/с — расход газов; k = {fmtNum(section7.kFanReserve, 2)} —
                коэффициент запаса по тяге; τ = {fmtTrim(inputs.operatingHours, 0)} ч/год; С<sub>э</sub> ={' '}
                {fmtNum(section7.electricityPrice, 3)} у.е./(кВт·ч).
              </>
            }
          >
            N<sub>у</sub> = <Frac num={<>L<sub>д</sub> · ΔP · k</>} den="1000" /> ={' '}
            <strong>{fmtNum(section7.N_u_kW, 2)} кВт</strong>;{' '}
            N<sub>г</sub> = N<sub>у</sub> · τ = <strong>{fmtNum(section7.N_g_kWh, 0)} кВт·ч/год</strong>;{' '}
            З<sub>э</sub> = N<sub>г</sub> · С<sub>э</sub> = <strong>{fmtNum(section7.Z_e, 1)} у.е./год</strong>
          </FormulaBlock>
          <FormulaBlock num="7.2">
            З<sub>а</sub> = α<sub>а</sub> · З<sub>кап</sub> = <strong>{fmtNum(section7.Z_a, 1)} у.е./год</strong>;{' '}
            З<sub>р</sub> = α<sub>р</sub> · З<sub>кап</sub> = <strong>{fmtNum(section7.Z_r, 1)} у.е./год</strong>;{' '}
            З<sub>тек</sub> = З<sub>э</sub> + З<sub>а</sub> + З<sub>р</sub> ={' '}
            <strong>{fmtNum(section7.Z_tek, 1)} у.е./год</strong>
          </FormulaBlock>
          <FormulaBlock
            num="7.3"
            legend={
              <>
                где k<sub>н</sub> = {fmtNum(section7.normEfficiency, 2)} — нормативный коэффициент экономической эффективности капиталовложений.
              </>
            }
          >
            Э<sub>о</sub> = У<sub>пред</sub> − З<sub>тек</sub> = {fmtNum(section6.preventedDamage, 1)} − {fmtNum(section7.Z_tek, 1)} ={' '}
            <strong>{fmtNum(section7.E_o, 1)} у.е./год</strong>;{' '}
            Э<sub>х</sub> = Э<sub>о</sub> − k<sub>н</sub> · З<sub>кап</sub> ={' '}
            <strong>{fmtNum(section7.E_h, 1)} у.е./год</strong>
            {section7.paybackYears !== null ? `; T_ок = З_кап / Э_о = ${fmtNum(section7.paybackYears, 2)} лет` : ''}
          </FormulaBlock>

          <p className="text-xs font-semibold">Таблица 7.1 — Технико-экономические показатели принятого газоочистного оборудования</p>
          <table className="w-full table-fixed border-collapse border border-black text-[10px]">
            <colgroup>
              <col style={{ width: '50%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '16%' }} />
            </colgroup>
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
                  <td className="border border-black px-1.5 py-0.5">{name}</td>
                  <td className="border border-black px-1.5 py-0.5 text-center whitespace-nowrap">{sym}</td>
                  <td className="border border-black px-1.5 py-0.5 text-center font-semibold whitespace-nowrap">{val}</td>
                  <td className="border border-black px-1.5 py-0.5 text-center whitespace-nowrap">{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportFigure svg={econSvg} caption="Рисунок 7.1 — Эколого-экономические показатели принятого проекта (ущерб, затраты и эффект Эх)" />
        </GostSheet>

        {/* ЛИСТ 12: ЗАКЛЮЧЕНИЕ И СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ */}
        <GostSheet pageNum={12} docCode={docCode} testId="gost-sheet-conclusion">
          <h2 className="text-center font-bold text-sm uppercase">ЗАКЛЮЧЕНИЕ</h2>
          <div className="text-xs space-y-2 text-justify">
            <p className="indent-7">
              1. Для проектируемой котельной в г. {city.name} при сжигании топлива «{fuel.name}» с годовым расходом{' '}
              {fmtTrim(inputs.fuelAnnual, 2)} {fuelUnitAnnual} и принятом газоочистном аппарате «{collector.name}»
              (η<sub>з</sub> = {fmtNum(collector.etaAsh * 100, 1)}%) суммарный валовый выброс загрязняющих веществ снижен с{' '}
              {fmtNum(section3.totalM_noCleanup_tpy, 2)} т/год до {fmtNum(section3.totalM_tpy, 2)} т/год.
            </p>
            <p className="indent-7">
              2. Объёмный расход дымовых газов составил L<sub>д</sub> = {fmtNum(section4.L_d, 3)} м³/с (годовой объём
              L<sub>д.год</sub> = {fmtNum(section4.L_d_annual, 0)} м³/год), диаметр устья трубы D ={' '}
              {fmtNum(section4.D_stack, 3)} м при высоте H = {fmtTrim(inputs.stackHeight, 1)} м. Ведущим фактором
              загрязнения атмосферного воздуха принята позиция: {section4.dominant.name} ({section4.dominant.formula}) с
              Π<sub>max</sub> = {fmtNum(section4.dominant.Pi, 0)} м³/с.
            </p>
            <p className="indent-7">
              3. Категория опасности предприятия КОП = {fmtNum(section5.KOP, 1)} ({section5.hazardCategory} категория),
              базовая санитарно-защитная зона l₀ = {section5.l0} м. С учётом противоположного откладывания розы ветров
              максимальный размер СЗЗ составляет {fmtNum(section5.szzMax, 1)} м (румб {bestSzzRhomb.label}, от ветра{' '}
              {bestSzzRhomb.windSourceLabel} {fmtNum(bestSzzRhomb.P_percent, 1)}%).
            </p>
            <p className="indent-7">
              4. По методике ОНД-86 максимальная приземная концентрация на расстоянии X<sub>м</sub> ={' '}
              {fmtNum(section5.X_m, 1)} м составляет C<sub>м</sub> + C<sub>ф</sub> = {fmtNum(section5.C_m_withBg, 4)} мг/м³
              (ПДК<sub>мр</sub> = {fmtNum(section4.dominant.pdkMr, 3)} мг/м³). В контрольной точке (
              {fmtTrim(inputs.controlPointX, 0)}; {fmtTrim(inputs.controlPointY, 0)}) м расчётная концентрация равна
              C<sub>действ</sub> = {fmtNum(section5.C_actual, 4)} мг/м³ ({fmtNum(section5.pdkRatioPercent, 1)}% от ПДК<sub>мр</sub>).
            </p>
            <p className="indent-7">
              5. Предотвращённый экономический ущерб от газоочистных мероприятий составляет У<sub>пред</sub> ={' '}
              {fmtNum(section6.preventedDamage, 1)} у.е./год при эксплуатационных затратах З<sub>тек</sub> ={' '}
              {fmtNum(section7.Z_tek, 1)} у.е./год и капитальных вложениях З<sub>кап</sub> = {fmtTrim(section7.Z_cap, 0)} у.е.
              Хозрасчётный экономический эффект равен Э<sub>х</sub> = {fmtNum(section7.E_h, 1)} у.е./год (
              {section7.isEconomicallyEffective ? 'мероприятие экономически эффективно' : 'требуется оптимизация параметров'}).
            </p>
          </div>

          <h2 className="text-center font-bold text-sm uppercase pt-4">СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ</h2>
          <ol className="text-xs space-y-1.5 list-decimal pl-6">
            <li>
              Хрусталёв Б. М. Теплоснабжение и вентиляция. Курсовое и дипломное проектирование : учебное пособие /
              Б. М. Хрусталёв, Ю. Я. Кувшинов, В. М. Копко. — М. : Изд-во АСВ, 2008. — 784 с. (Глава VI, с. 475–492).
            </li>
            <li>
              ОНД-86. Методика расчёта концентраций в атмосферном воздухе вредных веществ, содержащихся в
              выбросах предприятий. — Л. : Гидрометеоиздат, 1987. — 94 с.
            </li>
            <li>
              СНиП II-33-75 / СНиП 23-01-99*. Строительная климатология. — М. : Госстрой России, 2003. — 74 с.
            </li>
            <li>
              СанПиН. Санитарно-защитные зоны и санитарная классификация предприятий, сооружений и иных объектов.
            </li>
            <li>
              ГОСТ 2.105-95. Единая система конструкторской документации. Общие требования к текстовым документам.
            </li>
          </ol>
        </GostSheet>

        {/* ЛИСТ 13 (ПРИЛОЖЕНИЕ А): ГРАФИЧЕСКАЯ ЧАСТЬ — ЛИСТ А3 ЕСКД (420×297 мм) */}
        <GostSheet pageFormat="a3-landscape" testId="gost-sheet-appendix-a3">
          <p className="no-print text-xs font-bold uppercase tracking-wide text-slate-700">
            ПРИЛОЖЕНИЕ А — Графическая часть курсовой работы (Формат А3, 420×297 мм, ЕСКД)
          </p>
          <img
            src={a3SheetDataUri}
            alt="Приложение А — Лист А3 графической части курсовой работы"
            className="w-full h-auto border border-gray-300 bg-white block"
          />
        </GostSheet>
      </div>
    </div>
  );
};
