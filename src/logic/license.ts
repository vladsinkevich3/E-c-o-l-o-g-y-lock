/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Модуль клиентского лицензирования с раздельными областями доступа:
 * - 'cipher': полноценный расчет по собственному шифру и изменение исходных данных
 * - 'basement': доступ к расчету технического подполья/подвала (СП 2.04.01-2020 Прил. К.1)
 * - Word (.docx): открывается при активации ОБОИХ ключей ('cipher' + 'basement')
 * - Повторная активация ключа всегда восстанавливает ранее зафиксированный шифр/подвал
 */

import type { DecodedCipher, CalculationOverrides } from './decodeCipher';

export type LicenseScope = 'cipher' | 'basement';
export type LicenseAppDomain = 'ecology' | 'teplofizika';

export interface LicenseStatus {
  cipher: boolean;
  basement: boolean;
}

export interface ScopeInfo {
  id: LicenseScope;
  title: string;
  description: string;
  features: string[];
}

export interface ActiveLicenseSession {
  active: boolean;
  keyHash: string;
  scope: LicenseScope;
  activatedAt: string;
  isCloud?: boolean;
  adminRevision?: number;
  isMaster?: boolean;
}

export interface KeySnapshotEntry<T = unknown> {
  keyHash: string;
  scope: LicenseScope;
  locked: boolean;
  lockedAt?: string | null;
  rawCipherPreview?: string;
  snapshot?: T | null;
  updatedAt: string;
}

export interface ManagedLicenseRecord {
  keyHash: string;
  keyCode: string;
  ownerName: string;
  scope: LicenseScope;
  appDomain?: LicenseAppDomain;
  pairId: string;
  active: boolean;
  activated: boolean;
  activatedAt?: string | null;
  locked: boolean;
  lockedAt?: string | null;
  rawCipherPreview?: string;
  cipherSnapshot?: DecodedCipher | null;
  basementOverrides?: Partial<CalculationOverrides> | null;
  notes?: string;
  isBuiltIn?: boolean;
  archived?: boolean;
  isMaster?: boolean;
  adminRevision: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  source: 'cloud' | 'local';
}

const MASTER_PAIR_STORAGE_KEYS: Record<LicenseAppDomain, string> = {
  ecology: 'ecology_master_pair_id_v1',
  teplofizika: 'teplofizika_master_pair_id_v1',
};

export function inferLicenseAppDomain(
  rec: Pick<
    ManagedLicenseRecord,
    'appDomain' | 'keyHash' | 'keyCode' | 'rawCipherPreview' | 'cipherSnapshot' | 'basementOverrides'
  >
): LicenseAppDomain {
  if (rec.appDomain === 'ecology' || rec.appDomain === 'teplofizika') {
    return rec.appDomain;
  }
  if (BUILT_IN_KEYS.some((b) => b.hash === rec.keyHash)) {
    return 'ecology';
  }
  if (
    /^(ECOL|ECOB|BNTU-ECOL|BNTU-ECOB|STUDENT-PRO-ECOL|STUDENT-PRO-ECOB|TEST-ECOL|TEST-ECOB)/i.test(
      rec.keyCode || ''
    )
  ) {
    return 'ecology';
  }
  if (/^(Котельная|Промкотельная|ТЭЦ)/i.test(rec.rawCipherPreview || '')) {
    return 'ecology';
  }
  const snapOv = (rec.cipherSnapshot as { overrides?: Record<string, unknown> } | null | undefined)
    ?.overrides;
  if (
    snapOv &&
    (snapOv.fuelAnnual !== undefined ||
      snapOv.operatingHours !== undefined ||
      snapOv.stackHeight !== undefined ||
      snapOv.economicsOverrides !== undefined)
  ) {
    return 'ecology';
  }
  if (
    (rec.basementOverrides as { economicsOverrides?: unknown } | null | undefined)
      ?.economicsOverrides !== undefined
  ) {
    return 'ecology';
  }
  return 'teplofizika';
}

export function getMasterPairId(domain: LicenseAppDomain = 'ecology'): string | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  return storage.getItem(MASTER_PAIR_STORAGE_KEYS[domain]);
}

export function setMasterPairId(
  pairId: string | null,
  domain: LicenseAppDomain = 'ecology'
): void {
  const storage = getSafeStorage();
  if (!storage) return;
  if (pairId) {
    storage.setItem(MASTER_PAIR_STORAGE_KEYS[domain], pairId);
  } else {
    storage.removeItem(MASTER_PAIR_STORAGE_KEYS[domain]);
  }
  dispatchLicenseChangeEvent();
}

export interface ActivationResult {
  success: boolean;
  message: string;
  keyHash?: string;
  activatedScope?: LicenseScope;
  restored?: boolean;
  locked?: boolean;
  isMaster?: boolean;
  cipherSnapshot?: DecodedCipher | null;
  basementOverrides?: Partial<CalculationOverrides> | null;
  isCloud?: boolean;
  adminRevision?: number;
  disabled?: boolean;
}

export const SCOPES_INFO: Record<LicenseScope, ScopeInfo> = {
  cipher: {
    id: 'cipher',
    title: 'Расчёт выбросов, НДВ и ОНД-86',
    description:
      'Разблокирует ввод собственного варианта задания, выбор города и розы ветров, марки топлива, топки, дымовой трубы, расчёт выбросов, НДВ, КОП, СЗЗ, рассеивания ОНД-86 и экспорт.',
    features: [
      'Выбор любого города (СНиП / ОНД-86) и ручная корректировка розы ветров',
      'Выбор вида топлива (табл. 6.12), топки (табл. 6.13–6.14) и параметров трубы (H, w₀, tд)',
      'Расчёт выбросов (Зола, SO₂, CO, NO₂, V₂O₅), группы суммации №7, НДВ и ОНД-86',
      'Построение розы ветров, СЗЗ и графиков рассеивания (с фиксацией после «Рассчитать»)',
      'Совместно со 2-м ключом открывает скачивание полного отчёта Word (.docx)',
    ],
  },
  basement: {
    id: 'basement',
    title: 'Эколого-экономическое обоснование',
    description:
      'Разблокирует изменение параметров и расчёт разделов 6–7: экономический ущерб, налоги, сверхлимитные штрафы, эксплуатационные затраты, Э₀, Эₓ и срок окупаемости.',
    features: [
      'Расчёт предотвращённого экономического ущерба по методике Б. М. Хрусталёва',
      'Расчёт экологических налогов и 15-кратных штрафов при превышении НДВ',
      'Расчёт мощности тягодутьевого оборудования, амортизации, ремонта и Зтек',
      'Расчёт показателей эффективности принятого варианта очистки газов (Зтек, Ток, Э₀, Эₓ)',
      'Совместно с 1-м ключом открывает скачивание полного отчёта Word (.docx)',
    ],
  },
};

export interface BuiltInKeyDef {
  scope: LicenseScope;
  code: string;
  hash: string;
  pairId: string;
  ownerName: string;
}

export const BUILT_IN_KEYS: BuiltInKeyDef[] = [
  {
    scope: 'cipher',
    code: 'ECOL-DEMO-2026-E1',
    hash: 'dd9100e37edcc9df93b998c302ad936b6061a070d89824be5daa949c03d9e8dd',
    pairId: 'builtin-demo-1',
    ownerName: 'Встроенный демо #1',
  },
  {
    scope: 'basement',
    code: 'ECOB-DEMO-2026-K1',
    hash: '517616775c7e033e67bcd540d2d43ddbed4ac906158f904417ff6575f9c395b1',
    pairId: 'builtin-demo-1',
    ownerName: 'Встроенный демо #1',
  },
  {
    scope: 'cipher',
    code: 'BNTU-ECOL-PASS-7E',
    hash: '48ca17a25082684da1de892906643a18a89b7add1d1aaf3def216e49fa57b4a7',
    pairId: 'builtin-bntu-2',
    ownerName: 'Встроенный БНТУ #2',
  },
  {
    scope: 'basement',
    code: 'BNTU-ECOB-PASS-8K',
    hash: '5bb64029fe2961e999ec5808cb55d46b899a1cfc647093e284d56ebd409c08c3',
    pairId: 'builtin-bntu-2',
    ownerName: 'Встроенный БНТУ #2',
  },
  {
    scope: 'cipher',
    code: 'ECOL-MASTER-BY-99',
    hash: 'b339900830fa95083975a7343b109394a35df0bc0664fb1122f30095ea91a567',
    pairId: 'builtin-master-3',
    ownerName: 'Встроенный #3',
  },
  {
    scope: 'basement',
    code: 'ECOB-ECON-KEY-3',
    hash: '0a380e3fd05a7cb9ae256a42a8671eb38d207e6ecb55afb4e04f71108428252e',
    pairId: 'builtin-master-3',
    ownerName: 'Встроенный #3',
  },
  {
    scope: 'cipher',
    code: 'STUDENT-PRO-ECOL',
    hash: '747e9b65cd86990bfcdeb5d2f11eebe38d4532dcd491c8a81fafe521838f9d3f',
    pairId: 'builtin-pro-4',
    ownerName: 'Встроенный PRO #4',
  },
  {
    scope: 'basement',
    code: 'STUDENT-PRO-ECOB',
    hash: '2d88ddc18fbc66859da2449654fb472b874fe033c5e854c1a4636649a29cc1ef',
    pairId: 'builtin-pro-4',
    ownerName: 'Встроенный PRO #4',
  },
  {
    scope: 'cipher',
    code: 'TEST-ECOL',
    hash: 'b1f6a9728492cbfde43171a0f8e47c0c50b947f3b6bea75becf36ae67d914979',
    pairId: 'builtin-test-5',
    ownerName: 'Тестовый ключ #5',
  },
  {
    scope: 'basement',
    code: 'TEST-ECOB',
    hash: '39ba3237b071b96c9d5f14eb2f531e09bee90f534a2474eaf90ef7ccf6da02a0',
    pairId: 'builtin-test-5',
    ownerName: 'Тестовый ключ #5',
  },
];

const STORAGE_KEYS: Record<LicenseScope, string> = {
  cipher: 'ecology_lic_cipher_v1',
  basement: 'ecology_lic_basement_v1',
};

const LOCK_STORAGE_KEYS: Record<LicenseScope, string> = {
  cipher: 'ecology_lock_cipher_v1',
  basement: 'ecology_lock_basement_v1',
};

/** Постоянное хранилище привязанных расчётов по хешу ключа (НЕ очищается при сбросе/выходе из ключа!) */
const KEY_SNAPSHOTS_STORAGE_KEY = 'ecology_key_snapshots_v1';

/** Локальный реестр лицензий (резервный кэш / автономный режим админки) */
const LOCAL_ADMIN_LICENSES_KEY = 'ecology_admin_local_licenses_v1';

const LICENSE_CHANGE_EVENT = 'ecology_license_changed';

/** Доменная соль приложения «Инженерная экология», исключающая совместимость ключей из других приложений */
const ECOLOGY_KEY_DOMAIN_SALT = 'ECOLOGY:';

/** Пароль скрытой вкладки администратора лицензий (чувствителен к регистру) */
const ADMIN_PANEL_PASSWORD_PLAIN = 'Vl192837465';

export function verifyAdminPanelPassword(input: string): boolean {
  return input === ADMIN_PANEL_PASSWORD_PLAIN;
}

/**
 * Хеши SHA-256 допустимых встроенных ключей активации (в верхнем регистре, без пробелов).
 */
export const VALID_HASHES: Record<LicenseScope, Set<string>> = {
  cipher: new Set(BUILT_IN_KEYS.filter((k) => k.scope === 'cipher').map((k) => k.hash)),
  basement: new Set(BUILT_IN_KEYS.filter((k) => k.scope === 'basement').map((k) => k.hash)),
};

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

/**
 * Рекурсивное удаление ключей со значением undefined (требование Firestore для Map-полей)
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function formatBasementPreview(ov?: Partial<CalculationOverrides> | null): string {
  const econ = ov?.economicsOverrides;
  if (!econ) return 'Базовые параметры экономики';
  const parts: string[] = [];
  if (typeof econ.gamma === 'number') parts.push(`γ=${econ.gamma}`);
  if (typeof econ.delta === 'number') parts.push(`δ=${econ.delta}`);
  if (typeof econ.collectorCapitalCost === 'number') parts.push(`Зкап=${econ.collectorCapitalCost}`);
  if (typeof econ.electricityPrice === 'number') parts.push(`Сэ=${econ.electricityPrice}`);
  if (parts.length === 0) return 'Настроенная экономика (разд. 6–7)';
  return parts.join(', ').slice(0, 200);
}

/**
 * Генерация уникального читаемого ключа лицензии (соответствует ^[A-Z0-9\-]+$)
 */
export function generateLicenseKey(
  scope: LicenseScope,
  domain: LicenseAppDomain = 'ecology'
): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randomGroup = (len: number) => {
    const bytes = new Uint8Array(len);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let res = '';
    for (let i = 0; i < len; i++) {
      res += alphabet[bytes[i] % alphabet.length];
    }
    return res;
  };
  const prefix =
    domain === 'teplofizika'
      ? scope === 'cipher'
        ? 'CIPHER'
        : 'BASEMENT'
      : scope === 'cipher'
      ? 'ECOL'
      : 'ECOB';
  return `${prefix}-${randomGroup(4)}-${randomGroup(4)}-${randomGroup(4)}`;
}

export function generatePairId(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `pair_${Date.now().toString(36)}_${hex}`;
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const digestBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(digestBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (Math.imul(31, h) + input.charCodeAt(i)) | 0;
  }
  return `fallback_${h}`;
}

/**
 * Нормализация и вычисление доменно-изолированного SHA-256 хеша для введенного ключа «Инженерной экологии»
 */
export async function hashLicenseKey(rawKey: string): Promise<string> {
  const normalized = rawKey.trim().toUpperCase();
  return sha256Hex(`${ECOLOGY_KEY_DOMAIN_SALT}${normalized}`);
}

/**
 * Нормализация и вычисление классического (без доменной соли) SHA-256 хеша для ключей «Теплофизики»
 */
export async function hashTeplofizikaLicenseKey(rawKey: string): Promise<string> {
  const normalized = rawKey.trim().toUpperCase();
  return sha256Hex(normalized);
}

// --- Работа с постоянным хранилищем снимков по хешу ключа ---

function readKeySnapshotsMap(): Record<string, KeySnapshotEntry> {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(KEY_SNAPSHOTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeKeySnapshotsMap(map: Record<string, KeySnapshotEntry>): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(KEY_SNAPSHOTS_STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    console.error('Ошибка записи хранилища снимков ключей:', err);
  }
}

export function getSavedKeySnapshot<T>(keyHash: string): KeySnapshotEntry<T> | null {
  const map = readKeySnapshotsMap();
  const entry = map[keyHash];
  if (!entry) return null;
  return entry as KeySnapshotEntry<T>;
}

export function saveKeySnapshot<T>(
  keyHash: string,
  scope: LicenseScope,
  snapshot: T | null,
  options?: { locked?: boolean; lockedAt?: string | null; rawCipherPreview?: string }
): void {
  if (!keyHash) return;
  const map = readKeySnapshotsMap();
  const prev = map[keyHash];
  const now = new Date().toISOString();
  map[keyHash] = {
    keyHash,
    scope,
    locked: options?.locked ?? prev?.locked ?? true,
    lockedAt: options?.lockedAt !== undefined ? options.lockedAt : prev?.lockedAt ?? now,
    rawCipherPreview:
      options?.rawCipherPreview !== undefined ? options.rawCipherPreview : prev?.rawCipherPreview,
    snapshot,
    updatedAt: now,
  };
  writeKeySnapshotsMap(map);
}

export function clearSavedKeySnapshot(keyHash: string): void {
  if (!keyHash) return;
  const map = readKeySnapshotsMap();
  if (keyHash in map) {
    delete map[keyHash];
    writeKeySnapshotsMap(map);
  }
}

// --- Локальный реестр админ-лицензий (для автономного режима и кэша) ---

export function readLocalAdminLicenses(): Record<string, ManagedLicenseRecord> {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(LOCAL_ADMIN_LICENSES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeLocalAdminLicenses(map: Record<string, ManagedLicenseRecord>): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(LOCAL_ADMIN_LICENSES_KEY, JSON.stringify(map));
  } catch (err) {
    console.error('Ошибка записи локального реестра лицензий:', err);
  }
}

export function getAllLocalManagedLicenses(): ManagedLicenseRecord[] {
  const localMap = readLocalAdminLicenses();
  const snapshotsMap = readKeySnapshotsMap();
  const ecologyMasterPairId = getMasterPairId('ecology');
  const teplofizikaMasterPairId = getMasterPairId('teplofizika');
  const merged = new Map<string, ManagedLicenseRecord>();

  // Сначала встроенные ключи (если ещё не переопределены)
  for (const b of BUILT_IN_KEYS) {
    const snap = snapshotsMap[b.hash];
    merged.set(b.hash, {
      keyHash: b.hash,
      keyCode: b.code,
      ownerName: b.ownerName,
      scope: b.scope,
      appDomain: 'ecology',
      pairId: b.pairId,
      active: true,
      activated: Boolean(snap),
      activatedAt: snap?.lockedAt ?? null,
      locked: Boolean(snap?.locked),
      lockedAt: snap?.lockedAt ?? null,
      rawCipherPreview: snap?.rawCipherPreview,
      cipherSnapshot:
        b.scope === 'cipher' ? ((snap?.snapshot as DecodedCipher | null) ?? null) : null,
      basementOverrides:
        b.scope === 'basement'
          ? ((snap?.snapshot as Partial<CalculationOverrides> | null) ?? null)
          : null,
      isBuiltIn: true,
      archived: false,
      isMaster: Boolean(ecologyMasterPairId && b.pairId === ecologyMasterPairId),
      adminRevision: 0,
      source: 'local',
    });
  }

  for (const rec of Object.values(localMap)) {
    const snap = snapshotsMap[rec.keyHash];
    const domain = inferLicenseAppDomain(rec);
    const domainMasterPairId = domain === 'ecology' ? ecologyMasterPairId : teplofizikaMasterPairId;
    merged.set(rec.keyHash, {
      ...rec,
      appDomain: domain,
      archived: Boolean(rec.archived),
      isMaster:
        rec.isMaster !== undefined
          ? Boolean(rec.isMaster)
          : Boolean(domainMasterPairId && rec.pairId === domainMasterPairId),
      locked: rec.locked || Boolean(snap?.locked && rec.adminRevision === 0),
      cipherSnapshot:
        rec.scope === 'cipher'
          ? rec.cipherSnapshot ?? ((snap?.snapshot as DecodedCipher | null) ?? null)
          : null,
      basementOverrides:
        rec.scope === 'basement'
          ? rec.basementOverrides ??
            ((snap?.snapshot as Partial<CalculationOverrides> | null) ?? null)
          : null,
      rawCipherPreview: rec.rawCipherPreview ?? snap?.rawCipherPreview,
      source: 'local',
    });
  }

  return Array.from(merged.values());
}

export async function createLocalLicensePair(
  ownerName: string,
  notes = '',
  domain: LicenseAppDomain = 'ecology'
): Promise<{ cipher: ManagedLicenseRecord; basement: ManagedLicenseRecord }> {
  const cleanName = ownerName.trim().slice(0, 120) || 'Без имени';
  const cleanNotes = notes.trim().slice(0, 300);
  const pairId = generatePairId();
  const now = new Date().toISOString();

  const cipherCode = generateLicenseKey('cipher', domain);
  const basementCode = generateLicenseKey('basement', domain);
  const hashFn = domain === 'teplofizika' ? hashTeplofizikaLicenseKey : hashLicenseKey;
  const [cipherHash, basementHash] = await Promise.all([
    hashFn(cipherCode),
    hashFn(basementCode),
  ]);

  const cipherRec: ManagedLicenseRecord = {
    keyHash: cipherHash,
    keyCode: cipherCode,
    ownerName: cleanName,
    scope: 'cipher',
    appDomain: domain,
    pairId,
    active: true,
    activated: false,
    activatedAt: null,
    locked: false,
    lockedAt: null,
    rawCipherPreview: '',
    cipherSnapshot: null,
    notes: cleanNotes,
    isBuiltIn: false,
    adminRevision: 0,
    createdAt: now,
    updatedAt: now,
    source: 'local',
  };

  const basementRec: ManagedLicenseRecord = {
    keyHash: basementHash,
    keyCode: basementCode,
    ownerName: cleanName,
    scope: 'basement',
    appDomain: domain,
    pairId,
    active: true,
    activated: false,
    activatedAt: null,
    locked: false,
    lockedAt: null,
    rawCipherPreview: '',
    basementOverrides: null,
    notes: cleanNotes,
    isBuiltIn: false,
    adminRevision: 0,
    createdAt: now,
    updatedAt: now,
    source: 'local',
  };

  const map = readLocalAdminLicenses();
  map[cipherHash] = cipherRec;
  map[basementHash] = basementRec;
  writeLocalAdminLicenses(map);
  dispatchLicenseChangeEvent();
  return { cipher: cipherRec, basement: basementRec };
}

export function upsertLocalAdminLicense(record: ManagedLicenseRecord): void {
  const map = readLocalAdminLicenses();
  const now = new Date().toISOString();
  map[record.keyHash] = {
    ...record,
    archived: Boolean(record.archived),
    isMaster: Boolean(record.isMaster),
    updatedAt: now,
    source: 'local',
  };
  writeLocalAdminLicenses(map);

  // Если эта лицензия сейчас активна в текущем браузере — применить статус/снимок сразу
  const currentSession = getActiveLicenseSession(record.scope);
  if (currentSession && currentSession.keyHash === record.keyHash) {
    if (!record.active) {
      clearLicense(record.scope);
      return;
    }
    if (Boolean(currentSession.isMaster) !== Boolean(record.isMaster)) {
      const storage = getSafeStorage();
      if (storage) {
        storage.setItem(
          STORAGE_KEYS[record.scope],
          JSON.stringify({
            ...currentSession,
            isMaster: Boolean(record.isMaster),
            adminRevision: record.adminRevision,
          })
        );
      }
    }
    const snap = record.scope === 'cipher' ? record.cipherSnapshot : record.basementOverrides;
    if (record.isMaster) {
      clearCalculationLock('cipher');
      clearCalculationLock('basement');
    } else if (record.locked && snap) {
      saveKeySnapshot(record.keyHash, record.scope, snap, {
        locked: true,
        lockedAt: record.lockedAt ?? now,
        rawCipherPreview: record.rawCipherPreview,
      });
      writeActiveLockStorage(record.scope, snap, record.lockedAt ?? now);
    } else if (!record.locked) {
      clearSavedKeySnapshot(record.keyHash);
      clearCalculationLock(record.scope);
    }
  } else {
    const snap = record.scope === 'cipher' ? record.cipherSnapshot : record.basementOverrides;
    if (record.locked && snap) {
      saveKeySnapshot(record.keyHash, record.scope, snap, {
        locked: true,
        lockedAt: record.lockedAt ?? now,
        rawCipherPreview: record.rawCipherPreview,
      });
    } else if (!record.locked) {
      clearSavedKeySnapshot(record.keyHash);
    }
  }

  dispatchLicenseChangeEvent();
}

/**
 * Назначение или снятие мастер-лицензии в локальном реестре (поддерживает и встроенные пары).
 * Мастер-лицензия открывает оба раздела без фиксации и без паролей на экспорт/слои.
 */
export function setLocalMasterPair(
  pairId: string | null,
  domain: LicenseAppDomain = 'ecology'
): void {
  const storage = getSafeStorage();
  const map = readLocalAdminLicenses();
  const all = getAllLocalManagedLicenses();
  const now = new Date().toISOString();

  for (const keyHash of Object.keys(map)) {
    if (
      map[keyHash].isMaster &&
      inferLicenseAppDomain(map[keyHash]) === domain &&
      map[keyHash].pairId !== pairId
    ) {
      map[keyHash] = {
        ...map[keyHash],
        isMaster: false,
        updatedAt: now,
      };
    }
  }

  if (pairId) {
    for (const rec of all) {
      if (rec.pairId === pairId && inferLicenseAppDomain(rec) === domain) {
        map[rec.keyHash] = {
          ...(map[rec.keyHash] ?? rec),
          appDomain: domain,
          isMaster: true,
          updatedAt: now,
          source: 'local',
        };
      }
    }
  }

  writeLocalAdminLicenses(map);

  if (storage) {
    if (pairId) {
      storage.setItem(MASTER_PAIR_STORAGE_KEYS[domain], pairId);
    } else {
      storage.removeItem(MASTER_PAIR_STORAGE_KEYS[domain]);
    }

    // Синхронизируем активные локальные сессии в текущем браузере только для раздела «Инженерная экология»
    if (domain === 'ecology') {
      for (const scope of ['cipher', 'basement'] as const) {
        const ses = getActiveLicenseSession(scope);
        if (ses && !ses.isCloud) {
          const rec = map[ses.keyHash];
          const nextMaster = Boolean(rec?.isMaster && rec.active !== false);
          if (Boolean(ses.isMaster) !== nextMaster) {
            storage.setItem(
              STORAGE_KEYS[scope],
              JSON.stringify({ ...ses, isMaster: nextMaster })
            );
          }
          if (nextMaster) {
            clearCalculationLock('cipher');
            clearCalculationLock('basement');
          }
        }
      }
    }
  }

  dispatchLicenseChangeEvent();
}

/**
 * Перемещение пары лицензий в архив или восстановление из архива (НЕ отключает ключи!).
 */
export function setLocalPairArchived(records: ManagedLicenseRecord[], archived: boolean): void {
  if (records.length === 0) return;
  const map = readLocalAdminLicenses();
  const now = new Date().toISOString();

  for (const rec of records) {
    const existing = map[rec.keyHash] ?? rec;
    map[rec.keyHash] = {
      ...existing,
      archived,
      updatedAt: now,
      source: 'local',
    };
  }

  writeLocalAdminLicenses(map);
  dispatchLicenseChangeEvent();
}

export function deleteLocalAdminLicense(keyHash: string): void {
  const map = readLocalAdminLicenses();
  const existing = map[keyHash];
  if (existing) {
    const deletedPairId = existing.pairId;
    const domain = inferLicenseAppDomain(existing);
    delete map[keyHash];
    writeLocalAdminLicenses(map);
    const session = getActiveLicenseSession(existing.scope);
    if (session && session.keyHash === keyHash) {
      clearLicense(existing.scope);
    }
    const masterPairId = getMasterPairId(domain);
    if (
      masterPairId &&
      masterPairId === deletedPairId &&
      !Object.values(map).some((r) => r.pairId === deletedPairId) &&
      !BUILT_IN_KEYS.some((b) => b.pairId === deletedPairId)
    ) {
      const storage = getSafeStorage();
      storage?.removeItem(MASTER_PAIR_STORAGE_KEYS[domain]);
    }
  }
  clearSavedKeySnapshot(keyHash);
  dispatchLicenseChangeEvent();
}

// --- Активная сессия лицензии в текущем браузере ---

export function getActiveLicenseSession(scope: LicenseScope): ActiveLicenseSession | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const item = storage.getItem(STORAGE_KEYS[scope]);
    if (!item) return null;
    const parsed = JSON.parse(item);
    if (parsed && parsed.active === true && typeof parsed.keyHash === 'string') {
      return parsed as ActiveLicenseSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function getActiveKeyHash(scope: LicenseScope): string | null {
  return getActiveLicenseSession(scope)?.keyHash ?? null;
}

export function saveActiveLicenseSession(
  scope: LicenseScope,
  keyHash: string,
  extra?: { isCloud?: boolean; adminRevision?: number; isMaster?: boolean }
): void {
  const storage = getSafeStorage();
  if (!storage) return;
  const prev = getActiveLicenseSession(scope);
  const record: ActiveLicenseSession = {
    active: true,
    keyHash,
    scope,
    activatedAt: prev && prev.keyHash === keyHash ? prev.activatedAt : new Date().toISOString(),
    isCloud: extra?.isCloud ?? false,
    adminRevision: extra?.adminRevision ?? 0,
    isMaster: extra?.isMaster ?? false,
  };
  storage.setItem(STORAGE_KEYS[scope], JSON.stringify(record));
  dispatchLicenseChangeEvent();
}

function isSessionMaster(
  session: ActiveLicenseSession | null,
  localMap: Record<string, ManagedLicenseRecord>,
  masterPairId: string | null
): boolean {
  if (!session) return false;
  const localRec = localMap[session.keyHash];
  if (localRec && localRec.active === false) {
    return false;
  }
  if (session.isMaster === true) {
    return true;
  }
  if (localRec?.isMaster === true) {
    return true;
  }
  if (masterPairId && !session.isCloud) {
    if (localRec) {
      return localRec.isMaster !== false && localRec.pairId === masterPairId;
    }
    const builtIn = BUILT_IN_KEYS.find((b) => b.hash === session.keyHash);
    if (builtIn && builtIn.pairId === masterPairId) {
      return true;
    }
  }
  return false;
}

/**
 * Проверка, активна ли в текущей сессии мастер-лицензия (без каких-либо ограничений)
 */
export function isMasterLicenseActive(): boolean {
  const localMap = readLocalAdminLicenses();
  const masterPairId = getMasterPairId();
  return (
    isSessionMaster(getActiveLicenseSession('cipher'), localMap, masterPairId) ||
    isSessionMaster(getActiveLicenseSession('basement'), localMap, masterPairId)
  );
}

/**
 * Проверка, активирована ли лицензия для указанной области
 */
export function isLicenseActive(scope: LicenseScope): boolean {
  if (isMasterLicenseActive()) {
    return true;
  }
  const session = getActiveLicenseSession(scope);
  if (!session) return false;
  const localMap = readLocalAdminLicenses();
  const localRec = localMap[session.keyHash];
  if (localRec && localRec.active === false) {
    return false;
  }
  return true;
}

/**
 * Проверка, открыт ли доступ к отчёту Word (требуются ОБА ключа: шифр и подвал, либо мастер-лицензия)
 */
export function isWordExportLicensed(status?: LicenseStatus): boolean {
  if (!status && isMasterLicenseActive()) return true;
  const s = status ?? getLicenseStatus();
  return Boolean(s.cipher && s.basement);
}

/**
 * Получение текущего статуса всех лицензий
 */
export function getLicenseStatus(): LicenseStatus {
  if (isMasterLicenseActive()) {
    return { cipher: true, basement: true };
  }
  return {
    cipher: isLicenseActive('cipher'),
    basement: isLicenseActive('basement'),
  };
}

function writeActiveLockStorage<T>(scope: LicenseScope, snapshot: T, lockedAt?: string): void {
  const storage = getSafeStorage();
  if (!storage) return;
  const record = {
    locked: true,
    scope,
    lockedAt: lockedAt || new Date().toISOString(),
    snapshot,
  };
  storage.setItem(LOCK_STORAGE_KEYS[scope], JSON.stringify(record));
}

/**
 * Локальная активация лицензии по ключу (с восстановлением ранее зафиксированного расчёта!)
 */
export async function activateLicense(
  scope: LicenseScope,
  rawKey: string
): Promise<ActivationResult> {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    return { success: false, message: 'Пожалуйста, введите ключ активации.' };
  }

  const computedHash = await hashLicenseKey(trimmed);
  const localMap = readLocalAdminLicenses();
  const localRec = localMap[computedHash];
  const builtInRec = BUILT_IN_KEYS.find((b) => b.hash === computedHash);
  const masterPairId = getMasterPairId();
  const keyPairId = localRec?.pairId ?? builtInRec?.pairId ?? null;
  const isKeyMaster = Boolean(
    localRec?.isMaster === true ||
      (masterPairId && keyPairId && keyPairId === masterPairId && localRec?.isMaster !== false)
  );

  // Если ключ есть в локальном админ-реестре
  if (localRec) {
    if (localRec.appDomain === 'teplofizika') {
      return {
        success: false,
        message: 'Этот ключ относится к разделу «Теплофизика» и не действует в «Инженерной экологии».',
      };
    }
    if (!localRec.active) {
      return {
        success: false,
        disabled: true,
        message: 'Эта лицензия отключена администратором. Обратитесь к администратору.',
      };
    }
    if (localRec.scope !== scope && !isKeyMaster) {
      return {
        success: false,
        message: `Этот ключ предназначен для области «${SCOPES_INFO[localRec.scope].title}», а не «${SCOPES_INFO[scope].title}».`,
      };
    }
  } else if (!VALID_HASHES[scope].has(computedHash)) {
    if (!(builtInRec && isKeyMaster)) {
      return {
        success: false,
        message: `Неверный ключ для области «${SCOPES_INFO[scope].title}». Проверьте правильность ввода символов.`,
      };
    }
  }

  const targetScope: LicenseScope = localRec?.scope ?? builtInRec?.scope ?? scope;

  try {
    if (isKeyMaster) {
      clearCalculationLock('cipher');
      clearCalculationLock('basement');

      if (localRec && !localRec.activated) {
        localMap[computedHash] = {
          ...localRec,
          activated: true,
          activatedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        writeLocalAdminLicenses(localMap);
      }

      saveActiveLicenseSession(targetScope, computedHash, {
        isCloud: false,
        adminRevision: localRec?.adminRevision ?? 0,
        isMaster: true,
      });

      return {
        success: true,
        keyHash: computedHash,
        activatedScope: targetScope,
        restored: false,
        locked: false,
        isMaster: true,
        message:
          'Мастер-лицензия активирована! Открыт полный доступ к шифру, подвалу, слоям, Word и Excel без ограничений и фиксации.',
      };
    }

    // Проверяем, был ли ранее зафиксирован расчёт за этим ключом!
    const vaultEntry = getSavedKeySnapshot<unknown>(computedHash);
    const adminSnap =
      scope === 'cipher' ? localRec?.cipherSnapshot ?? null : localRec?.basementOverrides ?? null;
    const restoredSnapshot =
      localRec && localRec.adminRevision > 0 && adminSnap
        ? adminSnap
        : vaultEntry?.locked && vaultEntry.snapshot
        ? vaultEntry.snapshot
        : localRec?.locked && adminSnap
        ? adminSnap
        : null;
    const isLocked = Boolean(
      (localRec?.locked && (adminSnap || vaultEntry?.snapshot)) ||
        (vaultEntry?.locked && vaultEntry.snapshot && localRec?.locked !== false)
    );

    if (isLocked && restoredSnapshot) {
      writeActiveLockStorage(
        scope,
        restoredSnapshot,
        localRec?.lockedAt ?? vaultEntry?.lockedAt ?? undefined
      );
      saveKeySnapshot(computedHash, scope, restoredSnapshot, {
        locked: true,
        lockedAt: localRec?.lockedAt ?? vaultEntry?.lockedAt ?? undefined,
        rawCipherPreview: localRec?.rawCipherPreview ?? vaultEntry?.rawCipherPreview,
      });
    } else {
      clearCalculationLock(scope);
    }

    if (localRec && !localRec.activated) {
      localMap[computedHash] = {
        ...localRec,
        activated: true,
        activatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      writeLocalAdminLicenses(localMap);
    }

    saveActiveLicenseSession(scope, computedHash, {
      isCloud: false,
      adminRevision: localRec?.adminRevision ?? 0,
      isMaster: false,
    });

    if (isLocked && restoredSnapshot) {
      return {
        success: true,
        keyHash: computedHash,
        activatedScope: scope,
        restored: true,
        locked: true,
        isMaster: false,
        cipherSnapshot: scope === 'cipher' ? (restoredSnapshot as DecodedCipher) : undefined,
        basementOverrides:
          scope === 'basement' ? (restoredSnapshot as Partial<CalculationOverrides>) : undefined,
        message:
          scope === 'cipher'
            ? 'Ключ повторно активирован! Восстановлен ранее зафиксированный вариант задания.'
            : 'Ключ эколого-экономического обоснования повторно активирован! Восстановлены ранее зафиксированные параметры.',
      };
    }

    return {
      success: true,
      keyHash: computedHash,
      activatedScope: scope,
      restored: false,
      locked: false,
      isMaster: false,
      cipherSnapshot: scope === 'cipher' ? (adminSnap as DecodedCipher | null) : undefined,
      basementOverrides:
        scope === 'basement' ? (adminSnap as Partial<CalculationOverrides> | null) : undefined,
      message: `Ключ успешно активирован! Доступ к разделу «${SCOPES_INFO[scope].title}» открыт.`,
    };
  } catch (err) {
    console.error('Ошибка записи лицензии в localStorage:', err);
    return {
      success: false,
      message: 'Не удалось сохранить статус лицензии в браузере.',
    };
  }
}

/**
 * Проверка, зафиксирован ли расчет после нажатия «Рассчитать»
 */
export function isCalculationLocked(scope: LicenseScope): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    const item = storage.getItem(LOCK_STORAGE_KEYS[scope]);
    if (!item) return false;
    const parsed = JSON.parse(item);
    return Boolean(parsed && parsed.locked === true);
  } catch {
    return false;
  }
}

/**
 * Получение сохраненного снимка зафиксированного расчета
 */
export function getLockedSnapshot<T>(scope: LicenseScope): T | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const item = storage.getItem(LOCK_STORAGE_KEYS[scope]);
    if (!item) return null;
    const parsed = JSON.parse(item);
    if (!parsed || parsed.locked !== true || parsed.snapshot === undefined) return null;
    return parsed.snapshot as T;
  } catch {
    return null;
  }
}

/**
 * Фиксация расчета после нажатия «Рассчитать» (одновременно привязывается к активному keyHash!)
 */
export function lockCalculation<T>(
  scope: LicenseScope,
  snapshot: T,
  rawCipherPreview?: string
): void {
  if (isMasterLicenseActive()) {
    return;
  }
  try {
    const now = new Date().toISOString();
    writeActiveLockStorage(scope, snapshot, now);

    const activeHash = getActiveKeyHash(scope);
    if (activeHash) {
      saveKeySnapshot(activeHash, scope, snapshot, {
        locked: true,
        lockedAt: now,
        rawCipherPreview,
      });

      const localMap = readLocalAdminLicenses();
      if (localMap[activeHash]) {
        localMap[activeHash] = {
          ...localMap[activeHash],
          activated: true,
          locked: true,
          lockedAt: localMap[activeHash].lockedAt ?? now,
          rawCipherPreview: rawCipherPreview ?? localMap[activeHash].rawCipherPreview,
          ...(scope === 'cipher'
            ? { cipherSnapshot: snapshot as unknown as DecodedCipher }
            : { basementOverrides: snapshot as unknown as Partial<CalculationOverrides> }),
          updatedAt: now,
        };
        writeLocalAdminLicenses(localMap);
      }
    }
  } catch (err) {
    console.error('Ошибка сохранения фиксации расчета в localStorage:', err);
  }
}

/**
 * Снятие фиксации активной сессии расчета (НЕ трогает постоянную привязку ключа!)
 */
export function clearCalculationLock(scope: LicenseScope): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(LOCK_STORAGE_KEYS[scope]);
  } catch (err) {
    console.error('Ошибка сброса фиксации расчета:', err);
  }
}

/**
 * Выход/сброс активного ключа в текущей сессии.
 * ВАЖНО: ранее зафиксированный шифр остаётся привязанным к хешу ключа,
 * поэтому при повторном вводе того же ключа восстановится прежний шифр!
 */
export function clearLicense(scope: LicenseScope): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEYS[scope]);
    storage.removeItem(LOCK_STORAGE_KEYS[scope]);
    dispatchLicenseChangeEvent();
  } catch (err) {
    console.error('Ошибка удаления ключа лицензии:', err);
  }
}

/**
 * Сброс всех лицензий текущей сессии
 */
export function clearAllLicenses(): void {
  clearLicense('cipher');
  clearLicense('basement');
}

export function dispatchLicenseChangeEvent(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LICENSE_CHANGE_EVENT));
  }
}

/**
 * Подписка на изменение статуса лицензий
 */
export function subscribeLicenseChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustomEvent = () => callback();
  const handleStorageEvent = (e: StorageEvent) => {
    if (
      e.key === STORAGE_KEYS.cipher ||
      e.key === STORAGE_KEYS.basement ||
      e.key === LOCAL_ADMIN_LICENSES_KEY ||
      e.key === MASTER_PAIR_STORAGE_KEYS.ecology ||
      e.key === MASTER_PAIR_STORAGE_KEYS.teplofizika
    ) {
      callback();
    }
  };

  window.addEventListener(LICENSE_CHANGE_EVENT, handleCustomEvent);
  window.addEventListener('storage', handleStorageEvent);

  return () => {
    window.removeEventListener(LICENSE_CHANGE_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
  };
}
