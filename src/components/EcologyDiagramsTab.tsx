/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Вкладка 6: Сводная галерея векторных схем и инженерных графиков с экспортом SVG / PNG
 */

import React, { useMemo } from 'react';
import { LineChart, FileSpreadsheet } from 'lucide-react';
import { FullCourseworkCalculation } from '../logic/calculations';
import {
  generateBoilerProcessSvg,
  generateDispersionProfileSvg,
  generateEconomicsChartSvg,
  generateKNo2ChartSvg,
  generateTransversePlanSvg,
  generateWindRoseSzzSvg,
} from './EcologyDiagrams';
import { SvgDiagramFrame } from './SvgDiagramFrame';

interface EcologyDiagramsTabProps {
  calc: FullCourseworkCalculation;
  onExportExcel: () => void;
}

export const EcologyDiagramsTab: React.FC<EcologyDiagramsTabProps> = ({
  calc,
  onExportExcel,
}) => {
  const roseSvg = useMemo(() => generateWindRoseSzzSvg(calc, 'dark'), [calc]);
  const processSvg = useMemo(() => generateBoilerProcessSvg(calc, 'dark'), [calc]);
  const kNo2Svg = useMemo(() => generateKNo2ChartSvg(calc, 'dark'), [calc]);
  const axialSvg = useMemo(() => generateDispersionProfileSvg(calc, 'dark'), [calc]);
  const transSvg = useMemo(() => generateTransversePlanSvg(calc, 'dark'), [calc]);
  const econSvg = useMemo(() => generateEconomicsChartSvg(calc, 'dark'), [calc]);

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <LineChart className="w-5 h-5 text-sky-400" />
            <span>Графическая часть курсовой работы (6 инженерных чертежей и графиков)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Все схемы автоматически перестраиваются при изменении расчёта и встраиваются в Word/PDF отчёты в векторном и HD PNG качестве.
          </p>
        </div>
        <button
          type="button"
          onClick={onExportExcel}
          className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 self-start sm:self-center cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>Таблица расчёта в Excel</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SvgDiagramFrame
          title="Рис. 1. Роза ветров и границы СЗЗ (8 румбов)"
          subtitle={`г. ${calc.city.name} · Категория ${calc.section5.hazardCategory} · Макс. СЗЗ = ${calc.section5.szzMax.toFixed(0)} м`}
          svg={roseSvg}
          fileName={`ris1_wind_rose_szz_${calc.city.id}`}
        />

        <SvgDiagramFrame
          title="Рис. 2. Принципиальная схема газоочистки котельной"
          subtitle={`${calc.fuel.mark} · ${calc.collector.shortName} (ηз = ${(calc.collector.etaAsh * 100).toFixed(0)}%) · Труба H = ${calc.inputs.stackHeight} м`}
          svg={processSvg}
          fileName={`ris2_boiler_process_${calc.city.id}`}
        />

        <SvgDiagramFrame
          title="Рис. 3. Кривые удельного выделения NO₂ (рис. 6.2 Хрусталёва)"
          subtitle={`Qp = ${calc.section3.Q_p_MW.toFixed(2)} МВт → K_NO₂ = ${calc.section3.K_NO2.toFixed(3)} кг/ГДж`}
          svg={kNo2Svg}
          fileName={`ris3_k_no2_chart_${calc.city.id}`}
        />

        <SvgDiagramFrame
          title="Рис. 4. Осевой профиль рассеивания Cx(x) по ОНД-86"
          subtitle={`Xм = ${calc.section5.X_m.toFixed(1)} м · Cм+Cф = ${calc.section5.C_m_withBg.toFixed(4)} мг/м³`}
          svg={axialSvg}
          fileName={`ris4_ond86_axial_${calc.city.id}`}
        />

        <SvgDiagramFrame
          title="Рис. 5. Ситуационный план и поперечный профиль Cy(y)"
          subtitle={`Контрольная точка (${calc.inputs.controlPointX}; ${calc.inputs.controlPointY}) · Cдейств = ${calc.section5.C_actual.toFixed(4)} мг/м³`}
          svg={transSvg}
          fileName={`ris5_ond86_plan_cy_${calc.city.id}`}
        />

        <SvgDiagramFrame
          title="Рис. 6. Сравнение сценариев очистки и эффекта Эх"
          subtitle={`Эх принятого варианта = ${calc.section7.E_h.toFixed(1)} у.е./год`}
          svg={econSvg}
          fileName={`ris6_economics_scenarios_${calc.city.id}`}
        />
      </div>
    </div>
  );
};
