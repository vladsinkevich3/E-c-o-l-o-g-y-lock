/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Тесты системы клиентского лицензирования
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashLicenseKey,
  hashTeplofizikaLicenseKey,
  inferLicenseAppDomain,
  getMasterPairId,
  VALID_HASHES,
  activateLicense,
  clearLicense,
  clearAllLicenses,
  getLicenseStatus,
  getAllLocalManagedLicenses,
  isMasterLicenseActive,
  setLocalMasterPair,
  setLocalPairArchived,
  lockCalculation,
  isCalculationLocked,
  getLockedSnapshot,
  createLocalLicensePair,
  upsertLocalAdminLicense,
  verifyAdminPanelPassword,
  isWordExportLicensed,
} from './license';
import JSZip from 'jszip';
import { PDF_REFERENCE_CIPHER } from './decodeCipher';
import { calculateCoursework } from './calculations';
import {
  DEFAULT_CREATOR_CONTACT,
  normalizeTelegramHandle,
  getSafeTelegramUrl,
  buildShortName,
  validateCreatorContactInput,
  saveLocalCreatorContact,
  getLocalCreatorContact,
  saveCreatorContactPreset,
  getCreatorContactPresets,
  deleteCreatorContactPreset,
} from './creatorSettings';
import {
  generateBoilerProcessSvg,
  generateWindRoseSzzSvg,
} from '../components/EcologyDiagrams';
import { buildCourseworkDocxBuffer } from '../export/wordExport';
import { verifyExcelPassword, verifyWordPassword } from './excelPassword';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mock: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mock,
    configurable: true,
    writable: true,
  });
  return store;
}

test('Модуль лицензирования: проверка SHA-256 хешей для ключей cipher (ECOL)', async () => {
  const cipherKeys = [
    'ECOL-DEMO-2026-E1',
    'BNTU-ECOL-PASS-7E',
    'ECOL-MASTER-BY-99',
    'STUDENT-PRO-ECOL',
    'TEST-ECOL',
  ];

  for (const key of cipherKeys) {
    const computed = await hashLicenseKey(key);
    assert.ok(
      VALID_HASHES.cipher.has(computed),
      `Хеш для ключа cipher "${key}" (${computed}) должен быть в VALID_HASHES.cipher`
    );
    assert.ok(
      !VALID_HASHES.basement.has(computed),
      `Хеш для ключа cipher "${key}" НЕ должен быть в VALID_HASHES.basement`
    );
  }
});

test('Модуль лицензирования: проверка SHA-256 хешей для ключей basement (ECOB)', async () => {
  const basementKeys = [
    'ECOB-DEMO-2026-K1',
    'BNTU-ECOB-PASS-8K',
    'ECOB-ECON-KEY-3',
    'STUDENT-PRO-ECOB',
    'TEST-ECOB',
  ];

  for (const key of basementKeys) {
    const computed = await hashLicenseKey(key);
    assert.ok(
      VALID_HASHES.basement.has(computed),
      `Хеш для ключа basement "${key}" (${computed}) должен быть в VALID_HASHES.basement`
    );
    assert.ok(
      !VALID_HASHES.cipher.has(computed),
      `Хеш для ключа basement "${key}" НЕ должен быть в VALID_HASHES.cipher`
    );
  }
});

test('Изоляция: ключи от приложения «Теплофизика» не принимаются в «Инженерной экологии»', async () => {
  installMemoryLocalStorage();
  const teplofizikaKeys = [
    'CIPHER-DEMO-2026-X1',
    'BASEMENT-DEMO-2026-B1',
    'BNTU-CIPHER-PASS-7K',
    'BNTU-BASEMENT-PASS-8Z',
    'CALC-MASTER-BY-99',
    'CELLAR-THERMAL-KEY-3',
    'STUDENT-PRO-CIPHER',
    'BASEMENT-PRO-EXP-77',
    'TEST-CIPHER',
    'TEST-BASEMENT',
  ];

  for (const oldKey of teplofizikaKeys) {
    const h = await hashLicenseKey(oldKey);
    assert.ok(!VALID_HASHES.cipher.has(h), `Старый ключ ${oldKey} не должен подходить к cipher`);
    assert.ok(!VALID_HASHES.basement.has(h), `Старый ключ ${oldKey} не должен подходить к basement`);
    const resCipher = await activateLicense('cipher', oldKey);
    const resBasement = await activateLicense('basement', oldKey);
    assert.equal(resCipher.success, false);
    assert.equal(resBasement.success, false);
  }
});

test('Модуль лицензирования: нормализация ключей (регистр и пробелы)', async () => {
  const variations = [
    '  ecol-demo-2026-e1  ',
    'ECOL-DEMO-2026-E1',
    'Ecol-Demo-2026-E1',
  ];

  const expected = await hashLicenseKey('ECOL-DEMO-2026-E1');
  for (const v of variations) {
    const h = await hashLicenseKey(v);
    assert.equal(h, expected, `Хеш вариации "${v}" должен совпадать с эталонным`);
    assert.ok(VALID_HASHES.cipher.has(h));
  }
});

test('Модуль лицензирования: отклонение неверных и пустых ключей', async () => {
  const invalidKeys = [
    'INVALID-KEY-12345',
    'RANDOM_STRING',
    '',
    '   ',
    'ECOL-WRONG-TOKEN',
  ];

  for (const key of invalidKeys) {
    const h = await hashLicenseKey(key);
    assert.ok(!VALID_HASHES.cipher.has(h));
    assert.ok(!VALID_HASHES.basement.has(h));
  }
});

test('Повторная активация ключа восстанавливает ранее зафиксированный шифр и экономику', async () => {
  installMemoryLocalStorage();

  // 1. Первая активация cipher + фиксация пользовательского шифра
  const first = await activateLicense('cipher', 'TEST-ECOL');
  assert.equal(first.success, true);
  assert.equal(first.locked, false);

  const customCipher = {
    ...PDF_REFERENCE_CIPHER,
    cityCode: 'МНСК',
    floorsCount: 30,
    rawCipher: 'Котельная – МНСК – ДМ – ТПР – ЦН15 – B1540 – T1600-H30',
  };
  lockCalculation('cipher', customCipher, customCipher.rawCipher);
  assert.equal(isCalculationLocked('cipher'), true);

  // 2. Пользователь выходит из ключа
  clearLicense('cipher');
  assert.equal(isCalculationLocked('cipher'), false);

  // 3. Повторно вводит тот же ключ — должен восстановиться прежний шифр!
  const second = await activateLicense('cipher', 'test-ecol');
  assert.equal(second.success, true);
  assert.equal(second.restored, true);
  assert.equal(second.locked, true);
  assert.equal(second.cipherSnapshot?.cityCode, 'МНСК');
  assert.equal(second.cipherSnapshot?.floorsCount, 30);
  assert.equal(isCalculationLocked('cipher'), true);
  assert.equal(getLockedSnapshot<typeof customCipher>('cipher')?.cityCode, 'МНСК');

  // 4. Аналогично для ключа разделов 6–7 (область basement)
  const bFirst = await activateLicense('basement', 'TEST-ECOB');
  assert.equal(bFirst.success, true);
  const customBasement = { economicsOverrides: { gamma: 2.8, delta: 1.2 } };
  lockCalculation('basement', customBasement, 'δ=1.2');
  clearLicense('basement');
  const bSecond = await activateLicense('basement', 'TEST-ECOB');
  assert.equal(bSecond.success, true);
  assert.equal(bSecond.restored, true);
  assert.equal(bSecond.locked, true);
  assert.equal(bSecond.basementOverrides?.economicsOverrides?.delta, 1.2);
});

test('Админ-пара ключей: формат, перекрёстная защита и отключение лицензии', async () => {
  installMemoryLocalStorage();

  const pair = await createLocalLicensePair('Иванов И. И.', 'гр. 11004224');
  assert.equal(pair.cipher.pairId, pair.basement.pairId);
  assert.equal(pair.cipher.scope, 'cipher');
  assert.equal(pair.basement.scope, 'basement');
  assert.match(pair.cipher.keyCode, /^ECOL-[A-Z0-9-]+$/);
  assert.match(pair.basement.keyCode, /^ECOB-[A-Z0-9-]+$/);
  assert.notEqual(pair.cipher.keyCode, pair.basement.keyCode);

  // Ключ подвала не подходит к cipher
  const wrongScope = await activateLicense('cipher', pair.basement.keyCode);
  assert.equal(wrongScope.success, false);

  // Отключаем лицензию cipher
  upsertLocalAdminLicense({ ...pair.cipher, active: false });
  const disabledRes = await activateLicense('cipher', pair.cipher.keyCode);
  assert.equal(disabledRes.success, false);
  assert.equal(disabledRes.disabled, true);
});

test('Пароль скрытой админ-вкладки и доступ к Word по обоим ключам', () => {
  assert.equal(verifyAdminPanelPassword('Vl192837465'), true);
  assert.equal(verifyAdminPanelPassword('vl192837465'), false);
  assert.equal(verifyAdminPanelPassword('Vl123654'), false);
  assert.equal(verifyAdminPanelPassword('V123654'), false);
  assert.equal(verifyAdminPanelPassword(''), false);

  assert.equal(isWordExportLicensed({ cipher: false, basement: false }), false);
  assert.equal(isWordExportLicensed({ cipher: true, basement: false }), false);
  assert.equal(isWordExportLicensed({ cipher: false, basement: true }), false);
  assert.equal(isWordExportLicensed({ cipher: true, basement: true }), true);
});

test('Настройки контактов автора: валидация Telegram, безопасные URL и профили', () => {
  const store = installMemoryLocalStorage();
  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: globalThis.localStorage,
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });

  assert.equal(normalizeTelegramHandle('@w_e_r_t_y_1'), '@w_e_r_t_y_1');
  assert.equal(normalizeTelegramHandle('new_admin_2026'), '@new_admin_2026');
  assert.equal(normalizeTelegramHandle('https://t.me/alt_account?start=1'), '@alt_account');
  assert.equal(normalizeTelegramHandle('t.me/test_user'), '@test_user');
  assert.equal(normalizeTelegramHandle('javascript:alert(1)'), null);
  assert.equal(normalizeTelegramHandle('ab'), null);
  assert.equal(normalizeTelegramHandle('bad handle!'), null);

  assert.equal(getSafeTelegramUrl('@alt_account'), 'https://t.me/alt_account');
  assert.equal(
    getSafeTelegramUrl('javascript:alert(1)'),
    `https://t.me/${DEFAULT_CREATOR_CONTACT.telegram.slice(1)}`
  );

  assert.equal(buildShortName('Иванов Пётр Сергеевич'), 'Иванов П. С.');
  assert.equal(buildShortName('Сидоров Алексей'), 'Сидоров А.');

  assert.equal(
    validateCreatorContactInput({
      fullName: 'Петров Иван Олегович',
      shortName: 'Петров И. О.',
      groupName: '11004225',
      telegram: '@petrov_dev',
      university: 'БНТУ',
    }),
    null
  );
  assert.ok(validateCreatorContactInput({ ...DEFAULT_CREATOR_CONTACT, telegram: 'javascript:x' }));

  saveLocalCreatorContact({
    fullName: 'Петров Иван Олегович',
    telegram: 'https://t.me/petrov_dev',
    groupName: '11004225',
  });
  const loaded = getLocalCreatorContact();
  assert.equal(loaded.fullName, 'Петров Иван Олегович');
  assert.equal(loaded.shortName, 'Петров И. О.');
  assert.equal(loaded.telegram, '@petrov_dev');

  const presets = saveCreatorContactPreset(loaded, 'Запасной аккаунт');
  assert.equal(presets.length, 1);
  assert.equal(getCreatorContactPresets()[0].label, 'Запасной аккаунт');
  const afterDel = deleteCreatorContactPreset(presets[0].id);
  assert.equal(afterDel.length, 0);
  assert.ok(store.size >= 1);
});

test('Схемы инженерной экологии, формат Word и пароли доступа', async () => {
  assert.equal(await verifyWordPassword('1111304'), true);
  assert.equal(await verifyWordPassword('0000000'), false);
  assert.equal(await verifyExcelPassword('V123654'), true);
  assert.equal(await verifyExcelPassword('wrong'), false);

  const calc = calculateCoursework(PDF_REFERENCE_CIPHER);
  const windSvg = generateWindRoseSzzSvg(calc, 'light');
  assert.ok(windSvg.startsWith('<svg'), 'Схема розы ветров и СЗЗ должна быть валидным SVG');
  assert.ok(windSvg.includes('СЗЗ'), 'На схеме должна присутствовать подпись СЗЗ');

  const boilerSvg = generateBoilerProcessSvg(calc, 'light');
  assert.ok(boilerSvg.startsWith('<svg'), 'Технологическая схема котельной должна быть валидным SVG');
  assert.ok(boilerSvg.includes('ηз'), 'На схеме должен быть указан КПД золоуловителя ηз');

  const docxBuf = await buildCourseworkDocxBuffer(calc);
  const zip = await JSZip.loadAsync(docxBuf);
  const docXml = await zip.file('word/document.xml')!.async('string');
  assert.ok(
    docXml.includes('Инженерная экология'),
    'Word-отчёт должен содержать название дисциплины «Инженерная экология»'
  );
  assert.ok(
    docXml.includes('Таблица 3.1') && docXml.includes('Таблица 5.1') && docXml.includes('Таблица 7.1'),
    'Word-отчёт должен содержать таблицы 3.1, 5.1 и 7.1'
  );
  assert.ok(
    docXml.includes('<m:oMath>'),
    'Word-отчёт должен содержать нативные формулы OMML (<m:oMath>)'
  );
});

test('Мастер-лицензия: полный доступ по одному ключу, без фиксации, переключение и отключение', async () => {
  installMemoryLocalStorage();

  const pairA = await createLocalLicensePair('Мастер А', 'админ');
  const pairB = await createLocalLicensePair('Обычный Б', 'студент');

  // Назначаем pairA мастер-лицензией
  setLocalMasterPair(pairA.cipher.pairId);
  const allAfterA = getAllLocalManagedLicenses();
  assert.equal(allAfterA.find((r) => r.keyHash === pairA.cipher.keyHash)?.isMaster, true);
  assert.equal(allAfterA.find((r) => r.keyHash === pairA.basement.keyHash)?.isMaster, true);
  assert.equal(allAfterA.find((r) => r.keyHash === pairB.cipher.keyHash)?.isMaster, false);

  // Активация мастер-ключа шифра даже на вкладке basement открывает ОБА раздела и Word
  const act = await activateLicense('basement', pairA.cipher.keyCode);
  assert.equal(act.success, true);
  assert.equal(act.isMaster, true);
  assert.equal(act.locked, false);
  assert.equal(isMasterLicenseActive(), true);
  assert.deepEqual(getLicenseStatus(), { cipher: true, basement: true });
  assert.equal(isWordExportLicensed(), true);

  // Фиксация расчёта для мастер-лицензии не должна срабатывать
  lockCalculation('cipher', PDF_REFERENCE_CIPHER, PDF_REFERENCE_CIPHER.rawCipher);
  assert.equal(isCalculationLocked('cipher'), false);

  // Переключение мастера на встроенную пару снимает статус с pairA (включая активную сессию)
  setLocalMasterPair('builtin-demo-1');
  assert.equal(isMasterLicenseActive(), false);
  const allAfterSwitch = getAllLocalManagedLicenses();
  assert.equal(allAfterSwitch.find((r) => r.keyHash === pairA.cipher.keyHash)?.isMaster, false);
  assert.equal(
    allAfterSwitch.filter((r) => r.pairId === 'builtin-demo-1').every((r) => r.isMaster === true),
    true
  );

  // Возвращаем мастер на pairA и отключаем ключ — отключённый мастер-ключ не работает
  clearAllLicenses();
  setLocalMasterPair(pairA.cipher.pairId);
  const currentMasterCipher = getAllLocalManagedLicenses().find(
    (r) => r.keyHash === pairA.cipher.keyHash
  )!;
  upsertLocalAdminLicense({ ...currentMasterCipher, active: false });
  const disabledAct = await activateLicense('cipher', pairA.cipher.keyCode);
  assert.equal(disabledAct.success, false);
  assert.equal(disabledAct.disabled, true);
  assert.equal(isMasterLicenseActive(), false);
});

test('Архив лицензий: скрытие без отключения, сохранение работоспособности и редактируемости', async () => {
  installMemoryLocalStorage();

  const pair = await createLocalLicensePair('Студент Архивный', 'гр. 11004224');
  // Перемещаем в архив
  setLocalPairArchived([pair.cipher, pair.basement], true);

  const afterArchive = getAllLocalManagedLicenses();
  const archCipher = afterArchive.find((r) => r.keyHash === pair.cipher.keyHash)!;
  const archBasement = afterArchive.find((r) => r.keyHash === pair.basement.keyHash)!;
  assert.equal(archCipher.archived, true);
  assert.equal(archBasement.archived, true);
  assert.equal(archCipher.active, true, 'Архивация не должна отключать ключ шифра');
  assert.equal(archBasement.active, true, 'Архивация не должна отключать ключ подвала');

  // Ключ в архиве продолжает нормально активироваться
  const act = await activateLicense('cipher', pair.cipher.keyCode);
  assert.equal(act.success, true);

  // Запись в архиве остаётся редактируемой и сохраняет флаг archived
  const updatedCipher = {
    ...PDF_REFERENCE_CIPHER,
    cityCode: 'Г27',
    rawCipher: 'Жилое – Г27 – 9 – С13 – П9 – ПТП2 – У40 – О18',
  };
  upsertLocalAdminLicense({
    ...archCipher,
    ownerName: 'Студент Архивный (изменён)',
    cipherSnapshot: updatedCipher,
    locked: true,
    rawCipherPreview: updatedCipher.rawCipher,
    adminRevision: 1,
  });
  const afterEdit = getAllLocalManagedLicenses().find((r) => r.keyHash === pair.cipher.keyHash)!;
  assert.equal(afterEdit.archived, true);
  assert.equal(afterEdit.active, true);
  assert.equal(afterEdit.ownerName, 'Студент Архивный (изменён)');
  assert.equal(afterEdit.cipherSnapshot?.cityCode, 'Г27');

  // Возврат из архива сохраняет все правки и активность
  setLocalPairArchived([afterEdit, archBasement], false);
  const restored = getAllLocalManagedLicenses().find((r) => r.keyHash === pair.cipher.keyHash)!;
  assert.equal(restored.archived, false);
  assert.equal(restored.active, true);
  assert.equal(restored.cipherSnapshot?.cityCode, 'Г27');
});

test('Разделение лицензий и независимый выбор Мастер-лицензии для «Инженерной экологии» и «Теплофизики»', async () => {
  installMemoryLocalStorage();

  // Создаём пару для «Инженерной экологии» и пару для «Теплофизики»
  const ecoPair = await createLocalLicensePair('Студент Экология', 'ЭКО', 'ecology');
  const tepPair = await createLocalLicensePair('Студент Теплофизика', 'ТЕП', 'teplofizika');

  assert.equal(ecoPair.cipher.appDomain, 'ecology');
  assert.equal(ecoPair.basement.appDomain, 'ecology');
  assert.match(ecoPair.cipher.keyCode, /^ECOL-/);
  assert.match(ecoPair.basement.keyCode, /^ECOB-/);
  assert.equal(ecoPair.cipher.keyHash, await hashLicenseKey(ecoPair.cipher.keyCode));

  assert.equal(tepPair.cipher.appDomain, 'teplofizika');
  assert.equal(tepPair.basement.appDomain, 'teplofizika');
  assert.match(tepPair.cipher.keyCode, /^CIPHER-/);
  assert.match(tepPair.basement.keyCode, /^BASEMENT-/);
  assert.equal(tepPair.cipher.keyHash, await hashTeplofizikaLicenseKey(tepPair.cipher.keyCode));

  // inferLicenseAppDomain корректно определяет раздел
  assert.equal(inferLicenseAppDomain(ecoPair.cipher), 'ecology');
  assert.equal(inferLicenseAppDomain(tepPair.cipher), 'teplofizika');

  // Ключ теплофизики не активируется в Инженерной экологии
  const tepRejected = await activateLicense('cipher', tepPair.cipher.keyCode);
  assert.equal(tepRejected.success, false);

  // Назначаем мастера для Экологии и мастера для Теплофизики независимо
  setLocalMasterPair(ecoPair.cipher.pairId, 'ecology');
  setLocalMasterPair(tepPair.cipher.pairId, 'teplofizika');

  assert.equal(getMasterPairId('ecology'), ecoPair.cipher.pairId);
  assert.equal(getMasterPairId('teplofizika'), tepPair.cipher.pairId);

  const all = getAllLocalManagedLicenses();
  assert.equal(all.find((r) => r.keyHash === ecoPair.cipher.keyHash)?.isMaster, true);
  assert.equal(all.find((r) => r.keyHash === tepPair.cipher.keyHash)?.isMaster, true);

  // Снятие мастера в Теплофизике НЕ сбрасывает мастер в Экологии
  setLocalMasterPair(null, 'teplofizika');
  assert.equal(getMasterPairId('ecology'), ecoPair.cipher.pairId);
  assert.equal(getMasterPairId('teplofizika'), null);

  const afterClearTep = getAllLocalManagedLicenses();
  assert.equal(afterClearTep.find((r) => r.keyHash === ecoPair.cipher.keyHash)?.isMaster, true);
  assert.equal(afterClearTep.find((r) => r.keyHash === tepPair.cipher.keyHash)?.isMaster, false);

  // Снятие мастера в Экологии оставляет Теплофизику нетронутой
  setLocalMasterPair(tepPair.cipher.pairId, 'teplofizika');
  setLocalMasterPair(null, 'ecology');
  assert.equal(getMasterPairId('ecology'), null);
  assert.equal(getMasterPairId('teplofizika'), tepPair.cipher.pairId);
});



