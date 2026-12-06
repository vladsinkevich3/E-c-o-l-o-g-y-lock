/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Академическая расчетно-пояснительная записка по ГОСТ 2.105-95 / ЕСКД
 * Дисциплина «Инженерная экология» — Эколого-экономическое обоснование котельной (БНТУ, ФЭС)
 */

import React from 'react';
import { FullCourseworkCalculation } from '../logic/calculations';
import { WIND_DIRECTION_LABELS } from '../data/climate';
import {
  generateBoilerProcessSvg,
  generateDispersionProfileSvg,
  generateEconomicsChartSvg,
  generateKNo2ChartSvg,
  generateTransversePlanSvg,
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

const ReportFigure: React.FC<{ svg: string; caption: string; testId?: string }> = ({
  svg,
  caption,
  testId,
}) => {
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <figure className="my-3 text-center break-inside-avoid" data-testid={testId}>
      <img
        src={dataUri}
        alt={caption}
        className="mx-auto max-w-full h-auto border border-gray-300 bg-white"
      />
      <figcaption className="text-xs mt-1.5 font-serif text-black">{caption}</figcaption>
    </figure>
  );
};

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
  testId?: string;
}> = ({ children, pageNum, docCode, testId }) => (
  <section
    className="bg-white p-3 pl-8 sm:p-4 sm:pl-12 rounded-xl shadow-2xl border border-gray-300"
    data-testid={testId}
  >
    <div className="border-2 border-black p-5 sm:p-7 space-y-3.5" data-testid="gost-sheet-frame">
      {children}
      {pageNum !== undefined && docCode && <EskdFooterStamp pageNum={pageNum} docCode={docCode} />}
    </div>
  </section>
);

const FormulaRow: React.FC<{ num: string; children: React.ReactNode }> = ({ num, children }) => (
  <div className="grid grid-cols-[2.5rem_1fr_3.5rem] items-center gap-2 py-1 px-1 font-serif text-[12px] text-black">
    <span />
    <div className="overflow-x-auto text-center leading-relaxed">{children}</div>
    <span className="text-right font-serif text-xs shrink-0">({num})</span>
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

  const docCode = `БНТУ.ТГВ.${cipher.groupName || '11004224'}.ИЭ.ПЗ`;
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

  const boilerSvg = generateBoilerProcessSvg(calc, 'light');
  const kNo2Svg = generateKNo2ChartSvg(calc, 'light');
  const windRoseSvg = generateWindRoseSzzSvg(calc, 'light');
  const axialSvg = generateDispersionProfileSvg(calc, 'light');
  const transPlanSvg = generateTransversePlanSvg(calc, 'light');
  const econSvg = generateEconomicsChartSvg(calc, 'light');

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
                на тему: «Эколого-экономическое обоснование работы котельной»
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
                  <strong>Газоочистное оборудование:</strong> {collector.name}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 text-xs text-left max-w-2xl mx-auto w-full pt-8">
              <div className="space-y-2">
                <p className="font-bold">Выполнил:</p>
                <p>Студент гр. {cipher.groupName || '11004224'}</p>
                <p className="border-b border-black pb-0.5">{cipher.studentName || '______________________'}</p>
              </div>
              <div className="space-y-2">
                <p className="font-bold">Проверил:</p>
                <p>Преподаватель кафедры ТГВ</p>
                <p className="border-b border-black pb-0.5">{cipher.reviewerName || '______________________'}</p>
              </div>
            </div>

            <div className="text-xs font-semibold pt-8">Минск 2026</div>
          </div>
        </GostSheet>

        {/* ЛИСТ 2: СОДЕРЖАНИЕ И ВВЕДЕНИЕ */}
        <GostSheet pageNum={2} docCode={docCode} testId="gost-sheet-toc">
          <h2 className="text-center font-bold text-sm uppercase tracking-wide">Содержание</h2>
          <div className="text-xs space-y-1.5 border-b border-gray-300 pb-4">
            {[
              ['Введение', '2'],
              ['1. Исходные данные и характеристика объекта', '3'],
              ['2. Климатические параметры района и роза ветров', '3'],
              ['3. Определение массовых и валовых выбросов загрязняющих веществ', '4'],
              ['4. Анализ загрязнения атмосферы и расчёт нормативов допустимых выбросов (НДВ)', '5'],
              ['5. Категория опасности предприятия, расчёт СЗЗ и рассеивания по ОНД-86', '6–7'],
              ['6. Расчёт предотвращённого экономического ущерба, налога и штрафов', '8'],
              ['7. Оценка эффективности газоочистки и сравнение вариантов', '9'],
              ['Заключение', '10'],
              ['Список использованных источников', '10'],
            ].map(([title, pg]) => (
              <div key={title} className="flex items-baseline justify-between gap-2">
                <span>{title}</span>
                <span className="flex-1 border-b border-dotted border-gray-500 mx-1" />
                <span className="font-semibold">{pg}</span>
              </div>
            ))}
          </div>

          <h2 className="text-center font-bold text-sm uppercase pt-2">Введение</h2>
          <p className="text-xs text-justify indent-7">
            Целью курсовой работы является проведение комплексной экологической и экономической оценки
            воздействия выбросов котельной установки на атмосферный воздух с разработкой мероприятий по
            снижению негативного воздействия. В процессе проектирования определяются массовые и валовые
            выбросы твёрдых частиц (золы), диоксида серы (SO₂), оксида углерода (CO), диоксида азота (NO₂)
            {v2o5Row ? ' и пятиокиси ванадия (V₂O₅)' : ''}, выполняется анализ загрязнения приземного слоя
            атмосферы с учётом эффекта суммации, устанавливаются нормативы допустимых выбросов (НДВ).
          </p>
          <p className="text-xs text-justify indent-7">
            Расчёты выполнены согласно методике учебного пособия Б. М. Хрусталёва «Теплоснабжение и
            вентиляция. Курсовое и дипломное проектирование» (Глава VI), требованиям методики ОНД-86, а
            также действующим нормативам предельно допустимых концентраций (ПДК). По результатам расчёта
            обосновывается выбор газоочистного оборудования (золоуловителя), устанавливается размер
            санитарно-защитной зоны (СЗЗ) по восьми румбам и рассчитывается хозрасчётный экономический эффект.
          </p>
        </GostSheet>

        {/* ЛИСТ 3: РАЗДЕЛЫ 1 И 2 */}
        <GostSheet pageNum={3} docCode={docCode} testId="gost-sheet-sec1-2">
          <h2 className="font-bold text-sm">1. Исходные данные и характеристика объекта</h2>
          <p className="text-xs text-justify indent-7">
            Рассматривается котельная, расположенная в г. {city.name} ({city.region}), работающая на топливе
            «{fuel.name}». Котельная оборудована топочным устройством: {furnace.name.toLowerCase()}. Для очистки
            дымовых газов принято газоочистное устройство: {collector.name.toLowerCase()}.
          </p>

          <p className="text-xs font-semibold">Таблица 1.1 — Исходные данные по топливу, оборудованию и источнику выбросов</p>
          <table className="w-full border-collapse border border-black text-[11px]">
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
                ['Влажность / Зольность / Сернистость топлива', 'Wᵖ / Aᵖ / Sᵖ', `${fmtNum(fuel.Wp, 1)} / ${fmtNum(fuel.Ap, 1)} / ${fmtNum(fuel.Sp, 2)}`, '%'],
                ['Низшая теплота сгорания топлива', 'Qнᵖ', fmtNum(fuel.Qnp, 2), fuelUnitHeat],
                ['Теоретический объём дымовых газов', 'Lг⁰', fmtNum(fuel.Lg0, 2), fuelUnitLg0],
                ['Коэффициент избытка воздуха в топке', 'α', fmtNum(furnace.alpha, 2), '—'],
                ['Доля уносимой золы / потери q₃ / q₄', 'f / q₃ / q₄', `${fmtTrim(furnace.f, 4)} / ${fmtNum(furnace.q3, 2)} / ${fmtNum(furnace.q4, 1)}`, '— / % / %'],
                ['КПД золоуловителя по золе / по SO₂', 'ηз / η"SO₂', `${fmtNum(collector.etaAsh * 100, 1)} / ${fmtNum(collector.etaSO2_collector * 100, 1)}`, '%'],
                ['Гидравлическое сопротивление / Капзатраты', 'ΔP / Зкап', `${fmtTrim(collector.deltaP, 0)} / ${fmtTrim(collector.capitalCost, 0)}`, 'Па / у.е.'],
              ].map(([name, sym, val, unit]) => (
                <tr key={name}>
                  <td className="border border-black px-2 py-1">{name}</td>
                  <td className="border border-black px-2 py-1 text-center">{sym}</td>
                  <td className="border border-black px-2 py-1 text-center font-semibold">{val}</td>
                  <td className="border border-black px-2 py-1 text-center">{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="font-bold text-sm pt-2">2. Климатические параметры района строительства</h2>
          <p className="text-xs text-justify indent-7">
            Согласно СНиП 23-01-99* и методике ОНД-86 для г. {city.name} приняты: коэффициент температурной
            стратификации атмосферы A = {fmtTrim(city.A, 0)}, расчётная температура наружного воздуха самого
            жаркого месяца tв = {fmtNum(city.t_v, 1)} °C, среднегодовая скорость ветра uср = {fmtNum(city.u_avg, 2)} м/с,
            коэффициент рельефа местности ηр = {fmtNum(city.eta_p, 2)}.
          </p>

          <p className="text-xs font-semibold">Таблица 2.1 — Роза ветров по 8 румбам для г. {city.name} (средняя P₀ = 12,5%)</p>
          <table className="w-full border-collapse border border-black text-[11px] text-center">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1">Румб</th>
                {(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const).map((d) => (
                  <th key={d} className="border border-black px-1.5 py-1">{WIND_DIRECTION_LABELS[d]}</th>
                ))}
                <th className="border border-black px-1.5 py-1">Сумма</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black px-1.5 py-1 font-semibold">Повторяемость P, %</td>
                {(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const).map((d) => (
                  <td key={d} className="border border-black px-1.5 py-1">{fmtNum(windRose[d], 1)}</td>
                ))}
                <td className="border border-black px-1.5 py-1 font-bold">{fmtNum(calc.windRoseSum, 1)}</td>
              </tr>
            </tbody>
          </table>

          <ReportFigure svg={boilerSvg} caption="Рисунок 2.1 — Принципиальная технологическая схема газоочистки котельной" />
        </GostSheet>

        {/* ЛИСТ 4: РАЗДЕЛ 3 — ВЫБРОСЫ ЗВ */}
        <GostSheet pageNum={4} docCode={docCode} testId="gost-sheet-sec3">
          <h2 className="font-bold text-sm">3. Определение массовых и валовых выбросов загрязняющих веществ</h2>
          <p className="text-xs text-justify indent-7">
            Секундный Bс и часовой Bч расходы топлива определяются по годовому расходу Bт и числу часов работы τ:
          </p>
          <FormulaRow num="3.1">
            B_с = (B_т · 10⁶) / (τ · 3600) = ({fmtTrim(inputs.fuelAnnual, 2)} · 10⁶) / ({fmtTrim(inputs.operatingHours, 0)} · 3600) = <strong>{fmtNum(section3.B_sec, 2)} {fuelUnitSec}</strong>
          </FormulaRow>
          <FormulaRow num="3.2">
            B_ч = (B_т · 10³) / τ = ({fmtTrim(inputs.fuelAnnual, 2)} · 10³) / {fmtTrim(inputs.operatingHours, 0)} = <strong>{fmtNum(section3.B_hour, 1)} {fuelUnitHour}</strong>
          </FormulaRow>
          <FormulaRow num="3.3">
            Q_p = Q_н^р · B_с = {fmtNum(fuel.Qnp, 2)} · {fmtNum(section3.B_sec, 2)} = <strong>{fmtNum(section3.Q_p_kW, 1)} кВт = {fmtNum(section3.Q_p_MW, 2)} МВт</strong>
          </FormulaRow>

          <p className="text-xs text-justify indent-7">
            Массовые выбросы твёрдых частиц (золы), диоксида серы, оксида углерода и диоксида азота:
          </p>
          {ashRow && (
            <FormulaRow num="3.4">
              M_тв = B_с · A^р · f · (1 − η_з) = {fmtNum(section3.B_sec, 2)} · {fmtNum(fuel.Ap, 1)} · {fmtTrim(furnace.f, 4)} · (1 − {fmtNum(collector.etaAsh, 2)}) = <strong>{fmtNum(ashRow.M_gs, 3)} г/с</strong> ({fmtNum(ashRow.M_tpy, 2)} т/год)
            </FormulaRow>
          )}
          {so2Row && (
            <FormulaRow num="3.5">
              M_SO₂ = 0,02 · B_с · S^р · (1 − η'_SO₂) · (1 − η"_SO₂) = <strong>{fmtNum(so2Row.M_gs, 3)} г/с</strong> ({fmtNum(so2Row.M_tpy, 2)} т/год)
            </FormulaRow>
          )}
          {coRow && (
            <>
              <FormulaRow num="3.6">
                C_CO = q₃ · R · Q_н^р = {fmtNum(furnace.q3, 2)} · {fmtNum(furnace.R, 1)} · {fmtNum(fuel.Qnp, 2)} = <strong>{fmtNum(section3.C_CO_kgPerT, 3)} кг/т</strong>
              </FormulaRow>
              <FormulaRow num="3.7">
                M_CO = 0,001 · B_с · C_CO · (1 − q₄/100) = <strong>{fmtNum(coRow.M_gs, 3)} г/с</strong> ({fmtNum(coRow.M_tpy, 2)} т/год)
              </FormulaRow>
            </>
          )}
          {no2Row && (
            <FormulaRow num="3.8">
              K_NO₂ = {fmtNum(section3.K_NO2, 3)} кг/ГДж (кривая {fuel.kNo2Curve});  M_NO₂ = 0,001 · B_с · Q_н^р · K_NO₂ · (1 − β) = <strong>{fmtNum(no2Row.M_gs, 3)} г/с</strong> ({fmtNum(no2Row.M_tpy, 2)} т/год)
            </FormulaRow>
          )}

          <ReportFigure svg={kNo2Svg} caption="Рисунок 3.1 — Определение удельного выброса K_NO₂ по тепловой мощности Q_p (рис. 6.2 Хрусталёва)" />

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
                <th className="border border-black px-1.5 py-1 text-center">Валовый M', т/год</th>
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
                  <td className="border border-black px-1.5 py-1 text-center font-semibold">{fmtNum(p.M_gs, 3)}</td>
                  <td className="border border-black px-1.5 py-1 text-center font-semibold">{fmtNum(p.M_tpy, 2)}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-bold">
                <td className="border border-black px-1.5 py-1" colSpan={4}>Итого выбросов по котельной</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section3.totalM_noCleanup_tpy, 2)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section3.totalM_gs, 3)}</td>
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section3.totalM_tpy, 2)}</td>
              </tr>
            </tbody>
          </table>
        </GostSheet>

        {/* ЛИСТ 5: РАЗДЕЛ 4 — АНАЛИЗ И НДВ */}
        <GostSheet pageNum={5} docCode={docCode} testId="gost-sheet-sec4">
          <h2 className="font-bold text-sm">4. Анализ загрязнения атмосферы и расчёт НДВ</h2>
          <p className="text-xs text-justify indent-7">
            Определяем объёмный расход дымовых газов Lд, диаметр устья дымовой трубы D и безразмерные параметры
            методики ОНД-86:
          </p>
          <FormulaRow num="4.1">
            L_д = α · L_г⁰ · ((273 + t_д) / 293) · B_с · 10⁻³ = {fmtNum(furnace.alpha, 2)} · {fmtNum(fuel.Lg0, 2)} · ((273 + {fmtTrim(inputs.flueGasTemp, 1)}) / 293) · {fmtNum(section3.B_sec, 2)} · 10⁻³ = <strong>{fmtNum(section4.L_d, 3)} м³/с</strong>
          </FormulaRow>
          <FormulaRow num="4.2">
            D = √(4 · L_д / (π · w₀)) = √(4 · {fmtNum(section4.L_d, 3)} / (π · {fmtNum(inputs.gasVelocity, 2)})) = <strong>{fmtNum(section4.D_stack, 3)} м</strong>
          </FormulaRow>
          <FormulaRow num="4.3">
            Δt = t_д − t_в = {fmtTrim(inputs.flueGasTemp, 1)} − {fmtNum(city.t_v, 1)} = <strong>{fmtNum(section4.deltaT, 1)} °C</strong>;   f = 1000 · w₀² · D / (H² · Δt) = <strong>{fmtNum(section4.f_param, 3)}</strong>
          </FormulaRow>
          <FormulaRow num="4.4">
            v_м = 0,65 · ∛(L_д · Δt / H) = <strong>{fmtNum(section4.v_m, 3)} м/с</strong>;   m = <strong>{fmtNum(section4.m_coef, 3)}</strong>;   n = <strong>{fmtNum(section4.n_coef, 3)}</strong>
          </FormulaRow>
          <FormulaRow num="4.5">
            Гр. суммации №7 (NO₂+SO₂): C_п = C_NO₂ + 0,17 · C_SO₂ = <strong>{fmtNum(section4.group7.C_p_mgm3, 1)} мг/м³</strong>;   M_п = <strong>{fmtNum(section4.group7.M_p_gs, 3)} г/с</strong> ({fmtNum(section4.group7.M_p_tpy, 2)} т/год)
          </FormulaRow>

          <p className="text-xs text-justify indent-7">
            Ведущим фактором загрязнения атмосферы по максимальному комплексному показателю Πi является{' '}
            <strong>{section4.dominant.name} ({section4.dominant.formula})</strong> с показателем Π ={' '}
            {fmtNum(section4.dominant.Pi, 0)} м³/с.
          </p>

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
                <th className="border border-black px-1.5 py-1 text-center">НДВ', т/год</th>
                <th className="border border-black px-1.5 py-1 text-center">Вывод (M' ≤ НДВ')</th>
              </tr>
            </thead>
            <tbody>
              {section3.pollutants.map((p) => (
                <tr key={p.id}>
                  <td className="border border-black px-1.5 py-1">{p.formula}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.C_mgm3, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.L_pi, 0)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(p.R_i, 1)}</td>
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
                <td className="border border-black px-1.5 py-1 text-center">{fmtNum(section4.group7.R_p, 1)}</td>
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

        {/* ЛИСТ 6: РАЗДЕЛ 5 (ЧАСТЬ 1) — КОП И СЗЗ */}
        <GostSheet pageNum={6} docCode={docCode} testId="gost-sheet-sec5-szz">
          <h2 className="font-bold text-sm">5. Категория опасности предприятия, расчёт СЗЗ и рассеивания по ОНД-86</h2>
          <h3 className="font-bold text-xs pt-1">5.1 Определение категории опасности (КОП) и границ СЗЗ</h3>
          <FormulaRow num="5.1">
            КОП = ∑ (M'_i / ПДК_ссi)^αi = <strong>{fmtNum(section5.KOP, 1)}</strong> ⇒ Категория опасности: <strong>{section5.hazardCategory}</strong> (базовая СЗЗ l₀ = <strong>{section5.l0} м</strong>)
          </FormulaRow>

          <p className="text-xs font-semibold">Таблица 5.1 — Расчёт размеров санитарно-защитной зоны (СЗЗ) с учётом розы ветров</p>
          <table className="w-full border-collapse border border-black text-[10.5px] text-center">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-2 py-1">Румб</th>
                <th className="border border-black px-2 py-1">Повторяемость P, %</th>
                <th className="border border-black px-2 py-1">Средняя P₀, %</th>
                <th className="border border-black px-2 py-1">Базовая l₀, м</th>
                <th className="border border-black px-2 py-1">Расчётная lр = l₀·P/P₀, м</th>
                <th className="border border-black px-2 py-1">Принятая СЗЗ lприн, м</th>
              </tr>
            </thead>
            <tbody>
              {section5.szzRose.map((row) => (
                <tr key={row.direction}>
                  <td className="border border-black px-2 py-1 font-semibold">{row.label}</td>
                  <td className="border border-black px-2 py-1">{fmtNum(row.P_percent, 1)}</td>
                  <td className="border border-black px-2 py-1">{fmtNum(row.P0_percent, 1)}</td>
                  <td className="border border-black px-2 py-1">{fmtTrim(row.l0, 0)}</td>
                  <td className="border border-black px-2 py-1">{fmtNum(row.l_p, 1)}</td>
                  <td className="border border-black px-2 py-1 font-bold">{fmtNum(row.l_adopted, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportFigure svg={windRoseSvg} caption="Рисунок 5.1 — Роза ветров и конфигурация санитарно-защитной зоны (СЗЗ)" />
        </GostSheet>

        {/* ЛИСТ 7: РАЗДЕЛ 5 (ЧАСТЬ 2) — РАССЕИВАНИЕ ПО ОНД-86 */}
        <GostSheet pageNum={7} docCode={docCode} testId="gost-sheet-sec5-ond86">
          <h3 className="font-bold text-xs">5.2 Расчёт рассеивания выбросов по методике ОНД-86 ({section4.dominant.formula})</h3>
          <FormulaRow num="5.2">
            u_м = <strong>{fmtNum(section5.u_m, 2)} м/с</strong>;   d = <strong>{fmtNum(section5.d_coef, 2)}</strong>;   X_м = ((5 − F)/4) · d · H = <strong>{fmtNum(section5.X_m, 1)} м</strong>
          </FormulaRow>
          <FormulaRow num="5.3">
            C_м = (A · M · F · m · n · η_р) / (H² · ∛(L_д · Δt)) = <strong>{fmtNum(section5.C_m, 4)} мг/м³</strong>
          </FormulaRow>
          <FormulaRow num="5.4">
            C_м + C_ф = {fmtNum(section5.C_m, 4)} + {fmtNum(section4.dominant.cBackground, 4)} = <strong>{fmtNum(section5.C_m_withBg, 4)} мг/м³</strong> {section5.isCmCompliant ? '≤' : '>'} ПДК_мр = {fmtNum(section4.dominant.pdkMr, 3)} мг/м³
          </FormulaRow>
          <FormulaRow num="5.5">
            При X = {fmtTrim(inputs.controlPointX, 0)} м: X/X_м = {fmtNum(section5.xRatio, 2)};  S₁ = {fmtNum(section5.S1, 3)};  C_x = S₁ · C_м = <strong>{fmtNum(section5.C_x, 4)} мг/м³</strong>
          </FormulaRow>
          <FormulaRow num="5.6">
            При Y = {fmtTrim(inputs.controlPointY, 0)} м: t_y = {fmtNum(section5.t_y, 3)};  S₂ = {fmtNum(section5.S2, 3)};  C_y = S₂ · C_x = <strong>{fmtNum(section5.C_y, 4)} мг/м³</strong>
          </FormulaRow>
          <FormulaRow num="5.7">
            C_действ = C_y + C_ф = {fmtNum(section5.C_y, 4)} + {fmtNum(section4.dominant.cBackground, 4)} = <strong>{fmtNum(section5.C_actual, 4)} мг/м³</strong> ({fmtNum(section5.pdkRatioPercent, 1)}% от ПДК_мр —{' '}
            <strong>{section5.isPointCompliant ? 'условие выполнено' : 'превышение ПДК'}</strong>)
          </FormulaRow>

          <ReportFigure svg={axialSvg} caption="Рисунок 5.2 — Осевой профиль приземных концентраций Cx(x) по ОНД-86" />
          <ReportFigure svg={transPlanSvg} caption="Рисунок 5.3 — Ситуационный план источника и поперечный профиль Cy(y)" />
        </GostSheet>

        {/* ЛИСТ 8: РАЗДЕЛ 6 — ЭКОНОМИЧЕСКИЙ УЩЕРБ */}
        <GostSheet pageNum={8} docCode={docCode} testId="gost-sheet-sec6">
          <h2 className="font-bold text-sm">6. Расчёт предотвращённого экономического ущерба, экологического налога и штрафов</h2>
          <p className="text-xs text-justify indent-7">
            Расчёт выполняется при константе γ = {fmtNum(section6.gamma, 2)} у.е./усл.т, коэффициенте зоны
            территории δ = {fmtNum(section6.delta, 2)} ({section6.zoneName}), коэффициентах рассеивания
            fтв = {fmtNum(section6.fSolid, 2)}, fгаз = {fmtNum(section6.fGas, 2)} и кратности штрафа за
            сверхнормативный выброс kш = {fmtTrim(section6.penaltyMultiplier, 0)}.
          </p>
          <FormulaRow num="6.1">
            M_прив = ∑ (M'_i · A_i);   У_в(ф) = γ · δ · f · M_прив;   У_н = ∑ (M'_i · n_i);   У_ш = {fmtTrim(section6.penaltyMultiplier, 0)} · ∑ (ΔM'_i · n_i)
          </FormulaRow>
          <FormulaRow num="6.2">
            У_пред = ∑ У_в.полн − ∑ У_ф.полн = {fmtNum(section6.sumTotalDamage_noCleanup, 1)} − {fmtNum(section6.sumTotalDamage_actual, 1)} = <strong>{fmtNum(section6.preventedDamage, 1)} у.е./год</strong>
          </FormulaRow>

          <p className="text-xs font-semibold">Таблица 6.1 — Расчёт экономического ущерба, налога и штрафов (у.е./год)</p>
          <table className="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Вещество</th>
                <th className="border border-black px-1.5 py-1 text-center">Ai</th>
                <th className="border border-black px-1.5 py-1 text-center">M' без оч., т/г</th>
                <th className="border border-black px-1.5 py-1 text-center">M' факт, т/г</th>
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

        {/* ЛИСТ 9: РАЗДЕЛ 7 — ЭФФЕКТИВНОСТЬ И СРАВНЕНИЕ ВАРИАНТОВ */}
        <GostSheet pageNum={9} docCode={docCode} testId="gost-sheet-sec7">
          <h2 className="font-bold text-sm">7. Оценка экономической эффективности газоочистных мероприятий</h2>
          <FormulaRow num="7.1">
            N_у = (L_д · ΔP · k) / 1000 = ({fmtNum(section4.L_d, 3)} · {fmtTrim(collector.deltaP, 0)} · {fmtNum(section7.kFanReserve, 2)}) / 1000 = <strong>{fmtNum(section7.N_u_kW, 2)} кВт</strong>
          </FormulaRow>
          <FormulaRow num="7.2">
            N_г = N_у · τ = <strong>{fmtNum(section7.N_g_kWh, 0)} кВт·ч/год</strong>;   З_э = N_г · С_э = <strong>{fmtNum(section7.Z_e, 1)} у.е./год</strong>
          </FormulaRow>
          <FormulaRow num="7.3">
            З_а = α_а · З_кап = <strong>{fmtNum(section7.Z_a, 1)}</strong>;   З_р = α_р · З_кап = <strong>{fmtNum(section7.Z_r, 1)}</strong>;   З_тек = З_э + З_а + З_р = <strong>{fmtNum(section7.Z_tek, 1)} у.е./год</strong>
          </FormulaRow>
          <FormulaRow num="7.4">
            Э_о = У_пред − З_тек = <strong>{fmtNum(section7.E_o, 1)} у.е./год</strong>;   Э_х = Э_о − k_н · З_кап = <strong>{fmtNum(section7.E_h, 1)} у.е./год</strong>
            {section7.paybackYears !== null ? `;   T_ок = ${fmtNum(section7.paybackYears, 2)} лет` : ''}
          </FormulaRow>

          <p className="text-xs font-semibold">Таблица 7.1 — Сравнение вариантов газоочистки котельной</p>
          <table className="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black px-1.5 py-1 text-left">Вариант</th>
                <th className="border border-black px-1.5 py-1 text-center">ηз, %</th>
                <th className="border border-black px-1.5 py-1 text-center">Зола, т/г</th>
                <th className="border border-black px-1.5 py-1 text-center">Полн. ущерб</th>
                <th className="border border-black px-1.5 py-1 text-center">Упред, у.е./г</th>
                <th className="border border-black px-1.5 py-1 text-center">Зтек, у.е./г</th>
                <th className="border border-black px-1.5 py-1 text-center">Зкап, у.е.</th>
                <th className="border border-black px-1.5 py-1 text-center">Эх, у.е./г</th>
              </tr>
            </thead>
            <tbody>
              {section7.scenarios.map((sc) => (
                <tr key={sc.id} className={sc.isCurrent ? 'bg-blue-50 font-semibold' : ''}>
                  <td className="border border-black px-1.5 py-1">{sc.title} ({sc.collectorName})</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(sc.etaAsh * 100, 0)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(sc.ashEmission_tpy, 2)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(sc.totalEcoDamage, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(sc.preventedDamage, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtNum(sc.annualOperatingCost, 1)}</td>
                  <td className="border border-black px-1.5 py-1 text-center">{fmtTrim(sc.capitalCost, 0)}</td>
                  <td className="border border-black px-1.5 py-1 text-center font-bold">{fmtNum(sc.netEffect_Eh, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportFigure svg={econSvg} caption="Рисунок 7.1 — Сравнение вариантов газоочистки по ущербу и эффекту Эх" />
        </GostSheet>

        {/* ЛИСТ 10: ЗАКЛЮЧЕНИЕ И ЛИТЕРАТУРА */}
        <GostSheet pageNum={10} docCode={docCode} testId="gost-sheet-conclusion">
          <h2 className="text-center font-bold text-sm uppercase">Заключение</h2>
          <div className="text-xs space-y-2 text-justify">
            <p className="indent-7">
              1. Для котельной в г. {city.name} при сжигании топлива «{fuel.name}» с годовым расходом{' '}
              {fmtTrim(inputs.fuelAnnual, 2)} {fuelUnitAnnual} и принятом золоуловителе «{collector.name}»
              (ηз = {fmtNum(collector.etaAsh * 100, 1)}%) суммарный валовый выброс загрязняющих веществ снижен с{' '}
              {fmtNum(section3.totalM_noCleanup_tpy, 2)} т/год до {fmtNum(section3.totalM_tpy, 2)} т/год.
            </p>
            <p className="indent-7">
              2. Объёмный расход дымовых газов составил Lд = {fmtNum(section4.L_d, 3)} м³/с, диаметр устья
              дымовой трубы D = {fmtNum(section4.D_stack, 3)} м при высоте H = {fmtTrim(inputs.stackHeight, 1)} м.
              Ведущим фактором загрязнения атмосферы определена {section4.dominant.name} ({section4.dominant.formula}).
            </p>
            <p className="indent-7">
              3. Категория опасности предприятия КОП = {fmtNum(section5.KOP, 1)} ({section5.hazardCategory} категория),
              базовая санитарно-защитная зона l₀ = {section5.l0} м, максимальный размер СЗЗ с учётом розы ветров
              составляет {fmtNum(section5.szzMax, 1)} м.
            </p>
            <p className="indent-7">
              4. По методике ОНД-86 максимальная приземная концентрация на расстоянии Xм = {fmtNum(section5.X_m, 1)} м
              составляет Cм + Cф = {fmtNum(section5.C_m_withBg, 4)} мг/м³ (ПДКмр = {fmtNum(section4.dominant.pdkMr, 3)} мг/м³).
              В контрольной точке ({fmtTrim(inputs.controlPointX, 0)}; {fmtTrim(inputs.controlPointY, 0)}) м
              расчётная концентрация равна Cдейств = {fmtNum(section5.C_actual, 4)} мг/м³ ({fmtNum(section5.pdkRatioPercent, 1)}% от ПДКмр).
            </p>
            <p className="indent-7">
              5. Внедрение газоочистки обеспечивает предотвращённый эколого-экономический ущерб Упред ={' '}
              {fmtNum(section6.preventedDamage, 1)} у.е./год при годовых эксплуатационных затратах Зтек ={' '}
              {fmtNum(section7.Z_tek, 1)} у.е./год и капитальных вложениях Зкап = {fmtTrim(section7.Z_cap, 0)} у.е.
              Хозрасчётный экономический эффект составляет Эх = {fmtNum(section7.E_h, 1)} у.е./год (
              {section7.isEconomicallyEffective ? 'мероприятие экономически эффективно' : 'требуется оптимизация параметров'}).
            </p>
          </div>

          <h2 className="text-center font-bold text-sm uppercase pt-4">Список использованных источников</h2>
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
