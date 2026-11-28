import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudCheck,
  CloudOff,
  Download,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { SCHOOL_CONFIG } from '../config/schoolConfig';
import type { ExamResult, Question } from '../types/exam';
import {
  formatCorrectAnswerLabel,
  generateStudentRecommendations,
  resolveItemResponsesForResult,
} from '../utils/analytics';
import { downloadStudentResultPdf } from '../utils/pdfExport';

interface ResultStepProps {
  result: ExamResult;
  questions: Question[];
  allowReview: boolean;
  syncStatusMessage: string;
  onRetrySync: () => Promise<void>;
  onResetToStart: () => void;
}

export function ResultStep({
  result,
  questions,
  allowReview,
  syncStatusMessage,
  onRetrySync,
  onResetToStart,
}: ResultStepProps) {
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');
  const [isRetrying, setIsRetrying] = useState(false);

  const itemResponses = useMemo(
    () => resolveItemResponsesForResult(result, questions),
    [result, questions],
  );

  const recommendation = useMemo(
    () => generateStudentRecommendations(result, questions, itemResponses),
    [result, questions, itemResponses],
  );

  const isPassing = recommendation.isPassing;

  const filteredReviewQuestions = useMemo(() => {
    if (reviewFilter === 'all') return questions;
    return questions.filter((q) => itemResponses[q.id]?.status !== 'benar');
  }, [questions, itemResponses, reviewFilter]);

  const handleRetrySync = async () => {
    setIsRetrying(true);
    try {
      await onRetrySync();
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Main Score Overview */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 mb-2">
              <span>{SCHOOL_CONFIG.SEKOLAH}</span>
              <span aria-hidden="true">·</span>
              <span>Kelas {result.kelas}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Absen {result.noAbsen}</span>
              <span aria-hidden="true">·</span>
              <span>{result.timestamp}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {result.nama}
            </h1>
            <div className="mt-2 inline-flex items-center gap-2 text-sm font-semibold">
              {isPassing ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Lulus / Tuntas KKTP (Batas Minimal {SCHOOL_CONFIG.KKTP})
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    Belum Tuntas KKTP (Batas Minimal {SCHOOL_CONFIG.KKTP})
                  </span>
                </span>
              )}
            </div>
          </div>

          <div
            className={`px-6 py-4 rounded-xl border text-center shrink-0 ${
              isPassing
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
              Nilai Akhir
            </p>
            <p className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums mt-1">
              {result.nilai}
            </p>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b border-slate-200">
          <div>
            <p className="text-xs text-slate-500">Jawaban Benar</p>
            <p className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-0.5">
              {result.benar} Soal
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Jawaban Salah</p>
            <p className="text-xl font-bold text-red-700 font-mono tabular-nums mt-0.5">
              {result.salah} Soal
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Catatan Fokus Layar</p>
            <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
              {result.violationsCount || 0} Kali
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Status Penyimpanan</p>
            <div className="flex items-center gap-1.5 mt-1 text-sm font-semibold">
              {result.syncedToCloud ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <CloudCheck className="w-4 h-4 shrink-0" />
                  <span>Tersinkron Cloud</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-700">
                  <CloudOff className="w-4 h-4 shrink-0" />
                  <span>Lokal Perangkat</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Sync Feedback + Actions */}
        <div className="pt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-slate-600 flex items-center gap-2">
            <span>{syncStatusMessage}</span>
            {!result.syncedToCloud && (
              <button
                type="button"
                disabled={isRetrying}
                onClick={handleRetrySync}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 underline cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`}
                />
                <span>Kirim Ulang ke Spreadsheet</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => downloadStudentResultPdf(result, recommendation)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Unduh Hasil Tes (PDF)</span>
            </button>

            <button
              type="button"
              onClick={onResetToStart}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Selesai / Peserta Berikutnya</span>
            </button>
          </div>
        </div>
      </section>

      {/* Diagnostic Recommendations */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <h2 className="text-lg font-bold text-slate-900 mb-1">
          Rekomendasi Tindak Lanjut Pembelajaran
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Program disarankan: <strong className="text-slate-800">{recommendation.nextActionLabel}</strong>
        </p>

        <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
          {recommendation.summaryLines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>

        {recommendation.weakTopics.length > 0 && (
          <div className="mt-5 pt-5 border-t border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Topik Materi untuk Penguatan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recommendation.weakTopics.map((wt) => (
                <div
                  key={wt.topic}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {wt.topic}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Elemen {wt.elemen} · Soal perlu ditinjau: No.{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-700">
                      {wt.wrongQuestions.join(', ')}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Optional Answer Review */}
      {allowReview && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Pembahasan & Kunci Jawaban
              </h2>
              <p className="text-sm text-slate-500">
                Tinjau kembali jawaban Anda beserta penjelasan konsep Pancasila.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  reviewFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({questions.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  reviewFilter === 'wrong'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Perlu Koreksi ({result.salah})
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {filteredReviewQuestions.map((q) => {
              const qNumber = questions.findIndex((item) => item.id === q.id) + 1;
              const resp = itemResponses[q.id];
              const isCorrect = resp?.status === 'benar';
              return (
                <article
                  key={q.id}
                  className="p-5 rounded-xl border border-slate-200 bg-slate-50/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        Soal {qNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{q.topic}</span>
                    </div>

                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Benar</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>Salah</span>
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-medium text-slate-900 mb-3 whitespace-pre-line">
                    {q.text}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white border border-slate-200 rounded-lg p-3.5 mb-3">
                    <div>
                      <span className="text-slate-500 block mb-0.5">
                        Jawaban Anda:
                      </span>
                      <span
                        className={`font-semibold ${
                          isCorrect ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {resp?.userAnswerText || 'Tidak dijawab'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block mb-0.5">
                        Kunci Jawaban:
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {formatCorrectAnswerLabel(q)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    <strong className="text-slate-800">Pembahasan:</strong>{' '}
                    {q.explanation}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
