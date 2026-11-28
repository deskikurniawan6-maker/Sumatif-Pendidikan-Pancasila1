import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  ImageOff,
  Maximize2,
  Minimize2,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { SCHOOL_CONFIG } from '../config/schoolConfig';
import type {
  AnswerValue,
  Question,
  StudentIdentity,
  ViolationLog,
} from '../types/exam';
import { formatCountdown } from '../utils/analytics';

interface ExamWorkspaceProps {
  student: StudentIdentity;
  questions: Question[];
  strictMode: boolean;
  onFinishExam: (payload: {
    answers: Record<number, AnswerValue>;
    violationsCount: number;
    violationLogs: ViolationLog[];
    submissionReason: 'normal' | 'timeout' | 'strict_violation';
    terminationNote: string;
    durationSeconds: number;
  }) => void;
}

export function ExamWorkspace({
  student,
  questions,
  strictMode,
  onFinishExam,
}: ExamWorkspaceProps) {
  const totalDurationSeconds = SCHOOL_CONFIG.EXAM_DURATION_MINUTES * 60;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(totalDurationSeconds);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [violationsCount, setViolationsCount] = useState(0);
  const [violationLogs, setViolationLogs] = useState<ViolationLog[]>([]);
  const [warningModal, setWarningModal] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<Record<number, boolean>>({});
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore if browser/iframe restricts programmatic fullscreen
    }
  };

  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const violationsRef = useRef(violationsCount);
  violationsRef.current = violationsCount;
  const violationLogsRef = useRef(violationLogs);
  violationLogsRef.current = violationLogs;
  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;

  const triggerSubmit = useCallback(
    (
      reason: 'normal' | 'timeout' | 'strict_violation',
      note: string = '',
    ) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      onFinishExam({
        answers: answersRef.current,
        violationsCount: violationsRef.current,
        violationLogs: violationLogsRef.current,
        submissionReason: reason,
        terminationNote: note,
        durationSeconds: Math.max(
          1,
          totalDurationSeconds - secondsLeftRef.current,
        ),
      });
    },
    [onFinishExam, totalDurationSeconds],
  );

  // Countdown Timer
  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          triggerSubmit(
            'timeout',
            `Waktu pengerjaan ${SCHOOL_CONFIG.EXAM_DURATION_MINUTES} menit telah habis.`,
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [triggerSubmit]);

  // Strict mode visibility monitor
  useEffect(() => {
    if (!strictMode) return;

    const recordViolation = (reason: string) => {
      if (submittedRef.current) return;
      const nextCount = violationsRef.current + 1;
      const entry: ViolationLog = {
        timestamp: new Date().toLocaleTimeString('id-ID'),
        reason,
      };
      const nextLogs = [...violationLogsRef.current, entry];
      setViolationsCount(nextCount);
      setViolationLogs(nextLogs);
      violationsRef.current = nextCount;
      violationLogsRef.current = nextLogs;

      if (nextCount >= SCHOOL_CONFIG.MAX_STRICT_VIOLATIONS) {
        triggerSubmit(
          'strict_violation',
          `Ujian diakhiri otomatis karena meninggalkan layar ujian sebanyak ${nextCount} kali.`,
        );
      } else {
        setWarningModal(
          `Peringatan (${nextCount}/${SCHOOL_CONFIG.MAX_STRICT_VIOLATIONS}): Anda terdeteksi meninggalkan tab/layar ujian. Tetap fokus pada lembar soal.`,
        );
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordViolation('Berpindah tab atau menyembunyikan jendela peramban');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [strictMode, triggerSubmit]);

  const currentQuestion = questions[currentIdx];

  const isQuestionAnswered = useCallback(
    (q: Question): boolean => {
      const val = answers[q.id];
      if (val === undefined || val === null) return false;
      if (q.type === 'pg') return typeof val === 'string' && val.length > 0;
      if (q.type === 'pgk') return Array.isArray(val) && val.length > 0;
      if (q.type === 'pgk_kategori') {
        const obj = typeof val === 'object' && !Array.isArray(val) ? val : {};
        return (q.statements || []).every(
          (st) => obj[st.id] === true || obj[st.id] === false,
        );
      }
      return false;
    },
    [answers],
  );

  const answeredCount = useMemo(
    () => questions.filter((q) => isQuestionAnswered(q)).length,
    [questions, isQuestionAnswered],
  );
  const flaggedCount = useMemo(
    () => questions.filter((q) => flagged[q.id]).length,
    [questions, flagged],
  );
  const unansweredCount = questions.length - answeredCount;

  const handleSelectPg = (optionId: string) => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionId }));
  };

  const handleTogglePgk = (optionId: string) => {
    setAnswers((prev) => {
      const curr = Array.isArray(prev[currentQuestion.id])
        ? (prev[currentQuestion.id] as string[])
        : [];
      const exists = curr.includes(optionId);
      const next = exists
        ? curr.filter((id) => id !== optionId)
        : [...curr, optionId];
      return { ...prev, [currentQuestion.id]: next };
    });
  };

  const handleSelectStatement = (statementId: string, value: boolean) => {
    setAnswers((prev) => {
      const curr =
        typeof prev[currentQuestion.id] === 'object' &&
        !Array.isArray(prev[currentQuestion.id])
          ? (prev[currentQuestion.id] as Record<string, boolean>)
          : {};
      return {
        ...prev,
        [currentQuestion.id]: { ...curr, [statementId]: value },
      };
    });
  };

  const toggleFlag = () => {
    setFlagged((prev) => ({
      ...prev,
      [currentQuestion.id]: !prev[currentQuestion.id],
    }));
  };

  const isLowTime = secondsLeft <= 300;

  if (!currentQuestion) return null;

  return (
    <main className="min-h-screen w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
      {/* Compact Exam Status Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-bold text-slate-900">{student.nama}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-slate-600 tabular-nums">
            Absen {student.noAbsen} / Kelas {student.kelas}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-slate-600 font-medium tabular-nums">
            Terjawab {answeredCount} dari {questions.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Keluar dari Layar Penuh' : 'Masuk Layar Penuh'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                <span>Keluar Layar Penuh</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                <span>Layar Penuh</span>
              </>
            )}
          </button>

          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-mono font-bold tabular-nums ${
              isLowTime
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>{formatCountdown(secondsLeft)}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowSubmitConfirm(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>Kumpulkan</span>
          </button>
        </div>
      </div>

      {/* Main 2-column Exam Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-8">
          {/* Unboxed Metadata Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500">
              <span className="font-bold text-blue-700 tabular-nums">
                Soal {currentIdx + 1} / {questions.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.difficulty}</span>
              {currentQuestion.type === 'pgk' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700">
                    Pilihan Ganda Kompleks
                  </span>
                </>
              )}
              {currentQuestion.type === 'pgk_kategori' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700">
                    Benar / Salah
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={toggleFlag}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                flagged[currentQuestion.id]
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <span>
                {flagged[currentQuestion.id] ? 'Ditandai Ragu' : 'Tandai Ragu'}
              </span>
            </button>
          </div>

          {/* Stimulus Image or Diagram */}
          {currentQuestion.imageUrl && (
            <div className="mb-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              {imgFailed[currentQuestion.id] ? (
                <div className="p-8 flex flex-col items-center justify-center text-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 min-h-[200px]">
                  <ImageOff className="w-8 h-8 mb-2 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">
                    {currentQuestion.imageAlt || currentQuestion.topic}
                  </p>
                </div>
              ) : (
                <img
                  src={currentQuestion.imageUrl}
                  alt={currentQuestion.imageAlt || currentQuestion.topic}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgFailed((prev) => ({
                      ...prev,
                      [currentQuestion.id]: true,
                    }))
                  }
                  className="w-full max-h-80 object-contain mx-auto bg-white"
                />
              )}
            </div>
          )}

          {currentQuestion.imageSvg && (
            <div
              className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-3 overflow-x-auto flex justify-center"
              dangerouslySetInnerHTML={{ __html: currentQuestion.imageSvg }}
            />
          )}

          {/* Question Text */}
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed whitespace-pre-line mb-6">
            {currentQuestion.text}
          </h2>

          {/* Answer Input Area */}
          {currentQuestion.type === 'pg' && (
            <div className="space-y-3" role="radiogroup" aria-label="Pilihan Jawaban">
              {(currentQuestion.options || []).map((opt) => {
                const selected = answers[currentQuestion.id] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectPg(opt.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      selected
                        ? 'bg-blue-50 border-blue-700 text-slate-900'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border ${
                        selected
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-slate-50 border-slate-300 text-slate-700'
                      }`}
                    >
                      {opt.id}
                    </span>
                    <span className="text-sm sm:text-base leading-relaxed">
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'pgk' && (
            <div className="space-y-3" aria-label="Pilihan Ganda Kompleks">
              <p className="text-xs font-medium text-slate-500 mb-2">
                Pilih lebih dari satu jawaban yang benar:
              </p>
              {(currentQuestion.options || []).map((opt) => {
                const selectedArr = Array.isArray(answers[currentQuestion.id])
                  ? (answers[currentQuestion.id] as string[])
                  : [];
                const selected = selectedArr.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    onClick={() => handleTogglePgk(opt.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      selected
                        ? 'bg-blue-50 border-blue-700 text-slate-900'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded flex items-center justify-center shrink-0 mt-0.5 border ${
                        selected
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-white border-slate-300'
                      }`}
                    >
                      {selected && <Check className="w-4 h-4" />}
                    </span>
                    <span className="text-sm sm:text-base leading-relaxed">
                      <strong className="mr-1.5">{opt.id}.</strong>
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'pgk_kategori' && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Pernyataan</th>
                    <th className="py-3 px-3 text-center font-semibold w-24">
                      Benar
                    </th>
                    <th className="py-3 px-3 text-center font-semibold w-24">
                      Salah
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(currentQuestion.statements || []).map((st) => {
                    const ansMap =
                      typeof answers[currentQuestion.id] === 'object' &&
                      !Array.isArray(answers[currentQuestion.id])
                        ? (answers[currentQuestion.id] as Record<
                            string,
                            boolean
                          >)
                        : {};
                    const val = ansMap[st.id];
                    return (
                      <tr key={st.id} className="bg-white">
                        <td className="py-3.5 px-4 text-slate-800">{st.text}</td>
                        <td className="py-3.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleSelectStatement(st.id, true)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              val === true
                                ? 'bg-blue-700 border-blue-700 text-white'
                                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Benar
                          </button>
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleSelectStatement(st.id, false)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              val === false
                                ? 'bg-blue-700 border-blue-700 text-white'
                                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Salah
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Navigation Controls */}
          <div className="mt-8 pt-5 border-t border-slate-200 flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Sebelumnya</span>
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-lg text-white bg-blue-700 hover:bg-blue-800 cursor-pointer whitespace-nowrap"
              >
                <span>Selanjutnya</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-lg text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>Selesai & Kumpulkan</span>
              </button>
            )}
          </div>
        </section>

        {/* Right: Question Navigator */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 lg:sticky lg:top-24">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Navigasi Nomor Soal
          </h3>

          <div className="grid grid-cols-5 sm:grid-cols-10 lg:grid-cols-5 gap-2 mb-5">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isFlagged = !!flagged[q.id];
              const isDone = isQuestionAnswered(q);

              let btnClass =
                'bg-white border-slate-300 text-slate-700 hover:bg-slate-50';
              if (isCurrent) {
                btnClass =
                  'bg-blue-700 border-blue-700 text-white ring-2 ring-blue-700/25';
              } else if (isFlagged) {
                btnClass = 'bg-amber-100 border-amber-400 text-amber-900';
              } else if (isDone) {
                btnClass = 'bg-emerald-50 border-emerald-500 text-emerald-800';
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Soal nomor ${idx + 1}`}
                  className={`h-10 rounded-lg border text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer ${btnClass}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-emerald-50 border border-emerald-500 inline-block" />
                Sudah dijawab
              </span>
              <span className="font-mono font-bold tabular-nums">
                {answeredCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-amber-100 border border-amber-400 inline-block" />
                Ditandai ragu-ragu
              </span>
              <span className="font-mono font-bold tabular-nums">
                {flaggedCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-white border border-slate-300 inline-block" />
                Belum dijawab
              </span>
              <span className="font-mono font-bold tabular-nums">
                {unansweredCount}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSubmitConfirm(true)}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>Kumpulkan Jawaban</span>
          </button>
        </aside>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-start gap-3 mb-4">
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="submit-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Konfirmasi Pengumpulan Tes
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Pastikan seluruh jawaban telah diperiksa sebelum dikirim.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-5 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Soal Terjawab</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {answeredCount} / {questions.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Belum Dijawab</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {unansweredCount}
                </span>
              </div>
              {flaggedCount > 0 && (
                <div className="flex justify-between">
                  <span className="text-amber-700">Masih Ditandai Ragu</span>
                  <span className="font-mono font-bold text-amber-700 tabular-nums">
                    {flaggedCount}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSubmitConfirm(false);
                  triggerSubmit('normal', 'Diselesaikan oleh peserta didik');
                }}
                className="px-4 py-2 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                Ya, Kumpulkan Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strict Mode Violation Warning Modal */}
      {warningModal && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-red-200 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-start gap-3 mb-4">
              <div className="p-2.5 rounded-lg bg-red-50 text-red-700 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Peringatan Pengawasan Ujian
                </h3>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                  {warningModal}
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setWarningModal(null)}
                className="px-4 py-2 text-sm font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Saya Mengerti, Lanjutkan Ujian
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
