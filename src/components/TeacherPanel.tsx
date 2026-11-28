import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  UploadCloud,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  SCHOOL_CONFIG,
} from '../config/schoolConfig';
import {
  clearAllExamResults,
  deleteExamResult,
  fetchExamResults,
  getGasUrl,
  resetQuestionBank,
  saveQuestionBank,
  setGasUrl,
  subscribeToExamSync,
  syncLocalResultsToCloud,
  testGasConnection,
} from '../services/examStorage';
import type {
  DifficultyLevel,
  ExamResult,
  Question,
  TeacherTab,
} from '../types/exam';
import {
  buildKisiKisiRows,
  computeItemAnalysis,
  formatCorrectAnswerLabel,
  generateStudentRecommendations,
  resolveItemResponsesForResult,
} from '../utils/analytics';
import {
  downloadKisiKisiPdf,
  downloadNaskahSoalPdf,
  downloadRekapAnalisisPdf,
  downloadStudentResultPdf,
  exportResultsToExcel,
} from '../utils/pdfExport';

interface TeacherPanelProps {
  questions: Question[];
  onUpdateQuestions: (questions: Question[]) => void;
  allowReview: boolean;
  onToggleAllowReview: (allow: boolean) => void;
  strictMode: boolean;
  onToggleStrictMode: (strict: boolean) => void;
  isAuthenticated: boolean;
  onAuthenticate: () => void;
}

export function TeacherPanel({
  questions,
  onUpdateQuestions,
  allowReview,
  onToggleAllowReview,
  strictMode,
  onToggleStrictMode,
  isAuthenticated,
  onAuthenticate,
}: TeacherPanelProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TeacherTab>('rekap');
  const [results, setResults] = useState<ExamResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pass' | 'fail'>('all');
  const [elemenFilter, setElemenFilter] = useState<string>('all');
  const [bankSearch, setBankSearch] = useState('');

  // Modals
  const [selectedStudent, setSelectedStudent] = useState<ExamResult | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [gasUrlInput, setGasUrlInput] = useState(getGasUrl());
  const [gasTestMessage, setGasTestMessage] = useState<string | null>(null);
  const [isTestingGas, setIsTestingGas] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmResetBank, setConfirmResetBank] = useState(false);

  // Add/Edit Question Modal
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);
  const [qText, setQText] = useState('');
  const [qTopic, setQTopic] = useState('Makna & Pengamalan Sila Pancasila');
  const [qElemen, setQElemen] = useState('Pancasila');
  const [qDifficulty, setQDifficulty] = useState<DifficultyLevel>('Sedang');
  const [qLevel, setQLevel] = useState<'L1' | 'L2' | 'L3'>('L2');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState('A');
  const [qExplanation, setQExplanation] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const { results: loaded, cloudConnected: connected } =
        await fetchExamResults();
      setResults(loaded);
      setCloudConnected(connected);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    loadData();
    const unsub = subscribeToExamSync(() => {
      loadData();
    });
    return unsub;
  }, [isAuthenticated, loadData]);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    if (passwordInput.trim() === SCHOOL_CONFIG.ADMIN_PASSWORD) {
      setAuthError(null);
      onAuthenticate();
    } else {
      setAuthError('Kata sandi Panel Guru tidak sesuai. Silakan coba lagi.');
    }
  };

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      const matchesSearch =
        !searchQuery.trim() ||
        r.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(r.noAbsen).includes(searchQuery.trim());
      const isPass = r.status === 'Lulus' || r.nilai >= SCHOOL_CONFIG.KKTP;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'pass' && isPass) ||
        (statusFilter === 'fail' && !isPass);
      return matchesSearch && matchesStatus;
    });
  }, [results, searchQuery, statusFilter]);

  const summaryStats = useMemo(() => {
    const total = results.length;
    if (total === 0) {
      return { total: 0, avg: 0, highest: 0, passCount: 0, passPct: 0 };
    }
    const scores = results.map((r) => r.nilai || 0);
    const sum = scores.reduce((a, b) => a + b, 0);
    const avg = Math.round((sum / total) * 10) / 10;
    const highest = Math.max(...scores);
    const passCount = results.filter(
      (r) => r.status === 'Lulus' || r.nilai >= SCHOOL_CONFIG.KKTP,
    ).length;
    const passPct = Math.round((passCount / total) * 100);
    return { total, avg, highest, passCount, passPct };
  }, [results]);

  const { itemStats } = useMemo(
    () => computeItemAnalysis(results, questions),
    [results, questions],
  );

  const kisiRows = useMemo(() => buildKisiKisiRows(questions), [questions]);

  const filteredKisi = useMemo(() => {
    if (elemenFilter === 'all') return kisiRows;
    return kisiRows.filter((row) => row.elemen === elemenFilter);
  }, [kisiRows, elemenFilter]);

  const filteredBank = useMemo(() => {
    if (!bankSearch.trim()) return questions;
    const qLower = bankSearch.toLowerCase();
    return questions.filter(
      (q, i) =>
        q.text.toLowerCase().includes(qLower) ||
        q.topic.toLowerCase().includes(qLower) ||
        String(i + 1) === bankSearch.trim(),
    );
  }, [questions, bankSearch]);

  const handleDeleteRow = async (res: ExamResult) => {
    await deleteExamResult(res.timestamp, res.nama);
    setFeedbackBanner({
      type: 'info',
      text: `Data nilai milik ${res.nama} telah dihapus.`,
    });
    loadData();
  };

  const handleClearAll = async () => {
    setConfirmClearAll(false);
    const out = await clearAllExamResults();
    setFeedbackBanner({ type: 'info', text: out.message });
    loadData();
  };

  const handleSyncToCloud = async () => {
    setIsLoading(true);
    try {
      const out = await syncLocalResultsToCloud();
      setFeedbackBanner({
        type: out.syncedCount > 0 ? 'success' : 'info',
        text: out.message,
      });
      await loadData();
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestGas = async () => {
    setIsTestingGas(true);
    setGasTestMessage(null);
    try {
      const res = await testGasConnection(gasUrlInput);
      setGasTestMessage(res.message);
    } finally {
      setIsTestingGas(false);
    }
  };

  const handleSaveGasUrl = () => {
    setGasUrl(gasUrlInput);
    setGasTestMessage('URL Google Apps Script berhasil disimpan.');
    loadData();
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // ignore
    }
  };

  const openAddModal = () => {
    setEditingQuestion(null);
    setIsAddingQuestion(true);
    setQText('');
    setQTopic('Makna & Pengamalan Sila Pancasila');
    setQElemen('Pancasila');
    setQDifficulty('Sedang');
    setQLevel('L2');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQCorrect('A');
    setQExplanation('');
  };

  const openEditModal = (q: Question) => {
    setIsAddingQuestion(false);
    setEditingQuestion(q);
    setQText(q.text);
    setQTopic(q.topic);
    setQElemen(q.elemen || 'Pancasila');
    setQDifficulty(q.difficulty);
    setQLevel(q.levelKognitif || 'L2');
    setQOptA(q.options?.find((o) => o.id === 'A')?.text || '');
    setQOptB(q.options?.find((o) => o.id === 'B')?.text || '');
    setQOptC(q.options?.find((o) => o.id === 'C')?.text || '');
    setQOptD(q.options?.find((o) => o.id === 'D')?.text || '');
    setQCorrect(typeof q.correctAnswer === 'string' ? q.correctAnswer : 'A');
    setQExplanation(q.explanation);
  };

  const handleSaveQuestionForm = (e: FormEvent) => {
    e.preventDefault();
    if (!qText.trim()) return;

    const options = [
      { id: 'A', text: qOptA.trim() },
      { id: 'B', text: qOptB.trim() },
      { id: 'C', text: qOptC.trim() },
      { id: 'D', text: qOptD.trim() },
    ];

    if (editingQuestion) {
      const updated = questions.map((item) =>
        item.id === editingQuestion.id
          ? {
              ...item,
              text: qText.trim(),
              topic: qTopic.trim(),
              elemen: qElemen,
              difficulty: qDifficulty,
              levelKognitif: qLevel,
              options: item.type === 'pg' ? options : item.options,
              correctAnswer:
                item.type === 'pg' ? qCorrect : item.correctAnswer,
              explanation: qExplanation.trim(),
            }
          : item,
      );
      saveQuestionBank(updated);
      onUpdateQuestions(updated);
      setEditingQuestion(null);
      setFeedbackBanner({
        type: 'success',
        text: `Butir soal #${editingQuestion.id} berhasil diperbarui.`,
      });
    } else if (isAddingQuestion) {
      const maxId = questions.reduce((max, item) => Math.max(max, item.id), 0);
      const newQuestion: Question = {
        id: maxId + 1,
        type: 'pg',
        topic: qTopic.trim(),
        difficulty: qDifficulty,
        elemen: qElemen,
        levelKognitif: qLevel,
        text: qText.trim(),
        options,
        correctAnswer: qCorrect,
        explanation: qExplanation.trim() || 'Sesuai konsep Pendidikan Pancasila.',
      };
      const updated = [...questions, newQuestion];
      saveQuestionBank(updated);
      onUpdateQuestions(updated);
      setIsAddingQuestion(false);
      setFeedbackBanner({
        type: 'success',
        text: 'Soal baru berhasil ditambahkan ke Bank Soal.',
      });
    }
  };

  const handleDeleteQuestion = (id: number) => {
    if (questions.length <= 5) {
      setFeedbackBanner({
        type: 'error',
        text: 'Minimal harus tersedia 5 soal dalam Bank Soal.',
      });
      return;
    }
    const updated = questions.filter((q) => q.id !== id);
    saveQuestionBank(updated);
    onUpdateQuestions(updated);
    setFeedbackBanner({
      type: 'info',
      text: 'Soal telah dihapus dari Bank Soal.',
    });
  };

  const handleResetBank = () => {
    setConfirmResetBank(false);
    const restored = resetQuestionBank();
    onUpdateQuestions(restored);
    setFeedbackBanner({
      type: 'success',
      text: 'Bank Soal dikembalikan ke 50 butir soal standar.',
    });
  };

  if (!isAuthenticated) {
    return (
      <main className="max-w-md mx-auto px-4 py-14">
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Akses Panel Guru
              </h1>
              <p className="text-xs text-slate-500">
                {SCHOOL_CONFIG.SEKOLAH} · Kelas {SCHOOL_CONFIG.KELAS}
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="teacher-password"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Kata Sandi Guru
              </label>
              <div className="relative">
                <input
                  id="teacher-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Masukkan kata sandi panel guru"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-1.5">
                Sandi standar: <code className="font-mono font-bold text-slate-700">GURUADMIN</code>
              </p>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              Masuk ke Panel Guru
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header & Navigation Tabs */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span>{SCHOOL_CONFIG.SEKOLAH}</span>
              <span aria-hidden="true">·</span>
              <span>{SCHOOL_CONFIG.GURU}</span>
              <span aria-hidden="true">·</span>
              <span>
                {cloudConnected
                  ? 'Terhubung ke Google Spreadsheet'
                  : 'Mode Penyimpanan Lokal'}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Panel Guru & Analisis Asesmen
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>Muat Ulang Data</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Pengaturan & Spreadsheet</span>
            </button>
          </div>
        </div>

        {/* Segmented Tab Controls */}
        <div className="pt-4 flex flex-wrap items-center gap-1.5 bg-slate-50/60 rounded-lg">
          {(
            [
              { id: 'rekap', label: 'Rekap Nilai Siswa', icon: Users },
              { id: 'analisis', label: 'Analisis Butir Soal', icon: BarChart3 },
              { id: 'kisi', label: 'Kisi-Kisi Soal', icon: ClipboardList },
              { id: 'bank', label: 'Bank Soal', icon: BookOpen },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {feedbackBanner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : feedbackBanner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            aria-label="Tutup pemberitahuan"
            className="p-1 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: REKAP NILAI SISWA */}
      {activeTab === 'rekap' && (
        <div className="space-y-6">
          {/* 4-column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Total Peserta</p>
              <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                {summaryStats.total} Siswa
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Rata-Rata Kelas</p>
              <p className="text-2xl font-extrabold text-blue-700 font-mono tabular-nums mt-1">
                {summaryStats.avg}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Nilai Tertinggi</p>
              <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                {summaryStats.highest}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">
                Tuntas KKTP ({SCHOOL_CONFIG.KKTP})
              </p>
              <p className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums mt-1">
                {summaryStats.passCount} ({summaryStats.passPct}%)
              </p>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            {/* Search & Action Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    placeholder="Cari nama atau absen..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-700 w-60"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'pass', label: 'Lulus' },
                      { id: 'fail', label: 'Belum Tuntas' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        statusFilter === f.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSyncToCloud}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <UploadCloud className="w-4 h-4 shrink-0" />
                  <span>Sinkron Cloud</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadRekapAnalisisPdf(results, itemStats)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Unduh PDF Rekap</span>
                </button>

                <button
                  type="button"
                  onClick={() => exportResultsToExcel(results)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>Ekspor Excel</span>
                </button>

                {results.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Bersihkan Data</span>
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            {filteredResults.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                <Database className="w-10 h-10 mx-auto text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-700">
                  Belum ada data hasil tes siswa yang ditampilkan.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Data akan otomatis muncul setelah siswa menyelesaikan ujian atau dimuat dari Google Spreadsheet.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-y border-slate-200 text-xs font-bold text-slate-600">
                    <tr>
                      <th className="py-3 px-3">No</th>
                      <th className="py-3 px-3">Nama Siswa</th>
                      <th className="py-3 px-3">Absen</th>
                      <th className="py-3 px-3">Tgl Lahir</th>
                      <th className="py-3 px-3 text-center">Benar</th>
                      <th className="py-3 px-3 text-center">Salah</th>
                      <th className="py-3 px-3 text-center">Nilai</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-center">Integritas</th>
                      <th className="py-3 px-3">Waktu Selesai</th>
                      <th className="py-3 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredResults.map((r, idx) => {
                      const pass =
                        r.status === 'Lulus' || r.nilai >= SCHOOL_CONFIG.KKTP;
                      return (
                        <tr key={`${r.id}-${idx}`} className="hover:bg-slate-50">
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900">
                            {r.nama}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                            {r.noAbsen || '-'}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-600 text-xs">
                            {r.tglLahir || '-'}
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums text-emerald-700 font-semibold">
                            {r.benar}
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums text-red-700 font-semibold">
                            {r.salah}
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums font-extrabold text-slate-900">
                            {r.nilai}
                          </td>
                          <td className="py-3 px-3">
                            {pass ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Lulus</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Belum Tuntas</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-600">
                            {r.violationsCount ? `${r.violationsCount}x` : 'Tertib'}
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                            {r.timestamp}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedStudent(r)}
                                className="px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded border border-blue-200 cursor-pointer"
                              >
                                Detail
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(r)}
                                aria-label={`Hapus data ${r.nama}`}
                                className="p-1.5 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: ANALISIS BUTIR SOAL */}
      {activeTab === 'analisis' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Analisis Butir Soal (Kesukaran & Daya Pembeda)
              </h2>
              <p className="text-sm text-slate-500">
                Dihitung otomatis berdasarkan respons {results.length} peserta didik.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadRekapAnalisisPdf(results, itemStats)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Unduh PDF Analisis</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-y border-slate-200 text-xs font-bold text-slate-600">
                <tr>
                  <th className="py-3 px-3">No</th>
                  <th className="py-3 px-3">Topik & Elemen</th>
                  <th className="py-3 px-3 text-center">Level</th>
                  <th className="py-3 px-3 text-center">Benar</th>
                  <th className="py-3 px-3 text-center">Salah</th>
                  <th className="py-3 px-3 text-center">Ketercapaian</th>
                  <th className="py-3 px-3">Kesukaran</th>
                  <th className="py-3 px-3">Daya Pembeda (D)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {itemStats.map((st) => (
                  <tr key={st.questionId} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-slate-900">
                      {st.questionNumber}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                        {st.topic}
                      </p>
                      <p className="text-xs text-slate-500">{st.elemen}</p>
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-slate-700">
                      {st.levelKognitif}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-emerald-700 font-semibold">
                      {st.correctCount}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-red-700">
                      {st.wrongCount}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                      {st.persentaseKetercapaian}%
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-slate-700">
                      {st.klasifikasiKesukaran}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <span className="font-mono tabular-nums font-bold text-slate-900 mr-1.5">
                        {st.dayaPembeda}
                      </span>
                      <span className="text-slate-600">
                        · {st.dayaPembedaLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: KISI-KISI SOAL */}
      {activeTab === 'kisi' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Kisi-Kisi Penulisan Soal & Naskah Cetak
              </h2>
              <p className="text-sm text-slate-500">
                Pemetaan Elemen, Tujuan Pembelajaran, Indikator, dan Level Kognitif ({questions.length} Soal).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => downloadKisiKisiPdf(kisiRows)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Unduh PDF Kisi-Kisi</span>
              </button>
              <button
                type="button"
                onClick={() => downloadNaskahSoalPdf(questions)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Unduh PDF Naskah Soal</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              'all',
              'Pancasila',
              'UUD NRI Tahun 1945',
              'Bhinneka Tunggal Ika',
              'NKRI',
            ].map((el) => (
              <button
                key={el}
                type="button"
                onClick={() => setElemenFilter(el)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  elemenFilter === el
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {el === 'all' ? 'Semua Elemen' : el}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 border-y border-slate-200 text-xs font-bold text-slate-600">
                <tr>
                  <th className="py-3 px-3">No</th>
                  <th className="py-3 px-3">Elemen</th>
                  <th className="py-3 px-3">Tujuan Pembelajaran</th>
                  <th className="py-3 px-3">Materi Pokok</th>
                  <th className="py-3 px-3">Indikator Soal</th>
                  <th className="py-3 px-3 text-center">Level</th>
                  <th className="py-3 px-3">Kunci</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredKisi.map((row) => (
                  <tr key={row.noSoal} className="hover:bg-slate-50 align-top">
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-slate-900">
                      {row.noSoal}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800 whitespace-nowrap">
                      {row.elemen}
                    </td>
                    <td className="py-3 px-3 text-slate-700 min-w-[200px]">
                      {row.tujuanPembelajaran}
                    </td>
                    <td className="py-3 px-3 text-slate-700 min-w-[140px]">
                      {row.materiPokok}
                    </td>
                    <td className="py-3 px-3 text-slate-700 min-w-[220px]">
                      {row.indikatorSoal}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-blue-700">
                      {row.levelKognitif}
                    </td>
                    <td className="py-3 px-3 text-slate-700 max-w-[200px]">
                      {row.kunciJawaban}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: BANK SOAL */}
      {activeTab === 'bank' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                placeholder="Cari nomor, topik, atau teks soal..."
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                className="pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-700 w-72"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Tambah Soal Baru</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetBank(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Reset Soal Standar</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {filteredBank.map((q) => {
              const nomor = questions.findIndex((item) => item.id === q.id) + 1;
              return (
                <article
                  key={q.id}
                  className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-slate-50/50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-blue-700 tabular-nums">
                        No. {nomor}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{q.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.elemen || 'Pancasila'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold">
                        {q.levelKognitif || 'L1'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(q)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-sm font-medium text-slate-900 whitespace-pre-line mb-2">
                    {q.text}
                  </p>
                  <p className="text-xs text-emerald-700 font-semibold">
                    Kunci: {formatCorrectAnswerLabel(q)}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Student Detail Modal */}
      {selectedStudent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {selectedStudent.nama}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Absen {selectedStudent.noAbsen} · Kelas {selectedStudent.kelas} · Nilai:{' '}
                  <strong className="font-mono text-slate-900">
                    {selectedStudent.nilai}
                  </strong>{' '}
                  ({selectedStudent.status})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Tutup"
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const responses = resolveItemResponsesForResult(
                selectedStudent,
                questions,
              );
              const rec = generateStudentRecommendations(
                selectedStudent,
                questions,
                responses,
              );
              return (
                <div className="py-4 space-y-4 text-sm">
                  <div className="space-y-1.5">
                    {rec.summaryLines.map((line, i) => (
                      <p key={i} className="text-slate-700 leading-relaxed">
                        {line}
                      </p>
                    ))}
                  </div>

                  {rec.weakTopics.length > 0 && (
                    <div>
                      <h4 className="font-bold text-slate-900 mb-2">
                        Materi Perlu Pendampingan:
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {rec.weakTopics.map((wt) => (
                          <li key={wt.topic}>
                            • <strong>{wt.topic}</strong> ({wt.elemen}) — Nomor{' '}
                            {wt.wrongQuestions.join(', ')}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        downloadStudentResultPdf(selectedStudent, rec)
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Unduh Laporan PDF</span>
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Settings & Google Spreadsheet Modal */}
      {showSettingsModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 shadow-xl space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Pengaturan Ujian & Sinkronisasi Google Spreadsheet
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Atur mode pengawasan ujian, pembahasan siswa, dan endpoint Google Apps Script.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                aria-label="Tutup"
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Toggles */}
            <div className="space-y-3">
              <label className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-slate-200 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Mode Pengawasan Ketat (Anti-Curang)
                  </span>
                  <span className="block text-xs text-slate-500">
                    Catat peringatan jika siswa berpindah tab; otomatis akhiri tes setelah {SCHOOL_CONFIG.MAX_STRICT_VIOLATIONS} kali pelanggaran.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={strictMode}
                  onChange={(e) => onToggleStrictMode(e.target.checked)}
                  className="w-5 h-5 accent-blue-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-slate-200 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Izinkan Siswa Melihat Pembahasan
                  </span>
                  <span className="block text-xs text-slate-500">
                    Tampilkan kunci jawaban & pembahasan konsep di halaman hasil tes siswa.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={allowReview}
                  onChange={(e) => onToggleAllowReview(e.target.checked)}
                  className="w-5 h-5 accent-blue-700 cursor-pointer"
                />
              </label>
            </div>

            {/* GAS URL Config */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <label
                htmlFor="gas-url-input"
                className="block text-sm font-bold text-slate-900"
              >
                URL Web App Google Apps Script (/exec)
              </label>
              <input
                id="gas-url-input"
                type="url"
                value={gasUrlInput}
                onChange={(e) => setGasUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3.5 py-2 text-xs font-mono text-slate-800 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveGasUrl}
                  className="px-3.5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  Simpan URL
                </button>
                <button
                  type="button"
                  onClick={handleTestGas}
                  disabled={isTestingGas}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {isTestingGas ? 'Menguji...' : 'Uji Koneksi Spreadsheet'}
                </button>
              </div>
              {gasTestMessage && (
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {gasTestMessage}
                </p>
              )}
            </div>

            {/* Apps Script Code Snippet */}
            <div className="space-y-2 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  Kode Google Apps Script Siap Pakai
                </span>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  {copiedScript ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Kode</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-48">
                {GOOGLE_APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Question Modal */}
      {(isAddingQuestion || editingQuestion) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveQuestionForm}
            className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">
                {editingQuestion ? 'Edit Butir Soal' : 'Tambah Soal Baru'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingQuestion(null);
                  setIsAddingQuestion(false);
                }}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Pertanyaan Soal
              </label>
              <textarea
                required
                rows={3}
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Elemen
                </label>
                <select
                  value={qElemen}
                  onChange={(e) => setQElemen(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Pancasila">Pancasila</option>
                  <option value="UUD NRI Tahun 1945">UUD NRI Tahun 1945</option>
                  <option value="Bhinneka Tunggal Ika">
                    Bhinneka Tunggal Ika
                  </option>
                  <option value="NKRI">NKRI</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Kesukaran
                </label>
                <select
                  value={qDifficulty}
                  onChange={(e) =>
                    setQDifficulty(e.target.value as DifficultyLevel)
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Mudah">Mudah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Sukar">Sukar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Level Kognitif
                </label>
                <select
                  value={qLevel}
                  onChange={(e) =>
                    setQLevel(e.target.value as 'L1' | 'L2' | 'L3')
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="L1">L1 (Pemahaman)</option>
                  <option value="L2">L2 (Penerapan)</option>
                  <option value="L3">L3 (Penalaran)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Topik Materi
              </label>
              <input
                type="text"
                required
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {(!editingQuestion || editingQuestion.type === 'pg') && (
              <div className="space-y-2.5">
                {(
                  [
                    { id: 'A', val: qOptA, set: setQOptA },
                    { id: 'B', val: qOptB, set: setQOptB },
                    { id: 'C', val: qOptC, set: setQOptC },
                    { id: 'D', val: qOptD, set: setQOptD },
                  ] as const
                ).map((opt) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    <span className="w-7 text-xs font-bold text-slate-700">
                      {opt.id}.
                    </span>
                    <input
                      type="text"
                      required
                      value={opt.val}
                      onChange={(e) => opt.set(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                ))}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kunci Jawaban
                  </label>
                  <select
                    value={qCorrect}
                    onChange={(e) => setQCorrect(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="A">Pilihan A</option>
                    <option value="B">Pilihan B</option>
                    <option value="C">Pilihan C</option>
                    <option value="D">Pilihan D</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Pembahasan
              </label>
              <textarea
                rows={2}
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingQuestion(null);
                  setIsAddingQuestion(false);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                Simpan Soal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation Dialogs */}
      {confirmClearAll && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Hapus Seluruh Data Nilai?
            </h3>
            <p className="text-sm text-slate-600 mb-5">
              Tindakan ini akan menghapus seluruh rekap nilai peserta didik dari perangkat lokal dan Google Spreadsheet terkait.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3.5 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Ya, Hapus Semua
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmResetBank && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Reset Bank Soal Standar?
            </h3>
            <p className="text-sm text-slate-600 mb-5">
              Seluruh perubahan kustom pada Bank Soal akan dikembalikan ke 50 butir soal standar Pendidikan Pancasila Kelas VI.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetBank(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleResetBank}
                className="px-3.5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                Ya, Reset Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
