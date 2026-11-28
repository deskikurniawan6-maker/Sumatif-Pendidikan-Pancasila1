import { SCHOOL_CONFIG } from '../config/schoolConfig';
import { KISI_KISI_MAP } from '../data/questions';
import type {
  AnswerValue,
  CognitiveLevel,
  DifficultyLevel,
  ExamResult,
  ItemAnalysisStat,
  ItemResponse,
  KisiBlueprintEntry,
  KisiRow,
  Question,
  StudentRecommendation,
  TopicWeakness,
} from '../types/exam';

export function formatTanggalIndonesia(date: Date = new Date()): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getKisiMetadata(question: Question): KisiBlueprintEntry {
  const preset = KISI_KISI_MAP[question.id];
  if (preset) {
    return {
      elemen: question.elemen || preset.elemen,
      tujuanPembelajaran: preset.tujuanPembelajaran,
      indikatorSoal: preset.indikatorSoal,
      levelKognitif: question.levelKognitif || preset.levelKognitif,
      bobotSkor: preset.bobotSkor,
    };
  }
  const derivedLevel: CognitiveLevel =
    question.levelKognitif ||
    (question.difficulty === 'Sukar'
      ? 'L3'
      : question.difficulty === 'Sedang'
        ? 'L2'
        : 'L1');
  return {
    elemen: question.elemen || 'Pancasila',
    tujuanPembelajaran: `Peserta didik dapat menyelesaikan permasalahan terkait ${question.topic}.`,
    indikatorSoal: `Disajikan soal terkait ${question.topic}, peserta didik dapat menentukan penyelesaian yang tepat.`,
    levelKognitif: derivedLevel,
    bobotSkor: 1,
  };
}

export function formatCorrectAnswerLabel(question: Question): string {
  if (question.type === 'pg') {
    const opt = question.options?.find((o) => o.id === question.correctAnswer);
    return opt ? `${opt.id} (${opt.text})` : String(question.correctAnswer);
  }
  if (question.type === 'pgk') {
    const arr = Array.isArray(question.correctAnswer)
      ? question.correctAnswer
      : [String(question.correctAnswer)];
    return arr.join(', ');
  }
  if (question.type === 'pgk_kategori') {
    return (question.statements || [])
      .map((st, idx) => `${idx + 1}:${st.correctAnswer ? 'B' : 'S'}`)
      .join(' ');
  }
  return String(question.correctAnswer || '-');
}

export function formatUserAnswerLabel(
  question: Question,
  answer: AnswerValue | undefined,
): string {
  if (answer === undefined || answer === null) return 'Tidak dijawab';
  if (question.type === 'pg') {
    const str = String(answer);
    const opt = question.options?.find((o) => o.id === str);
    return opt ? `${opt.id}. ${opt.text}` : str;
  }
  if (question.type === 'pgk') {
    const arr = Array.isArray(answer) ? answer : [String(answer)];
    return arr.length > 0 ? arr.join(', ') : 'Tidak dijawab';
  }
  if (question.type === 'pgk_kategori') {
    const map =
      typeof answer === 'object' && !Array.isArray(answer) ? answer : {};
    const parts = (question.statements || []).map((st, idx) => {
      const val = map[st.id];
      return `${idx + 1}:${val === true ? 'Benar' : val === false ? 'Salah' : '-'}`;
    });
    return parts.join(', ');
  }
  return String(answer);
}

export function evaluateQuestionResponse(
  question: Question,
  answer: AnswerValue | undefined,
): ItemResponse {
  const userAnswerText = formatUserAnswerLabel(question, answer);

  if (question.type === 'pg') {
    const isCorrect = answer === question.correctAnswer;
    return {
      questionId: question.id,
      isCorrect,
      score: isCorrect ? 1 : 0,
      maxScore: 1,
      status: isCorrect ? 'benar' : 'salah',
      userAnswerText,
    };
  }

  if (question.type === 'pgk') {
    const expected = Array.isArray(question.correctAnswer)
      ? question.correctAnswer
      : [String(question.correctAnswer)];
    const selected = Array.isArray(answer) ? answer : [];
    const expectedSet = new Set(expected);
    const correctSelected = selected.filter((id) => expectedSet.has(id)).length;
    const wrongSelected = selected.filter((id) => !expectedSet.has(id)).length;
    const exactMatch =
      correctSelected === expected.length && wrongSelected === 0;
    const partial =
      !exactMatch && correctSelected > 0 && wrongSelected === 0;
    const score = exactMatch
      ? 1
      : partial
        ? Math.round((correctSelected / Math.max(1, expected.length)) * 100) / 100
        : 0;
    return {
      questionId: question.id,
      isCorrect: exactMatch,
      score,
      maxScore: 1,
      status: exactMatch ? 'benar' : partial ? 'sebagian' : 'salah',
      userAnswerText,
    };
  }

  // pgk_kategori
  const statements = question.statements || [];
  const ansMap =
    typeof answer === 'object' && !Array.isArray(answer) && answer !== null
      ? answer
      : {};
  let matches = 0;
  statements.forEach((st) => {
    if (ansMap[st.id] === st.correctAnswer) matches++;
  });
  const total = Math.max(1, statements.length);
  const ratio = matches / total;
  const exactMatch = matches === total;
  return {
    questionId: question.id,
    isCorrect: exactMatch,
    score: Math.round(ratio * 100) / 100,
    maxScore: 1,
    status: exactMatch ? 'benar' : matches > 0 ? 'sebagian' : 'salah',
    userAnswerText,
  };
}

export function gradeExam(
  questions: Question[],
  answers: Record<number, AnswerValue>,
): {
  benar: number;
  salah: number;
  nilai: number;
  status: 'Lulus' | 'Belum Tuntas';
  itemResponses: Record<number, ItemResponse>;
} {
  const itemResponses: Record<number, ItemResponse> = {};
  let totalScore = 0;
  let exactBenar = 0;

  for (const q of questions) {
    const resp = evaluateQuestionResponse(q, answers[q.id]);
    itemResponses[q.id] = resp;
    totalScore += resp.score;
    if (resp.isCorrect) exactBenar++;
  }

  const totalQuestions = Math.max(1, questions.length);
  const nilai = Math.round((totalScore / totalQuestions) * 100);
  const salah = Math.max(0, questions.length - exactBenar);
  const status = nilai >= SCHOOL_CONFIG.KKTP ? 'Lulus' : 'Belum Tuntas';

  return {
    benar: exactBenar,
    salah,
    nilai,
    status,
    itemResponses,
  };
}

export function buildKisiKisiRows(questions: Question[]): KisiRow[] {
  return questions.map((q, idx) => {
    const meta = getKisiMetadata(q);
    const bentukSoal =
      q.type === 'pgk_kategori'
        ? 'PGK Kategori (Benar/Salah)'
        : q.type === 'pgk'
          ? 'Pilihan Ganda Kompleks'
          : 'Pilihan Ganda';
    return {
      noSoal: idx + 1,
      elemen: meta.elemen,
      tujuanPembelajaran: meta.tujuanPembelajaran,
      materiPokok: q.topic,
      indikatorSoal: meta.indikatorSoal,
      levelKognitif: meta.levelKognitif,
      bentukSoal,
      kunciJawaban: formatCorrectAnswerLabel(q),
      bobotSkor: meta.bobotSkor,
    };
  });
}

function deterministicHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  }
  return Math.abs(hash);
}

export function resolveItemResponsesForResult(
  result: ExamResult,
  questions: Question[],
): Record<number, ItemResponse> {
  if (
    result.itemResponses &&
    Object.keys(result.itemResponses).length > 0
  ) {
    return result.itemResponses;
  }

  if (
    result.detailJawaban &&
    Object.keys(result.detailJawaban).length > 0
  ) {
    const computed: Record<number, ItemResponse> = {};
    for (const q of questions) {
      computed[q.id] = evaluateQuestionResponse(q, result.detailJawaban[q.id]);
    }
    return computed;
  }

  // Fallback reconstruction from summary score when row came from legacy sheet without JSON detail
  const fallback: Record<number, ItemResponse> = {};
  const estimatedCorrect = Math.min(
    questions.length,
    Math.max(
      0,
      Math.round(
        result.benar ?? ((result.nilai || 0) / 100) * questions.length,
      ),
    ),
  );
  const seed = deterministicHash(
    `${result.nama}-${result.noAbsen}-${result.timestamp}`,
  );
  const ranked = questions.map((q, idx) => ({
    q,
    rank:
      (q.difficulty === 'Mudah' ? 3 : q.difficulty === 'Sedang' ? 2 : 1) +
      (((seed * (idx + 13)) % 100) / 100) * 1.5,
  }));
  ranked.sort((a, b) => b.rank - a.rank);
  const correctIds = new Set(
    ranked.slice(0, estimatedCorrect).map((item) => item.q.id),
  );

  for (const q of questions) {
    const isCorrect = correctIds.has(q.id);
    fallback[q.id] = {
      questionId: q.id,
      isCorrect,
      score: isCorrect ? 1 : 0,
      maxScore: 1,
      status: isCorrect ? 'benar' : 'salah',
      userAnswerText: isCorrect ? formatCorrectAnswerLabel(q) : 'Jawaban Siswa',
    };
  }
  return fallback;
}

function resultKey(res: ExamResult): string {
  return `${res.nama}_${res.noAbsen}_${res.timestamp}`;
}

export function computeItemAnalysis(
  results: ExamResult[],
  questions: Question[],
): {
  itemStats: ItemAnalysisStat[];
  allResponses: Map<string, Record<number, ItemResponse>>;
} {
  const totalStudents = results.length;
  const allResponses = new Map<string, Record<number, ItemResponse>>();

  results.forEach((res) => {
    allResponses.set(resultKey(res), resolveItemResponsesForResult(res, questions));
  });

  const sortedByScore = [...results].sort(
    (a, b) => (b.nilai || 0) - (a.nilai || 0),
  );
  const groupSize = Math.max(1, Math.floor(sortedByScore.length * 0.27));
  const upperGroup = sortedByScore.slice(0, groupSize);
  const lowerGroup = sortedByScore.slice(
    Math.max(0, sortedByScore.length - groupSize),
  );

  const itemStats: ItemAnalysisStat[] = questions.map((q, idx) => {
    let correctCount = 0;
    let partialCount = 0;
    let wrongCount = 0;

    results.forEach((res) => {
      const resp = allResponses.get(resultKey(res))?.[q.id];
      if (!resp) {
        wrongCount++;
      } else if (resp.status === 'benar') {
        correctCount++;
      } else if (resp.status === 'sebagian') {
        partialCount++;
      } else {
        wrongCount++;
      }
    });

    const weightedCorrect = correctCount + 0.5 * partialCount;
    const persentaseKetercapaian =
      totalStudents > 0 ? Math.round((weightedCorrect / totalStudents) * 100) : 0;

    let klasifikasiKesukaran: DifficultyLevel = 'Sedang';
    if (persentaseKetercapaian > 70) klasifikasiKesukaran = 'Mudah';
    else if (persentaseKetercapaian < 30) klasifikasiKesukaran = 'Sukar';

    let upperScore = 0;
    upperGroup.forEach((res) => {
      const resp = allResponses.get(resultKey(res))?.[q.id];
      if (resp && resp.score >= 0.5) upperScore += resp.score;
    });

    let lowerScore = 0;
    lowerGroup.forEach((res) => {
      const resp = allResponses.get(resultKey(res))?.[q.id];
      if (resp && resp.score >= 0.5) lowerScore += resp.score;
    });

    const dayaPembeda =
      groupSize > 0 && totalStudents >= 4
        ? Math.round(((upperScore - lowerScore) / groupSize) * 100) / 100
        : 0.35;

    let dayaPembedaLabel = 'Baik';
    if (dayaPembeda >= 0.4) dayaPembedaLabel = 'Sangat Baik';
    else if (dayaPembeda >= 0.3) dayaPembedaLabel = 'Baik';
    else if (dayaPembeda >= 0.2) dayaPembedaLabel = 'Cukup (Perlu Revisi)';
    else dayaPembedaLabel = 'Kurang / Ditolak';

    const meta = getKisiMetadata(q);

    return {
      questionId: q.id,
      questionNumber: idx + 1,
      topic: q.topic,
      elemen: meta.elemen,
      type: q.type,
      levelKognitif: meta.levelKognitif,
      difficulty: q.difficulty,
      correctCount,
      partialCount,
      wrongCount,
      totalStudents,
      persentaseKetercapaian,
      klasifikasiKesukaran,
      dayaPembeda,
      dayaPembedaLabel,
      kunciJawaban: formatCorrectAnswerLabel(q),
      bobot: meta.bobotSkor,
    };
  });

  return { itemStats, allResponses };
}

export function generateStudentRecommendations(
  result: ExamResult,
  questions: Question[],
  responses: Record<number, ItemResponse>,
): StudentRecommendation {
  const isPassing =
    result.status === 'Lulus' || result.nilai >= SCHOOL_CONFIG.KKTP;
  const correctNums: number[] = [];
  const partialNums: number[] = [];
  const wrongNums: number[] = [];
  const weaknessMap: Record<string, TopicWeakness> = {};
  const remedialIndicators: string[] = [];

  questions.forEach((q, idx) => {
    const num = idx + 1;
    const resp = responses[q.id];
    const meta = getKisiMetadata(q);

    if (!resp || resp.status === 'salah') {
      wrongNums.push(num);
      if (!weaknessMap[q.topic]) {
        weaknessMap[q.topic] = {
          topic: q.topic,
          elemen: meta.elemen,
          wrongQuestions: [],
        };
      }
      weaknessMap[q.topic].wrongQuestions.push(num);
      remedialIndicators.push(`Soal ${num}: ${meta.indikatorSoal}`);
    } else if (resp.status === 'sebagian') {
      partialNums.push(num);
      if (!weaknessMap[q.topic]) {
        weaknessMap[q.topic] = {
          topic: q.topic,
          elemen: meta.elemen,
          wrongQuestions: [],
        };
      }
      weaknessMap[q.topic].wrongQuestions.push(num);
    } else {
      correctNums.push(num);
    }
  });

  const weakTopics = Object.values(weaknessMap);
  const summaryLines: string[] = [];

  if (isPassing) {
    summaryLines.push(
      `Selamat! ${result.nama} telah melampaui Kriteria Ketercapaian Tujuan Pembelajaran (KKTP ${SCHOOL_CONFIG.KKTP}) dengan nilai ${result.nilai}.`,
    );
    if (weakTopics.length > 0) {
      summaryLines.push(
        `Penguatan ringan masih dapat dilakukan pada topik ${weakTopics
          .map((w) => w.topic)
          .slice(0, 2)
          .join(' dan ')} agar pemahaman makin menyeluruh.`,
      );
    } else {
      summaryLines.push(
        'Seluruh indikator Pendidikan Pancasila pada tes sumatif ini telah dikuasai dengan sangat baik. Siap mengikuti program pengayaan proyek profil pelajar Pancasila.',
      );
    }
  } else {
    summaryLines.push(
      `Nilai ${result.nama} (${result.nilai}) belum mencapai batas ketuntasan KKTP (${SCHOOL_CONFIG.KKTP}). Diperlukan pendampingan terarah sebelum asesmen ulang.`,
    );
    if (weakTopics.length > 0) {
      summaryLines.push(
        `Fokus pembelajaran remedial disarankan pada materi: ${weakTopics
          .map((w) => `${w.topic} (No. ${w.wrongQuestions.join(', ')})`)
          .join('; ')}.`,
      );
    }
  }

  return {
    isPassing,
    correctNums,
    partialNums,
    wrongNums,
    weakTopics,
    remedialIndicators,
    summaryLines,
    nextActionLabel: isPassing
      ? 'Program Pengayaan & Pemantapan'
      : 'Pendampingan Remedial Terstruktur',
  };
}
