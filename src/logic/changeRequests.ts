/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Модуль заявок на изменение параметров и прав расчёта (Инженерная экология)
 * - Сохраняет локальную историю заявок в localStorage
 * - Отправляет заявки в Cloudflare Workers + D1 (или Firebase Firestore fallback) с appId='ecology'
 * - Поддерживает автоматическое одобрение заявок с применением параметров без снятия фиксации (кроме unlock)
 * - Формирует быстрые ссылки уведомления администратора в Telegram и по Email
 */

import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { DecodedCipher } from './decodeCipher';
import {
  LicenseScope,
  clearCalculationLock,
  dispatchLicenseChangeEvent,
  getActiveKeyHash,
  getSavedKeySnapshot,
} from './license';
import {
  CreatorContactInfo,
  DEFAULT_CREATOR_CONTACT,
  getSafeTelegramUrl,
  sanitizeCreatorContact,
} from './creatorSettings';

const CENTRAL_ECO_HUB_GLOB = import.meta.glob<{ default?: { workerUrl?: string } }>(
  ['../central-hub-config.json', '../../central-hub-config.json', '/central-hub-config.json'],
  { eager: true }
);

function getEcologyCentralWorkerUrl(): string {
  for (const k of Object.keys(CENTRAL_ECO_HUB_GLOB)) {
    const mod = CENTRAL_ECO_HUB_GLOB[k];
    const url = mod?.default?.workerUrl;
    if (typeof url === 'string' && url.trim()) {
      return url.trim().replace(/\/+$/, '');
    }
  }
  return 'https://license-core-api.vladsinkevich4.workers.dev';
}

export const ADMIN_NOTIFICATION_EMAIL = 'vladsinkevich3@gmail.com';
const LOCAL_ECOLOGY_REQUESTS_KEY = 'ecology_change_requests_v1';
const CHANGE_REQUESTS_EVENT = 'ecology_change_requests_changed_v1';

export type EcologyChangeRequestStatus = 'pending' | 'approved' | 'rejected';

export interface EcologyChangeRequestItem {
  fieldKey: string;
  fieldLabel: string;
  currentValue: string;
  targetValue: string;
  isCustomProposal?: boolean;
}

export interface EcologyChangeRequestRecord {
  id: string;
  appId: 'ecology';
  scope: LicenseScope;
  pairId: string | null;
  keyHash: string | null;
  keyPreview: string | null;
  requesterName: string;
  telegram: string;
  phone: string;
  message: string;
  requestedCalculations: string[];
  requestedChanges: EcologyChangeRequestItem[];
  status: EcologyChangeRequestStatus;
  autoApproved?: boolean;
  adminNote?: string;
  createdAt: string;
  source: 'cloud' | 'local';
}

export interface EcologyFieldPreset {
  key: string;
  label: string;
  placeholder: string;
}

export const ECOLOGY_CIPHER_FIELD_PRESETS: EcologyFieldPreset[] = [
  { key: 'cipher', label: 'Шифр задания целиком', placeholder: 'Например: Котельная – МНСК – ДМ – ...' },
  { key: 'city', label: 'Город и климатология (cityCode)', placeholder: 'Например: ХАБ / МНСК / КЛГ' },
  { key: 'fuel', label: 'Вид топлива (wallCode)', placeholder: 'Например: Природный газ' },
  { key: 'furnace', label: 'Топка (roofCode)', placeholder: 'Укажите требуемую модель топки' },
  { key: 'collector', label: 'Золоуловитель (basementCode)', placeholder: 'Укажите аппарат очистки' },
  { key: 'fuelMode', label: 'Расход топлива Bт и часы τ', placeholder: 'Например: Bт = 1800, τ = 2100' },
  { key: 'stack', label: 'Труба (H, w₀, tд)', placeholder: 'Например: H = 30 м, w₀ = 12 м/с' },
  { key: 'unlock', label: 'Снять фиксацию ЭКО-1 (Шифр)', placeholder: 'Снять фиксацию (разблокировать)' },
  { key: 'permissions', label: 'Права на расчёты (ЭКО-1 / ЭКО-2)', placeholder: 'Открыть оба раздела' },
  { key: 'custom', label: 'Другой параметр', placeholder: 'Укажите желаемое значение' },
];

export const ECOLOGY_ECONOMICS_FIELD_PRESETS: EcologyFieldPreset[] = [
  { key: 'economicsZone', label: 'Территория / коэффициент δ', placeholder: 'Например: Промышленная зона (δ = 0.8)' },
  { key: 'economicsCurrency', label: 'Валюта экономики (BYN / у.е.)', placeholder: 'Переключить на BYN / у.е.' },
  { key: 'economicsRates', label: 'Параметры ущерба и штрафов (γ, kн)', placeholder: 'Укажите требуемые значения' },
  { key: 'unlockEconomics', label: 'Снять фиксацию ЭКО-2 (Экономика)', placeholder: 'Снять фиксацию (разблокировать)' },
  { key: 'permissions', label: 'Права на расчёты (ЭКО-1 / ЭКО-2)', placeholder: 'Открыть ЭКО-2 (Экономика)' },
  { key: 'custom', label: 'Другой параметр экономики', placeholder: 'Укажите желаемое значение' },
];

export function getEcologyFieldPresets(scope: LicenseScope): EcologyFieldPreset[] {
  return scope === 'basement' ? ECOLOGY_ECONOMICS_FIELD_PRESETS : ECOLOGY_CIPHER_FIELD_PRESETS;
}

export function getEcologyCurrentFieldValue(
  fieldKey: string,
  cipher: DecodedCipher
): string {
  const ov = cipher.overrides || {};
  const econ = ov.economicsOverrides || {};
  switch (fieldKey) {
    case 'cipher':
      return cipher.rawCipher || `${cipher.cityCode}, ${cipher.wallCode}`;
    case 'city':
      return cipher.cityCode || '';
    case 'fuel':
      return cipher.wallCode || '';
    case 'furnace':
      return cipher.roofCode || '';
    case 'collector':
      return cipher.basementCode || '';
    case 'fuelMode':
      return `Bт=${ov.fuelAnnual ?? '—'}, τ=${ov.operatingHours ?? '—'}`;
    case 'stack':
      return `H=${ov.stackHeight ?? cipher.floorsCount ?? '—'} м, w₀=${ov.gasVelocity ?? '—'} м/с`;
    case 'economicsZone':
      return econ.zoneId ? `${econ.zoneId} (δ=${econ.delta ?? '—'})` : econ.delta !== undefined ? `δ=${econ.delta}` : 'По умолчанию';
    case 'economicsCurrency':
      return econ.currencyUnit === 'BYN' ? 'BYN' : 'у.е.';
    case 'economicsRates':
      return `γ=${econ.gamma ?? 2.4}, kн=${econ.normEfficiency ?? 0.12}`;
    case 'unlock':
    case 'unlockEconomics':
      return 'Вариант зафиксирован';
    case 'permissions':
      return 'Текущие права ключа';
    default:
      return '';
  }
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getLocalEcologyChangeRequests(): EcologyChangeRequestRecord[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(LOCAL_ECOLOGY_REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as EcologyChangeRequestRecord[]).sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
  } catch {
    return [];
  }
}

function writeLocalEcologyChangeRequests(list: EcologyChangeRequestRecord[]): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(LOCAL_ECOLOGY_REQUESTS_KEY, JSON.stringify(list.slice(0, 150)));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(CHANGE_REQUESTS_EVENT));
    }
  } catch {
    // ignore quota errors
  }
}

export function subscribeLocalEcologyChangeRequests(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = () => cb();
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_ECOLOGY_REQUESTS_KEY) cb();
  };
  window.addEventListener(CHANGE_REQUESTS_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_REQUESTS_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function formatEcologyChangeRequestText(req: EcologyChangeRequestRecord): string {
  const scopeLabel = req.scope === 'basement' ? 'ЭКО-2 (Экономика)' : 'ЭКО-1 (Шифр)';
  const lines: string[] = [
    `Заявка на изменение расчёта Экологии (${scopeLabel})`,
    `ID: ${req.id}`,
    `От: ${req.requesterName}`,
  ];
  if (req.keyPreview) lines.push(`Ключ: ${req.keyPreview}`);
  if (req.telegram) lines.push(`Telegram: ${req.telegram}`);
  if (req.phone) lines.push(`Телефон: ${req.phone}`);
  if (req.requestedChanges.length > 0) {
    lines.push('');
    lines.push('Что изменить:');
    req.requestedChanges.forEach((ch, idx) => {
      const fromPart = ch.currentValue ? `${ch.currentValue} -> ` : '';
      lines.push(`${idx + 1}. ${ch.fieldLabel}: ${fromPart}${ch.targetValue}`);
    });
  }
  if (req.message) {
    lines.push('');
    lines.push(`Комментарий: ${req.message}`);
  }
  return lines.join('\n');
}

export function buildEcologyTelegramNotifyUrl(
  req: EcologyChangeRequestRecord,
  creatorInfo?: CreatorContactInfo
): string {
  const contact = creatorInfo ? sanitizeCreatorContact(creatorInfo) : DEFAULT_CREATOR_CONTACT;
  const base = getSafeTelegramUrl(contact.telegram);
  return `${base}?text=${encodeURIComponent(formatEcologyChangeRequestText(req))}`;
}

export function buildEcologyMailtoNotifyUrl(
  req: EcologyChangeRequestRecord,
  adminEmail = ADMIN_NOTIFICATION_EMAIL
): string {
  const scopeLabel = req.scope === 'basement' ? 'ЭКО-2 Экономика' : 'ЭКО-1 Шифр';
  const subject = `Запрос на изменение Экологии (${scopeLabel}) — ${req.requesterName} [${req.id}]`;
  const body = formatEcologyChangeRequestText(req);
  const safeEmail = adminEmail.replace(/[\r\n\s<>]/g, '');
  return `mailto:${safeEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function submitEcologyChangeRequest(input: {
  scope: LicenseScope;
  requesterName: string;
  telegram?: string;
  phone?: string;
  message?: string;
  requestedChanges: EcologyChangeRequestItem[];
}): Promise<EcologyChangeRequestRecord> {
  const cleanName = input.requesterName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Укажите ваше имя или ФИО.');
  }

  const cleanChanges = input.requestedChanges
    .map((c) => {
      const fk = (c.fieldKey || 'custom').trim().slice(0, 64);
      return {
        fieldKey: fk,
        fieldLabel: (c.fieldLabel || 'Параметр').trim().slice(0, 120),
        currentValue: (c.currentValue || '').trim().slice(0, 240),
        targetValue: (c.targetValue || '').trim().slice(0, 240),
        isCustomProposal: Boolean(c.isCustomProposal || fk === 'custom'),
      };
    })
    .filter((c) => Boolean(c.targetValue));

  const cleanMessage = (input.message || '').trim().slice(0, 1000);
  if (cleanChanges.length === 0 && !cleanMessage) {
    throw new Error('Укажите хотя бы одно изменение или напишите комментарий.');
  }

  const activeHash =
    getActiveKeyHash(input.scope) ||
    getActiveKeyHash('cipher') ||
    getActiveKeyHash('basement') ||
    null;
  const pairId = activeHash
    ? getSavedKeySnapshot(activeHash)?.pairId || activeHash.slice(0, 12)
    : null;
  const keyPreview = activeHash ? `Ключ ${activeHash.slice(0, 8).toUpperCase()}…` : null;
  const cleanTg = (input.telegram || '').trim().slice(0, 64);
  const cleanPhone = (input.phone || '').trim().slice(0, 32);
  const requesterContact = [cleanTg, cleanPhone].filter(Boolean).join(' · ').slice(0, 100);
  const id = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();

  let syncedToCloud = false;
  let isAutoApproved = false;
  let autoAdminNote = '';

  const unlockEcologyLocally = () => {
    try {
      const touchesBasement =
        input.scope === 'basement' ||
        cleanChanges.some(
          (c) => c.fieldKey === 'unlockEconomics' || c.fieldKey.startsWith('economics')
        );
      const touchesCipher =
        input.scope === 'cipher' ||
        cleanChanges.some((c) =>
          ['unlock', 'cipher', 'city', 'fuel', 'furnace', 'collector', 'fuelMode', 'stack'].includes(
            c.fieldKey
          )
        );
      if (touchesBasement) clearCalculationLock('basement');
      if (touchesCipher) clearCalculationLock('cipher');
      dispatchLicenseChangeEvent();
    } catch {
      // ignore local unlock error
    }
  };

  // Фиксация снимается только при явном запросе разблокировки (unlock / unlockEconomics);
  // при изменении параметров расчёт остаётся зафиксированным (locked: true)
  const wantsUnlock = cleanChanges.some(
    (c) => c.fieldKey === 'unlock' || c.fieldKey === 'unlockEconomics'
  );
  const hasCustomProposal = cleanChanges.some((c) => c.isCustomProposal || c.fieldKey === 'custom');

  const workerUrl = getEcologyCentralWorkerUrl();
  if (workerUrl) {
    try {
      const cfRes = await fetch(`${workerUrl}/api/change-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          id,
          appId: 'ecology',
          scope: input.scope,
          pairId,
          requesterName: cleanName,
          requesterContact,
          telegram: cleanTg,
          phone: cleanPhone,
          keyHash: activeHash,
          keyPreview,
          message: cleanMessage,
          requestedCalculations:
            input.scope === 'basement' ? ['ecology_2'] : ['ecology_1', 'ecology_2'],
          requestedChanges: cleanChanges,
          createdAt: nowIso,
        }),
      });
      if (cfRes.ok) {
        const cfData = (await cfRes.json().catch(() => ({}))) as {
          autoApproved?: boolean;
          adminNote?: string;
        };
        syncedToCloud = true;
        if (cfData.autoApproved) {
          isAutoApproved = true;
          autoAdminNote =
            cfData.adminNote || 'Автоматический ответ: заявка одобрена автоматически.';
          if (wantsUnlock) {
            unlockEcologyLocally();
          } else if (activeHash && typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('cf_hub_license_updated', { detail: { keyHash: activeHash } }));
            dispatchLicenseChangeEvent();
          }
        }
      }
    } catch (err) {
      console.warn('Ошибка отправки заявки в Cloudflare Worker, проверяем резерв:', err);
    }
  }

  if (!syncedToCloud && db) {
    try {
      if (activeHash && !hasCustomProposal) {
        try {
          const licSnap = await getDoc(doc(db, 'licenses', activeHash));
          if (licSnap.exists()) {
            const licData = licSnap.data() as Record<string, unknown>;
            if (licData.active !== false && licData.autoApproveChangeRequests === true) {
              isAutoApproved = true;
              autoAdminNote = 'Автоматический ответ: заявка одобрена автоматически.';
            }
          }
        } catch {
          // ignore license check fallback
        }
      }

      const cloudPayload: Record<string, unknown> = {
        id,
        appId: 'ecology',
        scope: input.scope,
        pairId,
        requesterName: cleanName,
        requesterContact,
        telegram: cleanTg,
        phone: cleanPhone,
        keyHash: activeHash,
        keyPreview,
        message: cleanMessage,
        comment: cleanMessage,
        requestedCalculations:
          input.scope === 'basement' ? ['ecology_2'] : ['ecology_1', 'ecology_2'],
        requestedChanges: cleanChanges,
        changes: cleanChanges.map((c) => ({
          fieldKey: c.fieldKey,
          fieldLabel: c.fieldLabel,
          currentValue: c.currentValue,
          requestedValue: c.targetValue,
          isCustomProposal: Boolean(c.isCustomProposal),
        })),
        status: isAutoApproved ? 'approved' : 'pending',
        autoApproved: isAutoApproved,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (isAutoApproved) {
        cloudPayload.adminNote = autoAdminNote;
        cloudPayload.adminComment = autoAdminNote;
        cloudPayload.reviewedBy = 'auto_approve';
        cloudPayload.resolvedBy = 'auto_approve';
        cloudPayload.reviewedAt = serverTimestamp();
        cloudPayload.resolvedAt = serverTimestamp();
      }

      await setDoc(doc(db, 'change_requests', id), cloudPayload);
      syncedToCloud = true;

      if (isAutoApproved && activeHash && wantsUnlock) {
        try {
          await updateDoc(doc(db, 'licenses', activeHash), {
            locked: false,
            lockedAt: null,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore remote unlock failure
        }
        unlockEcologyLocally();
      }
    } catch (err) {
      console.warn('Ошибка отправки заявки в Firestore, сохранено локально:', err);
    }
  }

  const record: EcologyChangeRequestRecord = {
    id,
    appId: 'ecology',
    scope: input.scope,
    pairId,
    keyHash: activeHash,
    keyPreview,
    requesterName: cleanName,
    telegram: cleanTg,
    phone: cleanPhone,
    message: cleanMessage,
    requestedCalculations:
      input.scope === 'basement' ? ['ecology_2'] : ['ecology_1', 'ecology_2'],
    requestedChanges: cleanChanges,
    status: isAutoApproved ? 'approved' : 'pending',
    autoApproved: isAutoApproved,
    adminNote: autoAdminNote || undefined,
    createdAt: nowIso,
    source: syncedToCloud ? 'cloud' : 'local',
  };

  const prev = getLocalEcologyChangeRequests().filter((r) => r.id !== id);
  writeLocalEcologyChangeRequests([record, ...prev]);

  return record;
}
