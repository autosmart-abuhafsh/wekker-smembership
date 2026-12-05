/**
 * Google Apps Script Integration Templates for Wekker's Membership System.
 * Separated cleanly into two files:
 *  1. code.gs  -> Web App REST Router (doGet / doPost), token auth, atomic sheet sync & pull
 *  2. setup.gs -> Automated Spreadsheet schema initializer, Wekker's header styling & secret manager
 */

export const APPS_SCRIPT_CODE_GS = `/**
 * ============================================================================
 * WEKKER'S MEMBERSHIP SYSTEM — code.gs
 * File 1 dari 2: Web App REST API & Sinkronisasi Database Google Sheets
 * Brand: Special Ayam Kremes Rempah Wekker's (Wekker's Lunch Box · Sejak 2017)
 * ============================================================================
 *
 * Cara deploy Web App di Google Apps Script:
 * 1. Buat dua file di project Apps Script: "code.gs" dan "setup.gs".
 * 2. Jalankan fungsi setupWekkersDatabase() dari file setup.gs terlebih dahulu.
 * 3. Klik Deploy > New deployment > Type: Web app.
 * 4. Execute as: Me | Who has access: Anyone.
 * 5. Salin Web App URL dan Secret Token ke menu Pengaturan di aplikasi Wekker's.
 */

var WEKKERS_SECRET_PROP = 'WEKKERS_API_SECRET';

var WEKKERS_TABLES = {
  Settings: ['setting_key', 'setting_value', 'updated_at'],
  PointSettings: [
    'id',
    'minimum_purchase',
    'point_base_amount',
    'point_value',
    'max_points_per_tx',
    'calculation_rule',
    'active_status',
    'updated_at',
  ],
  Members: [
    'id',
    'member_code',
    'full_name',
    'phone',
    'email',
    'gender',
    'birth_date',
    'address',
    'join_date',
    'member_status',
    'category',
    'points_balance',
    'total_transactions',
    'total_spend',
    'last_transaction_date',
    'qr_token',
  ],
  Products: ['id', 'product_name', 'category', 'price', 'image', 'status', 'created_at'],
  Transactions: [
    'id',
    'transaction_code',
    'member_id',
    'member_code',
    'member_name',
    'cashier_id',
    'cashier_name',
    'transaction_date',
    'subtotal',
    'discount',
    'total',
    'payment_method',
    'status',
    'points_awarded',
    'notes',
    'cancel_reason',
  ],
  TransactionItems: ['id', 'transaction_id', 'product_id', 'product_name', 'quantity', 'unit_price', 'subtotal'],
  PointHistory: [
    'id',
    'member_id',
    'transaction_id',
    'redemption_id',
    'point_type',
    'points',
    'balance_after',
    'description',
    'created_at',
    'created_by',
  ],
  Rewards: [
    'id',
    'reward_name',
    'reward_type',
    'description',
    'terms',
    'image',
    'required_points',
    'quota',
    'redeemed_count',
    'valid_until',
    'status',
    'created_at',
  ],
  Redemptions: [
    'id',
    'member_id',
    'reward_id',
    'reward_name',
    'redemption_code',
    'points_used',
    'redemption_status',
    'created_at',
    'verified_by',
    'verified_at',
    'notes',
  ],
  Promotions: ['id', 'title', 'category', 'description', 'terms', 'image', 'start_date', 'end_date', 'status', 'created_at'],
  ActivityLogs: ['id', 'user_id', 'user_name', 'user_role', 'activity', 'description', 'created_at'],
};

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function getStoredSecret_() {
  return String(PropertiesService.getScriptProperties().getProperty(WEKKERS_SECRET_PROP) || '').trim();
}

function constantTimeEquals_(a, b) {
  var strA = String(a || '');
  var strB = String(b || '');
  if (strA.length !== strB.length || strA.length === 0) return false;
  var diff = 0;
  for (var i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function authorizeRequest_(providedSecret) {
  var expected = getStoredSecret_();
  if (!expected) {
    return {
      ok: false,
      error: "WEKKERS_API_SECRET belum diatur di Apps Script. Jalankan setupWekkersDatabase() atau menu 'Atur Secret Token Sync' di Google Sheets.",
    };
  }
  if (!constantTimeEquals_(providedSecret, expected)) {
    return { ok: false, error: 'Secret Token Sync tidak cocok atau tidak valid.' };
  }
  return { ok: true };
}

function sanitizeSheetCell_(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  var str = String(val);
  if (/^[=+\\-@]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function ensureSheetHeaders_(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet
      .getRange(1, 1, 1, headers.length)
      .setBackground('#542719')
      .setFontColor('#FFC928')
      .setFontWeight('bold');
  }
  return sheet;
}

function writeTableRows_(ss, sheetName, headers, records) {
  var sheet = ensureSheetHeaders_(ss, sheetName, headers);
  var list = Array.isArray(records) ? records : [];
  var existingRows = sheet.getLastRow();
  if (existingRows > 1) {
    sheet.getRange(2, 1, existingRows - 1, Math.max(headers.length, sheet.getLastColumn())).clearContent();
  }
  if (list.length === 0) {
    return 0;
  }

  var matrix = list.map(function (item) {
    return headers.map(function (col) {
      return sanitizeSheetCell_(item ? item[col] : '');
    });
  });

  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  return matrix.length;
}

function readTableSummary_(ss) {
  var summary = {};
  Object.keys(WEKKERS_TABLES).forEach(function (sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    summary[sheetName] = sheet ? Math.max(0, sheet.getLastRow() - 1) : 0;
  });
  return summary;
}

function readAllSheetData_(ss) {
  var data = {};
  Object.keys(WEKKERS_TABLES).forEach(function (sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) {
      data[sheetName] = [];
      return;
    }
    var values = sheet.getDataRange().getValues();
    var headers = values[0];
    var rows = [];
    for (var r = 1; r < values.length; r++) {
      var obj = {};
      var hasValue = false;
      for (var c = 0; c < headers.length; c++) {
        var cell = values[r][c];
        if (cell !== '' && cell !== null && cell !== undefined) hasValue = true;
        obj[String(headers[c])] = cell;
      }
      if (hasValue) rows.push(obj);
    }
    data[sheetName] = rows;
  });
  return data;
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = String(params.action || 'status');
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'pull_all') {
      var auth = authorizeRequest_(params.secret);
      if (!auth.ok) return jsonResponse_(auth);
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        summary: readTableSummary_(ss),
        data: readAllSheetData_(ss),
        timestamp: new Date().toISOString(),
      });
    }

    return jsonResponse_({
      ok: true,
      service: "Wekker's Membership Database API",
      spreadsheetName: ss.getName(),
      sheetsCount: ss.getSheets().length,
      secretConfigured: Boolean(getStoredSecret_()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Payload JSON kosong.' });
    }

    var body = JSON.parse(e.postData.contents);
    var action = String(body.action || '');
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      var expected = getStoredSecret_();
      if (expected && !constantTimeEquals_(body.secretToken, expected)) {
        return jsonResponse_({ ok: false, error: 'Secret Token Sync tidak cocok.' });
      }
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        sheetsCount: ss.getSheets().length,
        secretConfigured: Boolean(expected),
        message: expected
          ? 'Koneksi Google Sheets aktif & Secret Token terverifikasi.'
          : 'Web App terhubung, tetapi WEKKERS_API_SECRET belum diatur (jalankan setupWekkersDatabase).',
        timestamp: new Date().toISOString(),
      });
    }

    var auth = authorizeRequest_(body.secretToken);
    if (!auth.ok) {
      return jsonResponse_(auth);
    }

    if (action === 'pull_all') {
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        summary: readTableSummary_(ss),
        data: readAllSheetData_(ss),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'sync_all') {
      var lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        var payload = body.payload || {};
        var counts = {};
        Object.keys(WEKKERS_TABLES).forEach(function (tableName) {
          counts[tableName] = writeTableRows_(ss, tableName, WEKKERS_TABLES[tableName], payload[tableName]);
        });
        SpreadsheetApp.flush();
        return jsonResponse_({
          ok: true,
          syncedAt: new Date().toISOString(),
          spreadsheetName: ss.getName(),
          counts: counts,
          message: 'Seluruh tabel database Wekker’s berhasil disinkronkan ke Google Sheets.',
        });
      } finally {
        lock.releaseLock();
      }
    }

    return jsonResponse_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}
`;

export const APPS_SCRIPT_SETUP_GS = `/**
 * ============================================================================
 * WEKKER'S MEMBERSHIP SYSTEM — setup.gs
 * File 2 dari 2: Inisialisasi Struktur Sheet, Styling, Menu & Secret Token
 * Brand: Special Ayam Kremes Rempah Wekker's (Wekker's Lunch Box · Sejak 2017)
 * ============================================================================
 *
 * Cara penggunaan:
 * 1. Simpan file ini sebagai "setup.gs" di proyek Google Apps Script yang sama dengan "code.gs".
 * 2. Pilih fungsi "setupWekkersDatabase" pada toolbar editor lalu klik Run.
 * 3. Berikan izin akses Spreadsheet saat diminta oleh Google.
 * 4. Salin Secret Token yang muncul untuk dimasukkan ke Pengaturan aplikasi Wekker's.
 */

var SETUP_SECRET_PROP = 'WEKKERS_API_SECRET';

var WEKKERS_SCHEMA = [
  {
    name: 'Settings',
    headers: ['setting_key', 'setting_value', 'updated_at'],
    seedRows: [
      ['businessName', "Special Ayam Kremes Rempah Wekker's", new Date().toISOString()],
      ['brandName', "Wekker's Lunch Box", new Date().toISOString()],
      ['tagline', 'Ayamnya Lembut Rempahnya Melimpah!', new Date().toISOString()],
      ['establishedYear', '2017', new Date().toISOString()],
      ['city', 'Pemalang, Jawa Tengah', new Date().toISOString()],
    ],
  },
  {
    name: 'PointSettings',
    headers: [
      'id',
      'minimum_purchase',
      'point_base_amount',
      'point_value',
      'max_points_per_tx',
      'calculation_rule',
      'active_status',
      'updated_at',
    ],
    seedRows: [[1, 25000, 25000, 1, 100, 'after_discount', 1, new Date().toISOString()]],
  },
  {
    name: 'Members',
    headers: [
      'id',
      'member_code',
      'full_name',
      'phone',
      'email',
      'gender',
      'birth_date',
      'address',
      'join_date',
      'member_status',
      'category',
      'points_balance',
      'total_transactions',
      'total_spend',
      'last_transaction_date',
      'qr_token',
    ],
  },
  {
    name: 'Products',
    headers: ['id', 'product_name', 'category', 'price', 'image', 'status', 'created_at'],
  },
  {
    name: 'Transactions',
    headers: [
      'id',
      'transaction_code',
      'member_id',
      'member_code',
      'member_name',
      'cashier_id',
      'cashier_name',
      'transaction_date',
      'subtotal',
      'discount',
      'total',
      'payment_method',
      'status',
      'points_awarded',
      'notes',
      'cancel_reason',
    ],
  },
  {
    name: 'TransactionItems',
    headers: ['id', 'transaction_id', 'product_id', 'product_name', 'quantity', 'unit_price', 'subtotal'],
  },
  {
    name: 'PointHistory',
    headers: [
      'id',
      'member_id',
      'transaction_id',
      'redemption_id',
      'point_type',
      'points',
      'balance_after',
      'description',
      'created_at',
      'created_by',
    ],
  },
  {
    name: 'Rewards',
    headers: [
      'id',
      'reward_name',
      'reward_type',
      'description',
      'terms',
      'image',
      'required_points',
      'quota',
      'redeemed_count',
      'valid_until',
      'status',
      'created_at',
    ],
  },
  {
    name: 'Redemptions',
    headers: [
      'id',
      'member_id',
      'reward_id',
      'reward_name',
      'redemption_code',
      'points_used',
      'redemption_status',
      'created_at',
      'verified_by',
      'verified_at',
      'notes',
    ],
  },
  {
    name: 'Promotions',
    headers: ['id', 'title', 'category', 'description', 'terms', 'image', 'start_date', 'end_date', 'status', 'created_at'],
  },
  {
    name: 'ActivityLogs',
    headers: ['id', 'user_id', 'user_name', 'user_role', 'activity', 'description', 'created_at'],
  },
];

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("Wekker's Database")
      .addItem('1. Setup Struktur Database', 'setupWekkersDatabase')
      .addItem('2. Atur Secret Token Sync', 'promptSetSyncSecret')
      .addItem('3. Cek Status Tabel', 'showDatabaseStatus')
      .addToUi();
  } catch (err) {
    Logger.log('Menu UI skipped (non-interactive trigger): ' + err);
  }
}

function setupWekkersDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var createdSheets = [];

  WEKKERS_SCHEMA.forEach(function (table) {
    var sheet = ss.getSheetByName(table.name);
    if (!sheet) {
      sheet = ss.insertSheet(table.name);
      createdSheets.push(table.name);
    }

    var headerRange = sheet.getRange(1, 1, 1, table.headers.length);
    headerRange.setValues([table.headers]);
    headerRange
      .setBackground('#542719')
      .setFontColor('#FFC928')
      .setFontWeight('bold')
      .setVerticalAlignment('middle');

    sheet.setRowHeight(1, 32);
    sheet.setFrozenRows(1);

    if (table.seedRows && table.seedRows.length > 0 && sheet.getLastRow() <= 1) {
      sheet.getRange(2, 1, table.seedRows.length, table.headers.length).setValues(table.seedRows);
    }

    sheet.autoResizeColumns(1, table.headers.length);
  });

  // Hapus sheet default kosong bernama "Sheet1" jika sudah ada tabel Wekker's
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  // Pastikan Secret Token Sync tersedia di Script Properties
  var props = PropertiesService.getScriptProperties();
  var secret = String(props.getProperty(SETUP_SECRET_PROP) || '').trim();
  if (!secret) {
    secret = 'wkr_' + Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty(SETUP_SECRET_PROP, secret);
  }

  var summaryMsg =
    "Setup Database Wekker's selesai (" +
    WEKKERS_SCHEMA.length +
    ' tabel siap, ' +
    createdSheets.length +
    ' sheet baru dibuat).\\n\\n' +
    'WEKKERS_API_SECRET Anda:\\n' +
    secret +
    '\\n\\nSimpan token ini di aplikasi Wekker’s > Pengaturan > Integrasi Google Apps Script.';

  Logger.log(summaryMsg);
  try {
    SpreadsheetApp.getUi().alert("Setup Database Wekker's Berhasil", summaryMsg, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    // Jika dijalankan langsung dari Apps Script IDE tanpa UI aktif, token tercatat di Execution Log.
  }

  return { ok: true, tables: WEKKERS_SCHEMA.length, createdSheets: createdSheets, secret: secret };
}

function promptSetSyncSecret() {
  var ui = SpreadsheetApp.getUi();
  var props = PropertiesService.getScriptProperties();
  var current = props.getProperty(SETUP_SECRET_PROP) || '(belum diatur)';

  var res = ui.prompt(
    'Atur Secret Token Sync',
    'Token saat ini: ' + current + '\\nMasukkan Secret Token baru (minimal 12 karakter):',
    ui.ButtonSet.OK_CANCEL
  );

  if (res.getSelectedButton() !== ui.Button.OK) return;
  var nextSecret = String(res.getResponseText() || '').trim();
  if (nextSecret.length < 12) {
    ui.alert('Gagal', 'Secret Token minimal 12 karakter.', ui.ButtonSet.OK);
    return;
  }

  props.setProperty(SETUP_SECRET_PROP, nextSecret);
  ui.alert('Berhasil', 'WEKKERS_API_SECRET berhasil diperbarui.', ui.ButtonSet.OK);
}

function showDatabaseStatus() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lines = WEKKERS_SCHEMA.map(function (table) {
    var sheet = ss.getSheetByName(table.name);
    var rows = sheet ? Math.max(0, sheet.getLastRow() - 1) : -1;
    return table.name + ': ' + (rows >= 0 ? rows + ' baris' : 'BELUM ADA');
  });
  var secretConfigured = Boolean(PropertiesService.getScriptProperties().getProperty(SETUP_SECRET_PROP));
  var msg = 'Secret Token: ' + (secretConfigured ? 'TERPASANG' : 'BELUM DIATUR') + '\\n\\n' + lines.join('\\n');

  Logger.log(msg);
  try {
    SpreadsheetApp.getUi().alert("Status Database Wekker's", msg, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {}
}
`;
