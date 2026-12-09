/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Модальное окно отправки заявки администратору на изменение расчётов (Инженерная экология)
 */

import React, { useEffect, useState } from 'react';
import {
  X,
  Send,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  MessageCircle,
  ExternalLink,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { DecodedCipher } from '../logic/decodeCipher';
import { LicenseScope, getActiveKeyHash } from '../logic/license';
import {
  CreatorContactInfo,
  DEFAULT_CREATOR_CONTACT,
  getSafeTelegramUrl,
} from '../logic/creatorSettings';

interface ChangeRequestRow {
  fieldKey: string;
  fieldLabel: string;
  currentValue: string;
  targetValue: string;
}

interface ChangeRequestModalProps {
  isOpen: boolean;
  initialScope?: LicenseScope;
  currentCipher: DecodedCipher;
  creatorInfo?: CreatorContactInfo;
  onClose: () => void;
  onSubmitted?: (message: string) => void;
}

const ECOLOGY_FIELD_PRESETS: Array<{ key: string; label: string; placeholder: string }> = [
  { key: 'cipher', label: 'Шифр / город / котельная', placeholder: 'Например: МНСК-12...' },
  { key: 'fuel', label: 'Вид топлива (wallCode)', placeholder: 'Например: Природный газ' },
  { key: 'furnace', label: 'Топка и золоуловитель', placeholder: 'Укажите требуемую модель' },
  { key: 'economics', label: 'Экономика и штрафы (разд. 6–7)', placeholder: 'Открыть/обновить параметры' },
  { key: 'unlock', label: 'Снять фиксацию варианта', placeholder: 'Снять фиксацию (разблокировать)' },
  { key: 'permissions', label: 'Права на расчёты (ЭКО-1 / ЭКО-2)', placeholder: 'Открыть оба раздела' },
  { key: 'custom', label: 'Другой параметр', placeholder: 'Укажите желаемое значение' },
];

export const ChangeRequestModal: React.FC<ChangeRequestModalProps> = ({
  isOpen,
  initialScope = 'cipher',
  currentCipher,
  creatorInfo = DEFAULT_CREATOR_CONTACT,
  onClose,
  onSubmitted,
}) => {
  const [requesterName, setRequesterName] = useState('');
  const [telegram, setTelegram] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [rows, setRows] = useState<ChangeRequestRow[]>([]);
  const [fieldKey, setFieldKey] = useState<string>(initialScope === 'basement' ? 'economics' : 'cipher');
  const [customLabel, setCustomLabel] = useState('');
  const [currentVal, setCurrentVal] = useState('');
  const [targetVal, setTargetVal] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSentId(null);
    setRows([]);
    setFieldKey(initialScope === 'basement' ? 'economics' : 'cipher');
    setCustomLabel('');
    setCurrentVal(currentCipher.rawCipher || `${currentCipher.cityCode}, ${currentCipher.wallCode}`);
    setTargetVal('');
    if (currentCipher.studentName && !requesterName) {
      setRequesterName(currentCipher.studentName);
    }
  }, [isOpen, initialScope, currentCipher, requesterName]);

  if (!isOpen) return null;

  const activePreset =
    ECOLOGY_FIELD_PRESETS.find((p) => p.key === fieldKey) ?? ECOLOGY_FIELD_PRESETS[0];

  const handleFieldChange = (nextKey: string) => {
    setFieldKey(nextKey);
    if (nextKey === 'cipher') {
      setCurrentVal(currentCipher.rawCipher || '');
    } else if (nextKey === 'fuel') {
      setCurrentVal(currentCipher.wallCode || '');
    } else if (nextKey === 'furnace') {
      setCurrentVal(`${currentCipher.roofCode} / ${currentCipher.basementCode}`);
    } else {
      setCurrentVal('');
    }
    setTargetVal(nextKey === 'unlock' ? 'Снять фиксацию (разблокировать)' : '');
  };

  const buildPendingRow = (): ChangeRequestRow | null => {
    const tv = targetVal.trim();
    if (!tv) return null;
    const label = fieldKey === 'custom' ? customLabel.trim() || 'Параметр' : activePreset.label;
    return {
      fieldKey,
      fieldLabel: label,
      currentValue: currentVal.trim(),
      targetValue: tv,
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
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = requesterName.trim().slice(0, 120);
    if (!cleanName) {
      setErrorMsg('Укажите ваше имя или ФИО.');
      return;
    }

    const pending = buildPendingRow();
    const allChanges = pending ? [...rows, pending] : [...rows];
    if (allChanges.length === 0 && !message.trim()) {
      setErrorMsg('Укажите хотя бы одно изменение или напишите комментарий.');
      return;
    }

    const activeHash = getActiveKeyHash('cipher') || getActiveKeyHash('basement') || null;
    const keyPreview = activeHash ? `Ключ ${activeHash.slice(0, 8).toUpperCase()}…` : null;
    const id = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    setIsSubmitting(true);
    try {
      if (!db) {
        throw new Error('Нет подключения к базе Firebase.');
      }
      await setDoc(doc(db, 'change_requests', id), {
        id,
        appId: 'ecology',
        requesterName: cleanName,
        telegram: telegram.trim().slice(0, 64),
        phone: phone.trim().slice(0, 32),
        keyHash: activeHash,
        keyPreview,
        message: message.trim().slice(0, 1000),
        requestedCalculations: ['ecology_1', 'ecology_2'],
        requestedChanges: allChanges,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSentId(id);
      onSubmitted?.('Заявка на изменение отправлена в Единый Центр Лицензий!');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Не удалось отправить заявку в Единый Центр.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const tgAdminUrl = getSafeTelegramUrl(creatorInfo.telegram);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Запрос на изменение расчёта"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto text-xs text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Запрос на изменение расчёта (Экология)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sentId ? (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-2.5 bg-emerald-950/60 border border-emerald-500/40 rounded-xl p-3.5 text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="space-y-1">
                <div className="font-bold text-white">Заявка отправлена администратору!</div>
                <div className="text-[11px] text-emerald-300">
                  ID: <span className="font-mono">{sentId}</span>. Администратор увидит её в Едином Центре Лицензий и применит изменения.
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <a
                href={tgAdminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sky-400 hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Написать в Telegram ({creatorInfo.telegram})</span>
                <ExternalLink className="w-3 h-3" />
              </a>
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
                  {ECOLOGY_FIELD_PRESETS.map((p) => (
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
                <input
                  type="text"
                  value={targetVal}
                  onChange={(e) => setTargetVal(e.target.value)}
                  placeholder={activePreset.placeholder}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>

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
