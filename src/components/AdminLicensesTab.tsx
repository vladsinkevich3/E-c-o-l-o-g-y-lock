/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Скрытая панель администратора для управления лицензиями (Шифр + Подвал)
 * и удалённого редактирования любых параметров расчёта пользователей в реальном времени.
 * Пароль входа: Vl192837465
 */

import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Shield,
  Lock,
  Unlock,
  KeyRound,
  Plus,
  Copy,
  Check,
  Eye,
  EyeOff,
  Power,
  Trash2,
  Sliders,
  ArrowLeft,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Search,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  X,
  Save,
  RotateCcw,
  Pencil,
  ExternalLink,
  FolderInput,
  Crown,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import {
  auth,
  ADMIN_EMAIL,
  FIREBASE_AUTH_SETTINGS_URL,
  getGoogleAuthErrorDetails,
  GoogleAuthErrorKind,
  isSignedInAdmin,
  signInAdminWithGoogle,
  signOutAdmin,
  isFirebaseConfigured,
} from '../firebase';
import {
  ManagedLicenseRecord,
  LicenseScope,
  LicenseAppDomain,
  inferLicenseAppDomain,
  verifyAdminPanelPassword,
  getAllLocalManagedLicenses,
  createLocalLicensePair,
  upsertLocalAdminLicense,
  deleteLocalAdminLicense,
  setLocalMasterPair,
  setLocalPairArchived,
  formatBasementPreview,
  subscribeLicenseChanges,
} from '../logic/license';
import {
  subscribeAdminCloudLicenses,
  createLicensePairCloud,
  seedBuiltInLicensesCloud,
  setLicensesActiveCloud,
  setLicensesArchivedCloud,
  setMasterPairCloud,
  updateLicenseOwnerCloud,
  updateLicenseParamsCloud,
  deleteLicensesCloud,
  getCentralCloudflareConfig,
  isCloudflareAdminSignedIn,
  loginCentralCloudflareAdmin,
  logoutCentralCloudflareAdmin,
  subscribeCloudflareAdminSession,
} from '../logic/firebaseLicense';
import {
  DecodedCipher,
  CalculationOverrides,
  PDF_REFERENCE_CIPHER,
  parseTaskCipher,
  formatCipherString,
} from '../logic/decodeCipher';
import { calculateCoursework } from '../logic/calculations';
import { getAllCitiesMap } from '../data/climate';
import {
  FUELS_CATALOG,
  FURNACES_CATALOG,
  COLLECTORS_CATALOG,
  TERRITORY_ZONES,
} from '../data/ecologyCatalog';
import { NumericInput } from './NumericInput';
import { CalculationOverridesEditor } from './CalculationOverridesEditor';
import {
  ECONOMICS_OVERRIDE_KEYS,
} from './EconomicsCalculator';
import { AdminCreatorContactCard } from './AdminCreatorContactCard';
import { useEffect, useState } from 'react';

const ADMIN_SESSION_KEY = 'ecology_admin_unlocked_v1';

export interface AdminWorkspaceEditRequest {
  ownerName: string;
  pairId: string;
  mode: 'cloud' | 'local';
  cipherRecord?: ManagedLicenseRecord;
  basementRecord?: ManagedLicenseRecord;
  initialTab?: string;
}

interface AdminLicensesTabProps {
  onBack: () => void;
  onNotify?: (msg: string) => void;
  /** При изменении локальной лицензии, активной в текущем браузере, синхронизирует App.tsx */
  onLocalActiveLicenseUpdated?: (record: ManagedLicenseRecord) => void;
  /** Загрузка расчёта пользователя в основной интерфейс калькулятора для свободной правки и сохранения обратно */
  onLoadIntoWorkspace?: (req: AdminWorkspaceEditRequest) => void;
  /** Идентификатор пары, расчёт которой сейчас загружен в основной калькулятор */
  activeWorkspaceEditPairId?: string | null;
}

interface LicensePairGroup {
  pairId: string;
  ownerName: string;
  notes: string;
  isBuiltIn: boolean;
  isMaster: boolean;
  archived: boolean;
  createdAt: string | null;
  cipher?: ManagedLicenseRecord;
  basement?: ManagedLicenseRecord;
}

function mergeEconomicsIntoOverrides(
  base: CalculationOverrides | undefined,
  eOv: Partial<CalculationOverrides>
): CalculationOverrides | undefined {
  const next: CalculationOverrides = { ...(base || {}) };
  for (const key of ECONOMICS_OVERRIDE_KEYS) {
    if (eOv[key] === undefined) {
      delete next[key];
    } else {
      (next as Record<string, unknown>)[key] = eOv[key];
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

function maskKey(code: string): string {
  if (code.length <= 10) return '••••-••••';
  return `${code.slice(0, 5)}••••••••${code.slice(-4)}`;
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminLicensesTab: React.FC<AdminLicensesTabProps> = ({
  onBack,
  onNotify,
  onLocalActiveLicenseUpdated,
  onLoadIntoWorkspace,
  activeWorkspaceEditPairId,
}) => {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Firebase Auth state
  const [fbUser, setFbUser] = useState<User | null>(() => auth?.currentUser ?? null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudErrorKind, setCloudErrorKind] = useState<GoogleAuthErrorKind | null>(null);

  // Licenses data
  const [cloudLicenses, setCloudLicenses] = useState<ManagedLicenseRecord[]>([]);
  const [localLicenses, setLocalLicenses] = useState<ManagedLicenseRecord[]>(() =>
    getAllLocalManagedLicenses()
  );
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);

  // Create pair form
  const [activeDomain, setActiveDomain] = useState<LicenseAppDomain>('ecology');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newOwnerNotes, setNewOwnerNotes] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [lastCreatedPair, setLastCreatedPair] = useState<{
    domain: LicenseAppDomain;
    ownerName: string;
    cipherCode: string;
    basementCode: string;
    mode: 'cloud' | 'local';
  } | null>(null);

  // Search / filter / UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [archiveView, setArchiveView] = useState<'main' | 'archive'>('main');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled' | 'locked'>('all');
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeletePairId, setConfirmDeletePairId] = useState<string | null>(null);
  const [busyHash, setBusyHash] = useState<string | null>(null);
  const [isUpdatingMaster, setIsUpdatingMaster] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Inline rename owner
  const [renamingPairId, setRenamingPairId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameNotes, setRenameNotes] = useState('');

  // Parameter Editor modal state
  const [editingRecord, setEditingRecord] = useState<ManagedLicenseRecord | null>(null);
  const [editingCipher, setEditingCipher] = useState<DecodedCipher>(PDF_REFERENCE_CIPHER);
  const [editingBasementOv, setEditingBasementOv] = useState<Partial<CalculationOverrides>>({});
  const [editingLocked, setEditingLocked] = useState<boolean>(true);
  const [editingCitySearch, setEditingCitySearch] = useState('');
  const [isSavingParams, setIsSavingParams] = useState(false);
  const [isFullOverridesOpen, setIsFullOverridesOpen] = useState(false);

  // CENTRAL_CF_ADMIN_STATE_V2
  const [cfAdminSignedIn, setCfAdminSignedIn] = useState<boolean>(() => isCloudflareAdminSignedIn());
  const [cfAdminPwInput, setCfAdminPwInput] = useState('');
  const [cfAdminAuthBusy, setCfAdminAuthBusy] = useState(false);
  const [cfAdminAuthErr, setCfAdminAuthErr] = useState<string | null>(null);
  useEffect(() => {
    return subscribeCloudflareAdminSession((signed) => {
      setCfAdminSignedIn(signed);
      if (signed) setCfAdminAuthErr(null);
    });
  }, []);
  // END_CENTRAL_CF_ADMIN_STATE_V2
  // CENTRAL_CF_ADMIN_BAR_V2
  const renderCentralCfAdminBar = () => {
    const _cfg = getCentralCloudflareConfig();
    if (!_cfg.workerUrl) return null;
    if (cfAdminSignedIn) {
      return (
        <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-emerald-200">
            <span className="font-semibold text-white">ЕЦУЛ (Cloudflare D1) подключён:</span>{' '}
            лицензии и заявки автоматически синхронизируются с Единым Центром.
          </div>
          <button
            type="button"
            onClick={() => logoutCentralCloudflareAdmin()}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium cursor-pointer"
          >
            Выйти из ЕЦУЛ
          </button>
        </div>
      );
    }
    return (
      <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-3 space-y-2 text-xs">
        <div className="font-semibold text-amber-200">
          Подключение админки к Единому Центру (Cloudflare Workers + D1)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            value={cfAdminPwInput}
            onChange={(e) => setCfAdminPwInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && cfAdminPwInput.trim() && !cfAdminAuthBusy) {
                e.preventDefault();
                setCfAdminAuthBusy(true);
                setCfAdminAuthErr(null);
                void loginCentralCloudflareAdmin(cfAdminPwInput)
                  .then((res) => {
                    if (res.success) {
                      setCfAdminPwInput('');
                    } else {
                      setCfAdminAuthErr(res.message || 'Неверный пароль ЕЦУЛ.');
                    }
                  })
                  .finally(() => setCfAdminAuthBusy(false));
              }
            }}
            placeholder="Пароль администратора Worker ЕЦУЛ..."
            className="flex-1 min-w-[200px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            disabled={cfAdminAuthBusy || !cfAdminPwInput.trim()}
            onClick={() => {
              setCfAdminAuthBusy(true);
              setCfAdminAuthErr(null);
              void loginCentralCloudflareAdmin(cfAdminPwInput)
                .then((res) => {
                  if (res.success) {
                    setCfAdminPwInput('');
                  } else {
                    setCfAdminAuthErr(res.message || 'Неверный пароль ЕЦУЛ.');
                  }
                })
                .finally(() => setCfAdminAuthBusy(false));
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer disabled:opacity-50"
          >
            {cfAdminAuthBusy ? 'Вход...' : 'Подключиться к ЕЦУЛ'}
          </button>
        </div>
        {cfAdminAuthErr && <div className="text-rose-300 text-[11px]">{cfAdminAuthErr}</div>}
      </div>
    );
  };
  // END_CENTRAL_CF_ADMIN_BAR_V2
  const isCloudAdmin = Boolean(cfAdminSignedIn || isSignedInAdmin(fbUser));
  const activeMode: 'cloud' | 'local' = isCloudAdmin ? 'cloud' : 'local';
  const records = isCloudAdmin ? cloudLicenses : localLicenses;

  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setCloudError(null);
      setCloudErrorKind(null);
    });
    return unsub;
  }, []);

  // Локальный реестр обновляется при любых событиях лицензирования
  useEffect(() => {
    const refresh = () => setLocalLicenses(getAllLocalManagedLicenses());
    refresh();
    return subscribeLicenseChanges(refresh);
  }, []);

  // Облачная подписка при входе администратора через Google
  useEffect(() => {
    if (!isUnlocked || !isCloudAdmin) {
      setCloudLicenses([]);
      setIsLoadingCloud(false);
      return;
    }
    setIsLoadingCloud(true);
    setCloudError(null);
    const unsub = subscribeAdminCloudLicenses(
      (recs) => {
        setCloudLicenses(recs);
        setIsLoadingCloud(false);
      },
      (err) => {
        setIsLoadingCloud(false);
        setCloudError(
          `Ошибка чтения Firestore: ${err.message.slice(0, 220)}. Проверьте, что вход выполнен под ${ADMIN_EMAIL}.`
        );
      }
    );
    return unsub;
  }, [isUnlocked, isCloudAdmin, cfAdminSignedIn]);

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyAdminPanelPassword(passwordInput)) {
    // CENTRAL_CF_ADMIN_TAB_LOGIN_V1: параллельный вход в ЕЦУЛ Cloudflare D1 по паролю
    void loginCentralCloudflareAdmin(passwordInput).then((res) => {
      if (!res.success && res.message) setCfAdminAuthErr(res.message);
    }).catch(() => {});
    // END_CENTRAL_CF_ADMIN_TAB_LOGIN_V1
      setIsUnlocked(true);
      setPasswordError(null);
      setPasswordInput('');
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      } catch {
        // ignore
      }
    } else {
      setPasswordError('Неверный пароль администратора. Проверьте регистр символов.');
    }
  };

  const handleLockPanel = () => {
    setIsUnlocked(false);
    setEditingRecord(null);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const handleGoogleSignIn = async () => {
    setIsAuthBusy(true);
    setCloudError(null);
    setCloudErrorKind(null);
    try {
      const user = await signInAdminWithGoogle();
      if ((!cfAdminSignedIn && !isSignedInAdmin(user))) {
        setCloudErrorKind('other');
        setCloudError(
          `Вы вошли как ${user.email || 'неизвестный аккаунт'}. Облачное управление доступно только для ${ADMIN_EMAIL}.`
        );
      } else {
        notify(`Облако Firebase подключено (${user.email})`);
      }
    } catch (err) {
      const details = getGoogleAuthErrorDetails(err);
      setCloudErrorKind(details.kind);
      setCloudError(details.message);
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setIsAuthBusy(true);
    try {
      await signOutAdmin();
      notify('Выход из Google выполнен (переключено в локальный режим).');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSeedBuiltIn = async () => {
    if (!isCloudAdmin) return;
    setIsSeeding(true);
    setCloudError(null);
    try {
      const added = await seedBuiltInLicensesCloud();
      notify(
        added > 0
          ? `Импортировано встроенных ключей в Firebase: ${added}`
          : 'Все 10 встроенных ключей уже находятся в Firebase.'
      );
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка импорта ключей.');
    } finally {
      setIsSeeding(false);
    }
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      notify('Не удалось скопировать в буфер обмена — скопируйте вручную.');
    }
  };

  const handleCreatePair = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newOwnerName.trim();
    if (!cleanName) return;
    const domain = activeDomain;
    const domainLabel = domain === 'ecology' ? 'Экология' : 'Теплофизика';
    setIsCreating(true);
    setCloudError(null);
    try {
      if (isCloudAdmin) {
        const res = await createLicensePairCloud(cleanName, newOwnerNotes, domain);
        setLastCreatedPair({
          domain,
          ownerName: cleanName,
          cipherCode: res.cipherCode,
          basementCode: res.basementCode,
          mode: 'cloud',
        });
        notify(`Созданы 2 облачные лицензии (${domainLabel}) для «${cleanName}»!`);
      } else {
        const res = await createLocalLicensePair(cleanName, newOwnerNotes, domain);
        setLastCreatedPair({
          domain,
          ownerName: cleanName,
          cipherCode: res.cipher.keyCode,
          basementCode: res.basement.keyCode,
          mode: 'local',
        });
        setLocalLicenses(getAllLocalManagedLicenses());
        notify(`Созданы 2 локальные лицензии (${domainLabel}) для «${cleanName}».`);
      }
      setNewOwnerName('');
      setNewOwnerNotes('');
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка создания лицензий.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleActive = async (targets: ManagedLicenseRecord[], nextActive: boolean) => {
    if (targets.length === 0) return;
    const tag = targets.map((t) => t.keyHash).join(',');
    setBusyHash(tag);
    setCloudError(null);
    try {
      if (isCloudAdmin) {
        await setLicensesActiveCloud(
          targets.map((t) => t.keyHash),
          nextActive
        );
      } else {
        for (const rec of targets) {
          const updated: ManagedLicenseRecord = {
            ...rec,
            active: nextActive,
            adminRevision: rec.adminRevision + 1,
          };
          upsertLocalAdminLicense(updated);
          onLocalActiveLicenseUpdated?.(updated);
        }
        setLocalLicenses(getAllLocalManagedLicenses());
      }
      notify(
        targets.length > 1
          ? nextActive
            ? 'Обе лицензии включены.'
            : 'Обе лицензии отключены.'
          : nextActive
          ? 'Лицензия включена.'
          : 'Лицензия отключена.'
      );
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка смены статуса.');
    } finally {
      setBusyHash(null);
    }
  };

  const handleUnlockCipherForRecord = async (rec: ManagedLicenseRecord) => {
    setBusyHash(rec.keyHash);
    setCloudError(null);
    try {
      if (isCloudAdmin) {
        await updateLicenseParamsCloud(rec.keyHash, rec.scope, {
          locked: false,
          rawCipherPreview: '',
          cipherSnapshot: rec.scope === 'cipher' ? null : undefined,
          basementOverrides: rec.scope === 'basement' ? null : undefined,
        });
      } else {
        const updated: ManagedLicenseRecord = {
          ...rec,
          locked: false,
          lockedAt: null,
          rawCipherPreview: '',
          cipherSnapshot: rec.scope === 'cipher' ? null : rec.cipherSnapshot,
          basementOverrides: rec.scope === 'basement' ? null : rec.basementOverrides,
          adminRevision: rec.adminRevision + 1,
        };
        upsertLocalAdminLicense(updated);
        onLocalActiveLicenseUpdated?.(updated);
        setLocalLicenses(getAllLocalManagedLicenses());
      }
      notify(
        rec.scope === 'cipher'
          ? `Фиксация варианта для «${rec.ownerName}» снята — пользователь может выбрать новый вариант.`
          : `Фиксация экономики для «${rec.ownerName}» снята.`
      );
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка снятия фиксации.');
    } finally {
      setBusyHash(null);
    }
  };

  const handleDeletePair = async (group: LicensePairGroup) => {
    const items = [group.cipher, group.basement].filter(Boolean) as ManagedLicenseRecord[];
    if (items.length === 0) return;
    setBusyHash(group.pairId);
    setCloudError(null);
    try {
      if (isCloudAdmin) {
        await deleteLicensesCloud(items.map((i) => i.keyHash));
      } else {
        for (const item of items) {
          deleteLocalAdminLicense(item.keyHash);
        }
        setLocalLicenses(getAllLocalManagedLicenses());
      }
      setConfirmDeletePairId(null);
      notify(`Лицензии «${group.ownerName}» удалены.`);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка удаления лицензий.');
    } finally {
      setBusyHash(null);
    }
  };

  const handleSetMasterPair = async (targetPairId: string | null, ownerLabel?: string) => {
    const domain = activeDomain;
    const domainLabel = domain === 'ecology' ? 'Инженерная экология' : 'Теплофизика';
    setIsUpdatingMaster(true);
    setBusyHash(targetPairId || 'master-clear');
    setCloudError(null);
    try {
      if (isCloudAdmin) {
        await setMasterPairCloud(records, targetPairId, domain);
      } else {
        setLocalMasterPair(targetPairId, domain);
        setLocalLicenses(getAllLocalManagedLicenses());
      }
      if (targetPairId) {
        const label =
          ownerLabel ||
          domainRecords.find((r) => r.pairId === targetPairId)?.ownerName ||
          targetPairId;
        notify(
          `Мастер-лицензия (${domainLabel}) назначена: «${label}».`
        );
      } else {
        notify(`Статус мастер-лицензии (${domainLabel}) снят.`);
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка назначения мастер-лицензии.');
    } finally {
      setIsUpdatingMaster(false);
      setBusyHash(null);
    }
  };

  const handleToggleArchivePair = async (group: LicensePairGroup, nextArchived: boolean) => {
    const items = [group.cipher, group.basement].filter(Boolean) as ManagedLicenseRecord[];
    if (items.length === 0) return;
    setBusyHash(`arch-${group.pairId}`);
    setCloudError(null);
    try {
      if (isCloudAdmin) {
        await setLicensesArchivedCloud(
          items.map((i) => i.keyHash),
          nextArchived
        );
      } else {
        setLocalPairArchived(items, nextArchived);
        setLocalLicenses(getAllLocalManagedLicenses());
      }
      notify(
        nextArchived
          ? `Пара «${group.ownerName}» перенесена в архив (ключи продолжают работать и доступны для правки).`
          : `Пара «${group.ownerName}» возвращена из архива в основной список.`
      );
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка перемещения в архив.');
    } finally {
      setBusyHash(null);
    }
  };

  const handleSaveRename = async (group: LicensePairGroup) => {
    const clean = renameValue.trim();
    if (!clean) return;
    const items = [group.cipher, group.basement].filter(Boolean) as ManagedLicenseRecord[];
    setBusyHash(group.pairId);
    try {
      if (isCloudAdmin) {
        for (const item of items) {
          await updateLicenseOwnerCloud(item.keyHash, clean, renameNotes);
        }
      } else {
        for (const item of items) {
          upsertLocalAdminLicense({
            ...item,
            ownerName: clean,
            notes: renameNotes.trim().slice(0, 300),
          });
        }
        setLocalLicenses(getAllLocalManagedLicenses());
      }
      setRenamingPairId(null);
      notify(`Имя владельца обновлено: «${clean}».`);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка переименования.');
    } finally {
      setBusyHash(null);
    }
  };

  // Открытие редактора параметров выбранной лицензии
  const openParamEditor = (rec: ManagedLicenseRecord) => {
    setEditingRecord(rec);
    setEditingCitySearch('');
    setIsFullOverridesOpen(false);
    setEditingLocked(rec.locked || true);

    if (rec.scope === 'cipher') {
      const snap = rec.cipherSnapshot;
      setEditingCipher(
        snap && snap.cityCode && snap.wallCode
          ? JSON.parse(JSON.stringify(snap))
          : JSON.parse(JSON.stringify(PDF_REFERENCE_CIPHER))
      );
    } else {
      // Ищем парную cipher-лицензию, чтобы превью расчёта подвала использовало реальный шифр этого студента!
      const pairCipherRec = records.find(
        (r) => r.pairId === rec.pairId && r.scope === 'cipher' && r.cipherSnapshot
      );
      const baseCipher = pairCipherRec?.cipherSnapshot ?? PDF_REFERENCE_CIPHER;
      setEditingCipher(JSON.parse(JSON.stringify(baseCipher)));
      setEditingBasementOv(
        rec.basementOverrides ? JSON.parse(JSON.stringify(rec.basementOverrides)) : {}
      );
    }
  };

  const handleSaveParams = async () => {
    if (!editingRecord) return;
    setIsSavingParams(true);
    setCloudError(null);
    try {
      if (editingRecord.scope === 'cipher') {
        const preview = editingCipher.rawCipher || formatCipherString(editingCipher);
        const normalizedCipher: DecodedCipher = {
          ...editingCipher,
          rawCipher: preview,
        };
        if (isCloudAdmin) {
          await updateLicenseParamsCloud(editingRecord.keyHash, 'cipher', {
            cipherSnapshot: normalizedCipher,
            locked: editingLocked,
            rawCipherPreview: preview,
          });
        } else {
          const updated: ManagedLicenseRecord = {
            ...editingRecord,
            locked: editingLocked,
            lockedAt: editingLocked ? editingRecord.lockedAt ?? new Date().toISOString() : null,
            rawCipherPreview: preview,
            cipherSnapshot: normalizedCipher,
            adminRevision: editingRecord.adminRevision + 1,
          };
          upsertLocalAdminLicense(updated);
          onLocalActiveLicenseUpdated?.(updated);
          setLocalLicenses(getAllLocalManagedLicenses());
        }
        notify(
          isCloudAdmin
            ? `Параметры шифра для «${editingRecord.ownerName}» сохранены и отправлены пользователю в реальном времени!`
            : `Параметры шифра для «${editingRecord.ownerName}» сохранены локально.`
        );
      } else {
        const preview = formatBasementPreview(editingBasementOv);
        if (isCloudAdmin) {
          await updateLicenseParamsCloud(editingRecord.keyHash, 'basement', {
            basementOverrides: editingBasementOv,
            locked: editingLocked,
            rawCipherPreview: preview,
          });
        } else {
          const updated: ManagedLicenseRecord = {
            ...editingRecord,
            locked: editingLocked,
            lockedAt: editingLocked ? editingRecord.lockedAt ?? new Date().toISOString() : null,
            rawCipherPreview: preview,
            basementOverrides: editingBasementOv,
            adminRevision: editingRecord.adminRevision + 1,
          };
          upsertLocalAdminLicense(updated);
          onLocalActiveLicenseUpdated?.(updated);
          setLocalLicenses(getAllLocalManagedLicenses());
        }
        notify(
          isCloudAdmin
            ? `Параметры экономики для «${editingRecord.ownerName}» сохранены и отправлены пользователю в реальном времени!`
            : `Параметры экономики для «${editingRecord.ownerName}» сохранены локально.`
        );
      }
      setEditingRecord(null);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Ошибка сохранения параметров.');
    } finally {
      setIsSavingParams(false);
    }
  };

  // Статистика и разделение лицензий по разделам («Инженерная экология» / «Теплофизика»)
  const domainSummary = useMemo(() => {
    const pairsByDomain: Record<LicenseAppDomain, Set<string>> = {
      ecology: new Set(),
      teplofizika: new Set(),
    };
    const masterByDomain: Record<LicenseAppDomain, string | null> = {
      ecology: null,
      teplofizika: null,
    };
    for (const r of records) {
      const d = inferLicenseAppDomain(r);
      pairsByDomain[d].add(r.pairId || r.keyHash);
      if (r.isMaster && !masterByDomain[d]) {
        masterByDomain[d] = r.ownerName || r.pairId;
      }
    }
    return {
      counts: {
        ecology: pairsByDomain.ecology.size,
        teplofizika: pairsByDomain.teplofizika.size,
      },
      masters: masterByDomain,
    };
  }, [records]);

  const domainRecords = useMemo(
    () => records.filter((r) => inferLicenseAppDomain(r) === activeDomain),
    [records, activeDomain]
  );

  // Группировка лицензий выбранного раздела по pairId (включая архив — для селектора мастер-лицензии и счётчиков)
  const allPairGroups = useMemo<LicensePairGroup[]>(() => {
    const map = new Map<string, LicensePairGroup>();
    for (const r of domainRecords) {
      const pid = r.pairId || r.keyHash;
      let grp = map.get(pid);
      if (!grp) {
        grp = {
          pairId: pid,
          ownerName: r.ownerName || 'Без имени',
          notes: r.notes || '',
          isBuiltIn: Boolean(r.isBuiltIn),
          isMaster: Boolean(r.isMaster),
          archived: Boolean(r.archived),
          createdAt: r.createdAt ?? null,
        };
        map.set(pid, grp);
      }
      if (r.scope === 'cipher') grp.cipher = r;
      else grp.basement = r;
      if (r.isMaster) grp.isMaster = true;
      if (r.archived) grp.archived = true;
      if (r.ownerName && grp.ownerName === 'Без имени') grp.ownerName = r.ownerName;
      if (r.notes && !grp.notes) grp.notes = r.notes;
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isMaster !== b.isMaster) return a.isMaster ? -1 : 1;
      if (a.isBuiltIn !== b.isBuiltIn) return a.isBuiltIn ? 1 : -1;
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return tb - ta;
    });
  }, [domainRecords]);

  const masterGroup = useMemo(
    () => allPairGroups.find((g) => g.isMaster) ?? null,
    [allPairGroups]
  );

  const pairCounts = useMemo(() => {
    let main = 0;
    let archived = 0;
    for (const g of allPairGroups) {
      if (g.archived) archived++;
      else main++;
    }
    return { main, archived };
  }, [allPairGroups]);

  // Отфильтрованный список пар (разделённый на Основные и Архив)
  const pairGroups = useMemo<LicensePairGroup[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPairGroups.filter((g) => {
      if (archiveView === 'main' && g.archived) return false;
      if (archiveView === 'archive' && !g.archived) return false;
      const items = [g.cipher, g.basement].filter(Boolean) as ManagedLicenseRecord[];
      if (statusFilter === 'active' && !items.some((i) => i.active)) return false;
      if (statusFilter === 'disabled' && !items.some((i) => !i.active)) return false;
      if (statusFilter === 'locked' && !items.some((i) => i.locked)) return false;
      if (!q) return true;
      return (
        g.ownerName.toLowerCase().includes(q) ||
        g.notes.toLowerCase().includes(q) ||
        items.some(
          (i) =>
            i.keyCode.toLowerCase().includes(q) ||
            (i.rawCipherPreview || '').toLowerCase().includes(q)
        )
      );
    });
  }, [allPairGroups, archiveView, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const total = domainRecords.length;
    const active = domainRecords.filter((r) => r.active).length;
    const activated = domainRecords.filter((r) => r.activated).length;
    const locked = domainRecords.filter((r) => r.locked).length;
    return { total, active, activated, locked, archivedPairs: pairCounts.archived };
  }, [domainRecords, pairCounts.archived]);

  // Живой превью-расчёт внутри модального редактора параметров
  const editorPreviewCalc = useMemo(() => {
    if (!editingRecord) return null;
    if (editingRecord.scope === 'cipher') {
      return calculateCoursework(editingCipher);
    }
    return calculateCoursework({
      ...editingCipher,
      overrides: mergeEconomicsIntoOverrides(editingCipher.overrides, editingBasementOv),
    });
  }, [editingRecord, editingCipher, editingBasementOv]);

  const editorFilteredCities = useMemo(() => {
    const citiesMap = getAllCitiesMap();
    const all = Object.values(citiesMap);
    const q = editingCitySearch.trim().toLowerCase();
    if (!q) return all;
    const matched = all.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
    if (!matched.some((c) => c.id === editingCipher.cityCode) && citiesMap[editingCipher.cityCode]) {
      return [citiesMap[editingCipher.cityCode], ...matched];
    }
    return matched;
  }, [editingCitySearch, editingCipher.cityCode]);

  // =========================================================================
  // ЭКРАН ВВОДА ПАРОЛЯ СКРЫТОЙ ВКЛАДКИ
  // =========================================================================
  if (!isUnlocked) {
    return (
      <div className="max-w-md mx-auto my-12 bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Управление лицензиями</h2>
            <p className="text-xs text-slate-400">Закрытый раздел администратора</p>
          </div>
        </div>

        <form onSubmit={handleUnlockSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 block">
              Пароль администратора
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setPasswordError(null);
                }}
                autoFocus
                placeholder="Введите пароль..."
                data-testid="admin-password-input"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Показать или скрыть пароль"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordError && (
              <p className="text-xs text-rose-400 flex items-center gap-1.5 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{passwordError}</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Назад</span>
            </button>
            <button
              type="submit"
              data-testid="admin-password-submit"
              className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-950/50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Войти в панель</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // ОСНОВНАЯ ПАНЕЛЬ УПРАВЛЕНИЯ ЛИЦЕНЗИЯМИ
  // =========================================================================
  return (
    <div className="space-y-5" data-testid="admin-licenses-panel">
      {/* Шапка панели */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-white">Панель управления лицензиями</h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  activeMode === 'cloud'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                {activeMode === 'cloud' ? 'ОБЛАКО FIREBASE' : 'ЛОКАЛЬНЫЙ РЕЖИМ'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Создание пар ключей (Вариант + Экономика 6–7), контроль активации, отключение и живое редактирование параметров расчёта пользователей.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLockPanel}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Заблокировать</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>К калькулятору</span>
          </button>
        </div>
      </div>

      {/* Панель подключения облака Firebase (для синхронизации между устройствами/пользователями) */}
      {isFirebaseConfigured && (
        <div
          className={`rounded-2xl p-4 border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            isCloudAdmin
              ? 'bg-emerald-950/35 border-emerald-700/50'
              : 'bg-amber-950/30 border-amber-600/40'
          }`}
        >
          <div className="flex items-start sm:items-center gap-3">
            {isCloudAdmin ? (
              <Cloud className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            ) : (
              <CloudOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            )}
            <div className="text-xs">
              {isCloudAdmin ? (
                <>
                  <div className="font-bold text-emerald-200">
                    Облачная синхронизация активна ({fbUser?.email})
                  </div>
                  <p className="text-emerald-200/80">
                    Любые новые ключи, смены статуса и правки параметров мгновенно применяются у других пользователей без ввода нового ключа.
                  </p>
                </>
              ) : fbUser ? (
                <>
                  <div className="font-bold text-amber-200">
                    Вход выполнен под {fbUser.email} (нет прав администратора)
                  </div>
                  <p className="text-amber-200/80">
                    Для облачной синхронизации войдите через Google-аккаунт <span className="font-mono">{ADMIN_EMAIL}</span>.
                  </p>
                </>
              ) : (
                <>
                  <div className="font-bold text-amber-200">
                    Войдите через Google для синхронизации между пользователями
                  </div>
                  <p className="text-amber-200/80">
                    Сейчас открыт локальный режим (только этот браузер). Войдите под <span className="font-mono">{ADMIN_EMAIL}</span>, чтобы управлять лицензиями других пользователей через Firebase.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCloudAdmin ? (
              <>
                {activeDomain === 'ecology' && (
                  <button
                    type="button"
                    disabled={isSeeding}
                    onClick={handleSeedBuiltIn}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Database className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isSeeding ? 'Импорт...' : 'Импорт 10 встроенных ключей'}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isAuthBusy}
                  onClick={handleGoogleSignOut}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Выйти</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={isAuthBusy}
                onClick={handleGoogleSignIn}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold shadow flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isAuthBusy ? 'Вход...' : fbUser ? 'Сменить аккаунт Google' : 'Войти через Google'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {cloudError && cloudErrorKind === 'unauthorized-domain' ? (
        <div
          data-testid="admin-unauthorized-domain-banner"
          className="bg-rose-950/55 border border-rose-500/50 text-rose-100 rounded-2xl p-4 text-xs space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-rose-200 text-sm">
                  Домен{' '}
                  <span className="font-mono text-white">
                    {typeof window !== 'undefined' ? window.location.hostname : ''}
                  </span>{' '}
                  не добавлен в разрешённые домены Firebase
                </div>
                <p className="text-rose-200/90 leading-relaxed">
                  Firebase Authentication блокирует вход через Google (<span className="font-mono">auth/unauthorized-domain</span>) с внешних адресов вроде GitHub Pages, пока домен не добавлен вручную в консоли Firebase. Ключи студентов на этом сайте{' '}
                  <span className="font-semibold text-white">уже работают</span> без входа через Google.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCloudError(null);
                setCloudErrorKind(null);
              }}
              className="text-rose-300 hover:text-white cursor-pointer shrink-0"
              aria-label="Закрыть сообщение об ошибке"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-slate-950/70 border border-rose-500/30 rounded-xl p-3 space-y-2 text-[11px] text-slate-200">
            <div className="font-semibold text-white">Как разрешить вход за 30 секунд:</div>
            <ol className="list-decimal list-inside space-y-1 text-slate-300">
              <li>
                Скопируйте домен:{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 font-mono">
                  {typeof window !== 'undefined' ? window.location.hostname : 'vladsinkevich3.github.io'}
                </code>
              </li>
              <li>
                Откройте настройки Firebase →{' '}
                <span className="text-white font-medium">
                  Authentication → Settings → Authorized domains → Add domain
                </span>
                .
              </li>
              <li>Вставьте скопированный домен, сохраните и снова нажмите «Войти через Google».</li>
            </ol>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {typeof window !== 'undefined' && window.location.hostname && (
                <button
                  type="button"
                  onClick={() => void copyText('auth-hostname', window.location.hostname)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'auth-hostname' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>
                    {copiedId === 'auth-hostname' ? 'Домен скопирован' : 'Скопировать домен'}
                  </span>
                </button>
              )}
              <a
                href={FIREBASE_AUTH_SETTINGS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold inline-flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Открыть настройки Firebase</span>
              </a>
            </div>
            <p className="text-[10px] text-slate-400 pt-0.5">
              Совет: пока домен не добавлен, вы можете открыть <span className="font-mono">#admin</span> по ссылке предпросмотра AI Studio — там используется та же самая облачная база лицензий.
            </p>
          </div>
        </div>
      ) : cloudError ? (
        <div className="bg-rose-950/50 border border-rose-500/50 text-rose-200 rounded-xl px-4 py-3 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="break-words">{cloudError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCloudError(null);
              setCloudErrorKind(null);
            }}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Управление контактами автора / администратора (подвал и «Вопросы и ответы») */}
      <AdminCreatorContactCard isCloudAdmin={isCloudAdmin} onNotify={notify} />

      {/* Разделение лицензий по дисциплинам: Инженерная экология vs Теплофизика */}
      <div
        data-testid="admin-domain-tabs"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-2.5"
      >
        {(
          [
            {
              id: 'ecology' as const,
              title: 'Раздел 1: Инженерная экология',
              subtitle: 'Ключи ECOL-* / ECOB-* (Вариант + Экономика 6–7)',
              activeClass: 'bg-emerald-600/20 border-emerald-500/70 text-white shadow-lg',
              badgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40',
            },
            {
              id: 'teplofizika' as const,
              title: 'Раздел 2: Теплофизика',
              subtitle: 'Ключи CIPHER-* / BASEMENT-* (Шифр здания + Подвал)',
              activeClass: 'bg-sky-600/20 border-sky-500/70 text-white shadow-lg',
              badgeClass: 'bg-sky-500/25 text-sky-200 border-sky-400/40',
            },
          ] as const
        ).map((tab) => {
          const isSelected = activeDomain === tab.id;
          const pairCount = domainSummary.counts[tab.id];
          const masterOwner = domainSummary.masters[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`admin-domain-tab-${tab.id}`}
              onClick={() => {
                setActiveDomain(tab.id);
                setConfirmDeletePairId(null);
                setRenamingPairId(null);
              }}
              className={`text-left rounded-xl p-3.5 border transition cursor-pointer flex items-start justify-between gap-3 ${
                isSelected
                  ? tab.activeClass
                  : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="text-sm font-bold flex items-center gap-2 flex-wrap">
                  <span>{tab.title}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                    isSelected ? tab.badgeClass : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}>
                    {pairCount} пар
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">{tab.subtitle}</div>
                <div className="text-[11px] flex items-center gap-1 pt-0.5">
                  <Crown className={`w-3 h-3 shrink-0 ${masterOwner ? 'text-amber-300' : 'text-slate-500'}`} />
                  <span className={masterOwner ? 'text-amber-200 font-medium truncate' : 'text-slate-500'}>
                    Мастер: {masterOwner ?? 'не выбран'}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Сводка */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Всего ключей', value: stats.total, accent: 'text-white' },
          { label: 'Активных', value: stats.active, accent: 'text-emerald-400' },
          { label: 'Активировано', value: stats.activated, accent: 'text-sky-400' },
          { label: 'Зафиксировано', value: stats.locked, accent: 'text-amber-400' },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-slate-900 border border-slate-800 rounded-xl p-3.5"
          >
            <div className="text-[11px] text-slate-400">{item.label}</div>
            <div className={`text-2xl font-bold font-mono mt-0.5 ${item.accent}`}>
              {item.value}
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setArchiveView((prev) => (prev === 'archive' ? 'main' : 'archive'))}
          className={`text-left rounded-xl p-3.5 border transition cursor-pointer ${
            archiveView === 'archive'
              ? 'bg-slate-800 border-sky-500/60'
              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
          }`}
          title="Переключиться между основным списком и архивом"
        >
          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <Archive className="w-3 h-3 text-slate-400" />
            <span>В архиве (пар)</span>
          </div>
          <div className="text-2xl font-bold font-mono mt-0.5 text-slate-200">
            {stats.archivedPairs}
          </div>
        </button>
      </div>

      {/* Выбор мастер-лицензии (без каких-либо ограничений) */}
      <div
        data-testid="admin-master-license-card"
        className={`rounded-2xl p-4 sm:p-5 border space-y-3 transition ${
          masterGroup
            ? 'bg-amber-950/25 border-amber-500/50'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                masterGroup
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              <Crown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-white">
                  Мастер-лицензия —{' '}
                  {activeDomain === 'ecology' ? 'Инженерная экология' : 'Теплофизика'} (без ограничений)
                </span>
                {masterGroup ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                    АКТИВНА: {masterGroup.ownerName}
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                    Не выбрана
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {activeDomain === 'ecology'
                  ? 'Выбирается независимо от «Теплофизики». Любой из ключей выбранной пары открывает Вариант задания, Экономику (разд. 6–7), справочные коэффициенты, Word и Excel без паролей и без фиксации.'
                  : 'Выбирается независимо от «Инженерной экологии». Назначает мастер-доступ для пары ключей «Теплофизики» (Шифр + Подвал) без влияния на мастер-ключ экологии.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={masterGroup?.pairId ?? ''}
              disabled={isUpdatingMaster || allPairGroups.length === 0}
              onChange={(e) => {
                const val = e.target.value || null;
                const grp = allPairGroups.find((g) => g.pairId === val);
                void handleSetMasterPair(val, grp?.ownerName);
              }}
              data-testid="admin-master-select"
              aria-label={`Выбрать мастер-лицензию (${activeDomain === 'ecology' ? 'Экология' : 'Теплофизика'})`}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500 min-w-[220px] max-w-full cursor-pointer disabled:opacity-50"
            >
              <option value="">— Мастер-лицензия не выбрана —</option>
              {allPairGroups.map((g) => {
                const tags: string[] = [];
                if (g.notes) tags.push(g.notes);
                if (g.archived) tags.push('архив');
                if (g.isBuiltIn) tags.push('встроенный');
                const items = [g.cipher, g.basement].filter(Boolean) as ManagedLicenseRecord[];
                if (items.length > 0 && items.every((i) => !i.active)) tags.push('откл.');
                return (
                  <option key={g.pairId} value={g.pairId}>
                    {g.ownerName}
                    {tags.length > 0 ? ` (${tags.join(', ')})` : ''}
                  </option>
                );
              })}
            </select>
            {masterGroup && (
              <button
                type="button"
                disabled={isUpdatingMaster}
                onClick={() => void handleSetMasterPair(null)}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                Снять
              </button>
            )}
          </div>
        </div>

        {masterGroup && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-amber-500/20 text-xs">
            {masterGroup.cipher && (
              <button
                type="button"
                onClick={() => void copyText('master-c', masterGroup.cipher!.keyCode)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-amber-500/30 text-amber-100 font-mono text-[11px] cursor-pointer"
                title="Скопировать ключ шифра (достаточно ввести один из двух)"
              >
                <span className="text-amber-400 font-sans font-semibold">Ключ 1:</span>
                <span>{maskKey(masterGroup.cipher.keyCode)}</span>
                {copiedId === 'master-c' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-amber-300" />
                )}
              </button>
            )}
            {masterGroup.basement && (
              <button
                type="button"
                onClick={() => void copyText('master-b', masterGroup.basement!.keyCode)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-amber-500/30 text-amber-100 font-mono text-[11px] cursor-pointer"
                title="Скопировать ключ экономики (достаточно ввести один из двух)"
              >
                <span className="text-amber-400 font-sans font-semibold">Ключ 2:</span>
                <span>{maskKey(masterGroup.basement.keyCode)}</span>
                {copiedId === 'master-b' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-amber-300" />
                )}
              </button>
            )}
            {masterGroup.archived && (
              <span className="text-[11px] text-slate-300 bg-slate-900/90 border border-slate-700 px-2 py-1 rounded-lg">
                Находится в архиве (продолжает работать)
              </span>
            )}
            {[masterGroup.cipher, masterGroup.basement]
              .filter(Boolean)
              .every((r) => !(r as ManagedLicenseRecord).active) && (
              <span className="text-[11px] text-rose-300 bg-rose-950/60 border border-rose-500/40 px-2 py-1 rounded-lg flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                <span>Оба ключа отключены — включите хотя бы один для работы мастер-доступа</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Форма создания пары лицензий */}
      <form
        onSubmit={handleCreatePair}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Plus className="w-4 h-4 text-emerald-400" />
          <span>
            {activeDomain === 'ecology'
              ? 'Создать 2 лицензии — Инженерная экология (Вариант + Экономика)'
              : 'Создать 2 лицензии — Теплофизика (Шифр + Подвал)'}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={newOwnerName}
            onChange={(e) => setNewOwnerName(e.target.value)}
            placeholder="Имя / ФИО студента (обязательно)"
            maxLength={120}
            required
            data-testid="admin-new-owner-input"
            className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <input
            type="text"
            value={newOwnerNotes}
            onChange={(e) => setNewOwnerNotes(e.target.value)}
            placeholder="Группа / заметка (необязательно)"
            maxLength={300}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={isCreating || !newOwnerName.trim()}
            data-testid="admin-create-pair-btn"
            className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>{isCreating ? 'Создание...' : 'Создать 2 лицензии'}</span>
          </button>
        </div>

        {/* Карточка только что созданной пары ключей */}
        {lastCreatedPair && lastCreatedPair.domain === activeDomain && (
          <div
            data-testid="admin-created-pair-card"
            className="mt-3 bg-emerald-950/40 border border-emerald-500/50 rounded-xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Создана пара ключей ({lastCreatedPair.domain === 'ecology' ? 'Экология' : 'Теплофизика'}) для «{lastCreatedPair.ownerName}» (
                  {lastCreatedPair.mode === 'cloud' ? 'Firebase' : 'локально'}):
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      'new-both',
                      lastCreatedPair.domain === 'ecology'
                        ? `Пользователь: ${lastCreatedPair.ownerName}\nКлюч на вариант (разд. 1–5): ${lastCreatedPair.cipherCode}\nКлюч на экономику (разд. 6–7): ${lastCreatedPair.basementCode}`
                        : `Пользователь: ${lastCreatedPair.ownerName}\nКлюч на шифр (Теплофизика): ${lastCreatedPair.cipherCode}\nКлюч на подвал (Теплофизика): ${lastCreatedPair.basementCode}`
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === 'new-both' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedId === 'new-both' ? 'Скопировано' : 'Скопировать оба'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLastCreatedPair(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400 text-[10px] block">
                    {lastCreatedPair.domain === 'ecology'
                      ? 'Ключ на вариант (разд. 1–5):'
                      : 'Ключ на шифр (Теплофизика):'}
                  </span>
                  <span className="font-mono font-bold text-white">{lastCreatedPair.cipherCode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('new-c', lastCreatedPair.cipherCode)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  {copiedId === 'new-c' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400 text-[10px] block">
                    {lastCreatedPair.domain === 'ecology'
                      ? 'Ключ на экономику (разд. 6–7):'
                      : 'Ключ на подвал (Теплофизика):'}
                  </span>
                  <span className="font-mono font-bold text-white">{lastCreatedPair.basementCode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('new-b', lastCreatedPair.basementCode)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  {copiedId === 'new-b' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Переключатель Основные / Архив + поиск и фильтры */}
      <div className="space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl text-xs self-start">
            <button
              type="button"
              onClick={() => setArchiveView('main')}
              data-testid="admin-view-main-btn"
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                archiveView === 'main'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Основные</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  archiveView === 'main' ? 'bg-blue-500/50 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {pairCounts.main}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setArchiveView('archive')}
              data-testid="admin-view-archive-btn"
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                archiveView === 'archive'
                  ? 'bg-slate-700 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Архив</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  archiveView === 'archive'
                    ? 'bg-slate-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {pairCounts.archived}
              </span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 lg:max-w-3xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  archiveView === 'archive'
                    ? 'Поиск в архиве по имени, ключу, шифру...'
                    : 'Поиск по имени, ключу, шифру или заметке...'
                }
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl text-xs shrink-0">
              {(
                [
                  { id: 'all', label: 'Все' },
                  { id: 'active', label: 'Активные' },
                  { id: 'disabled', label: 'Отключённые' },
                  { id: 'locked', label: 'С шифром' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {archiveView === 'archive' && (
          <div className="flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Archive className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                Архив скрывает лицензии из основного списка, чтобы они не мешались. <b>Ключи не отключаются</b> — вы можете продолжать их редактировать, загружать расчёт себе и возвращать обратно.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Список пар лицензий */}
      {isLoadingCloud ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Загрузка лицензий из Firebase...</span>
        </div>
      ) : pairGroups.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400 space-y-2">
          <p>
            {archiveView === 'archive'
              ? pairCounts.archived === 0
                ? 'Архив пуст. Нажмите «В архив» на любой паре лицензий, чтобы скрыть её из основного списка без отключения.'
                : 'В архиве ничего не найдено по текущему фильтру.'
              : 'Лицензий пока нет или ничего не найдено по фильтру.'}
          </p>
          {archiveView === 'main' && isCloudAdmin && records.length === 0 && (
            <p className="text-slate-500">
              Создайте первую пару лицензий выше или нажмите «Импорт 10 встроенных ключей».
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {pairGroups.map((group) => {
            const pairItems = [group.cipher, group.basement].filter(
              Boolean
            ) as ManagedLicenseRecord[];
            const allActive = pairItems.length > 0 && pairItems.every((i) => i.active);
            const isConfirmingDel = confirmDeletePairId === group.pairId;
            const isRenaming = renamingPairId === group.pairId;

            const renderScopeCard = (scope: LicenseScope, rec?: ManagedLicenseRecord) => {
              if (!rec) {
                return (
                  <div className="bg-slate-950/40 border border-dashed border-slate-800 rounded-xl p-3 text-xs text-slate-500 flex items-center justify-center">
                    Нет ключа (
                    {activeDomain === 'ecology'
                      ? scope === 'cipher'
                        ? 'Вариант'
                        : 'Экономика'
                      : scope === 'cipher'
                      ? 'Шифр'
                      : 'Подвал'}
                    )
                  </div>
                );
              }
              const isRevealed = Boolean(revealedKeys[rec.keyHash]);
              const isBusy = busyHash !== null && busyHash.includes(rec.keyHash);

              return (
                <div
                  className={`bg-slate-950/75 border rounded-xl p-3.5 space-y-2.5 transition ${
                    rec.active ? 'border-slate-800' : 'border-rose-900/60 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-white">
                      {activeDomain === 'ecology'
                        ? scope === 'cipher'
                          ? '1. Ключ на вариант'
                          : '2. Ключ на экономику (6–7)'
                        : scope === 'cipher'
                        ? '1. Ключ на шифр (Теплофизика)'
                        : '2. Ключ на подвал (Теплофизика)'}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                          rec.active
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {rec.active ? 'Активна' : 'Отключена'}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          rec.activated
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {rec.activated ? 'Активирована' : 'Не вводился'}
                      </span>
                      {rec.adminRevision > 0 && (
                        <span
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                          title="Количество правок администратора"
                        >
                          rev.{rec.adminRevision}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Код ключа */}
                  <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
                    <span className="font-mono text-xs text-slate-100 truncate">
                      {isRevealed ? rec.keyCode : maskKey(rec.keyCode)}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedKeys((prev) => ({
                            ...prev,
                            [rec.keyHash]: !prev[rec.keyHash],
                          }))
                        }
                        title={isRevealed ? 'Скрыть ключ' : 'Показать ключ'}
                        className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {isRevealed ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(rec.keyHash, rec.keyCode)}
                        title="Скопировать ключ"
                        className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {copiedId === rec.keyHash ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Статус фиксации шифра / подвала */}
                  <div className="text-[11px] bg-slate-900/60 border border-slate-800/80 rounded-lg px-2.5 py-1.5 space-y-0.5">
                    {rec.isMaster ? (
                      <div className="text-amber-300 font-semibold flex items-center gap-1">
                        <Crown className="w-3 h-3 shrink-0" />
                        <span>Мастер-ключ: фиксация и пароли отключены</span>
                      </div>
                    ) : rec.locked ? (
                      <>
                        <div className="text-amber-300 font-semibold flex items-center gap-1">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>
                            {activeDomain === 'ecology'
                              ? scope === 'cipher'
                                ? 'Вариант зафиксирован'
                                : 'Экономика зафиксирована'
                              : scope === 'cipher'
                              ? 'Шифр зафиксирован'
                              : 'Подвал зафиксирован'}
                          </span>
                        </div>
                        <div className="font-mono text-slate-200 break-words">
                          {rec.rawCipherPreview ||
                            (scope === 'cipher'
                              ? rec.cipherSnapshot?.rawCipher || 'Сохранённый расчёт'
                              : formatBasementPreview(rec.basementOverrides))}
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-400">
                        {activeDomain === 'ecology'
                          ? scope === 'cipher'
                            ? 'Вариант ещё не зафиксирован пользователем'
                            : 'Параметры экономики ещё не зафиксированы'
                          : scope === 'cipher'
                          ? 'Шифр ещё не зафиксирован пользователем'
                          : 'Параметры подвала ещё не зафиксированы'}
                      </div>
                    )}
                    {rec.updatedAt && (
                      <div className="text-[10px] text-slate-500">
                        Обновлено: {formatDateShort(rec.updatedAt)}
                      </div>
                    )}
                  </div>

                  {/* Кнопки управления */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {activeDomain === 'ecology' && onLoadIntoWorkspace && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onLoadIntoWorkspace({
                            ownerName: group.ownerName,
                            pairId: group.pairId,
                            mode: activeMode,
                            cipherRecord: group.cipher,
                            basementRecord: group.basement,
                            initialTab: scope === 'basement' ? 'economics' : 'task',
                          })
                        }
                        title="Открыть расчёт пользователя в основном калькуляторе для полной правки"
                        className="px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 text-sky-200 border border-sky-500/40 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <FolderInput className="w-3 h-3" />
                        <span>Загрузить себе</span>
                      </button>
                    )}
                    {activeDomain === 'ecology' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openParamEditor(rec)}
                        data-testid={`admin-edit-btn-${scope}`}
                        className="flex-1 min-w-[125px] px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 border border-indigo-500/40 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Sliders className="w-3 h-3" />
                        <span>Параметры</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive([rec], !rec.active)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                        rec.active
                          ? 'bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border-rose-700/50'
                          : 'bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 border-emerald-700/50'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      <span>{rec.active ? 'Откл.' : 'Вкл.'}</span>
                    </button>
                    {rec.locked && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUnlockCipherForRecord(rec)}
                        title="Снять фиксацию (пользователь сможет ввести новый шифр/подвал)"
                        className="px-2 py-1.5 rounded-lg bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border border-amber-700/50 text-[11px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Снять</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            };

            return (
              <div
                key={group.pairId}
                className={`rounded-2xl p-4 space-y-3 border transition ${
                  group.isMaster
                    ? 'bg-amber-950/15 border-amber-500/60 ring-1 ring-amber-500/20'
                    : group.archived
                    ? 'bg-slate-900/80 border-slate-700/80'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                {/* Заголовок пары */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                  {isRenaming ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                        placeholder="Имя"
                      />
                      <input
                        type="text"
                        value={renameNotes}
                        onChange={(e) => setRenameNotes(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                        placeholder="Заметка / группа"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveRename(group)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Сохранить
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingPairId(null)}
                        className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <UserCheck className="w-4 h-4 text-blue-400 shrink-0" />
                      <span className="text-sm font-bold text-white truncate">
                        {group.ownerName}
                      </span>
                      {group.notes && (
                        <span className="text-xs text-slate-400 truncate">({group.notes})</span>
                      )}
                      {group.isMaster && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/50">
                          <Crown className="w-3 h-3 text-amber-300" />
                          <span>МАСТЕР</span>
                        </span>
                      )}
                      {group.archived && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-600">
                          <Archive className="w-2.5 h-2.5" />
                          <span>в архиве · работает</span>
                        </span>
                      )}
                      {group.isBuiltIn && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                          встроенный
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingPairId(group.pairId);
                          setRenameValue(group.ownerName);
                          setRenameNotes(group.notes);
                        }}
                        title="Изменить имя и заметку"
                        className="p-1 text-slate-500 hover:text-slate-200 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {activeDomain === 'ecology' && onLoadIntoWorkspace && (group.cipher || group.basement) && (
                      <button
                        type="button"
                        data-testid={`admin-load-pair-${group.pairId}`}
                        onClick={() =>
                          onLoadIntoWorkspace({
                            ownerName: group.ownerName,
                            pairId: group.pairId,
                            mode: activeMode,
                            cipherRecord: group.cipher,
                            basementRecord: group.basement,
                            initialTab: group.cipher ? 'task' : 'economics',
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer transition ${
                          activeWorkspaceEditPairId === group.pairId
                            ? 'bg-sky-500 text-white border-sky-400 shadow'
                            : 'bg-sky-600/25 hover:bg-sky-600/40 text-sky-200 border-sky-500/50'
                        }`}
                      >
                        <FolderInput className="w-3.5 h-3.5" />
                        <span>
                          {activeWorkspaceEditPairId === group.pairId
                            ? 'Открыт в калькуляторе'
                            : 'Загрузить расчёт себе'}
                        </span>
                      </button>
                    )}
                    {group.cipher && group.basement && (
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            `pair-${group.pairId}`,
                            activeDomain === 'ecology'
                              ? `Пользователь: ${group.ownerName}\nКлюч на вариант (разд. 1–5): ${group.cipher!.keyCode}\nКлюч на экономику (разд. 6–7): ${group.basement!.keyCode}`
                              : `Пользователь: ${group.ownerName}\nКлюч на шифр (Теплофизика): ${group.cipher!.keyCode}\nКлюч на подвал (Теплофизика): ${group.basement!.keyCode}`
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === `pair-${group.pairId}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Оба ключа</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isUpdatingMaster || busyHash === group.pairId}
                      data-testid={`admin-master-pair-${group.pairId}`}
                      onClick={() =>
                        void handleSetMasterPair(
                          group.isMaster ? null : group.pairId,
                          group.ownerName
                        )
                      }
                      title={
                        group.isMaster
                          ? 'Снять статус мастер-лицензии'
                          : 'Назначить мастер-лицензией (без ограничений, фиксации и паролей)'
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer transition disabled:opacity-50 ${
                        group.isMaster
                          ? 'bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 border-amber-400/60'
                          : 'bg-slate-800 hover:bg-amber-950/50 text-slate-300 hover:text-amber-200 border-slate-700 hover:border-amber-500/40'
                      }`}
                    >
                      <Crown className="w-3 h-3" />
                      <span>{group.isMaster ? 'Снять мастер' : 'Мастер'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyHash === `arch-${group.pairId}`}
                      data-testid={`admin-archive-pair-${group.pairId}`}
                      onClick={() => void handleToggleArchivePair(group, !group.archived)}
                      title={
                        group.archived
                          ? 'Вернуть пару из архива в основной список'
                          : 'Убрать в архив (ключи НЕ отключаются и остаются доступными для правок)'
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer transition disabled:opacity-50 ${
                        group.archived
                          ? 'bg-sky-950/50 hover:bg-sky-900/60 text-sky-200 border-sky-500/40'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                      }`}
                    >
                      {group.archived ? (
                        <>
                          <ArchiveRestore className="w-3 h-3" />
                          <span>Из архива</span>
                        </>
                      ) : (
                        <>
                          <Archive className="w-3 h-3" />
                          <span>В архив</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(pairItems, !allActive)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        allActive
                          ? 'bg-slate-800 hover:bg-rose-950/60 text-rose-300 border-slate-700'
                          : 'bg-slate-800 hover:bg-emerald-950/60 text-emerald-300 border-slate-700'
                      }`}
                    >
                      {allActive ? 'Откл. обе' : 'Вкл. обе'}
                    </button>
                    {!isConfirmingDel ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePairId(group.pairId)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/70 text-slate-400 hover:text-rose-300 border border-slate-700 cursor-pointer"
                        title="Удалить пару лицензий"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 bg-rose-950/70 border border-rose-500/50 rounded-lg px-2 py-0.5 text-[11px]">
                        <span className="text-rose-200">Удалить?</span>
                        <button
                          type="button"
                          onClick={() => void handleDeletePair(group)}
                          className="text-rose-300 font-bold hover:text-white px-1 cursor-pointer"
                        >
                          Да
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePairId(null)}
                          className="text-slate-300 hover:text-white px-1 cursor-pointer"
                        >
                          Нет
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Две карточки: Шифр и Подвал */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {renderScopeCard('cipher', group.cipher)}
                  {renderScopeCard('basement', group.basement)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          МОДАЛЬНОЕ ОКНО ПОЛНОГО РЕДАКТИРОВАНИЯ ПАРАМЕТРОВ ПОЛЬЗОВАТЕЛЯ
         ===================================================================== */}
      {editingRecord && editorPreviewCalc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Шапка модалки */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-400" />
                  <span>
                    Редактирование параметров ({editingRecord.scope === 'cipher' ? 'Вариант 1–5' : 'Экономика 6–7'}) —{' '}
                    {editingRecord.ownerName}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ключ: <span className="font-mono text-slate-200">{editingRecord.keyCode}</span>.{' '}
                  {isCloudAdmin
                    ? 'После сохранения изменения автоматически применятся у пользователя без нового ключа.'
                    : 'Локальный режим: войдите через Google для отправки другому пользователю.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Тело модалки */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {editingRecord.scope === 'cipher' ? (
                <>
                  {/* Строка шифра */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 block">
                      Строка шифра задания (мгновенная расшифровка)
                    </label>
                    <input
                      type="text"
                      value={editingCipher.rawCipher}
                      onChange={(e) => {
                        const val = e.target.value;
                        const parsed = parseTaskCipher(val);
                        setEditingCipher((prev) => ({
                          ...prev,
                          ...parsed,
                          overrides: {
                            ...(prev.overrides || {}),
                            ...(parsed.overrides || {}),
                          },
                          rawCipher: val,
                        }));
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Основные селекторы варианта котельной */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="text-slate-400 font-medium block">Тип объекта</label>
                      <select
                        value={editingCipher.buildingType || 'Котельная'}
                        onChange={(e) => {
                          const buildingType = e.target.value;
                          setEditingCipher((prev) => {
                            const next: DecodedCipher = { ...prev, buildingType };
                            next.rawCipher = formatCipherString(next);
                            return next;
                          });
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        <option value="Котельная">Котельная</option>
                        <option value="Промкотельная">Промкотельная</option>
                        <option value="ТЭЦ">ТЭЦ</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-slate-400 font-medium block">Город</label>
                      <input
                        type="text"
                        value={editingCitySearch}
                        onChange={(e) => setEditingCitySearch(e.target.value)}
                        placeholder="Фильтр города..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-white mb-1"
                      />
                      <select
                        value={editingCipher.cityCode}
                        onChange={(e) => {
                          const code = e.target.value;
                          const chosen = getAllCitiesMap()[code];
                          setEditingCipher((prev) => {
                            const next: DecodedCipher = {
                              ...prev,
                              cityCode: code,
                              overrides: chosen?.isCustom
                                ? { ...(prev.overrides || {}), customCityData: chosen }
                                : prev.overrides
                                ? { ...prev.overrides, customCityData: undefined }
                                : undefined,
                            };
                            next.rawCipher = formatCipherString(next);
                            return next;
                          });
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {editorFilteredCities.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.id} — {c.name} ({c.region})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-slate-400 font-medium block">Топливо (табл. 6.12)</label>
                      <select
                        value={editingCipher.wallCode}
                        onChange={(e) => {
                          const code = e.target.value;
                          setEditingCipher((prev) => {
                            const next = { ...prev, wallCode: code };
                            next.rawCipher = formatCipherString(next);
                            return next;
                          });
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {Object.values(FUELS_CATALOG).map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.code} — {f.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-slate-400 font-medium block">Топочное устройство</label>
                      <select
                        value={editingCipher.roofCode}
                        onChange={(e) => {
                          const code = e.target.value;
                          setEditingCipher((prev) => {
                            const next = { ...prev, roofCode: code };
                            next.rawCipher = formatCipherString(next);
                            return next;
                          });
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {Object.values(FURNACES_CATALOG).map((fn) => (
                          <option key={fn.id} value={fn.id}>
                            {fn.code} — {fn.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-slate-400 font-medium block">Золоуловитель</label>
                      <select
                        value={editingCipher.basementCode}
                        onChange={(e) => {
                          const code = e.target.value;
                          setEditingCipher((prev) => {
                            const next = { ...prev, basementCode: code };
                            next.rawCipher = formatCipherString(next);
                            return next;
                          });
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {Object.values(COLLECTORS_CATALOG).map((col) => (
                          <option key={col.id} value={col.id}>
                            {col.code} — {col.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">Расход Bт</label>
                        <NumericInput
                          value={editingCipher.overrides?.fuelAnnual ?? editorPreviewCalc.inputs.fuelAnnual}
                          min={1}
                          max={500000}
                          onChange={(val) => {
                            if (val === undefined) return;
                            setEditingCipher((prev) => {
                              const next: DecodedCipher = {
                                ...prev,
                                insulationCode: `B${Math.round(val)}`,
                                overrides: { ...(prev.overrides || {}), fuelAnnual: val },
                              };
                              next.rawCipher = formatCipherString(next);
                              return next;
                            });
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">Часы τ, ч/г</label>
                        <NumericInput
                          value={editingCipher.overrides?.operatingHours ?? editorPreviewCalc.inputs.operatingHours}
                          min={10}
                          max={8760}
                          onChange={(val) => {
                            if (val === undefined) return;
                            setEditingCipher((prev) => {
                              const next: DecodedCipher = {
                                ...prev,
                                overrides: { ...(prev.overrides || {}), operatingHours: val },
                              };
                              next.rawCipher = formatCipherString(next);
                              return next;
                            });
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">H, м</label>
                        <NumericInput
                          value={editingCipher.overrides?.stackHeight ?? editorPreviewCalc.inputs.stackHeight}
                          min={5}
                          max={250}
                          onChange={(val) => {
                            if (val === undefined) return;
                            setEditingCipher((prev) => {
                              const next: DecodedCipher = {
                                ...prev,
                                floorsCount: Math.round(val),
                                overrides: { ...(prev.overrides || {}), stackHeight: val },
                              };
                              next.rawCipher = formatCipherString(next);
                              return next;
                            });
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">w₀, м/с</label>
                        <NumericInput
                          value={editingCipher.overrides?.gasVelocity ?? editorPreviewCalc.inputs.gasVelocity}
                          min={0.5}
                          max={40}
                          onChange={(val) =>
                            val !== undefined &&
                            setEditingCipher((prev) => ({
                              ...prev,
                              overrides: { ...(prev.overrides || {}), gasVelocity: val },
                            }))
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">tд, °C</label>
                        <NumericInput
                          value={editingCipher.overrides?.flueGasTemp ?? editorPreviewCalc.inputs.flueGasTemp}
                          min={40}
                          max={800}
                          onChange={(val) =>
                            val !== undefined &&
                            setEditingCipher((prev) => ({
                              ...prev,
                              overrides: { ...(prev.overrides || {}), flueGasTemp: val },
                            }))
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">Точка X, м</label>
                        <NumericInput
                          value={editingCipher.overrides?.controlPointX ?? editorPreviewCalc.inputs.controlPointX}
                          min={10}
                          max={20000}
                          onChange={(val) =>
                            val !== undefined &&
                            setEditingCipher((prev) => ({
                              ...prev,
                              overrides: { ...(prev.overrides || {}), controlPointX: val },
                            }))
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">Точка Y, м</label>
                        <NumericInput
                          value={editingCipher.overrides?.controlPointY ?? editorPreviewCalc.inputs.controlPointY}
                          min={0}
                          max={10000}
                          onChange={(val) =>
                            val !== undefined &&
                            setEditingCipher((prev) => ({
                              ...prev,
                              overrides: { ...(prev.overrides || {}), controlPointY: val },
                            }))
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">ФИО студента</label>
                        <input
                          type="text"
                          value={editingCipher.studentName || ''}
                          onChange={(e) =>
                            setEditingCipher((prev) => ({ ...prev, studentName: e.target.value }))
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 font-medium block">Группа</label>
                        <input
                          type="text"
                          value={editingCipher.groupName || ''}
                          onChange={(e) =>
                            setEditingCipher((prev) => ({ ...prev, groupName: e.target.value }))
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-white font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Кнопка расширенного редактора всех параметров */}
                  <div className="bg-indigo-950/35 border border-indigo-600/40 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-bold text-indigo-200">
                        Тонкая настройка всех расчётных параметров
                      </div>
                      <p className="text-slate-300 text-[11px]">
                        Роза ветров, коэффициенты A/tв/uср, характеристики топлива, топки, ПДК и экономика.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsFullOverridesOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Открыть все параметры</span>
                    </button>
                  </div>

                  {/* Превью расчёта */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                      <span className="text-slate-400 text-[10px] block">Всего выбросов ΣM'</span>
                      <span className="text-white font-bold">
                        {editorPreviewCalc.section3.totalM_tpy.toFixed(2)} т/год
                      </span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                      <span className="text-slate-400 text-[10px] block">КОП / Категория</span>
                      <span className="text-white font-bold">
                        {editorPreviewCalc.section5.KOP.toExponential(2)} ({editorPreviewCalc.section5.hazardCategory})
                      </span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                      <span className="text-slate-400 text-[10px] block">Cм + Cф / ПДКмр</span>
                      <span className="text-white font-bold">
                        {editorPreviewCalc.section5.C_m_withBg.toFixed(4)} / {editorPreviewCalc.section4.dominant.pdkMr}
                      </span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                      <span className="text-slate-400 text-[10px] block">Cдейств (точка)</span>
                      <span className="text-white font-bold">
                        {editorPreviewCalc.section5.C_actual.toFixed(4)} мг/м³
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                /* ================= РЕДАКТОР ПАРАМЕТРОВ ЭКОНОМИКИ (РАЗД. 6–7) ================= */
                (() => {
                  const econ = editingBasementOv.economicsOverrides || {};
                  const patchEcon = (patch: Partial<NonNullable<CalculationOverrides['economicsOverrides']>>) => {
                    setEditingBasementOv((prev) => ({
                      ...prev,
                      economicsOverrides: {
                        ...(prev.economicsOverrides || {}),
                        ...patch,
                      },
                    }));
                  };

                  return (
                    <div className="space-y-4 text-xs">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                          <span className="text-slate-400 text-[10px] block">Ущерб факт Уф.полн</span>
                          <span className="text-white font-bold">
                            {editorPreviewCalc.section6.sumTotalDamage_actual.toFixed(1)} у.е./г
                          </span>
                        </div>
                        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                          <span className="text-slate-400 text-[10px] block">Предотвращено Упред</span>
                          <span className="text-emerald-400 font-bold">
                            {editorPreviewCalc.section6.preventedDamage.toFixed(1)} у.е./г
                          </span>
                        </div>
                        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                          <span className="text-slate-400 text-[10px] block">Эффект Эо</span>
                          <span className="text-sky-300 font-bold">
                            {editorPreviewCalc.section7.E_o.toFixed(1)} у.е./г
                          </span>
                        </div>
                        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                          <span className="text-slate-400 text-[10px] block">Хозрасч. эффект Эх</span>
                          <span
                            className={`font-bold ${
                              editorPreviewCalc.section7.E_h >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {editorPreviewCalc.section7.E_h.toFixed(1)} у.е./г
                          </span>
                        </div>
                      </div>

                      <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 space-y-3">
                        <div className="font-bold text-slate-200">
                          Параметры ущерба (раздел 6) и эффективности (раздел 7)
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-slate-400 text-[11px] block">Удельный ущерб γ</label>
                            <NumericInput
                              value={econ.gamma ?? editorPreviewCalc.section6.gamma}
                              min={0.1}
                              max={100}
                              onChange={(v) => patchEcon({ gamma: v })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-slate-400 text-[11px] block">Зона (δ)</label>
                            <select
                              value={econ.zoneId ?? 'rural'}
                              onChange={(e) => {
                                const z = TERRITORY_ZONES.find((item) => item.id === e.target.value);
                                patchEcon({ zoneId: e.target.value, delta: z?.delta ?? econ.delta });
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                            >
                              {TERRITORY_ZONES.map((z) => (
                                <option key={z.id} value={z.id}>
                                  {z.name} ({z.delta})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-slate-400 text-[11px] block">Коэфф. δ (ручн.)</label>
                            <NumericInput
                              value={econ.delta ?? editorPreviewCalc.section6.delta}
                              min={0.1}
                              max={20}
                              onChange={(v) => patchEcon({ delta: v })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-slate-400 text-[11px] block">Кратность штрафа</label>
                            <NumericInput
                              value={econ.penaltyMultiplier ?? editorPreviewCalc.section6.penaltyMultiplier}
                              min={1}
                              max={50}
                              onChange={(v) => patchEcon({ penaltyMultiplier: v })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-slate-400 text-[11px] block">fтв (тв. част.)</label>
                            <NumericInput
                              value={econ.fSolid ?? editorPreviewCalc.section6.fSolid}
                              min={0.5}
                              max={50}
                              onChange={(v) => patchEcon({ fSolid: v })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-slate-400 text-[11px] block">fгаз (газы)</label>
                            <NumericInput
                              value={econ.fGas ?? editorPreviewCalc.section6.fGas}
                              min={0.5}
                              max={50}
                              onChange={(v) => patchEcon({ fGas: v })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-slate-400 text-[11px] block">Тариф Сэ, у.е./кВт·ч</label>
                            <NumericInput
                              value={econ.electricityPrice ?? editorPreviewCalc.section7.electricityPrice}
                              min={0.001}
                              max={5}
                              onChange={(v) => patchEcon({ electricityPrice: v })}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}

              {/* Флаг фиксации */}
              <label className="flex items-center gap-2.5 text-xs text-slate-200 bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingLocked}
                  onChange={(e) => setEditingLocked(e.target.checked)}
                />
                <span>
                  Оставить {editingRecord.scope === 'cipher' ? 'вариант задания' : 'экономические параметры'}{' '}
                  зафиксированным у пользователя (снимите галочку, чтобы разрешить ему выбрать новый вариант)
                </span>
              </label>
            </div>

            {/* Нижняя панель кнопок */}
            <div className="px-5 py-3.5 border-t border-slate-800 flex items-center justify-end gap-2 bg-slate-950/60">
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={isSavingParams}
                onClick={() => void handleSaveParams()}
                data-testid="admin-save-params-btn"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSavingParams
                    ? 'Сохранение...'
                    : 'Сохранить и применить пользователю'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Вложенный полный редактор всех расчётных параметров (без ограничений для администратора) */}
      {editingRecord && editingRecord.scope === 'cipher' && editorPreviewCalc && (
        <CalculationOverridesEditor
          isOpen={isFullOverridesOpen}
          onClose={() => setIsFullOverridesOpen(false)}
          cipher={editingCipher}
          calc={editorPreviewCalc}
          isAdminMode
          onUpdateCipher={(updated) => {
            setEditingCipher(updated);
            setIsFullOverridesOpen(false);
          }}
        />
      )}
    </div>
  );
};
