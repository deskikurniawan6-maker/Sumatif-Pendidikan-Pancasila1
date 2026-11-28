import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { SCHOOL_CONFIG } from '../config/schoolConfig';
import type { StudentIdentity } from '../types/exam';

interface IdentityStepProps {
  questionCount: number;
  strictMode: boolean;
  initialIdentity: StudentIdentity;
  onStartExam: (identity: StudentIdentity) => void;
}

const BULAN_LIST = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const HARI_LIST = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const TAHUN_LIST = Array.from({ length: 13 }, (_, idx) => String(2019 - idx));

function getDaysInMonth(monthIndex: number, year: number): number {
  if (!monthIndex) return 31;
  return new Date(year || 2014, monthIndex, 0).getDate();
}

export function IdentityStep({
  questionCount,
  strictMode,
  initialIdentity,
  onStartExam,
}: IdentityStepProps) {
  const [nama, setNama] = useState(initialIdentity.nama);
  const [noAbsen, setNoAbsen] = useState(initialIdentity.noAbsen);

  const parsedParts = initialIdentity.tglLahir.match(
    /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/,
  );
  const [lahirTanggal, setLahirTanggal] = useState(
    parsedParts ? parsedParts[1] : '',
  );
  const [lahirBulan, setLahirBulan] = useState(
    parsedParts
      ? String(
          BULAN_LIST.findIndex(
            (b) => b.toLowerCase() === parsedParts[2].toLowerCase(),
          ) + 1 || '',
        )
      : '',
  );
  const [lahirTahun, setLahirTahun] = useState(
    parsedParts ? parsedParts[3] : '',
  );
  const [error, setError] = useState<string | null>(null);

  const maxDays = getDaysInMonth(Number(lahirBulan), Number(lahirTahun));
  const dayOptions = Array.from({ length: maxDays }, (_, idx) =>
    String(idx + 1),
  );

  const computedDayName =
    lahirTanggal && lahirBulan && lahirTahun
      ? HARI_LIST[
          new Date(
            Number(lahirTahun),
            Number(lahirBulan) - 1,
            Number(lahirTanggal),
          ).getDay()
        ]
      : null;

  const handleMonthOrYearChange = (nextBulan: string, nextTahun: string) => {
    setLahirBulan(nextBulan);
    setLahirTahun(nextTahun);
    if (lahirTanggal && nextBulan) {
      const limit = getDaysInMonth(Number(nextBulan), Number(nextTahun));
      if (Number(lahirTanggal) > limit) {
        setLahirTanggal(String(limit));
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nama.trim();
    const cleanAbsen = noAbsen.trim();
    if (cleanName.length < 3) {
      setError('Masukkan nama lengkap siswa minimal 3 huruf.');
      return;
    }
    if (!cleanAbsen || Number(cleanAbsen) <= 0) {
      setError('Masukkan nomor absen siswa yang valid.');
      return;
    }
    if (!lahirTanggal || !lahirBulan || !lahirTahun) {
      setError('Lengkapi tanggal, bulan, dan tahun lahir siswa.');
      return;
    }

    const monthName = BULAN_LIST[Number(lahirBulan) - 1];
    const formattedDob = `${lahirTanggal} ${monthName} ${lahirTahun}`;

    setError(null);
    onStartExam({
      nama: cleanName,
      kelas: SCHOOL_CONFIG.KELAS,
      noAbsen: cleanAbsen,
      tglLahir: formattedDob,
    });
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Official School & Assessment Briefing */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-slate-500 mb-3">
              <span>{SCHOOL_CONFIG.SEKOLAH}</span>
              <span aria-hidden="true">·</span>
              <span>Kab. {SCHOOL_CONFIG.KOTA}</span>
              <span aria-hidden="true">·</span>
              <span>Kurikulum Merdeka</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight mb-4">
              Asesmen Sumatif Pendidikan Pancasila Kelas {SCHOOL_CONFIG.KELAS}
            </h1>

            <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-6 max-w-2xl">
              Evaluasi pemahaman peserta didik mengenai{' '}
              <span className="font-semibold text-slate-800">
                {SCHOOL_CONFIG.MATERI}
              </span>
              . Jawab setiap soal dengan teliti dan jujur sesuai nilai-nilai Pancasila.
            </p>

            <div className="border-t border-slate-200 pt-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Petunjuk Pengerjaan Ujian
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <span>
                    Isi identitas diri dengan benar pada formulir di samping sebelum memulai tes.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <span>
                    Waktu pengerjaan adalah{' '}
                    <strong className="text-slate-900 tabular-nums">
                      {SCHOOL_CONFIG.EXAM_DURATION_MINUTES} menit
                    </strong>{' '}
                    untuk{' '}
                    <strong className="text-slate-900 tabular-nums">
                      {questionCount} butir soal
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <span>
                    Gunakan tombol <strong className="text-slate-900">Ragu-ragu</strong> apabila ingin meninjau ulang soal sebelum mengumpulkan.
                  </span>
                </li>
                {strictMode && (
                  <li className="flex items-start gap-2.5 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Mode Pengawasan Aktif:</strong> Dilarang berpindah tab atau menutup halaman ujian. Pelanggaran berpindah jendela hingga {SCHOOL_CONFIG.MAX_STRICT_VIOLATIONS} kali akan mengakhiri sesi ujian secara otomatis.
                    </span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-200 mt-6 pt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <span>
              Guru Pengampu:{' '}
              <strong className="text-slate-700">{SCHOOL_CONFIG.GURU}</strong>
            </span>
            <span>Tahun Pelajaran {SCHOOL_CONFIG.TAHUN_PELAJARAN}</span>
          </div>
        </section>

        {/* Right: Student Identity Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-1">
              Identitas Peserta Didik
            </h2>
            <p className="text-sm text-slate-500 mb-6">
              Lengkapi data diri berikut untuk membuka lembar soal.
            </p>

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="student-name"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Nama Lengkap Siswa
                </label>
                <input
                  id="student-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Contoh: Ni Putu Ayu Lestari"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="student-absen"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    Nomor Absen
                  </label>
                  <input
                    id="student-absen"
                    type="number"
                    min={1}
                    max={60}
                    required
                    placeholder="Contoh: 12"
                    value={noAbsen}
                    onChange={(e) => setNoAbsen(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="student-class"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    Kelas
                  </label>
                  <input
                    id="student-class"
                    type="text"
                    readOnly
                    value={`Kelas ${SCHOOL_CONFIG.KELAS}`}
                    className="w-full px-3.5 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Tanggal Lahir
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="dob-day"
                      className="block text-xs font-medium text-slate-500 mb-1"
                    >
                      Tanggal
                    </label>
                    <select
                      id="dob-day"
                      required
                      value={lahirTanggal}
                      onChange={(e) => setLahirTanggal(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20"
                    >
                      <option value="">Tgl</option>
                      {dayOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="dob-month"
                      className="block text-xs font-medium text-slate-500 mb-1"
                    >
                      Bulan
                    </label>
                    <select
                      id="dob-month"
                      required
                      value={lahirBulan}
                      onChange={(e) =>
                        handleMonthOrYearChange(e.target.value, lahirTahun)
                      }
                      className="w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20"
                    >
                      <option value="">Bulan</option>
                      {BULAN_LIST.map((bulan, idx) => (
                        <option key={bulan} value={String(idx + 1)}>
                          {bulan}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="dob-year"
                      className="block text-xs font-medium text-slate-500 mb-1"
                    >
                      Tahun
                    </label>
                    <select
                      id="dob-year"
                      required
                      value={lahirTahun}
                      onChange={(e) =>
                        handleMonthOrYearChange(lahirBulan, e.target.value)
                      }
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20"
                    >
                      <option value="">Tahun</option>
                      {TAHUN_LIST.map((th) => (
                        <option key={th} value={th}>
                          {th}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {computedDayName && (
                  <p className="text-xs text-slate-600 mt-1.5">
                    Hari lahir:{' '}
                    <span className="font-semibold text-slate-800">
                      {computedDayName}, {lahirTanggal}{' '}
                      {BULAN_LIST[Number(lahirBulan) - 1]} {lahirTahun}
                    </span>
                  </p>
                )}
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <Play className="w-4 h-4 shrink-0" />
                  <span>Mulai Tes Sumatif</span>
                </button>
              </div>
            </form>
          </div>

          <p className="text-xs text-slate-500 mt-5 pt-4 border-t border-slate-200">
            Nilai dan rekap jawaban akan tersimpan otomatis setelah menekan tombol kumpulkan.
          </p>
        </section>
      </div>

      {/* Full-width 4-column summary strip below hero split */}
      <section
        aria-label="Ringkasan Asesmen"
        className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Jumlah Soal</p>
            <p className="text-lg font-bold text-slate-900 font-mono tabular-nums">
              {questionCount} Butir
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Alokasi Waktu</p>
            <p className="text-lg font-bold text-slate-900 font-mono tabular-nums">
              {SCHOOL_CONFIG.EXAM_DURATION_MINUTES} Menit
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Batas Ketuntasan (KKTP)</p>
            <p className="text-lg font-bold text-slate-900 font-mono tabular-nums">
              Nilai {SCHOOL_CONFIG.KKTP}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Cakupan Elemen</p>
            <p className="text-lg font-bold text-slate-900">4 Elemen Inti</p>
          </div>
        </div>
      </section>
    </main>
  );
}
