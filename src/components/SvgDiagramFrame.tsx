/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Безопасный компонент отображения векторных SVG-схем и графиков с кнопками скачивания SVG/PNG
 */

import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { svgStringToPngBytes } from './EcologyDiagrams';

interface SvgDiagramFrameProps {
  title: string;
  subtitle?: string;
  svg: string;
  fileName: string;
  pngWidth?: number;
  pngHeight?: number;
}

export const SvgDiagramFrame: React.FC<SvgDiagramFrameProps> = ({
  title,
  subtitle,
  svg,
  fileName,
  pngWidth = 1360,
  pngHeight = 720,
}) => {
  const dataUri = useMemo(() => {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [svg]);

  const handleDownloadSvg = () => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = async () => {
    const bytes = await svgStringToPngBytes(svg, pngWidth / 2, pngHeight / 2);
    if (!bytes) return;
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium transition cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 text-[11px] font-medium transition cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>PNG</span>
          </button>
        </div>
      </div>
      <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800/80">
        <img
          src={dataUri}
          alt={title}
          className="w-full h-auto block select-none"
        />
      </div>
    </div>
  );
};
