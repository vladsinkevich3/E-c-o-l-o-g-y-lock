/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Главный компонент веб-приложения «Инженерная экология — Эколого-экономическое обоснование котельной» (БНТУ)
 */

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {Shield, Save, RotateCcw, ArrowRight } from 'lucide-react';
import { Header } from './components/Header';
import { TaskCipherInput } from './components/TaskCipherInput';
import { EmissionsCalculator } from './components/EmissionsCalculator';
import { AnalysisNdvCalculator } from './components/AnalysisNdvCalculator';
import { DispersionSzzCalculator } from './components/DispersionSzzCalculator';
import {
  EconomicsCalculator,
  ECONOMICS_OVERRIDE_KEYS,
  extractEconomicsOverrides,
} from './components/EconomicsCalculator';
import { EcologyDiagramsTab } from './components/EcologyDiagramsTab';
import { ReportPreview } from './components/ReportPreview';
import { ProjectsModal } from './components/ProjectsModal';
import { ExcelPasswordModal, ExportPasswordTarget } from './components/ExcelPasswordModal';
import { CalculationOverridesEditor } from './components/CalculationOverridesEditor';
import { MaterialsCatalogModal } from './components/MaterialsCatalogModal';
import { InstructionModal } from './components/InstructionModal';
import { NormativeWarningBanner } from './components/NormativeWarningBanner';
import { LicenseModal } from './components/LicenseModal';
import { ChangeRequestModal } from './components/ChangeRequestModal';
import {
  AdminLicensesTab,
  AdminWorkspaceEditRequest,
} from './components/AdminLicensesTab';
import {
  DecodedCipher,
  CalculationOverrides,
  EcologyEconomicsOverrides,
  PDF_REFERENCE_CIPHER,
  formatCipherString,
} from './logic/decodeCipher';
import { calculateCoursework } from './logic/calculations';
import { exportCourseworkToExcel } from './export/excelExport';
import { exportCourseworkToWord } from './export/wordExport';
import { exportReportToPdf } from './export/pdfExport';
import { saveProject } from './db/projectsDb';
import {
  ActivationResult,
  LicenseScope,
  LicenseStatus,
  ManagedLicenseRecord,
  getLicenseStatus,
  getActiveKeyHash,
  isMasterLicenseActive,
  isWordExportLicensed,
  subscribeLicenseChanges,
  isCalculationLocked,
  getLockedSnapshot,
  lockCalculation,
  clearCalculationLock,
  formatBasementPreview,
  upsertLocalAdminLicense,
} from './logic/license';
import {
  syncLockToCloud,
  subscribeToActiveLicenseCloud,
  updateLicenseParamsCloud,
  activateLicenseWithCloud,
  loadCentralLicenseByKeyForAdmin,
  getCentralCloudflareConfig,
  isCloudflareAdminSignedIn,
  loginCentralCloudflareAdmin,
} from './logic/firebaseLicense';
import {
  auth,
  isSignedInAdmin,
  signInAdminWithGoogle,
} from './firebase';
import {
  CreatorContactInfo,
  getLocalCreatorContact,
  getSafeTelegramUrl,
  subscribeCreatorContactChanges,
  fetchCreatorContactFromCloud,
  subscribeCreatorContactAutoRefresh,
} from './logic/creatorSettings';
import { useEffect, useRef, useState } from 'react';

const TUNING_OVERRIDE_KEYS: ReadonlyArray<keyof CalculationOverrides> = [
  'controlPointX',
  'controlPointY',
  'controlPointDirection',
  'windSpeedMode',
  'backgroundFraction',
];

function mirrorTuningOverrides(
  target: CalculationOverrides | undefined,
  source: CalculationOverrides | undefined
): CalculationOverrides | undefined {
  const next: CalculationOverrides = { ...(target || {}) };
  for (const key of TUNING_OVERRIDE_KEYS) {
    const val = source?.[key];
    if (val === undefined) {
      delete next[key];
    } else {
      (next as Record<string, unknown>)[key] = val;
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

interface AdminEditSession {
  req: AdminWorkspaceEditRequest;
  keepCipherLocked: boolean;
  keepBasementLocked: boolean;
  saving: boolean;
  prevCipher: DecodedCipher;
  prevDraftCipher: DecodedCipher;
  prevBasementDraft: Partial<CalculationOverrides>;
  prevCipherLocked: boolean;
  prevBasementLocked: boolean;
}

function mergeEconomicsOverrides(
  baseOverrides: CalculationOverrides | undefined,
  econOv: Partial<CalculationOverrides>
): CalculationOverrides | undefined {
  const next: CalculationOverrides = { ...(baseOverrides || {}) };
  for (const key of ECONOMICS_OVERRIDE_KEYS) {
    if (econOv[key] === undefined) {
      delete next[key];
    } else {
      (next as Record<string, unknown>)[key] = econOv[key];
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

function stripEconomicsOverrides(
  baseOverrides: CalculationOverrides | undefined
): CalculationOverrides | undefined {
  if (!baseOverrides) return undefined;
  const next: CalculationOverrides = { ...baseOverrides };
  for (const key of ECONOMICS_OVERRIDE_KEYS) {
    delete next[key];
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

function cloneDecodedCipher(source: DecodedCipher): DecodedCipher {
  try {
    return JSON.parse(JSON.stringify(source)) as DecodedCipher;
  } catch {
    return {
      ...source,
      overrides: source.overrides ? { ...source.overrides } : undefined,
    };
  }
}

function loadInitialCipher(): DecodedCipher {
  if (isMasterLicenseActive()) {
    return PDF_REFERENCE_CIPHER;
  }
  const status = getLicenseStatus();
  let initial: DecodedCipher = PDF_REFERENCE_CIPHER;
  if (status.cipher && isCalculationLocked('cipher')) {
    const snap = getLockedSnapshot<DecodedCipher>('cipher');
    if (snap && snap.cityCode && snap.wallCode) {
      initial = snap;
    }
  }
  if (status.basement && isCalculationLocked('basement')) {
    const bSnap = getLockedSnapshot<Partial<CalculationOverrides>>('basement');
    if (bSnap) {
      initial = {
        ...initial,
        overrides: mergeEconomicsOverrides(initial.overrides, bSnap),
      };
    }
  }
  return initial;
}

export default function App() {
  // CENTRAL_CF_ADMIN_PROMPT_STATE_V1
  const [showCfAdminPrompt, setShowCfAdminPrompt] = useState(false);
  const [cfAdminPromptPw, setCfAdminPromptPw] = useState('');
  const [cfAdminPromptErr, setCfAdminPromptErr] = useState<string | null>(null);
  const [cfAdminPromptBusy, setCfAdminPromptBusy] = useState(false);
  const [cfPendingRetryAction, setCfPendingRetryAction] = useState<(() => void) | null>(null);
  // END_CENTRAL_CF_ADMIN_PROMPT_STATE_V1
  // CENTRAL_CREATOR_SYNC_EFFECT_V1: авто-синхронизация контактов автора из ЕЦУЛ
  useEffect(() => subscribeCreatorContactAutoRefresh(), []);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>(() => getLicenseStatus());
  const [isMasterMode, setIsMasterMode] = useState<boolean>(() => isMasterLicenseActive());
  const [cipherKeyHash, setCipherKeyHash] = useState<string | null>(() =>
    getActiveKeyHash('cipher')
  );
  const [basementKeyHash, setBasementKeyHash] = useState<string | null>(() =>
    getActiveKeyHash('basement')
  );
  const [cipher, setCipher] = useState<DecodedCipher>(() => loadInitialCipher());
  const [draftCipher, setDraftCipher] = useState<DecodedCipher>(() => loadInitialCipher());
  const [economicsDraftOverrides, setEconomicsDraftOverrides] = useState<
    Partial<CalculationOverrides>
  >(() => extractEconomicsOverrides(loadInitialCipher().overrides));
  const [isCipherLocked, setIsCipherLocked] = useState<boolean>(
    () => !isMasterLicenseActive() && getLicenseStatus().cipher && isCalculationLocked('cipher')
  );
  const [isBasementLocked, setIsBasementLocked] = useState<boolean>(
    () => !isMasterLicenseActive() && getLicenseStatus().basement && isCalculationLocked('basement')
  );
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#admin') {
      return 'admin';
    }
    return 'task';
  });
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState<boolean>(false);
  const [passwordModalTarget, setPasswordModalTarget] = useState<ExportPasswordTarget | null>(null);
  const [isMaterialsCatalogOpen, setIsMaterialsCatalogOpen] = useState<boolean>(false);
  const [isOverridesEditorOpen, setIsOverridesEditorOpen] = useState<boolean>(false);
  const [isLicenseModalOpen, setIsLicenseModalOpen] = useState<boolean>(false);
  const [licenseModalScope, setLicenseModalScope] = useState<LicenseScope>('cipher');
  const [isChangeRequestModalOpen, setIsChangeRequestModalOpen] = useState<boolean>(false);
  const [changeRequestScope, setChangeRequestScope] = useState<LicenseScope>('cipher');
  const [isInstructionModalOpen, setIsInstructionModalOpen] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#admin') {
        return false;
      }
      return localStorage.getItem('hide_instructions_on_startup') !== 'true';
    } catch {
      return true;
    }
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [adminEditSession, setAdminEditSession] = useState<AdminEditSession | null>(null);
  const [creatorInfo, setCreatorInfo] = useState<CreatorContactInfo>(() =>
    getLocalCreatorContact()
  );
  const toastTimerRef = useRef<number | null>(null);
  const isApplyingRemoteRef = useRef<boolean>(false);
  const isAdminEditModeRef = useRef<boolean>(false);
  const pendingProjectEconRef = useRef<Partial<CalculationOverrides> | null>(null);
  isAdminEditModeRef.current = adminEditSession !== null;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3800);
  }, []);

  const openHiddenAdminTab = useCallback(() => {
    setActiveTab('admin');
    setIsInstructionModalOpen(false);
    if (typeof window !== 'undefined' && window.location.hash.toLowerCase() !== '#admin') {
      window.history.replaceState(null, '', '#admin');
    }
  }, []);

  const exitHiddenAdminTab = useCallback(() => {
    setActiveTab('task');
    if (typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash.toLowerCase() === '#admin') {
        setActiveTab('admin');
        setIsInstructionModalOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.code === 'KeyA' || e.key.toLowerCase() === 'a')) {
        e.preventDefault();
        openHiddenAdminTab();
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openHiddenAdminTab]);

  useEffect(() => {
    const unsub = subscribeCreatorContactChanges((next) => setCreatorInfo(next));
    void fetchCreatorContactFromCloud();
    return unsub;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeLicenseChanges(() => {
      const nextMaster = isMasterLicenseActive();
      const nextStatus = getLicenseStatus();
      const nextCipherHash = getActiveKeyHash('cipher');
      const nextBasementHash = getActiveKeyHash('basement');
      const nextCipherLocked = !nextMaster && nextStatus.cipher && isCalculationLocked('cipher');
      const nextBasementLocked =
        !nextMaster && nextStatus.basement && isCalculationLocked('basement');

      setIsMasterMode(nextMaster);
      setCipherKeyHash(nextCipherHash);
      setBasementKeyHash(nextBasementHash);

      setLicenseStatus((prev) => {
        if (!isAdminEditModeRef.current && prev.cipher && !nextStatus.cipher) {
          setCipher((cur) => {
            const preservedEcon = nextStatus.basement
              ? extractEconomicsOverrides(cur.overrides)
              : {};
            const reset: DecodedCipher = {
              ...PDF_REFERENCE_CIPHER,
              overrides: mergeEconomicsOverrides(PDF_REFERENCE_CIPHER.overrides, preservedEcon),
            };
            setDraftCipher(reset);
            return reset;
          });
        }
        if (!isAdminEditModeRef.current && prev.basement && !nextStatus.basement) {
          setCipher((cur) => {
            const cleaned: DecodedCipher = {
              ...cur,
              overrides: stripEconomicsOverrides(cur.overrides),
            };
            setEconomicsDraftOverrides(extractEconomicsOverrides(cleaned.overrides));
            return cleaned;
          });
        }
        return nextStatus;
      });

      setIsCipherLocked(nextCipherLocked);
      setIsBasementLocked(nextBasementLocked);
    });
    return unsubscribe;
  }, []);

  // Облачная real-time подписка на активный ключ 'cipher'
  useEffect(() => {
    if (!licenseStatus.cipher || !cipherKeyHash) return;
    return subscribeToActiveLicenseCloud('cipher', cipherKeyHash, {
      onRevoked: () => {
        showToast('Ваша лицензия на вариант задания отключена администратором.');
      },
      onRemoteUpdate: (payload, isAdminPush) => {
        setIsMasterMode(isMasterLicenseActive());
        if (isAdminEditModeRef.current) return;
        if (payload.isMaster) {
          clearCalculationLock('cipher');
          clearCalculationLock('basement');
          setIsCipherLocked(false);
          setIsBasementLocked(false);
          if (isAdminPush) {
            showToast('Администратор включил мастер-доступ: все ограничения и пароли сняты!');
          }
          return;
        }
        isApplyingRemoteRef.current = true;
        try {
          if (payload.cipherSnapshot && payload.cipherSnapshot.cityCode && payload.cipherSnapshot.wallCode) {
            setCipher((cur) => {
              const preservedEcon = extractEconomicsOverrides(cur.overrides);
              const merged: DecodedCipher = {
                ...payload.cipherSnapshot!,
                overrides: mergeEconomicsOverrides(
                  payload.cipherSnapshot!.overrides,
                  preservedEcon
                ),
              };
              setDraftCipher(merged);
              if (payload.locked) {
                lockCalculation('cipher', merged, payload.rawCipherPreview || merged.rawCipher);
              } else {
                clearCalculationLock('cipher');
              }
              return merged;
            });
          } else if (!payload.locked) {
            clearCalculationLock('cipher');
          }
          setIsCipherLocked(payload.locked);
          if (isAdminPush) {
            showToast(
              payload.locked
                ? 'Параметры варианта обновлены администратором!'
                : 'Администратор снял фиксацию варианта — можно выбрать новый шифр.'
            );
          }
        } finally {
          isApplyingRemoteRef.current = false;
        }
      },
    });
  }, [licenseStatus.cipher, cipherKeyHash, showToast]);

  // Облачная real-time подписка на активный ключ 'basement' (разделы 6-7 Экономика)
  useEffect(() => {
    if (!licenseStatus.basement || !basementKeyHash) return;
    return subscribeToActiveLicenseCloud('basement', basementKeyHash, {
      onRevoked: () => {
        showToast('Ваша лицензия на экономический раздел (6–7) отключена администратором.');
      },
      onRemoteUpdate: (payload, isAdminPush) => {
        setIsMasterMode(isMasterLicenseActive());
        if (isAdminEditModeRef.current) return;
        if (payload.isMaster) {
          clearCalculationLock('cipher');
          clearCalculationLock('basement');
          setIsCipherLocked(false);
          setIsBasementLocked(false);
          if (isAdminPush) {
            showToast('Администратор включил мастер-доступ: все ограничения и пароли сняты!');
          }
          return;
        }
        isApplyingRemoteRef.current = true;
        try {
          if (payload.basementOverrides) {
            const eOv = payload.basementOverrides;
            setCipher((cur) => ({
              ...cur,
              overrides: mergeEconomicsOverrides(cur.overrides, eOv),
            }));
            setEconomicsDraftOverrides(eOv);
            if (payload.locked) {
              lockCalculation(
                'basement',
                eOv,
                payload.rawCipherPreview || formatBasementPreview(eOv)
              );
            } else {
              clearCalculationLock('basement');
            }
          } else if (!payload.locked) {
            clearCalculationLock('basement');
          }
          setIsBasementLocked(payload.locked);
          if (isAdminPush) {
            showToast(
              payload.locked
                ? 'Параметры разделов 6–7 (экономика) обновлены администратором!'
                : 'Администратор снял фиксацию экономического раздела.'
            );
          }
        } finally {
          isApplyingRemoteRef.current = false;
        }
      },
    });
  }, [licenseStatus.basement, basementKeyHash, showToast]);

  const handleLocalActiveLicenseUpdated = useCallback(
    (record: ManagedLicenseRecord) => {
      const activeHash = getActiveKeyHash(record.scope);
      setIsMasterMode(isMasterLicenseActive());
      if (!activeHash || activeHash !== record.keyHash) return;
      if (!record.active) return;
      if (record.isMaster) {
        setIsCipherLocked(false);
        setIsBasementLocked(false);
        return;
      }

      if (record.scope === 'cipher') {
        if (record.cipherSnapshot && record.cipherSnapshot.cityCode && record.cipherSnapshot.wallCode) {
          setCipher((cur) => {
            const preservedEcon = extractEconomicsOverrides(cur.overrides);
            const merged: DecodedCipher = {
              ...record.cipherSnapshot!,
              overrides: mergeEconomicsOverrides(
                record.cipherSnapshot!.overrides,
                preservedEcon
              ),
            };
            setDraftCipher(merged);
            return merged;
          });
        }
        setIsCipherLocked(record.locked);
      } else {
        if (record.basementOverrides) {
          const eOv = record.basementOverrides;
          setCipher((cur) => ({
            ...cur,
            overrides: mergeEconomicsOverrides(cur.overrides, eOv),
          }));
          setEconomicsDraftOverrides(eOv);
        }
        setIsBasementLocked(record.locked);
      }
    },
    []
  );

  const isAdminEditMode = adminEditSession !== null;
  const isUnrestricted = isAdminEditMode || isMasterMode;
  const effectiveCipherLicensed = isUnrestricted || licenseStatus.cipher;
  const effectiveBasementLicensed = isUnrestricted || licenseStatus.basement;
  const effectiveCipherLocked = isUnrestricted ? false : isCipherLocked;
  const effectiveBasementLocked = isUnrestricted ? false : isBasementLocked;
  const isWordLicensed = isUnrestricted || isWordExportLicensed(licenseStatus);
  const isExcelLicensed = isUnrestricted;

  const handleStartAdminWorkspaceEdit = useCallback(
    (req: AdminWorkspaceEditRequest) => {
      const baseCipher: DecodedCipher =
        req.cipherRecord?.cipherSnapshot &&
        req.cipherRecord.cipherSnapshot.cityCode &&
        req.cipherRecord.cipherSnapshot.wallCode
          ? req.cipherRecord.cipherSnapshot
          : PDF_REFERENCE_CIPHER;
      const eOv =
        req.basementRecord?.basementOverrides &&
        Object.keys(req.basementRecord.basementOverrides).length > 0
          ? req.basementRecord.basementOverrides
          : extractEconomicsOverrides(baseCipher.overrides);
      const merged: DecodedCipher = {
        ...baseCipher,
        overrides: mergeEconomicsOverrides(baseCipher.overrides, eOv),
      };

      setAdminEditSession((prev) => ({
        req,
        keepCipherLocked: req.cipherRecord ? req.cipherRecord.locked : true,
        keepBasementLocked: req.basementRecord ? req.basementRecord.locked : true,
        saving: false,
        prevCipher: prev ? prev.prevCipher : cipher,
        prevDraftCipher: prev ? prev.prevDraftCipher : draftCipher,
        prevBasementDraft: prev ? prev.prevBasementDraft : economicsDraftOverrides,
        prevCipherLocked: prev ? prev.prevCipherLocked : isCipherLocked,
        prevBasementLocked: prev ? prev.prevBasementLocked : isBasementLocked,
      }));

      setCipher(merged);
      setDraftCipher(merged);
      setEconomicsDraftOverrides(extractEconomicsOverrides(merged.overrides));
      setActiveTab(req.initialTab || 'task');
      if (typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#admin') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      showToast(
        `Загружен расчёт «${req.ownerName}». Меняйте любые параметры по вкладкам и нажмите «Сохранить пользователю».`
      );
    },
    [economicsDraftOverrides, cipher, draftCipher, isBasementLocked, isCipherLocked, showToast]
  );

  const handleCancelAdminWorkspaceEdit = useCallback(() => {
    if (!adminEditSession) return;
    setCipher(adminEditSession.prevCipher);
    setDraftCipher(adminEditSession.prevDraftCipher);
    setEconomicsDraftOverrides(adminEditSession.prevBasementDraft);
    setIsCipherLocked(adminEditSession.prevCipherLocked);
    setIsBasementLocked(adminEditSession.prevBasementLocked);
    setAdminEditSession(null);
    openHiddenAdminTab();
    showToast('Редактирование расчёта отменено — восстановлен прежний расчёт.');
  }, [adminEditSession, openHiddenAdminTab, showToast]);

  const handleSaveAdminWorkspaceEdit = useCallback(async () => {
    if (!adminEditSession || adminEditSession.saving) return;
    const { req, keepCipherLocked, keepBasementLocked } = adminEditSession;

    if (req.mode === 'cloud' && !isSignedInAdmin(auth?.currentUser)) {
      try {
        const signedUser = await signInAdminWithGoogle();
        if (!isSignedInAdmin(signedUser)) {
          showToast('Выбранный аккаунт Google не имеет прав администратора.');
          return;
        }
      } catch {
        showToast('Войдите в Google как администратор для сохранения изменений в облако Firebase.');
        return;
      }
    }

    setAdminEditSession((prev) => (prev ? { ...prev, saving: true } : null));
    try {
      const normalizedRaw = formatCipherString(cipher) || cipher.rawCipher;
      const cipherToSave: DecodedCipher = {
        ...cipher,
        rawCipher: normalizedRaw,
      };
      const econToSave = extractEconomicsOverrides(cipherToSave.overrides);
      const econPreview = formatBasementPreview(econToSave);

      const savedLocalRecords: ManagedLicenseRecord[] = [];

      if (req.cipherRecord) {
        if (req.mode === 'cloud') {
          await updateLicenseParamsCloud(req.cipherRecord.keyHash, 'cipher', {
            cipherSnapshot: cipherToSave,
            locked: keepCipherLocked,
            rawCipherPreview: normalizedRaw,
          });
        } else {
          const updatedRec: ManagedLicenseRecord = {
            ...req.cipherRecord,
            cipherSnapshot: cipherToSave,
            locked: keepCipherLocked,
            rawCipherPreview: normalizedRaw,
            adminRevision: (req.cipherRecord.adminRevision || 0) + 1,
            updatedAt: new Date().toISOString(),
          };
          upsertLocalAdminLicense(updatedRec);
          savedLocalRecords.push(updatedRec);
        }
      }

      if (req.basementRecord) {
        if (req.mode === 'cloud') {
          await updateLicenseParamsCloud(req.basementRecord.keyHash, 'basement', {
            basementOverrides: econToSave,
            locked: keepBasementLocked,
            rawCipherPreview: econPreview,
          });
        } else {
          const updatedRec: ManagedLicenseRecord = {
            ...req.basementRecord,
            basementOverrides: econToSave,
            locked: keepBasementLocked,
            rawCipherPreview: econPreview,
            adminRevision: (req.basementRecord.adminRevision || 0) + 1,
            updatedAt: new Date().toISOString(),
          };
          upsertLocalAdminLicense(updatedRec);
          savedLocalRecords.push(updatedRec);
        }
      }

      const activeCipherHash = getActiveKeyHash('cipher');
      const activeBasementHash = getActiveKeyHash('basement');
      const editedActiveCipher =
        Boolean(req.cipherRecord) && activeCipherHash === req.cipherRecord?.keyHash;
      const editedActiveBasement =
        Boolean(req.basementRecord) && activeBasementHash === req.basementRecord?.keyHash;

      let restoredCipher = adminEditSession.prevCipher;
      let restoredCipherLocked = adminEditSession.prevCipherLocked;
      let restoredBasementLocked = adminEditSession.prevBasementLocked;

      if (editedActiveCipher) {
        restoredCipher = {
          ...cipherToSave,
          overrides: mergeEconomicsOverrides(
            cipherToSave.overrides,
            editedActiveBasement
              ? econToSave
              : extractEconomicsOverrides(adminEditSession.prevCipher.overrides)
          ),
        };
        restoredCipherLocked = keepCipherLocked;
      } else if (editedActiveBasement) {
        restoredCipher = {
          ...restoredCipher,
          overrides: mergeEconomicsOverrides(restoredCipher.overrides, econToSave),
        };
      }
      if (editedActiveBasement) {
        restoredBasementLocked = keepBasementLocked;
      }

      setCipher(restoredCipher);
      setDraftCipher(restoredCipher);
      setEconomicsDraftOverrides(extractEconomicsOverrides(restoredCipher.overrides));
      setIsCipherLocked(restoredCipherLocked);
      setIsBasementLocked(restoredBasementLocked);
      setAdminEditSession(null);

      for (const rec of savedLocalRecords) {
        handleLocalActiveLicenseUpdated(rec);
      }

      openHiddenAdminTab();
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.2 } });
      showToast(
        req.mode === 'cloud'
          ? `Изменения для «${req.ownerName}» сохранены в Firebase и применятся у пользователя автоматически!`
          : `Изменения для «${req.ownerName}» сохранены в локальном реестре!`
      );
    } catch (err) {
      console.error('Ошибка сохранения расчёта администратором:', err);
      setAdminEditSession((prev) => (prev ? { ...prev, saving: false } : null));
      showToast(
        err instanceof Error
          ? `Не удалось сохранить изменения: ${err.message.slice(0, 140)}`
          : 'Не удалось сохранить изменения.'
      );
    }
  }, [adminEditSession, cipher, handleLocalActiveLicenseUpdated, openHiddenAdminTab, showToast]);

  const hasOverrides = Boolean(
    cipher.overrides &&
      Object.values(cipher.overrides).some((v) => v !== undefined && v !== null)
  );

  const calculation = useMemo(() => {
    return calculateCoursework(cipher);
  }, [cipher]);

  const requireCipherLicense = (message?: string) => {
    showToast(
      message || 'Для изменения параметров варианта или ввода шифра требуется ключ активации.'
    );
    setLicenseModalScope('cipher');
    setIsLicenseModalOpen(true);
  };

  const requireBasementLicense = (message?: string) => {
    showToast(
      message || 'Для редактирования экономического обоснования (разделы 6–7) требуется второй ключ активации.'
    );
    setLicenseModalScope('basement');
    setIsLicenseModalOpen(true);
  };

  const openLicenseModal = (scope: LicenseScope = 'cipher') => {
    setLicenseModalScope(scope);
    setIsLicenseModalOpen(true);
  };


  // CENTRAL_AUTO_KEY_EFFECT_V1: автоматическая активация ключа и загрузка расчёта из Единого Центра (?autoKey=...&adminMode=true)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const autoKey = (params.get('autoKey') || '').trim();
    if (!autoKey) return;
    const isAdminLink = params.get('adminMode') === 'true';
    const scopeParam = params.get('scope') === 'basement' ? 'basement' : 'cipher';
    let cancelled = false;

    (async () => {
      try {
        await activateLicenseWithCloud(scopeParam, autoKey);
        if (cancelled) return;
        setLicenseStatus(getLicenseStatus());
        setIsMasterMode(isMasterLicenseActive());
        setCipherKeyHash(getActiveKeyHash('cipher'));
        setBasementKeyHash(getActiveKeyHash('basement'));
        if (!isAdminLink) return;
        const loaded = await loadCentralLicenseByKeyForAdmin(autoKey);
        if (cancelled || !loaded) return;

        const baseRecord: ManagedLicenseRecord = {
          keyHash: loaded.keyHash,
          keyCode: loaded.keyCode,
          ownerName: loaded.ownerName,
          scope: scopeParam,
          pairId: loaded.pairId,
          active: loaded.active,
          activated: true,
          locked: loaded.locked,
          rawCipherPreview: loaded.rawCipherPreview || '',
          cipherSnapshot: (loaded.cipherSnapshot as DecodedCipher | null) ?? null,
          basementOverrides: (loaded.basementOverrides as Partial<CalculationOverrides> | null) ?? null,
          notes: loaded.notes || '',
          adminRevision: loaded.adminRevision,
        };

        handleStartAdminWorkspaceEdit({
          mode: 'cloud',
          ownerName: loaded.ownerName,
          pairId: loaded.pairId,
          cipherRecord: baseRecord,
          basementRecord: baseRecord,
          initialTab: params.get('scope') === 'basement' ? 'economics' : 'task',
        });
      } catch (err) {
        console.warn('Ошибка авто-загрузки ?autoKey:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCipherChange = (newCipher: DecodedCipher) => {
    if (!effectiveCipherLicensed) {
      requireCipherLicense(
        'Для смены параметров котельной или шифра активируйте ключ варианта.'
      );
      return;
    }
    if (!isUnrestricted && isCipherLocked) {
      showToast('Вариант уже зафиксирован после расчёта и не может быть изменён.');
      return;
    }
    setCipher(newCipher);
    if (isUnrestricted) {
      setDraftCipher(newCipher);
      setEconomicsDraftOverrides(extractEconomicsOverrides(newCipher.overrides));
      return;
    }
    setDraftCipher((prev) => ({
      ...prev,
      overrides: mirrorTuningOverrides(prev.overrides, newCipher.overrides),
    }));
  };

  // Редактирование параметров контрольной точки на вкладке 5 (ОНД-86)
  const handleDispersionPointChange = (newCipher: DecodedCipher) => {
    if (isUnrestricted) {
      handleCipherChange(newCipher);
      return;
    }
    if (!effectiveCipherLicensed) {
      requireCipherLicense('Для изменения контрольной точки активируйте ключ варианта.');
      return;
    }
    if (isCipherLocked) {
      showToast('Параметры расчёта и контрольной точки зафиксированы за ключом.');
      return;
    }
    const patch = (base: CalculationOverrides | undefined): CalculationOverrides | undefined =>
      mirrorTuningOverrides(base, newCipher.overrides);

    const patchedCipher: DecodedCipher = {
      ...cipher,
      overrides: patch(cipher.overrides),
    };
    setCipher(patchedCipher);
    setDraftCipher((prev) => ({
      ...prev,
      overrides: patch(prev.overrides),
    }));
  };

  const handleCommitCipher = () => {
    if (isAdminEditMode) {
      setCipher(draftCipher);
      showToast('Черновик варианта применён. Для отправки пользователю нажмите «Сохранить пользователю».');
      return;
    }
    if (isMasterMode) {
      const committedEcon = extractEconomicsOverrides(cipher.overrides);
      const committed: DecodedCipher = {
        ...draftCipher,
        overrides: mergeEconomicsOverrides(draftCipher.overrides, committedEcon),
      };
      setCipher(committed);
      setDraftCipher(committed);
      setIsCipherLocked(false);
      confetti({ particleCount: 40, spread: 55, origin: { y: 0.25 } });
      showToast(
        `Расчёт выполнен (${committed.cityCode}, ${committed.wallCode}). Мастер-лицензия: без фиксации.`
      );
      return;
    }
    if (!licenseStatus.cipher) {
      requireCipherLicense('Для расчёта по собственному варианту активируйте ключ варианта.');
      return;
    }
    if (isCipherLocked) {
      showToast('Вариант уже зафиксирован после расчёта и не может быть изменён.');
      return;
    }
    const committedEcon = extractEconomicsOverrides(cipher.overrides);
    const mergedOverrides = mergeEconomicsOverrides(draftCipher.overrides, committedEcon);
    const committed: DecodedCipher = {
      ...draftCipher,
      overrides: mergedOverrides,
    };
    setCipher(committed);
    setDraftCipher(committed);
    setIsCipherLocked(true);
    lockCalculation('cipher', committed, committed.rawCipher);
    void syncLockToCloud('cipher', committed, committed.rawCipher, true);
    confetti({ particleCount: 40, spread: 55, origin: { y: 0.25 } });
    showToast(`Расчёт выполнен (${committed.cityCode})! Вариант зафиксирован за ключом.`);
  };

  const handleResetDraftCipher = () => {
    setDraftCipher(cipher);
    showToast('Нерассчитанные правки варианта отменены.');
  };

  const handleUpdateStudentInfo = (patch: {
    studentName?: string;
    groupName?: string;
    reviewerName?: string;
  }) => {
    if (!effectiveCipherLicensed) {
      requireCipherLicense('Для изменения данных студента активируйте ключ варианта.');
      return;
    }
    if (!isUnrestricted && isCipherLocked) {
      showToast('Данные варианта и титульного листа зафиксированы после расчёта.');
      return;
    }
    setDraftCipher((prev) => ({ ...prev, ...patch }));
    setCipher((prev) => ({ ...prev, ...patch }));
  };

  const handleEconomicsCipherChange = (newCipher: DecodedCipher) => {
    if (!effectiveBasementLicensed) {
      requireBasementLicense('Для изменения экономических параметров активируйте второй ключ.');
      return;
    }
    if (!isUnrestricted && isBasementLocked) {
      showToast('Экономические параметры (разделы 6–7) уже зафиксированы за ключом.');
      return;
    }
    setCipher(newCipher);
    const eOv = extractEconomicsOverrides(newCipher.overrides);
    setEconomicsDraftOverrides(eOv);
    if (isUnrestricted) {
      setDraftCipher(newCipher);
    }
  };

  const handleCommitEconomics = () => {
    if (isAdminEditMode) {
      const nextCipher: DecodedCipher = {
        ...cipher,
        overrides: mergeEconomicsOverrides(cipher.overrides, economicsDraftOverrides),
      };
      setCipher(nextCipher);
      setDraftCipher(nextCipher);
      showToast('Экономические параметры применены. Для отправки нажмите «Сохранить пользователю».');
      return;
    }
    if (isMasterMode) {
      const nextCipher: DecodedCipher = {
        ...cipher,
        overrides: mergeEconomicsOverrides(cipher.overrides, economicsDraftOverrides),
      };
      setCipher(nextCipher);
      setDraftCipher(nextCipher);
      setIsBasementLocked(false);
      pendingProjectEconRef.current = null;
      confetti({ particleCount: 40, spread: 55, origin: { y: 0.25 } });
      showToast('Расчёт разделов 6–7 выполнен! Мастер-лицензия: без фиксации.');
      return;
    }
    if (!licenseStatus.basement) {
      requireBasementLicense('Для фиксации расчёта разделов 6–7 активируйте ключ экономики.');
      return;
    }
    if (isBasementLocked) {
      showToast('Экономические параметры (разделы 6–7) уже зафиксированы.');
      return;
    }
    const nextCipher: DecodedCipher = {
      ...cipher,
      overrides: mergeEconomicsOverrides(cipher.overrides, economicsDraftOverrides),
    };
    const preview = formatBasementPreview(economicsDraftOverrides);
    setCipher(nextCipher);
    if (isCipherLocked) {
      setDraftCipher(nextCipher);
    }
    setIsBasementLocked(true);
    pendingProjectEconRef.current = null;
    lockCalculation('basement', economicsDraftOverrides, preview);
    void syncLockToCloud('basement', economicsDraftOverrides, preview, true);
    if (isCipherLocked) {
      lockCalculation('cipher', nextCipher, nextCipher.rawCipher);
      void syncLockToCloud('cipher', nextCipher, nextCipher.rawCipher, false);
    }
    confetti({ particleCount: 40, spread: 55, origin: { y: 0.25 } });
    showToast('Расчёт разделов 6–7 выполнен! Коэффициенты территории зафиксированы.');
  };

  const handleResetEconomicsDraft = () => {
    setEconomicsDraftOverrides(extractEconomicsOverrides(cipher.overrides));
    showToast('Нерассчитанные правки экономики отменены.');
  };

  const applyOverridePatchToOverrides = (
    base: CalculationOverrides | undefined,
    patch: Partial<CalculationOverrides> | undefined
  ): CalculationOverrides | undefined => {
    if (!patch) return base;
    const next: Record<string, unknown> = { ...(base || {}) };
    for (const [k, val] of Object.entries(patch)) {
      if (val === undefined || val === null || (typeof val === 'number' && Number.isNaN(val))) {
        delete next[k];
      } else {
        next[k] = val;
      }
      if ((k === 'collectorDeltaP' || k === 'collectorCapitalCost') && next.economicsOverrides) {
        const nextEcon = { ...(next.economicsOverrides as EcologyEconomicsOverrides) };
        delete nextEcon[k];
        if (Object.keys(nextEcon).length > 0) {
          next.economicsOverrides = nextEcon;
        } else {
          delete next.economicsOverrides;
        }
      }
    }
    return Object.keys(next).length > 0 ? (next as CalculationOverrides) : undefined;
  };

  const handleUpdateUnblockedParams = useCallback(
    (patch: {
      roofCode?: string;
      basementCode?: string;
      overrides?: Partial<CalculationOverrides>;
    }) => {
      setCipher((cur) => {
        const nextOv = applyOverridePatchToOverrides(cur.overrides, patch.overrides);
        const next: DecodedCipher = {
          ...cur,
          ...(patch.roofCode !== undefined ? { roofCode: patch.roofCode } : {}),
          ...(patch.basementCode !== undefined ? { basementCode: patch.basementCode } : {}),
          overrides: nextOv,
        };
        next.rawCipher = formatCipherString(next) || next.rawCipher;
        if (!isUnrestricted && licenseStatus.cipher && isCipherLocked) {
          lockCalculation('cipher', next, next.rawCipher);
        }
        return next;
      });
      setDraftCipher((prev) => {
        const nextOv = applyOverridePatchToOverrides(prev.overrides, patch.overrides);
        const next: DecodedCipher = {
          ...prev,
          ...(patch.roofCode !== undefined ? { roofCode: patch.roofCode } : {}),
          ...(patch.basementCode !== undefined ? { basementCode: patch.basementCode } : {}),
          overrides: nextOv,
        };
        next.rawCipher = formatCipherString(next) || next.rawCipher;
        return next;
      });
      if (patch.overrides?.collectorDeltaP !== undefined || patch.overrides?.collectorCapitalCost !== undefined) {
        setEconomicsDraftOverrides((prevEcon) => {
          const curEcon = { ...(prevEcon.economicsOverrides || {}) };
          if (patch.overrides?.collectorDeltaP !== undefined) delete curEcon.collectorDeltaP;
          if (patch.overrides?.collectorCapitalCost !== undefined) delete curEcon.collectorCapitalCost;
          return Object.keys(curEcon).length > 0 ? { economicsOverrides: curEcon } : {};
        });
      }
    },
    [isCipherLocked, isUnrestricted, licenseStatus.cipher]
  );

  const handleUpdateUnblockedEconomics = useCallback(
    (nextEcon: EcologyEconomicsOverrides) => {
      const eOvPatch: Partial<CalculationOverrides> =
        Object.keys(nextEcon).length > 0 ? { economicsOverrides: nextEcon } : {};
      setEconomicsDraftOverrides(eOvPatch);
      setCipher((cur) => {
        const next: DecodedCipher = {
          ...cur,
          overrides: mergeEconomicsOverrides(cur.overrides, eOvPatch),
        };
        if (!isUnrestricted && licenseStatus.basement && isBasementLocked) {
          lockCalculation('basement', eOvPatch, formatBasementPreview(eOvPatch));
        }
        if (!isUnrestricted && licenseStatus.cipher && isCipherLocked) {
          lockCalculation('cipher', next, next.rawCipher);
        }
        return next;
      });
      setDraftCipher((prev) => ({
        ...prev,
        overrides: mergeEconomicsOverrides(prev.overrides, eOvPatch),
      }));
    },
    [isBasementLocked, isCipherLocked, isUnrestricted, licenseStatus.basement, licenseStatus.cipher]
  );

  const handleLicenseActivated = (scope: LicenseScope, result: ActivationResult) => {
    const nextMaster = isMasterLicenseActive() || Boolean(result.isMaster);
    const nextStatus = getLicenseStatus();
    setIsMasterMode(nextMaster);
    setLicenseStatus(nextStatus);
    setCipherKeyHash(getActiveKeyHash('cipher'));
    setBasementKeyHash(getActiveKeyHash('basement'));

    if (nextMaster) {
      setIsCipherLocked(false);
      setIsBasementLocked(false);
      if (pendingProjectEconRef.current) {
        const pendingOv = pendingProjectEconRef.current;
        pendingProjectEconRef.current = null;
        setCipher((cur) => {
          const updated: DecodedCipher = {
            ...cur,
            overrides: mergeEconomicsOverrides(cur.overrides, pendingOv),
          };
          setDraftCipher(updated);
          return updated;
        });
        setEconomicsDraftOverrides(pendingOv);
      }
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.2 } });
      showToast(
        'Мастер-лицензия активирована! Полный доступ ко всем разделам, параметрам, Word и Excel без ограничений и паролей.'
      );
      return;
    }

    if (scope === 'cipher' && result.cipherSnapshot && result.cipherSnapshot.cityCode && result.cipherSnapshot.wallCode) {
      setCipher((cur) => {
        const preservedEcon = nextStatus.basement
          ? extractEconomicsOverrides(cur.overrides)
          : {};
        const restored: DecodedCipher = {
          ...result.cipherSnapshot!,
          overrides: mergeEconomicsOverrides(result.cipherSnapshot!.overrides, preservedEcon),
        };
        setDraftCipher(restored);
        return restored;
      });
      setIsCipherLocked(Boolean(result.locked));
    } else if (scope === 'cipher') {
      setIsCipherLocked(Boolean(result.locked));
    }

    let appliedPendingEcon = false;
    if (scope === 'basement' && result.basementOverrides) {
      const eOv = result.basementOverrides;
      setCipher((cur) => ({
        ...cur,
        overrides: mergeEconomicsOverrides(cur.overrides, eOv),
      }));
      setEconomicsDraftOverrides(eOv);
      pendingProjectEconRef.current = null;
      setIsBasementLocked(Boolean(result.locked));
    } else if (scope === 'basement') {
      const locked = Boolean(result.locked);
      setIsBasementLocked(locked);
      if (!locked && pendingProjectEconRef.current) {
        setEconomicsDraftOverrides(pendingProjectEconRef.current);
        pendingProjectEconRef.current = null;
        appliedPendingEcon = true;
      }
    }

    confetti({ particleCount: 60, spread: 70, origin: { y: 0.2 } });
    const wordNote = isWordExportLicensed(nextStatus)
      ? ' Доступ к отчёту Word (.docx) открыт!'
      : '';
    if (result.restored && result.locked) {
      showToast(
        (scope === 'cipher'
          ? 'Ключ активирован! Восстановлен ранее зафиксированный вариант.'
          : 'Ключ экономики активирован! Восстановлены ранее зафиксированные параметры разделов 6–7.') +
          wordNote
      );
    } else {
      showToast(
        (scope === 'cipher'
          ? 'Ключ варианта активирован! Настройте параметры котельной и нажмите «Рассчитать».'
          : appliedPendingEcon
          ? 'Ключ экономики активирован! Параметры из загруженного проекта подставлены — нажмите «Рассчитать».'
          : 'Ключ экономики (разделы 6–7) активирован! Задайте параметры и нажмите «Рассчитать».') +
          wordNote
      );
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  const handleExportExcel = () => {
    if (isExcelLicensed) {
      void handleConfirmedExportExcel();
      return;
    }
    if (!effectiveCipherLicensed) {
      requireCipherLicense(
        'Скачивание расчётной книги Excel доступно после активации ключа варианта.'
      );
      return;
    }
    setPasswordModalTarget('excel');
  };

  const handleConfirmedExportExcel = async () => {
    try {
      await exportCourseworkToExcel(calculation);
      showToast(
        'Автономная книга Excel (.xlsx, формулы по всем 7 разделам и справочники) сформирована!'
      );
    } catch (err) {
      console.error('Ошибка экспорта в Excel:', err);
      showToast('Не удалось сформировать файл Excel. Попробуйте снова.');
    }
  };

  const handleExportWord = () => {
    if (isWordLicensed) {
      void handleConfirmedExportWord();
      return;
    }
    setPasswordModalTarget('word');
  };

  const handleConfirmedExportWord = async () => {
    try {
      await exportCourseworkToWord(calculation);
      showToast('Пояснительная записка Microsoft Word (.docx) успешно сформирована!');
    } catch (err) {
      console.error('Ошибка экспорта в Word:', err);
      showToast('Не удалось сформировать файл Word (.docx). Попробуйте снова.');
    }
  };

  const handleExportPdf = async () => {
    if (!effectiveCipherLicensed) {
      requireCipherLicense(
        'Формирование академического PDF-отчёта доступно после активации ключа варианта.'
      );
      return;
    }
    setActiveTab('report');
    showToast('Формируем PDF-отчёт (ГОСТ 2.105-95)...');

    const waitForReportEl = (): Promise<HTMLElement | null> =>
      new Promise((resolve) => {
        const deadline = Date.now() + 3000;
        const tick = () => {
          const el = document.getElementById('academic-report-document');
          if (el) {
            requestAnimationFrame(() => resolve(el));
            return;
          }
          if (Date.now() >= deadline) {
            resolve(null);
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

    try {
      const el = await waitForReportEl();
      if (!el) {
        showToast('Не удалось найти документ отчёта на странице. Попробуйте снова.');
        return;
      }
      await exportReportToPdf('academic-report-document', calculation);
      showToast('Академический отчёт PDF успешно сформирован!');
    } catch (err) {
      console.error('Ошибка экспорта в PDF:', err);
      showToast('Не удалось сформировать PDF-отчёт. Проверьте вкладку «Отчёт (ГОСТ)» и попробуйте снова.');
    }
  };

  const handlePrint = () => {
    setActiveTab('report');
    setTimeout(() => {
      window.print();
    }, 200);
  };

  const projectSaveCipher = useMemo<DecodedCipher>(() => {
    const base = effectiveCipherLicensed && !effectiveCipherLocked ? draftCipher : cipher;
    const econOv =
      effectiveBasementLicensed && !effectiveBasementLocked
        ? economicsDraftOverrides
        : extractEconomicsOverrides(cipher.overrides);
    return {
      ...base,
      overrides: mergeEconomicsOverrides(base.overrides, econOv),
    };
  }, [
    cipher,
    draftCipher,
    economicsDraftOverrides,
    effectiveCipherLicensed,
    effectiveCipherLocked,
    effectiveBasementLicensed,
    effectiveBasementLocked,
  ]);

  const handleLoadProject = (loaded: DecodedCipher) => {
    const cloned = cloneDecodedCipher(loaded);
    const loadedEcon = extractEconomicsOverrides(cloned.overrides);
    const hasLoadedEcon = Object.keys(loadedEcon).length > 0;

    if (isAdminEditMode) {
      setCipher(cloned);
      setDraftCipher(cloned);
      setEconomicsDraftOverrides(loadedEcon);
      pendingProjectEconRef.current = null;
      setActiveTab('task');
      showToast(`Вариант ${cloned.cityCode} загружен в режим редактирования админа.`);
      return;
    }

    if (isMasterMode) {
      setCipher(cloned);
      setDraftCipher(cloned);
      setEconomicsDraftOverrides(loadedEcon);
      pendingProjectEconRef.current = null;
      setActiveTab('task');
      showToast(`Вариант ${cloned.cityCode} загружен (мастер-доступ, без фиксации).`);
      return;
    }

    if (!effectiveCipherLicensed) {
      if (effectiveBasementLicensed && !effectiveBasementLocked) {
        if (hasLoadedEcon) {
          setEconomicsDraftOverrides(loadedEcon);
          pendingProjectEconRef.current = null;
          setActiveTab('economics');
          showToast(
            `Параметры экономики (${cloned.cityCode}) загружены в черновик — нажмите «Рассчитать» на вкладке экономики.`
          );
        } else {
          showToast('В проекте нет экономических параметров. Для загрузки варианта активируйте ключ варианта.');
        }
        return;
      }
      requireCipherLicense('Загрузка сохранённого варианта доступна после активации ключа.');
      return;
    }

    if (effectiveCipherLocked) {
      if (effectiveBasementLicensed && !effectiveBasementLocked && hasLoadedEcon) {
        setEconomicsDraftOverrides(loadedEcon);
        pendingProjectEconRef.current = null;
        setActiveTab('economics');
        showToast(`Вариант зафиксирован, а параметры экономики (${cloned.cityCode}) загружены в черновик.`);
        return;
      }
      showToast('Вариант уже зафиксирован за вашим ключом. Для изменения обратитесь к администратору.');
      return;
    }

    setDraftCipher(cloned);
    if (effectiveBasementLicensed && !effectiveBasementLocked) {
      setEconomicsDraftOverrides(loadedEcon);
      pendingProjectEconRef.current = null;
      setActiveTab('task');
      showToast(`Вариант ${cloned.cityCode} загружен в черновик — нажмите «Рассчитать».`);
      return;
    }

    pendingProjectEconRef.current = hasLoadedEcon ? loadedEcon : null;
    setActiveTab('task');
    showToast(`Вариант ${cloned.cityCode} загружен в черновик — нажмите «Рассчитать».`);
  };

  const handleQuickSave = async () => {
    if (!effectiveCipherLicensed && !effectiveBasementLicensed) {
      requireCipherLicense('Сохранение вариантов в базу проектов доступно после активации ключа.');
      return;
    }
    const snapshotToSave = cloneDecodedCipher(projectSaveCipher);
    await saveProject({
      name: `Котельная ${snapshotToSave.cityCode} (${snapshotToSave.studentName || 'Студент'})`,
      cipher: snapshotToSave,
      notes: `Автоматическое сохранение ${new Date().toLocaleTimeString()}`,
    });
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.1 } });
    showToast('Текущий вариант сохранён в локальную базу данных!');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-600 selection:text-white">
      <Header
        calc={calculation}
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'admin' && typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#admin') {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
        onOpenProjects={() => setIsProjectsModalOpen(true)}
        onSaveCurrentProject={handleQuickSave}
        onOpenMaterialsCatalog={() => setIsMaterialsCatalogOpen(true)}
        onOpenOverridesEditor={() => setIsOverridesEditorOpen(true)}
        hasOverrides={hasOverrides}
        onExportExcel={handleExportExcel}
        onExportWord={handleExportWord}
        onExportPdf={handleExportPdf}
        onPrint={handlePrint}
        onOpenInstructions={() => setIsInstructionModalOpen(true)}
        isCipherLicensed={effectiveCipherLicensed}
        isBasementLicensed={effectiveBasementLicensed}
        isMasterMode={isMasterMode}
        isExcelUnlocked={isExcelLicensed}
        onOpenLicenseModal={openLicenseModal}
        onOpenChangeRequest={(scope) => {
          setChangeRequestScope(scope ?? (activeTab === 'economics' ? 'basement' : 'cipher'));
          setIsChangeRequestModalOpen(true);
        }}
        onRequireCipherLicense={requireCipherLicense}
        onSecretAdminTrigger={openHiddenAdminTab}
      />

      {adminEditSession && (
        <div
          data-testid="admin-workspace-edit-banner"
          className="sticky top-0 z-40 bg-indigo-950/95 backdrop-blur border-b-2 border-indigo-500/70 shadow-lg print:hidden"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/25 border border-indigo-400/50 flex items-center justify-center text-indigo-200 shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-white">
                    Редактирование расчёта: {adminEditSession.req.ownerName}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/25 border border-indigo-400/40 text-indigo-200">
                    {adminEditSession.req.mode === 'cloud' ? 'Firebase (облако)' : 'Локально'}
                  </span>
                  <span className="text-[10px] font-mono text-sky-200 truncate">
                    {formatCipherString(cipher) || cipher.rawCipher}
                  </span>
                </div>
                <div className="text-[11px] text-indigo-200/85 flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                  <span>Все блокировки сняты.</span>
                  {adminEditSession.req.cipherRecord && (
                    <label className="inline-flex items-center gap-1 cursor-pointer text-indigo-100">
                      <input
                        type="checkbox"
                        checked={adminEditSession.keepCipherLocked}
                        onChange={(e) =>
                          setAdminEditSession((prev) =>
                            prev ? { ...prev, keepCipherLocked: e.target.checked } : null
                          )
                        }
                        className="accent-indigo-400 cursor-pointer"
                      />
                      <span>Фиксировать вариант</span>
                    </label>
                  )}
                  {adminEditSession.req.basementRecord && (
                    <label className="inline-flex items-center gap-1 cursor-pointer text-indigo-100">
                      <input
                        type="checkbox"
                        checked={adminEditSession.keepBasementLocked}
                        onChange={(e) =>
                          setAdminEditSession((prev) =>
                            prev ? { ...prev, keepBasementLocked: e.target.checked } : null
                          )
                        }
                        className="accent-indigo-400 cursor-pointer"
                      />
                      <span>Фиксировать экономику</span>
                    </label>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeTab === 'admin' && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(adminEditSession.req.cipherRecord ? 'task' : 'economics')
                  }
                  className="px-3 py-1.5 rounded-lg bg-sky-600/30 hover:bg-sky-600/50 text-sky-100 border border-sky-400/50 font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>К вкладкам расчёта</span>
                </button>
              )}
              <button
                type="button"
                disabled={adminEditSession.saving}
                onClick={handleCancelAdminWorkspaceEdit}
                className="px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700 font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Отменить</span>
              </button>
              <button
                type="button"
                disabled={adminEditSession.saving}
                onClick={() => void handleSaveAdminWorkspaceEdit()}
                data-testid="admin-workspace-save-btn"
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {adminEditSession.saving ? 'Сохранение...' : 'Сохранить пользователю'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-xl border border-emerald-500 font-medium text-xs flex items-center space-x-2 max-w-md">
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab !== 'admin' && (
          <NormativeWarningBanner
            variant="global"
            warnings={calculation.normativeWarnings}
            onNavigateTab={setActiveTab}
            onOpenOverridesEditor={() => setIsOverridesEditorOpen(true)}
          />
        )}

        {activeTab === 'admin' && (
          <AdminLicensesTab
            onBack={exitHiddenAdminTab}
            onNotify={showToast}
            onLocalActiveLicenseUpdated={handleLocalActiveLicenseUpdated}
            onLoadIntoWorkspace={handleStartAdminWorkspaceEdit}
            activeWorkspaceEditPairId={adminEditSession?.req.pairId ?? null}
          />
        )}

        {activeTab === 'task' && (
          <TaskCipherInput
            cipher={cipher}
            draftCipher={draftCipher}
            calc={calculation}
            onChangeCipher={handleCipherChange}
            onChangeDraftCipher={(nextDraft) => {
              setDraftCipher(nextDraft);
              if (isUnrestricted) {
                setCipher(nextDraft);
                setEconomicsDraftOverrides(extractEconomicsOverrides(nextDraft.overrides));
              }
            }}
            onUpdateUnblockedParams={handleUpdateUnblockedParams}
            onCommitCipher={handleCommitCipher}
            onResetDraftCipher={handleResetDraftCipher}
            onUpdateStudentInfo={handleUpdateStudentInfo}
            isCipherLocked={effectiveCipherLocked}
            onOpenOverridesEditor={() => setIsOverridesEditorOpen(true)}
            onExportExcel={handleExportExcel}
            onExportWord={handleExportWord}
            isCipherLicensed={effectiveCipherLicensed}
            isBasementLicensed={effectiveBasementLicensed}
            onRequireCipherLicense={requireCipherLicense}
            onOpenLicenseModal={() => openLicenseModal('cipher')}
        onOpenChangeRequest={(scope) => {
          setChangeRequestScope(scope ?? (activeTab === 'economics' ? 'basement' : 'cipher'));
          setIsChangeRequestModalOpen(true);
        }}
          />
        )}

        {activeTab === 'emissions' && (
          <EmissionsCalculator
            calc={calculation}
            cipher={cipher}
            onChangeCipher={handleCipherChange}
            onUpdateUnblockedKNo2={(val) =>
              handleUpdateUnblockedParams({ overrides: { kNo2Override: val } })
            }
            onOpenOverridesEditor={() => setIsOverridesEditorOpen(true)}
            isCipherLocked={effectiveCipherLocked}
          />
        )}

        {activeTab === 'analysis' && (
          <AnalysisNdvCalculator
            calc={calculation}
            onOpenOverridesEditor={() => setIsOverridesEditorOpen(true)}
          />
        )}

        {activeTab === 'dispersion' && (
          <DispersionSzzCalculator
            calc={calculation}
            cipher={cipher}
            onChangeCipher={handleDispersionPointChange}
            onOpenOverridesEditor={() => setIsOverridesEditorOpen(true)}
            isCipherLicensed={effectiveCipherLicensed}
            isCipherLocked={effectiveCipherLocked}
          />
        )}

        {activeTab === 'economics' && (
          <EconomicsCalculator
            calc={calculation}
            cipher={cipher}
            draftOverrides={economicsDraftOverrides}
            onChangeCipher={handleEconomicsCipherChange}
            onChangeDraftOverrides={(nextOv) => {
              setEconomicsDraftOverrides(nextOv);
              if (isUnrestricted) {
                setCipher((cur) => {
                  const updated: DecodedCipher = {
                    ...cur,
                    overrides: mergeEconomicsOverrides(cur.overrides, nextOv),
                  };
                  setDraftCipher(updated);
                  return updated;
                });
              }
            }}
            onCommitEconomics={handleCommitEconomics}
            onResetDraftEconomics={handleResetEconomicsDraft}
            onUpdateUnblockedEconomics={handleUpdateUnblockedEconomics}
            isEconomicsLicensed={effectiveBasementLicensed}
            isEconomicsLocked={effectiveBasementLocked}
            onRequireEconomicsLicense={requireBasementLicense}
            onOpenLicenseModal={() => openLicenseModal('basement')}
            onOpenChangeRequest={(scope) => {
              setChangeRequestScope(scope ?? 'basement');
              setIsChangeRequestModalOpen(true);
            }}
          />
        )}

        {activeTab === 'diagrams' && (
          <EcologyDiagramsTab
            calc={calculation}
            onExportExcel={handleExportExcel}
          />
        )}

        {activeTab === 'report' && (
          <ReportPreview
            calc={calculation}
            onPrint={handlePrint}
            onExportPdf={handleExportPdf}
            onExportWord={handleExportWord}
            onExportExcel={handleExportExcel}
            isWordLicensed={isWordLicensed}
          />
        )}
      </main>

      <footer className="border-t border-slate-900 bg-slate-950/80 text-center py-4 text-xs text-slate-500 print:hidden">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <span>
            «Инженерная экология» — эколого-экономическое обоснование котельной по ОНД-86 и Б. М. Хрусталёву
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2 text-slate-400">
            <span>{creatorInfo.university} (БНТУ)</span>
            <span className="text-slate-700 hidden sm:inline">•</span>
            <a
              href={getSafeTelegramUrl(creatorInfo.telegram)}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="bottom-author-link"
              className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 hover:underline transition font-medium"
            >
              <span>{creatorInfo.shortName}</span>
              <span className="font-mono text-slate-400">(tg: {creatorInfo.telegram})</span>
            </a>
          </div>
        </div>
      </footer>

      <ProjectsModal
        isOpen={isProjectsModalOpen}
        onClose={() => setIsProjectsModalOpen(false)}
        currentCipher={projectSaveCipher}
        isCipherLicensed={effectiveCipherLicensed}
        isBasementLicensed={effectiveBasementLicensed}
        onRequireCipherLicense={requireCipherLicense}
        onLoadProject={handleLoadProject}
      />

      {/* CENTRAL_CF_ADMIN_PROMPT_MODAL_V1 */}
      {showCfAdminPrompt && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Авторизация ЕЦУЛ"
        >
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl text-xs text-slate-100">
            <h3 className="text-sm font-bold text-white">Подтверждение прав администратора ЕЦУЛ</h3>
            <p className="text-slate-300 leading-relaxed">
              Введите пароль администратора Cloudflare Worker ЕЦУЛ, чтобы сохранить расчёт пользователя напрямую в облако без Google-авторизации.
            </p>
            <input
              type="password"
              autoFocus
              value={cfAdminPromptPw}
              onChange={(e) => setCfAdminPromptPw(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && cfAdminPromptPw.trim() && !cfAdminPromptBusy) {
                  e.preventDefault();
                  setCfAdminPromptBusy(true);
                  setCfAdminPromptErr(null);
                  void loginCentralCloudflareAdmin(cfAdminPromptPw)
                    .then((res) => {
                      if (res.success) {
                        const retry = cfPendingRetryAction;
                        setCfPendingRetryAction(null);
                        setShowCfAdminPrompt(false);
                        setCfAdminPromptPw('');
                        retry?.();
                      } else {
                        setCfAdminPromptErr(res.message || 'Неверный пароль администратора ЕЦУЛ.');
                      }
                    })
                    .finally(() => setCfAdminPromptBusy(false));
                }
              }}
              placeholder="Пароль Worker ЕЦУЛ..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            {cfAdminPromptErr && (
              <div className="text-rose-300 text-[11px]">{cfAdminPromptErr}</div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={cfAdminPromptBusy}
                onClick={() => {
                  setShowCfAdminPrompt(false);
                  setCfPendingRetryAction(null);
                  setCfAdminPromptErr(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={cfAdminPromptBusy || !cfAdminPromptPw.trim()}
                onClick={() => {
                  setCfAdminPromptBusy(true);
                  setCfAdminPromptErr(null);
                  void loginCentralCloudflareAdmin(cfAdminPromptPw)
                    .then((res) => {
                      if (res.success) {
                        const retry = cfPendingRetryAction;
                        setCfPendingRetryAction(null);
                        setShowCfAdminPrompt(false);
                        setCfAdminPromptPw('');
                        retry?.();
                      } else {
                        setCfAdminPromptErr(res.message || 'Неверный пароль администратора ЕЦУЛ.');
                      }
                    })
                    .finally(() => setCfAdminPromptBusy(false));
                }}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {cfAdminPromptBusy ? 'Проверка...' : 'Войти и сохранить'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* END_CENTRAL_CF_ADMIN_PROMPT_MODAL_V1 */}

      <LicenseModal
        isOpen={isLicenseModalOpen}
        initialScope={licenseModalScope}
        onClose={() => setIsLicenseModalOpen(false)}
        onSuccess={handleLicenseActivated}
        onOpenChangeRequest={(scope) => {
          setChangeRequestScope(scope);
          setIsChangeRequestModalOpen(true);
        }}
      />

      <ChangeRequestModal
        isOpen={isChangeRequestModalOpen}
        initialScope={changeRequestScope}
        currentCipher={cipher}
        creatorInfo={creatorInfo}
        onClose={() => setIsChangeRequestModalOpen(false)}
        onSubmitted={(msg) => showToast(msg)}
      />

      <ExcelPasswordModal
        isOpen={passwordModalTarget !== null}
        target={passwordModalTarget ?? 'excel'}
        onClose={() => setPasswordModalTarget(null)}
        onAuthorizedExport={
          passwordModalTarget === 'word' ? handleConfirmedExportWord : handleConfirmedExportExcel
        }
        onOpenLicenseModal={() =>
          openLicenseModal(effectiveCipherLicensed ? 'basement' : 'cipher')
        }
      />

      <MaterialsCatalogModal
        isOpen={isMaterialsCatalogOpen}
        onClose={() => setIsMaterialsCatalogOpen(false)}
        activeCityCode={calculation.city.id}
        activeFuelId={calculation.fuel.id}
        activeFurnaceId={calculation.furnace.id}
        activeCollectorId={calculation.collector.id}
      />

      <CalculationOverridesEditor
        isOpen={isOverridesEditorOpen}
        onClose={() => setIsOverridesEditorOpen(false)}
        cipher={cipher}
        calc={calculation}
        isAdminMode={isUnrestricted}
        isCipherLocked={effectiveCipherLocked}
        isBasementLocked={effectiveBasementLocked}
        onUpdateCipher={(updated) => {
          if (isUnrestricted) {
            const adminUpdated: DecodedCipher = {
              ...updated,
              rawCipher: formatCipherString(updated) || updated.rawCipher,
            };
            setCipher(adminUpdated);
            setDraftCipher(adminUpdated);
            setEconomicsDraftOverrides(extractEconomicsOverrides(adminUpdated.overrides));
            showToast(
              isAdminEditMode
                ? 'Параметры обновлены в режиме администратора (не забудьте сохранить пользователю).'
                : 'Параметры обновлены (мастер-лицензия — без ограничений).'
            );
            return;
          }

          const UNBLOCKED_KEYS: ReadonlyArray<keyof CalculationOverrides> = [
            'furnaceF',
            'furnaceAlpha',
            'furnaceQ3',
            'furnaceQ4',
            'furnaceR',
            'furnaceEtaSO2',
            'furnaceBeta',
            'kNo2Override',
            'collectorEtaAsh',
            'collectorEtaSO2',
            'collectorDeltaP',
            'collectorCapitalCost',
          ];

          const mergeUnblockedNonEcon = (
            lockedBase: CalculationOverrides | undefined,
            source: CalculationOverrides | undefined
          ): CalculationOverrides | undefined => {
            const next: Record<string, unknown> = { ...(lockedBase || {}) };
            for (const key of UNBLOCKED_KEYS) {
              const val = source?.[key];
              if (val === undefined) {
                delete next[key];
              } else {
                next[key] = val;
              }
            }
            return Object.keys(next).length > 0 ? (next as CalculationOverrides) : undefined;
          };

          const baseOverrides = isCipherLocked
            ? mergeUnblockedNonEcon(cipher.overrides, updated.overrides)
            : updated.overrides;

          const econOverrides = extractEconomicsOverrides(updated.overrides);
          const nextOv = mergeEconomicsOverrides(baseOverrides, econOverrides);

          const safeBase: DecodedCipher = isCipherLocked
            ? {
                ...cipher,
                overrides: nextOv,
              }
            : {
                ...updated,
                buildingType: cipher.buildingType,
                overrides: nextOv,
              };
          const safeCipher: DecodedCipher = {
            ...safeBase,
            rawCipher: formatCipherString(safeBase) || safeBase.rawCipher,
          };

          setCipher(safeCipher);
          setDraftCipher((prev) => {
            const nextDraftOv = isCipherLocked
              ? mergeEconomicsOverrides(
                  mergeUnblockedNonEcon(prev.overrides, updated.overrides),
                  econOverrides
                )
              : mergeEconomicsOverrides(updated.overrides, econOverrides);
            const nextDraft: DecodedCipher = {
              ...(isCipherLocked ? prev : safeCipher),
              overrides: nextDraftOv,
            };
            nextDraft.rawCipher = formatCipherString(nextDraft) || nextDraft.rawCipher;
            return nextDraft;
          });
          setEconomicsDraftOverrides(econOverrides);

          if (licenseStatus.cipher && isCipherLocked) {
            lockCalculation('cipher', safeCipher, safeCipher.rawCipher);
          }
          if (licenseStatus.basement && isBasementLocked) {
            lockCalculation('basement', econOverrides, formatBasementPreview(econOverrides));
          }
          showToast('Расчётные параметры обновлены!');
        }}
      />

      <InstructionModal
        isOpen={isInstructionModalOpen}
        onClose={() => setIsInstructionModalOpen(false)}
        creatorInfo={creatorInfo}
      />
    </div>
  );
}
