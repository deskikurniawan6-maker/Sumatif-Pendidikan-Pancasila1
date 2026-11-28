import { SCHOOL_CONFIG, STORAGE_KEYS } from '../config/schoolConfig';
import { DEFAULT_QUESTIONS } from '../data/questions';
import type { AnswerValue, ExamResult, Question } from '../types/exam';

type SyncEvent = {
  type: 'RESULT_ADDED' | 'DATA_DELETED' | 'DATA_CLEARED' | 'SETTINGS_UPDATED';
};

function notifySyncChannel(event: SyncEvent): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(STORAGE_KEYS.SYNC_CHANNEL);
      ch.postMessage(event);
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted environments
  }
}

export function subscribeToExamSync(
  callback: (event: SyncEvent) => void,
): () => void {
  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(STORAGE_KEYS.SYNC_CHANNEL);
      channel.onmessage = (ev) => {
        if (ev.data && typeof ev.data.type === 'string') {
          callback(ev.data as SyncEvent);
        }
      };
    }
  } catch {
    channel = null;
  }

  const onStorage = (ev: StorageEvent) => {
    if (
      ev.key === STORAGE_KEYS.LOCAL_RESULTS ||
      ev.key === STORAGE_KEYS.CUSTOM_QUESTIONS ||
      ev.key === STORAGE_KEYS.ALLOW_REVIEW ||
      ev.key === STORAGE_KEYS.STRICT_MODE
    ) {
      callback({ type: 'SETTINGS_UPDATED' });
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    if (channel) channel.close();
    window.removeEventListener('storage', onStorage);
  };
}

export function getGasUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.GAS_URL);
    return saved !== null ? saved : SCHOOL_CONFIG.GOOGLE_APPS_SCRIPT_URL;
  } catch {
    return SCHOOL_CONFIG.GOOGLE_APPS_SCRIPT_URL;
  }
}

export function setGasUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.GAS_URL, url.trim());
    notifySyncChannel({ type: 'SETTINGS_UPDATED' });
  } catch {
    // ignore
  }
}

export function getAllowReview(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.ALLOW_REVIEW);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setAllowReview(allow: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ALLOW_REVIEW, String(allow));
    notifySyncChannel({ type: 'SETTINGS_UPDATED' });
  } catch {
    // ignore
  }
}

export function getStrictMode(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.STRICT_MODE);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setStrictMode(strict: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.STRICT_MODE, String(strict));
    notifySyncChannel({ type: 'SETTINGS_UPDATED' });
  } catch {
    // ignore
  }
}

export function getQuestionBank(): Question[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_QUESTIONS);
    if (!raw) return DEFAULT_QUESTIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as Question[];
    }
    return DEFAULT_QUESTIONS;
  } catch {
    return DEFAULT_QUESTIONS;
  }
}

export function saveQuestionBank(questions: Question[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.CUSTOM_QUESTIONS,
      JSON.stringify(questions),
    );
    notifySyncChannel({ type: 'SETTINGS_UPDATED' });
  } catch {
    // ignore
  }
}

export function resetQuestionBank(): Question[] {
  try {
    localStorage.removeItem(STORAGE_KEYS.CUSTOM_QUESTIONS);
    notifySyncChannel({ type: 'SETTINGS_UPDATED' });
  } catch {
    // ignore
  }
  return DEFAULT_QUESTIONS;
}

export function getLocalExamResults(): ExamResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_RESULTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExamResult[]) : [];
  } catch {
    return [];
  }
}

function saveLocalExamResults(results: ExamResult[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.LOCAL_RESULTS, JSON.stringify(results));
  } catch {
    // ignore
  }
}

export function upsertLocalExamResult(result: ExamResult): void {
  const existing = getLocalExamResults();
  const idx = existing.findIndex(
    (item) =>
      item.id === result.id ||
      (item.nama === result.nama &&
        item.noAbsen === result.noAbsen &&
        item.timestamp === result.timestamp),
  );
  if (idx >= 0) {
    existing[idx] = { ...existing[idx], ...result };
  } else {
    existing.unshift(result);
  }
  saveLocalExamResults(existing);
}

export async function testGasConnection(customUrl?: string): Promise<{
  success: boolean;
  message: string;
  rowCount?: number;
}> {
  const url = (customUrl ?? getGasUrl()).trim();
  if (!url || !url.startsWith('http')) {
    return {
      success: false,
      message: 'URL Google Apps Script belum diisi atau tidak valid.',
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(
      `${url}${sep}action=read&mataPelajaran=${encodeURIComponent(SCHOOL_CONFIG.MATA_PELAJARAN)}&t=${Date.now()}`,
      {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) {
      return {
        success: false,
        message: `Server Google Apps Script merespons HTTP ${res.status}. Pastikan akses Web App diatur ke "Anyone" (Siapa saja).`,
      };
    }
    const json = await res.json();
    const rows = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.rows)
          ? json.rows
          : [];
    return {
      success: true,
      message: `Koneksi berhasil! Terhubung ke Google Spreadsheet (${rows.length} baris data ditemukan).`,
      rowCount: rows.length,
    };
  } catch (err) {
    const error = err as Error;
    if (error?.name === 'AbortError') {
      return {
        success: false,
        message:
          'Koneksi waktu habis (Timeout 8 detik). Periksa jaringan internet atau URL Web App Anda.',
      };
    }
    return {
      success: false,
      message:
        'Gagal menghubungi server Google Apps Script. Pastikan URL berakhiran /exec dan telah di-deploy untuk "Anyone".',
    };
  }
}

export async function submitExamResult(result: ExamResult): Promise<{
  success: boolean;
  savedLocally: boolean;
  syncedCloud: boolean;
  message: string;
}> {
  upsertLocalExamResult(result);
  notifySyncChannel({ type: 'RESULT_ADDED' });

  const gasUrl = getGasUrl();
  if (!gasUrl || !gasUrl.startsWith('http')) {
    return {
      success: true,
      savedLocally: true,
      syncedCloud: false,
      message: 'Hasil tes tersimpan di perangkat ini (mode lokal).',
    };
  }

  const payload = {
    action: 'submit',
    id: result.id || `res-${Date.now()}`,
    timestamp: result.timestamp || new Date().toLocaleString('id-ID'),
    nama: result.nama,
    kelas: result.kelas || SCHOOL_CONFIG.KELAS,
    noAbsen: result.noAbsen,
    tglLahir: result.tglLahir || '',
    benar: result.benar,
    salah: result.salah,
    nilai: result.nilai,
    status: result.status,
    mataPelajaran: SCHOOL_CONFIG.MATA_PELAJARAN,
    sekolah: SCHOOL_CONFIG.SEKOLAH,
    studentName: result.nama,
    className: result.kelas || SCHOOL_CONFIG.KELAS,
    absenNumber: result.noAbsen,
    birthDate: result.tglLahir || '',
    correctCount: result.benar,
    incorrectCount: result.salah,
    totalQuestions: (result.benar || 0) + (result.salah || 0),
    finalScore: result.nilai,
    answers: result.detailJawaban || {},
    violationsCount: result.violationsCount || 0,
    pelanggaran: result.violationsCount || 0,
    violationLogs: result.violationLogs || [],
    submissionReason: result.submissionReason || 'normal',
    terminationNote: result.terminationNote || '',
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        success: true,
        savedLocally: true,
        syncedCloud: false,
        message: `Hasil tes tersimpan di perangkat ini. (Cloud respons HTTP ${res.status})`,
      };
    }

    let parsed: { message?: string } = {};
    try {
      const text = await res.text();
      parsed = JSON.parse(text);
    } catch {
      parsed = {};
    }

    upsertLocalExamResult({ ...result, syncedToCloud: true });

    return {
      success: true,
      savedLocally: true,
      syncedCloud: true,
      message:
        parsed.message ||
        'Jawaban dan hasil tes berhasil disimpan ke Google Spreadsheet.',
    };
  } catch {
    return {
      success: true,
      savedLocally: true,
      syncedCloud: false,
      message:
        'Hasil tes tersimpan aman di perangkat ini. (Sinkronisasi cloud tertunda)',
    };
  }
}

export async function fetchExamResults(): Promise<{
  results: ExamResult[];
  cloudConnected: boolean;
}> {
  const local = getLocalExamResults();
  const gasUrl = getGasUrl();
  if (!gasUrl || !gasUrl.startsWith('http')) {
    return { results: local, cloudConnected: false };
  }

  try {
    const sep = gasUrl.includes('?') ? '&' : '?';
    const url = `${gasUrl}${sep}action=read&mataPelajaran=${encodeURIComponent(SCHOOL_CONFIG.MATA_PELAJARAN)}&t=${Date.now()}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { results: local, cloudConnected: false };
    }

    const json = await res.json();
    let rawRows: Record<string, unknown>[] = [];
    if (Array.isArray(json)) rawRows = json;
    else if (json && Array.isArray(json.data)) rawRows = json.data;
    else if (json && Array.isArray(json.rows)) rawRows = json.rows;

    const mappedRemote: ExamResult[] = rawRows
      .filter((row) => {
        const name =
          row.Nama || row.nama || row.studentName || row['Nama Siswa'];
        return typeof name === 'string' && name.trim().length > 0;
      })
      .map((row, idx) => {
        const timestamp = String(
          row.Timestamp || row.timestamp || row.Waktu || '',
        );
        const nama = String(
          row.Nama || row.nama || row.studentName || row['Nama Siswa'] || '',
        ).trim();
        const kelas = String(
          row.Kelas || row.kelas || row.className || SCHOOL_CONFIG.KELAS,
        );
        const noAbsen = String(
          row['Nomor Absen'] ??
            row.noAbsen ??
            row.absenNumber ??
            row.Absen ??
            '',
        );
        const tglLahir = String(
          row['Tanggal Lahir'] || row.tglLahir || row.birthDate || '',
        );
        const benar = Number(row.Benar ?? row.benar ?? row.correctCount ?? 0);
        const salah = Number(row.Salah ?? row.salah ?? row.incorrectCount ?? 0);
        const nilai = Number(
          row['Nilai Akhir'] ?? row.Nilai ?? row.nilai ?? row.finalScore ?? 0,
        );
        const rawStatus = String(
          row['Status Ketuntasan'] || row.Status || row.status || '',
        );
        const status: 'Lulus' | 'Belum Tuntas' =
          rawStatus === 'Lulus' || nilai >= SCHOOL_CONFIG.KKTP
            ? 'Lulus'
            : 'Belum Tuntas';
        const violationsCount = Number(
          row.Pelanggaran ?? row.pelanggaran ?? row.violationsCount ?? 0,
        );
        const terminationNote = String(
          row.Keterangan ?? row.terminationNote ?? '',
        );

        let detailJawaban: Record<number, AnswerValue> | undefined;
        let violationLogs: { timestamp: string; reason: string }[] | undefined;
        const detailJson = row['Detail JSON'] || row.detailJson;
        if (typeof detailJson === 'string' && detailJson.trim().startsWith('{')) {
          try {
            const parsed = JSON.parse(detailJson);
            if (parsed.answers) detailJawaban = parsed.answers;
            if (Array.isArray(parsed.violationLogs)) {
              violationLogs = parsed.violationLogs;
            }
          } catch {
            // ignore
          }
        }

        return {
          id: `cloud-${idx}-${nama}-${noAbsen}`,
          timestamp,
          nama,
          kelas,
          noAbsen,
          tglLahir,
          benar,
          salah,
          nilai,
          status,
          mataPelajaran: String(
            row['Mata Pelajaran'] ||
              row.mataPelajaran ||
              SCHOOL_CONFIG.MATA_PELAJARAN,
          ),
          sekolah: String(row.Sekolah || row.sekolah || SCHOOL_CONFIG.SEKOLAH),
          detailJawaban,
          violationsCount,
          violationLogs,
          terminationNote,
          syncedToCloud: true,
        };
      });

    // Merge local & remote without losing local details
    const mergedMap = new Map<string, ExamResult>();
    for (const r of mappedRemote) {
      mergedMap.set(`${r.nama.toLowerCase()}__${r.noAbsen}__${r.timestamp}`, r);
    }
    for (const l of local) {
      const k = `${l.nama.toLowerCase()}__${l.noAbsen}__${l.timestamp}`;
      const existing = mergedMap.get(k);
      if (existing) {
        mergedMap.set(k, {
          ...existing,
          detailJawaban: l.detailJawaban || existing.detailJawaban,
          itemResponses: l.itemResponses || existing.itemResponses,
          violationLogs: l.violationLogs || existing.violationLogs,
          syncedToCloud: existing.syncedToCloud || l.syncedToCloud,
        });
      } else {
        mergedMap.set(k, l);
      }
    }

    const merged = Array.from(mergedMap.values());
    return { results: merged, cloudConnected: true };
  } catch {
    return { results: local, cloudConnected: false };
  }
}

export async function deleteExamResult(
  timestamp: string,
  nama: string,
): Promise<boolean> {
  const local = getLocalExamResults().filter(
    (item) => !(item.timestamp === timestamp && item.nama === nama),
  );
  saveLocalExamResults(local);
  notifySyncChannel({ type: 'DATA_DELETED' });

  const gasUrl = getGasUrl();
  if (!gasUrl || !gasUrl.startsWith('http')) return true;

  try {
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'delete',
        timestamp,
        nama,
        studentName: nama,
        mataPelajaran: SCHOOL_CONFIG.MATA_PELAJARAN,
      }),
    });
    return res.ok;
  } catch {
    return true;
  }
}

export async function clearAllExamResults(): Promise<{
  success: boolean;
  clearedRemote: boolean;
  message: string;
}> {
  saveLocalExamResults([]);
  notifySyncChannel({ type: 'DATA_CLEARED' });

  const gasUrl = getGasUrl();
  if (!gasUrl || !gasUrl.startsWith('http')) {
    return {
      success: true,
      clearedRemote: false,
      message: 'Seluruh data nilai di perangkat ini berhasil dibersihkan.',
    };
  }

  try {
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'clearAll',
        mataPelajaran: SCHOOL_CONFIG.MATA_PELAJARAN,
      }),
    });
    if (res.ok) {
      return {
        success: true,
        clearedRemote: true,
        message:
          'Seluruh data nilai di Google Spreadsheet dan perangkat lokal berhasil dihapus.',
      };
    }
    return {
      success: true,
      clearedRemote: false,
      message:
        'Data nilai lokal dibersihkan. Server Spreadsheet merespons dengan kendala.',
    };
  } catch {
    return {
      success: true,
      clearedRemote: false,
      message:
        'Data lokal dibersihkan. Google Spreadsheet tidak dapat dijangkau saat ini.',
    };
  }
}

export async function syncLocalResultsToCloud(): Promise<{
  syncedCount: number;
  message: string;
}> {
  const local = getLocalExamResults().filter((r) => !r.syncedToCloud);
  if (local.length === 0) {
    return {
      syncedCount: 0,
      message: 'Seluruh data lokal sudah tersinkron dengan cloud.',
    };
  }
  let syncedCount = 0;
  for (const item of local) {
    const res = await submitExamResult(item);
    if (res.syncedCloud) syncedCount++;
  }
  return {
    syncedCount,
    message:
      syncedCount > 0
        ? `${syncedCount} data nilai berhasil disinkronkan ke Google Spreadsheet.`
        : 'Gagal mengirim data ke Spreadsheet. Periksa koneksi atau URL Apps Script.',
  };
}
