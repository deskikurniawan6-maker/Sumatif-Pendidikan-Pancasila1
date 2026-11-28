import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { SCHOOL_CONFIG } from '../config/schoolConfig';
import type {
  ExamResult,
  ItemAnalysisStat,
  KisiRow,
  Question,
  StudentRecommendation,
} from '../types/exam';
import { formatCorrectAnswerLabel, formatTanggalIndonesia } from './analytics';

function drawPdfHeader(doc: jsPDF, subtitle: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(SCHOOL_CONFIG.SEKOLAH.toUpperCase(), pageWidth / 2, 16, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Asesmen Sumatif ${SCHOOL_CONFIG.MATA_PELAJARAN} Kelas ${SCHOOL_CONFIG.KELAS} · Tahun Pelajaran ${SCHOOL_CONFIG.TAHUN_PELAJARAN}`,
    pageWidth / 2,
    22,
    { align: 'center' },
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(29, 78, 216);
  doc.text(subtitle, pageWidth / 2, 28, { align: 'center' });

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.line(14, 32, pageWidth - 14, 32);

  return 39;
}

function drawSignatures(doc: jsPDF, startY: number): void {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = startY;
  if (y > pageHeight - 46) {
    doc.addPage();
    y = 24;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);

  doc.text('Mengetahui,', 20, y);
  doc.text('Kepala Sekolah', 20, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(SCHOOL_CONFIG.KEPALA_SEKOLAH, 20, y + 25);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${SCHOOL_CONFIG.NIP_KEPALA_SEKOLAH}`, 20, y + 30);

  const rightX = pageWidth - 78;
  doc.text(
    `${SCHOOL_CONFIG.KOTA}, ${formatTanggalIndonesia()}`,
    rightX,
    y,
  );
  doc.text(`Guru Kelas ${SCHOOL_CONFIG.KELAS}`, rightX, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(SCHOOL_CONFIG.GURU, rightX, y + 25);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${SCHOOL_CONFIG.NIP_GURU}`, rightX, y + 30);
}

export function downloadStudentResultPdf(
  result: ExamResult,
  recommendation: StudentRecommendation,
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = drawPdfHeader(doc, 'LAPORAN HASIL TES SUMATIF PESERTA DIDIK');

  // Identity box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 34, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Nama Siswa     : ${result.nama}`, 19, y + 8);
  doc.text(`Kelas / Absen  : ${result.kelas} / No. ${result.noAbsen}`, 19, y + 15);
  doc.text(`Tanggal Lahir  : ${result.tglLahir || '-'}`, 19, y + 22);
  doc.text(`Waktu Selesai  : ${result.timestamp}`, 19, y + 29);

  // Score block on right side of box
  const isPassing = recommendation.isPassing;
  doc.setFillColor(isPassing ? 236 : 254, isPassing ? 253 : 242, isPassing ? 245 : 242);
  doc.setDrawColor(isPassing ? 16 : 220, isPassing ? 185 : 38, isPassing ? 129 : 38);
  doc.roundedRect(pageWidth - 62, y + 4, 43, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('NILAI AKHIR', pageWidth - 40.5, y + 10, { align: 'center' });

  doc.setFontSize(22);
  doc.setTextColor(isPassing ? 5 : 220, isPassing ? 150 : 38, isPassing ? 105 : 38);
  doc.text(String(result.nilai), pageWidth - 40.5, y + 20, { align: 'center' });

  doc.setFontSize(8.5);
  doc.text(
    isPassing ? 'TUNTAS KKTP' : 'BELUM TUNTAS',
    pageWidth - 40.5,
    y + 26.5,
    { align: 'center' },
  );

  y += 43;

  // Breakdown stats
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Ringkasan Capaian', 14, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Jawaban Benar: ${result.benar}   |   Jawaban Salah: ${result.salah}   |   KKTP Sekolah: ${SCHOOL_CONFIG.KKTP}   |   Pelanggaran Fokus: ${result.violationsCount || 0} kali`,
    14,
    y,
  );
  y += 10;

  // Diagnostic Recommendations
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Rekomendasi Tindak Lanjut (${recommendation.nextActionLabel})`, 14, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  for (const line of recommendation.summaryLines) {
    const wrapped = doc.splitTextToSize(`• ${line}`, pageWidth - 28);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 5 + 1.5;
  }

  if (recommendation.weakTopics.length > 0) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Materi yang Perlu Diperkuat:', 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    for (const wt of recommendation.weakTopics) {
      const txt = doc.splitTextToSize(
        `- ${wt.topic} (Elemen ${wt.elemen}) — Nomor Soal: ${wt.wrongQuestions.join(', ')}`,
        pageWidth - 28,
      );
      doc.text(txt, 14, y);
      y += txt.length * 4.8 + 1;
    }
  }

  drawSignatures(doc, y + 14);

  const safeName = result.nama.replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Hasil_Sumatif_Pancasila_${safeName}.pdf`);
}

export function downloadNaskahSoalPdf(questions: Question[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = drawPdfHeader(doc, 'NASKAH SOAL SUMATIF PENDIDIKAN PANCASILA');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Materi: ${SCHOOL_CONFIG.MATERI}  |  Jumlah Soal: ${questions.length} Butir  |  Waktu: ${SCHOOL_CONFIG.EXAM_DURATION_MINUTES} Menit`,
    14,
    y,
  );
  y += 8;

  questions.forEach((q, idx) => {
    const stemLines = doc.splitTextToSize(`${idx + 1}. ${q.text}`, pageWidth - 28);
    const estHeight = stemLines.length * 4.8 + 26;
    if (y + estHeight > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(stemLines, 14, y);
    y += stemLines.length * 4.8 + 1.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);

    if (q.type === 'pg' || q.type === 'pgk') {
      for (const opt of q.options || []) {
        const optLines = doc.splitTextToSize(
          `${opt.id}. ${opt.text}`,
          pageWidth - 36,
        );
        if (y + optLines.length * 4.5 > pageHeight - 15) {
          doc.addPage();
          y = 18;
        }
        doc.text(optLines, 20, y);
        y += optLines.length * 4.5 + 0.5;
      }
    } else if (q.type === 'pgk_kategori') {
      (q.statements || []).forEach((st, sIdx) => {
        const stLines = doc.splitTextToSize(
          `(${sIdx + 1}) ${st.text} [Benar / Salah]`,
          pageWidth - 36,
        );
        if (y + stLines.length * 4.5 > pageHeight - 15) {
          doc.addPage();
          y = 18;
        }
        doc.text(stLines, 20, y);
        y += stLines.length * 4.5 + 0.5;
      });
    }
    y += 3.5;
  });

  // Kunci Jawaban appendix
  doc.addPage();
  y = drawPdfHeader(doc, 'KUNCI JAWABAN NASKAH SOAL');
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);

  questions.forEach((q, idx) => {
    if (y > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
    const keyLabel = formatCorrectAnswerLabel(q);
    const lines = doc.splitTextToSize(
      `No. ${idx + 1} (${q.levelKognitif || 'L1'}): ${keyLabel}`,
      pageWidth - 28,
    );
    doc.text(lines, 14, y);
    y += lines.length * 4.6 + 1;
  });

  doc.save('Naskah_Soal_Sumatif_Pendidikan_Pancasila_VI.pdf');
}

export function downloadKisiKisiPdf(rows: KisiRow[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = drawPdfHeader(doc, 'KISI-KISI PENULISAN SOAL ASESMEN SUMATIF');

  const cols = [
    { header: 'No', width: 10 },
    { header: 'Elemen', width: 32 },
    { header: 'Tujuan Pembelajaran', width: 65 },
    { header: 'Materi Pokok', width: 42 },
    { header: 'Indikator Soal', width: 70 },
    { header: 'Level', width: 14 },
    { header: 'Kunci', width: 36 },
  ];

  const drawRowHeader = (currY: number): number => {
    let x = 14;
    doc.setFillColor(29, 78, 216);
    doc.rect(14, currY, pageWidth - 28, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    for (const c of cols) {
      doc.text(c.header, x + 1.5, currY + 5.5);
      x += c.width;
    }
    return currY + 8;
  };

  y = drawRowHeader(y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);

  rows.forEach((row, idx) => {
    const cells = [
      String(row.noSoal),
      row.elemen,
      row.tujuanPembelajaran,
      row.materiPokok,
      row.indikatorSoal,
      row.levelKognitif,
      row.kunciJawaban,
    ];
    const wrapped = cells.map((txt, cIdx) =>
      doc.splitTextToSize(txt, cols[cIdx].width - 3),
    );
    const maxLines = Math.max(...wrapped.map((w) => w.length));
    const rowH = Math.max(7, maxLines * 3.8 + 3);

    if (y + rowH > pageHeight - 16) {
      doc.addPage();
      y = drawRowHeader(16);
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, pageWidth - 28, rowH, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y, pageWidth - 28, rowH, 'S');

    doc.setTextColor(30, 41, 59);
    let x = 14;
    wrapped.forEach((lines, cIdx) => {
      doc.text(lines, x + 1.5, y + 4.5);
      x += cols[cIdx].width;
    });
    y += rowH;
  });

  drawSignatures(doc, y + 10);
  doc.save('Kisi_Kisi_Sumatif_Pendidikan_Pancasila_VI.pdf');
}

export function downloadRekapAnalisisPdf(
  results: ExamResult[],
  itemStats: ItemAnalysisStat[],
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = drawPdfHeader(doc, 'REKAP NILAI & ANALISIS BUTIR SOAL');

  const total = results.length;
  const avg =
    total > 0
      ? Math.round(
          (results.reduce((acc, r) => acc + (r.nilai || 0), 0) / total) * 10,
        ) / 10
      : 0;
  const passing = results.filter(
    (r) => r.status === 'Lulus' || r.nilai >= SCHOOL_CONFIG.KKTP,
  ).length;
  const passPct = total > 0 ? Math.round((passing / total) * 100) : 0;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Peserta: ${total} Siswa  |  Rata-Rata: ${avg}  |  Tuntas KKTP (${SCHOOL_CONFIG.KKTP}): ${passing} Siswa (${passPct}%)`,
    14,
    y,
  );
  y += 7;

  // Student table
  const drawTableHead = (currY: number): number => {
    doc.setFillColor(29, 78, 216);
    doc.rect(14, currY, pageWidth - 28, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(255, 255, 255);
    doc.text('No', 16, currY + 5);
    doc.text('Nama Peserta Didik', 26, currY + 5);
    doc.text('Absen', 96, currY + 5);
    doc.text('Benar', 114, currY + 5);
    doc.text('Salah', 130, currY + 5);
    doc.text('Nilai', 146, currY + 5);
    doc.text('Status', 164, currY + 5);
    return currY + 7.5;
  };

  y = drawTableHead(y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);

  results.forEach((r, idx) => {
    if (y > pageHeight - 18) {
      doc.addPage();
      y = drawTableHead(16);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, pageWidth - 28, 6.8, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y, pageWidth - 28, 6.8, 'S');
    doc.setTextColor(30, 41, 59);
    doc.text(String(idx + 1), 16, y + 4.7);
    doc.text(r.nama.slice(0, 36), 26, y + 4.7);
    doc.text(String(r.noAbsen || '-'), 96, y + 4.7);
    doc.text(String(r.benar), 114, y + 4.7);
    doc.text(String(r.salah), 130, y + 4.7);
    doc.setFont('helvetica', 'bold');
    doc.text(String(r.nilai), 146, y + 4.7);
    doc.setFont('helvetica', 'normal');
    doc.text(r.status, 164, y + 4.7);
    y += 6.8;
  });

  // Page 2: Item Analysis
  doc.addPage();
  y = drawPdfHeader(doc, 'ANALISIS BUTIR SOAL (KESUKARAN & DAYA PEMBEDA)');

  const drawAnalysisHead = (currY: number): number => {
    doc.setFillColor(15, 23, 42);
    doc.rect(14, currY, pageWidth - 28, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('No', 16, currY + 5);
    doc.text('Topik / Elemen', 26, currY + 5);
    doc.text('Lvl', 96, currY + 5);
    doc.text('Benar', 108, currY + 5);
    doc.text('Tuntas %', 124, currY + 5);
    doc.text('Kesukaran', 145, currY + 5);
    doc.text('Daya Pembeda', 170, currY + 5);
    return currY + 7.5;
  };

  y = drawAnalysisHead(y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);

  itemStats.forEach((st, idx) => {
    if (y > pageHeight - 18) {
      doc.addPage();
      y = drawAnalysisHead(16);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, pageWidth - 28, 6.5, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y, pageWidth - 28, 6.5, 'S');
    doc.setTextColor(30, 41, 59);
    doc.text(String(st.questionNumber), 16, y + 4.5);
    doc.text(st.topic.slice(0, 38), 26, y + 4.5);
    doc.text(st.levelKognitif, 96, y + 4.5);
    doc.text(`${st.correctCount}/${st.totalStudents}`, 108, y + 4.5);
    doc.text(`${st.persentaseKetercapaian}%`, 124, y + 4.5);
    doc.text(st.klasifikasiKesukaran, 145, y + 4.5);
    doc.text(`${st.dayaPembeda} (${st.dayaPembedaLabel.split(' ')[0]})`, 170, y + 4.5);
    y += 6.5;
  });

  drawSignatures(doc, y + 10);
  doc.save('Rekap_Nilai_dan_Analisis_Pancasila_VI.pdf');
}

export function exportResultsToExcel(results: ExamResult[]): void {
  const rows = results.map((r, idx) => ({
    No: idx + 1,
    'Nama Siswa': r.nama,
    Kelas: r.kelas,
    'Nomor Absen': r.noAbsen,
    'Tanggal Lahir': r.tglLahir,
    Benar: r.benar,
    Salah: r.salah,
    'Nilai Akhir': r.nilai,
    'Status Ketuntasan': r.status,
    Pelanggaran: r.violationsCount || 0,
    'Waktu Selesai': r.timestamp,
    Keterangan: r.terminationNote || r.submissionReason || 'normal',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Nilai Pancasila');
  XLSX.writeFile(
    workbook,
    `Rekap_Nilai_Pendidikan_Pancasila_Kelas_${SCHOOL_CONFIG.KELAS}.xlsx`,
  );
}
