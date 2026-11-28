export type QuestionType = 'pg' | 'pgk' | 'pgk_kategori';

export type CognitiveLevel = 'L1' | 'L2' | 'L3';

export type DifficultyLevel = 'Mudah' | 'Sedang' | 'Sukar';

export interface QuestionOption {
  id: string;
  text: string;
}

export interface CategoryStatement {
  id: string;
  text: string;
  correctAnswer: boolean;
}

export interface Question {
  id: number;
  type: QuestionType;
  topic: string;
  difficulty: DifficultyLevel;
  elemen?: string;
  levelKognitif?: CognitiveLevel;
  text: string;
  imageUrl?: string;
  imageAlt?: string;
  imageSvg?: string;
  options?: QuestionOption[];
  statements?: CategoryStatement[];
  correctAnswer: string | string[] | Record<string, boolean>;
  explanation: string;
}

export interface KisiBlueprintEntry {
  elemen: string;
  tujuanPembelajaran: string;
  indikatorSoal: string;
  levelKognitif: CognitiveLevel;
  bobotSkor: number;
}

export interface KisiRow {
  noSoal: number;
  elemen: string;
  tujuanPembelajaran: string;
  materiPokok: string;
  indikatorSoal: string;
  levelKognitif: CognitiveLevel;
  bentukSoal: string;
  kunciJawaban: string;
  bobotSkor: number;
}

export interface StudentIdentity {
  nama: string;
  kelas: string;
  noAbsen: string;
  tglLahir: string;
}

export type AnswerValue = string | string[] | Record<string, boolean>;

export interface ItemResponse {
  questionId: number;
  isCorrect: boolean;
  score: number;
  maxScore: number;
  status: 'benar' | 'sebagian' | 'salah';
  userAnswerText: string;
}

export interface ViolationLog {
  timestamp: string;
  reason: string;
}

export interface ExamResult {
  id: string;
  timestamp: string;
  nama: string;
  kelas: string;
  noAbsen: string;
  tglLahir: string;
  benar: number;
  salah: number;
  nilai: number;
  status: 'Lulus' | 'Belum Tuntas';
  mataPelajaran: string;
  sekolah: string;
  detailJawaban?: Record<number, AnswerValue>;
  itemResponses?: Record<number, ItemResponse>;
  violationsCount?: number;
  violationLogs?: ViolationLog[];
  submissionReason?: 'normal' | 'timeout' | 'strict_violation';
  terminationNote?: string;
  durationSeconds?: number;
  syncedToCloud?: boolean;
}

export interface ItemAnalysisStat {
  questionId: number;
  questionNumber: number;
  topic: string;
  elemen: string;
  type: QuestionType;
  levelKognitif: CognitiveLevel;
  difficulty: DifficultyLevel;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  totalStudents: number;
  persentaseKetercapaian: number;
  klasifikasiKesukaran: DifficultyLevel;
  dayaPembeda: number;
  dayaPembedaLabel: string;
  kunciJawaban: string;
  bobot: number;
}

export interface TopicWeakness {
  topic: string;
  elemen: string;
  wrongQuestions: number[];
}

export interface StudentRecommendation {
  isPassing: boolean;
  correctNums: number[];
  partialNums: number[];
  wrongNums: number[];
  weakTopics: TopicWeakness[];
  remedialIndicators: string[];
  summaryLines: string[];
  nextActionLabel: string;
}

export type AppStep = 1 | 2 | 3 | 4;
export type TeacherTab = 'rekap' | 'analisis' | 'kisi' | 'bank';
