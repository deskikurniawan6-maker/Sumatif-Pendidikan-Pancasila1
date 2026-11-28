import { ArrowLeft, ShieldCheck } from 'lucide-react';
import type { AppStep } from '../types/exam';

interface TopBarProps {
  currentStep: AppStep;
  onOpenTeacherPanel: () => void;
  onBackToStudent: () => void;
}

const STEPS: { id: 1 | 2 | 3; label: string }[] = [
  { id: 1, label: '1. Identitas' },
  { id: 2, label: '2. Lembar Soal' },
  { id: 3, label: '3. Hasil Tes' },
];

export function TopBar({
  currentStep,
  onOpenTeacherPanel,
  onBackToStudent,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            if (currentStep === 4) onBackToStudent();
          }}
          className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 rounded"
        >
          Sumatif Pancasila VI
        </a>

        <nav
          aria-label="Tahapan Tes Sumatif"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {STEPS.map((step) => {
            const isActive = currentStep === step.id;
            const isDone = currentStep > step.id && currentStep !== 4;
            return (
              <span
                key={step.id}
                className={`whitespace-nowrap shrink-0 pb-1 transition-colors ${
                  isActive
                    ? 'text-blue-700 font-bold border-b-2 border-blue-700'
                    : isDone
                      ? 'text-emerald-700 font-semibold'
                      : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {currentStep === 4 ? (
            <button
              type="button"
              onClick={onBackToStudent}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Halaman Ujian Siswa</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTeacherPanel}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Panel Guru</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
