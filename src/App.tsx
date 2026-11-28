import { useState } from 'react';
import { ExamWorkspace } from './components/ExamWorkspace';
import { IdentityStep } from './components/IdentityStep';
import { ResultStep } from './components/ResultStep';
import { TeacherPanel } from './components/TeacherPanel';
import { TopBar } from './components/TopBar';
import { SCHOOL_CONFIG } from './config/schoolConfig';
import {
  getAllowReview,
  getQuestionBank,
  getStrictMode,
  setAllowReview as persistAllowReview,
  setStrictMode as persistStrictMode,
  submitExamResult,
} from './services/examStorage';
import type {
  AnswerValue,
  AppStep,
  ExamResult,
  Question,
  StudentIdentity,
  ViolationLog,
} from './types/exam';
import { gradeExam } from './utils/analytics';

const INITIAL_IDENTITY: StudentIdentity = {
  nama: '',
  kelas: SCHOOL_CONFIG.KELAS,
  noAbsen: '',
  tglLahir: '',
};

export default function App() {
  const [step, setStep] = useState<AppStep>(1);
  const [previousStudentStep, setPreviousStudentStep] = useState<1 | 2 | 3>(1);
  const [questions, setQuestions] = useState<Question[]>(() =>
    getQuestionBank(),
  );
  const [allowReview, setAllowReviewState] = useState<boolean>(() =>
    getAllowReview(),
  );
  const [strictMode, setStrictModeState] = useState<boolean>(() =>
    getStrictMode(),
  );
  const [teacherAuth, setTeacherAuth] = useState(false);

  const [student, setStudent] = useState<StudentIdentity>(INITIAL_IDENTITY);
  const [lastResult, setLastResult] = useState<ExamResult | null>(null);
  const [syncMessage, setSyncMessage] = useState<string>('');

  const handleToggleAllowReview = (allow: boolean) => {
    setAllowReviewState(allow);
    persistAllowReview(allow);
  };

  const handleToggleStrictMode = (strict: boolean) => {
    setStrictModeState(strict);
    persistStrictMode(strict);
  };

  const handleStartExam = (identity: StudentIdentity) => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore if fullscreen is restricted by browser/iframe
    }
    setStudent(identity);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinishExam = async (payload: {
    answers: Record<number, AnswerValue>;
    violationsCount: number;
    violationLogs: ViolationLog[];
    submissionReason: 'normal' | 'timeout' | 'strict_violation';
    terminationNote: string;
    durationSeconds: number;
  }) => {
    const graded = gradeExam(questions, payload.answers);
    const result: ExamResult = {
      id: `res-${Date.now()}`,
      timestamp: new Date().toLocaleString('id-ID'),
      nama: student.nama,
      kelas: student.kelas,
      noAbsen: student.noAbsen,
      tglLahir: student.tglLahir,
      benar: graded.benar,
      salah: graded.salah,
      nilai: graded.nilai,
      status: graded.status,
      mataPelajaran: SCHOOL_CONFIG.MATA_PELAJARAN,
      sekolah: SCHOOL_CONFIG.SEKOLAH,
      detailJawaban: payload.answers,
      itemResponses: graded.itemResponses,
      violationsCount: payload.violationsCount,
      violationLogs: payload.violationLogs,
      submissionReason: payload.submissionReason,
      terminationNote: payload.terminationNote,
      durationSeconds: payload.durationSeconds,
      syncedToCloud: false,
    };

    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore
    }

    setLastResult(result);
    setStep(3);
    setSyncMessage('Menyimpan jawaban dan menyinkronkan ke Google Spreadsheet...');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const syncOutcome = await submitExamResult(result);
    setLastResult((prev) =>
      prev ? { ...prev, syncedToCloud: syncOutcome.syncedCloud } : prev,
    );
    setSyncMessage(syncOutcome.message);
  };

  const handleRetrySync = async () => {
    if (!lastResult) return;
    setSyncMessage('Mengirim ulang hasil tes ke Google Spreadsheet...');
    const syncOutcome = await submitExamResult(lastResult);
    setLastResult((prev) =>
      prev ? { ...prev, syncedToCloud: syncOutcome.syncedCloud } : prev,
    );
    setSyncMessage(syncOutcome.message);
  };

  const handleResetToStart = () => {
    setStudent(INITIAL_IDENTITY);
    setLastResult(null);
    setSyncMessage('');
    setStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTeacherPanel = () => {
    if (step !== 4) {
      setPreviousStudentStep(step);
    }
    setStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToStudent = () => {
    setStep(previousStudentStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {step !== 2 && (
        <TopBar
          currentStep={step}
          onOpenTeacherPanel={handleOpenTeacherPanel}
          onBackToStudent={handleBackToStudent}
        />
      )}

      <div className="flex-1">
        {step === 1 && (
          <IdentityStep
            questionCount={questions.length}
            strictMode={strictMode}
            initialIdentity={student}
            onStartExam={handleStartExam}
          />
        )}

        {step === 2 && (
          <ExamWorkspace
            student={student}
            questions={questions}
            strictMode={strictMode}
            onFinishExam={handleFinishExam}
          />
        )}

        {step === 3 && lastResult && (
          <ResultStep
            result={lastResult}
            questions={questions}
            allowReview={allowReview}
            syncStatusMessage={syncMessage}
            onRetrySync={handleRetrySync}
            onResetToStart={handleResetToStart}
          />
        )}

        {step === 4 && (
          <TeacherPanel
            questions={questions}
            onUpdateQuestions={setQuestions}
            allowReview={allowReview}
            onToggleAllowReview={handleToggleAllowReview}
            strictMode={strictMode}
            onToggleStrictMode={handleToggleStrictMode}
            isAuthenticated={teacherAuth}
            onAuthenticate={() => setTeacherAuth(true)}
          />
        )}
      </div>

      {step !== 2 && (
        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {SCHOOL_CONFIG.SEKOLAH} · Kabupaten {SCHOOL_CONFIG.KOTA}
            </span>
            <span>
              Asesmen Sumatif {SCHOOL_CONFIG.MATA_PELAJARAN} Kelas {SCHOOL_CONFIG.KELAS}
            </span>
          </div>
        </footer>
      )}
    </div>
  );
}
