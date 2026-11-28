export const SCHOOL_CONFIG = {
  SEKOLAH: 'SD Negeri 2 Loloan Timur',
  ALAMAT_SEKOLAH: 'Jembrana',
  KOTA: 'Jembrana',
  KELAS: 'VI',
  MATA_PELAJARAN: 'Pendidikan Pancasila',
  MATERI: 'Pancasila, Norma, Hak dan Kewajiban, dan Bermusyawarah',
  TAHUN_PELAJARAN: '2025/2026',
  GURU: 'Deski Kurniawan, S.Pd',
  NIP_GURU: '199805092024212036',
  KEPALA_SEKOLAH: 'Drs. H. Ali Fauzi, M.Pd.I',
  NIP_KEPALA_SEKOLAH: '196612311989041006',
  KKTP: 70,
  EXAM_DURATION_MINUTES: 120,
  MAX_STRICT_VIOLATIONS: 3,
  ADMIN_PASSWORD: 'GURUADMIN',
  GOOGLE_APPS_SCRIPT_URL:
    'https://script.google.com/macros/s/AKfycbxgTyBH9nJ3TGTRp5twLzUQsFbn9qr2kTVLdiG38KCd3CsdS8D3no_vspwT7e--d4VW/exec',
} as const;

export const STORAGE_KEYS = {
  LOCAL_RESULTS: 'sd2_loloan_timur_pp_results_v1',
  GAS_URL: 'sd3_loloan_timur_gas_url_v6',
  CUSTOM_QUESTIONS: 'sd2_loloan_timur_pp_questions_v2',
  ALLOW_REVIEW: 'sd2_loloan_timur_pp_allow_review',
  STRICT_MODE: 'sd3_strict_exam_mode',
  SYNC_CHANNEL: 'sd2_pp_exam_sync_channel',
} as const;

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * SKRIP GOOGLE APPS SCRIPT UNTUK REKAP MULTI-MAPEL & MULTI-APLIKASI
 * DALAM 1 FILE GOOGLE SPREADSHEET (SEKOLAH DASAR - JEMBRANA)
 *
 * PANDUAN PEMASANGAN:
 * 1. Buat Spreadsheet baru di https://sheets.new
 * 2. Buka menu "Ekstensi" (Extensions) -> "Apps Script"
 * 3. Tempel seluruh kode ini dan klik Simpan
 * 4. Klik "Terapkan" (Deploy) -> "Penerapan Baru" (New Deployment)
 * 5. Pilih jenis: "Aplikasi Web" (Web App)
 *    - Execute as: "Me" (Saya)
 *    - Who has access: "Anyone" (Siapa saja)
 * 6. Salin URL /exec lalu tempel di Pengaturan Panel Guru.
 */

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var targetSheetName = (e && e.parameter && (e.parameter.mataPelajaran || e.parameter.sheet))
      ? String(e.parameter.mataPelajaran || e.parameter.sheet).trim()
      : "";
    var sheetsToRead = [];
    if (targetSheetName && targetSheetName.toUpperCase() !== "ALL") {
      var s = ss.getSheetByName(targetSheetName);
      if (s) {
        sheetsToRead.push(s);
      } else {
        var all = ss.getSheets();
        for (var m = 0; m < all.length; m++) {
          if (all[m].getName().toUpperCase() === targetSheetName.toUpperCase()) {
            sheetsToRead.push(all[m]);
            break;
          }
        }
        if (sheetsToRead.length === 0) sheetsToRead.push(ss.getActiveSheet());
      }
    } else {
      sheetsToRead = ss.getSheets();
    }
    var allResults = [];
    for (var k = 0; k < sheetsToRead.length; k++) {
      var currentSheet = sheetsToRead[k];
      var sheetName = currentSheet.getName();
      var data = currentSheet.getDataRange().getValues();
      if (data.length <= 1) continue;
      var headers = data[0];
      for (var i = 1; i < data.length; i++) {
        var row = data[i];
        if (!row[1] && !row[0]) continue;
        var item = { _sheetSource: sheetName };
        for (var j = 0; j < headers.length; j++) {
          item[String(headers[j]).trim()] = row[j];
        }
        if (!item["Mata Pelajaran"]) item["Mata Pelajaran"] = sheetName;
        allResults.push(item);
      }
    }
    return ContentService.createTextOutput(JSON.stringify({ success: true, data: allResults }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var raw = e.postData ? e.postData.contents : "{}";
    var contents = JSON.parse(raw);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = String(contents.mataPelajaran || "Pendidikan Pancasila").trim();
    var sheet = ss.getSheetByName(sheetName);
    var headers = [
      "Timestamp", "Nama Siswa", "Kelas", "Nomor Absen", "Tanggal Lahir",
      "Benar", "Salah", "Nilai Akhir", "Status Ketuntasan",
      "Mata Pelajaran", "Sekolah", "Pelanggaran", "Keterangan", "Detail JSON"
    ];
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setBackground("#1d4ed8").setFontColor("#ffffff").setFontWeight("bold");
      sheet.setFrozenRows(1);
    }
    var action = contents.action || "submit";
    if (action === "delete") {
      var data = sheet.getDataRange().getValues();
      for (var i = data.length - 1; i >= 1; i--) {
        if (String(data[i][0]) === String(contents.timestamp) && String(data[i][1]) === String(contents.nama)) {
          sheet.deleteRow(i + 1);
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ success: true, message: "Data berhasil dihapus." }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (action === "clearAll") {
      if (sheet.getLastRow() > 1) {
        sheet.deleteRows(2, sheet.getLastRow() - 1);
      }
      return ContentService.createTextOutput(JSON.stringify({ success: true, message: "Seluruh baris nilai dibersihkan." }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    sheet.appendRow([
      contents.timestamp || new Date().toLocaleString("id-ID"),
      contents.nama || "",
      contents.kelas || "VI",
      contents.noAbsen || "",
      contents.tglLahir || "",
      contents.benar || 0,
      contents.salah || 0,
      contents.nilai || 0,
      contents.status || "",
      sheetName,
      contents.sekolah || "SD Negeri 2 Loloan Timur",
      contents.violationsCount || 0,
      contents.terminationNote || contents.submissionReason || "normal",
      JSON.stringify({ answers: contents.answers || {}, violationLogs: contents.violationLogs || [] })
    ]);
    return ContentService.createTextOutput(JSON.stringify({ success: true, message: "Jawaban dan hasil tes berhasil disimpan ke Google Spreadsheet." }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
