/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Модальное окно отправки и истории заявок администратору (Инженерная экология)
 * Синхронизировано по возможностям с Теплофизикой и ТГУ:
 * - Переключение разделов ЭКО-1 (Шифр) / ЭКО-2 (Экономика)
 * - Таблица конкретных изменений (Параметр -> Текущее -> Желаемое) с автоподстановкой
 * - Кнопки уведомления в Telegram, на Email и копирование текста
 * - Вкладка «Мои заявки» с историей обращений
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Send,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  MessageCircle,
  ExternalLink,
  Mail,
  Copy,
  Check,
  History,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { DecodedCipher } from '../logic/decodeCipher';
import { LicenseScope } from '../logic/license';
import {
  CreatorContactInfo,
  DEFAULT_CREATOR_CONTACT,
  sanitizeCreatorContact,
} from '../logic/creatorSettings';
import {
  EcologyChangeRequestItem,
  EcologyChangeRequestRecord,
  buildEcologyMailtoNotifyUrl,
  buildEcologyTelegramNotifyUrl,
  formatEcologyChangeRequestText,
  getEcologyCurrentFieldValue,
  getEcologyFieldPresets,
  getLocalEcologyChangeRequests,
  submitEcologyChangeRequest,
  subscribeLocalEcologyChangeRequests,
} from '../logic/changeRequests';

// CENTRAL_ECOLOGY_VARIANTS_V1: выпадающие списки вариантов для заявок Экологии
const ECO_CITY_VARIANTS = [
  'МНСК (Минск)',
  'ГМЛ (Гомель)',
  'БРСТ (Брест)',
  'ВТБ (Витебск)',
  'ГРД (Гродно)',
  'МГЛ (Могилёв)',
  'ХАБ (Хабаровск)',
  'МСК (Москва)',
  'СПБ (Санкт-Петербург)',
  'БРН (Барановичи)',
  'ББР (Бобруйск)',
  'МЗР (Мозырь)',
  'НВП (Новополоцк)',
  'ПЛЦ (Полоцк)',
];

const ECO_FUEL_VARIANTS = [
  'gorlovsky_dm — Уголь каменный ДМ',
  'gorlovsky_ar — Антрацит АР',
  'donetsk_dr — Уголь ДР',
  'peat_brick — Торфобрикет (БТ)',
  'wood_dry — Древесное топливо (щепа / дрова)',
  'mazut_low — Мазут малосернистый М100',
  'natural_gas — Природный газ',
];

const ECO_FURNACE_VARIANTS = [
  'ТПР — Пневмомеханическая + неподвижная решётка',
  'СТР — Слоевая ручная решётка',
  'ТЦР — Цепная решётка прямого/обратного хода',
  'КТС — Камерная пылеугольная (сухое шлакоудаление)',
  'КТЖ — Камерная пылеугольная (жидкое шлакоудаление)',
  'ГМГ — Газомазутная горелочная топка',
];

const ECO_COLLECTOR_VARIANTS = [
  'ЦН-15 (циклон одиночный)',
  'ЦН-15-4 (групповой циклон)',
  'МВ-УО (мокрый золоуловитель)',
  'ЭГА (электрофильтр)',
];

const ECOLOGY_FIELD_VARIANTS: Record<string, string[]> = {
  region: [
    'Минская область',
    'Брестская область',
    'Витебская область',
    'Гомельская область',
    'Гродненская область',
    'Могилёвская область',
  ],
  enterpriseCategory: [
    'I категория (значительное воздействие)',
    'II категория (умеренное воздействие)',
    'III категория (незначительное воздействие)',
    'IV категория (минимальное воздействие)',
  ],
  hazardClass: [
    '1 класс опасности (чрезвычайно опасные)',
    '2 класс опасности (высокоопасные)',
    '3 класс опасности (умеренно опасные)',
    '4 класс опасности (малоопасные)',
  ],
  pollutant: [
    'Диоксид азота (NO2)',
    'Оксид углерода (CO)',
    'Диоксид серы (SO2)',
    'Твёрдые частицы (пыль недифференцированная)',
    'Аммиак (NH3)',
    'Формальдегид',
    'Бенз(а)пирен',
  ],
  economicsZone: [
    'Зона 1: Населённый пункт с населением свыше 250 тыс. чел. (коэфф. 1.25)',
    'Зона 2: Населённый пункт от 50 до 250 тыс. чел. (коэфф. 1.15)',
    'Зона 3: Населённый пункт до 50 тыс. чел. (коэфф. 1.0)',
    'Курортная / рекреационная территория (коэфф. 1.5)',
  ],
  economicsCurrency: ['у.е.', 'BYN'],
  city: ECO_CITY_VARIANTS,
  cityId: ECO_CITY_VARIANTS,
  fuel: ECO_FUEL_VARIANTS,
  fuelId: ECO_FUEL_VARIANTS,
  furnace: ECO_FURNACE_VARIANTS,
  furnaceId: ECO_FURNACE_VARIANTS,
  collector: ECO_COLLECTOR_VARIANTS,
  collectorId: ECO_COLLECTOR_VARIANTS,
};

interface ChangeRequestModalProps {
  isOpen: boolean;
  initialScope?: LicenseScope;
  currentCipher: DecodedCipher;
  creatorInfo?: CreatorContactInfo;
  onClose: () => void;
  onSubmitted?: (message: string) => void;
}

function fmtDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ChangeRequestModal: React.FC<ChangeRequestModalProps> = ({
  isOpen,
  initialScope = 'cipher',
  currentCipher,
  creatorInfo = DEFAULT_CREATOR_CONTACT,
  onClose,
  onSubmitted,
}) => {
  const contact = useMemo(() => sanitizeCreatorContact(creatorInfo), [creatorInfo]);
  const [viewMode, setViewMode] = useState<'form' | 'sent' | 'history'>('form');
  const [scope, setScope] = useState<LicenseScope>(initialScope);
  const [requesterName, setRequesterName] = useState('');
  const [telegram, setTelegram] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [rows, setRows] = useState<EcologyChangeRequestItem[]>([]);
  const [fieldKey, setFieldKey] = useState<string>(initialScope === 'basement' ? 'economicsZone' : 'cipher');
  const [customLabel, setCustomLabel] = useState('');
  const [currentVal, setCurrentVal] = useState('');
  const [targetVal, setTargetVal] = useState('');
  const [isCustomTargetMode, setIsCustomTargetMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastRecord, setLastRecord] = useState<EcologyChangeRequestRecord | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [historyList, setHistoryList] = useState<EcologyChangeRequestRecord[]>(() =>
    getLocalEcologyChangeRequests()
  );

  const presets = useMemo(() => getEcologyFieldPresets(scope), [scope]);
  const activePreset = presets.find((p) => p.key === fieldKey) ?? presets[0];

  useEffect(() => {
    const refresh = () => setHistoryList(getLocalEcologyChangeRequests());
    refresh();
    return subscribeLocalEcologyChangeRequests(refresh);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setViewMode('form');
    setErrorMsg(null);
    setLastRecord(null);
    setCopiedId(false);
    setScope(initialScope);
    setRows([]);
    const defaultField = initialScope === 'basement' ? 'economicsZone' : 'cipher';
    setFieldKey(defaultField);
    setCustomLabel('');
    setCurrentVal(getEcologyCurrentFieldValue(defaultField, currentCipher));
    setTargetVal('');
    setIsCustomTargetMode(false);
    if (currentCipher.studentName && !requesterName) {
      const full = currentCipher.groupName
        ? `${currentCipher.studentName} (${currentCipher.groupName})`
        : currentCipher.studentName;
      setRequesterName(full);
    }
  }, [isOpen, initialScope, currentCipher, requesterName]);

  if (!isOpen) return null;

  const handleScopeSwitch = (nextScope: LicenseScope) => {
    setScope(nextScope);
    const nextField = nextScope === 'basement' ? 'economicsZone' : 'cipher';
    setFieldKey(nextField);
    setCurrentVal(getEcologyCurrentFieldValue(nextField, currentCipher));
    setTargetVal('');
    setIsCustomTargetMode(false);
  };

  const handleFieldChange = (nextKey: string) => {
    setFieldKey(nextKey);
    setCurrentVal(getEcologyCurrentFieldValue(nextKey, currentCipher));
    setIsCustomTargetMode(false);
    setTargetVal(
      nextKey === 'unlock' || nextKey === 'unlockEconomics'
        ? 'Снять фиксацию (разблокировать)'
        : ''
    );
  };

  const buildPendingRow = (): EcologyChangeRequestItem | null => {
    const tv = targetVal.trim();
    if (!tv) return null;
    const label = fieldKey === 'custom' ? customLabel.trim() || 'Параметр' : activePreset.label;
    return {
      fieldKey,
      fieldLabel: label,
      currentValue: currentVal.trim(),
      targetValue: tv,
      isCustomProposal: isCustomTargetMode || fieldKey === 'custom',
    };
  };

  const handleAddRow = () => {
    const row = buildPendingRow();
    if (!row) {
      setErrorMsg('Укажите новое желаемое значение параметра.');
      return;
    }
    setRows((prev) => [...prev, row]);
    setTargetVal('');
    setIsCustomTargetMode(false);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const pending = buildPendingRow();
    const allChanges = pending ? [...rows, pending] : [...rows];

    setIsSubmitting(true);
    try {
      const record = await submitEcologyChangeRequest({
        scope,
        requesterName,
        telegram,
        phone,
        message,
        requestedChanges: allChanges,
      });
      setLastRecord(record);
      setViewMode('sent');
      setHistoryList(getLocalEcologyChangeRequests());
      onSubmitted?.(
        record.status === 'approved'
          ? 'Заявка одобрена автоматически! Параметры расчёта обновлены.'
          : record.source === 'cloud'
          ? 'Заявка на изменение отправлена в Единый Центр Лицензий!'
          : 'Заявка сохранена локально. Для мгновенной реакции отправьте уведомление в Telegram.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Не удалось отправить заявку в Единый Центр.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyText = async (rec: EcologyChangeRequestRecord) => {
    try {
      await navigator.clipboard.writeText(formatEcologyChangeRequestText(rec));
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Запрос на изменение расчёта"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto text-xs text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Запрос на изменение расчёта (Экология)</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('form')}
              className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                viewMode === 'form' || viewMode === 'sent'
                  ? 'bg-amber-600/20 text-amber-200 border border-amber-500/40'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Новая заявка
            </button>
            <button
              type="button"
              onClick={() => setViewMode('history')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                viewMode === 'history'
                  ? 'bg-sky-600/20 text-sky-200 border border-sky-500/40'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Мои заявки ({historyList.length})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {viewMode === 'history' ? (
          <div className="space-y-2.5">
            {historyList.length === 0 ? (
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-6 text-center text-slate-400">
                Вы ещё не отправляли заявок на изменение из этого браузера.
              </div>
            ) : (
              historyList.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold">
                        {rec.scope === 'basement' ? 'ЭКО-2 · Экономика' : 'ЭКО-1 · Шифр'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{rec.id}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>{fmtDateShort(rec.createdAt)}</span>
                      {rec.status === 'approved' && (
                        <span className="px-2 py-0.5 rounded font-semibold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                          {rec.autoApproved ? 'Одобрена авто-ответом' : 'Одобрена'}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          rec.source === 'cloud'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {rec.source === 'cloud' ? 'В облаке' : 'Локально'}
                      </span>
                    </div>
                  </div>
                  {rec.requestedChanges.length > 0 && (
                    <div className="space-y-1 text-[11px]">
                      {rec.requestedChanges.map((c, idx) => (
                        <div key={idx} className="flex flex-wrap items-center gap-1 text-slate-200">
                          <span className="font-semibold text-slate-300">{c.fieldLabel}:</span>
                          {c.currentValue && (
                            <>
                              <span className="text-slate-400">{c.currentValue}</span>
                              <ArrowRight className="w-3 h-3 text-slate-500" />
                            </>
                          )}
                          <span className="text-emerald-300 font-medium">{c.targetValue}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {rec.message && (
                    <div className="text-[11px] text-slate-400 italic">«{rec.message}»</div>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <a
                      href={buildEcologyTelegramNotifyUrl(rec, contact)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Telegram</span>
                    </a>
                    <a
                      href={buildEcologyMailtoNotifyUrl(rec)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                    >
                      <Mail className="w-3 h-3" />
                      <span>Email</span>
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : viewMode === 'sent' && lastRecord ? (
          <div className="space-y-4 py-1">
            <div className="flex items-start gap-2.5 bg-emerald-950/60 border border-emerald-500/40 rounded-xl p-3.5 text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-white">
                  {lastRecord.status === 'approved'
                    ? 'Заявка одобрена автоматически!'
                    : 'Заявка оформлена и сохранена!'}
                </div>
                <div className="text-[11px] text-emerald-300">
                  ID: <span className="font-mono">{lastRecord.id}</span> ·{' '}
                  {lastRecord.status === 'approved'
                    ? lastRecord.adminNote || 'Автоматический ответ: изменение применено к расчёту.'
                    : lastRecord.source === 'cloud'
                    ? 'Отправлена администратору в Единый Центр Лицензий.'
                    : 'Сохранена локально — отправьте текст администратору в Telegram или на Email.'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildEcologyTelegramNotifyUrl(lastRecord, contact)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Написать в Telegram ({contact.telegram})</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={buildEcologyMailtoNotifyUrl(lastRecord)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>На Email</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyText(lastRecord)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium cursor-pointer"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'Скопировано' : 'Копировать текст'}</span>
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('history')}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                Мои заявки
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                Готово
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleScopeSwitch('cipher')}
                className={`py-2 px-3 rounded-xl font-semibold border transition cursor-pointer ${
                  scope === 'cipher'
                    ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                ЭКО-1 · Основной расчёт (Шифр)
              </button>
              <button
                type="button"
                onClick={() => handleScopeSwitch('basement')}
                className={`py-2 px-3 rounded-xl font-semibold border transition cursor-pointer ${
                  scope === 'basement'
                    ? 'bg-sky-600/20 border-sky-500 text-sky-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                ЭКО-2 · Экономика и штрафы
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-slate-300 font-medium block">ФИО / Группа *</label>
              <input
                type="text"
                required
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Иванов Иван (гр. 10402122)"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-slate-300 font-medium block">Telegram</label>
                <input
                  type="text"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder="@username"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-300 font-medium block">Телефон</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+375 29 ..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="font-semibold text-slate-300">Что нужно изменить:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={fieldKey}
                  onChange={(e) => handleFieldChange(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  {presets.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
                {fieldKey === 'custom' && (
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="Название параметра"
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={currentVal}
                  onChange={(e) => setCurrentVal(e.target.value)}
                  placeholder="Текущее значение"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-300"
                />
                {ECOLOGY_FIELD_VARIANTS[fieldKey] ? (
                  <div className="space-y-1">
                    <select
                      value={
                        isCustomTargetMode
                          ? '__CUSTOM__'
                          : ECOLOGY_FIELD_VARIANTS[fieldKey].includes(targetVal)
                          ? targetVal
                          : ''
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__CUSTOM__') {
                          setIsCustomTargetMode(true);
                          setTargetVal('');
                        } else {
                          setIsCustomTargetMode(false);
                          setTargetVal(val);
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                    >
                      <option value="">Выберите вариант из списка...</option>
                      {ECOLOGY_FIELD_VARIANTS[fieldKey].map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      <option value="__CUSTOM__">Предложить своё изменение...</option>
                    </select>
                    {isCustomTargetMode && (
                      <input
                        type="text"
                        value={targetVal}
                        onChange={(e) => setTargetVal(e.target.value)}
                        placeholder="Введите своё предложение..."
                        className="w-full bg-slate-900 border border-emerald-500/50 rounded-lg px-2.5 py-1.5 text-white"
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={targetVal}
                    onChange={(e) => setTargetVal(e.target.value)}
                    placeholder={activePreset.placeholder}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                  />
                )}
              </div>

              {(isCustomTargetMode || fieldKey === 'custom') && (
                <div className="text-[11px] text-amber-300/90 bg-amber-950/35 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                  Своё предложение всегда направляется на ручную проверку администратору.
                </div>
              )}

              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Добавить ещё строку</span>
              </button>

              {rows.length > 0 && (
                <div className="space-y-1 pt-1">
                  {rows.map((r, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="truncate">
                        <b>{r.fieldLabel}:</b> {r.currentValue ? `${r.currentValue} → ` : ''}
                        <span className="text-emerald-300">{r.targetValue}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-slate-300 font-medium block">Комментарий</label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Дополнительные пояснения для администратора..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-y"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 bg-rose-950/60 border border-rose-700 px-3 py-2 rounded-xl text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Отправка...' : 'Отправить заявку'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
