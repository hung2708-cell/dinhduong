import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  BodyMetrics,
  DailyLog,
  UserProfile,
  WeightRecord,
} from '../types/nutrition';
import { MEAL_TYPE_LABELS } from './calculations';

interface ExportPayload {
  dates: string[];
  dailyLogs: Record<string, DailyLog>;
  weightHistory: WeightRecord[];
  profile: UserProfile;
  metrics: BodyMetrics;
}

function buildSummaryRows({
  dates,
  dailyLogs,
  weightHistory,
  metrics,
}: ExportPayload) {
  const weightMap = new Map(weightHistory.map((w) => [w.date, w.weightKg]));
  return dates.map((date) => {
    const log = dailyLogs[date];
    const totals = (log?.meals || []).reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
    return {
      date,
      calories: totals.calories,
      targetCalories: metrics.targetCalories,
      protein: totals.protein,
      carbs: totals.carbs,
      fat: totals.fat,
      waterMl: log?.waterMl || 0,
      targetWaterMl: metrics.targetWaterMl,
      weightKg: weightMap.get(date) ?? '',
    };
  });
}

export function exportNutritionExcel(payload: ExportPayload) {
  const summaryRows = buildSummaryRows(payload).map((r) => ({
    'Ngày': r.date,
    'Calo nạp (kcal)': r.calories,
    'Mục tiêu Calo (kcal)': r.targetCalories,
    'Đạm (g)': r.protein,
    'Tinh bột (g)': r.carbs,
    'Chất béo (g)': r.fat,
    'Nước uống (ml)': r.waterMl,
    'Mục tiêu nước (ml)': r.targetWaterMl,
    'Cân nặng (kg)': r.weightKg,
  }));

  const detailRows: Record<string, string | number>[] = [];
  for (const date of payload.dates) {
    const log = payload.dailyLogs[date];
    if (!log) continue;
    for (const m of log.meals) {
      detailRows.push({
        'Ngày': date,
        'Bữa ăn': MEAL_TYPE_LABELS[m.mealType]?.label || m.mealType,
        'Tên món': m.foodName,
        'Khẩu phần': m.portion,
        'Calo (kcal)': m.calories,
        'Đạm (g)': m.protein,
        'Tinh bột (g)': m.carbs,
        'Chất béo (g)': m.fat,
      });
    }
  }

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  const wsDetails = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [{ 'Ngày': '', 'Bữa ăn': '', 'Tên món': 'Chưa có dữ liệu món ăn', 'Khẩu phần': '', 'Calo (kcal)': 0, 'Đạm (g)': 0, 'Tinh bột (g)': 0, 'Chất béo (g)': 0 }]
  );

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Tong_hop');
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Chi_tiet_mon_an');

  const fileName = `NutriMint_BaoCao_${payload.dates[0]}_den_${payload.dates[payload.dates.length - 1]}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

let cachedRobotoBase64: string | null = null;

async function loadRobotoFontBase64(): Promise<string> {
  if (cachedRobotoBase64) return cachedRobotoBase64;
  const res = await fetch('/fonts/Roboto-Regular.ttf');
  if (!res.ok) {
    throw new Error('Không thể tải font tiếng Việt Roboto-Regular.ttf');
  }
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  cachedRobotoBase64 = btoa(binary);
  return cachedRobotoBase64;
}

export async function exportNutritionPDF(payload: ExportPayload) {
  const fontBase64 = await loadRobotoFontBase64();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.addFileToVFS('Roboto-Regular.ttf', fontBase64);
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  doc.setFont('Roboto', 'normal');

  const startStr = payload.dates[0];
  const endStr = payload.dates[payload.dates.length - 1];

  // Header
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text('BÁO CÁO DINH DƯỠNG & SỨC KHỎE — NUTRIMINT', 14, 13);
  doc.setFontSize(10);
  doc.text(`Người dùng: ${payload.profile.name || 'Bạn'} | Thời gian: ${startStr} đến ${endStr}`, 14, 21);

  // Body metrics block
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.text('1. Chỉ số cơ thể & Mục tiêu hiện tại', 14, 38);

  doc.setFontSize(9.5);
  doc.text(
    `Chiều cao: ${payload.profile.heightCm} cm  |  Cân nặng: ${payload.profile.weightKg} kg (Mục tiêu: ${payload.profile.targetWeightKg} kg)  |  BMI: ${payload.metrics.bmi} (${payload.metrics.bmiLabel})`,
    14,
    45
  );
  doc.text(
    `BMR: ${payload.metrics.bmr} kcal  |  TDEE: ${payload.metrics.tdee} kcal  |  Calo mục tiêu: ${payload.metrics.targetCalories} kcal/ngày  |  Nước mục tiêu: ${payload.metrics.targetWaterMl} ml/ngày`,
    14,
    51
  );

  // Daily summary table
  doc.setFontSize(11);
  doc.text('2. Thống kê dinh dưỡng theo ngày', 14, 62);

  const rows = buildSummaryRows(payload).map((r) => [
    r.date,
    `${r.calories} / ${r.targetCalories}`,
    `${r.protein}g`,
    `${r.carbs}g`,
    `${r.fat}g`,
    `${r.waterMl} ml`,
    r.weightKg ? `${r.weightKg} kg` : '-',
  ]);

  autoTable(doc, {
    startY: 66,
    head: [['Ngày', 'Calo (Nạp/Mục tiêu)', 'Đạm', 'Tinh bột', 'Béo', 'Nước uống', 'Cân nặng']],
    body: rows,
    styles: {
      font: 'Roboto',
      fontStyle: 'normal',
      fontSize: 8.5,
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: 255,
      font: 'Roboto',
      fontStyle: 'normal',
    },
    alternateRowStyles: {
      fillColor: [244, 251, 248],
    },
  });

  const fileName = `NutriMint_BaoCao_${startStr}_den_${endStr}.pdf`;
  doc.save(fileName);
}
