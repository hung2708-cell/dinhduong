/**
 * Offline Vietnamese Lunar Calendar converter (GMT+7)
 * Based on Ho Ngoc Duc's astronomical algorithm for Vietnam timezone.
 */

const PI = Math.PI;

function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  }
  return jd;
}

function getNewMoonDay(k: number, timeZone: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 =
    (0.1734 - 0.000393 * T) * Math.sin(M * dr) +
    0.0021 * Math.sin(2 * dr * M) -
    0.4068 * Math.sin(Mpr * dr) +
    0.0161 * Math.sin(dr * 2 * Mpr) -
    0.0004 * Math.sin(dr * 3 * Mpr) +
    0.0104 * Math.sin(dr * 2 * F) -
    0.0051 * Math.sin(dr * (M + Mpr)) -
    0.0074 * Math.sin(dr * (M - Mpr)) +
    0.0004 * Math.sin(dr * (2 * F + M)) -
    0.0004 * Math.sin(dr * (2 * F - M)) -
    0.0006 * Math.sin(dr * (2 * F + Mpr)) +
    0.001 * Math.sin(dr * (2 * F - Mpr)) +
    0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  const JdNew = Jd1 + C1 - deltat;
  return Math.floor(JdNew + 0.5 + timeZone / 24);
}

function getSunLongitude(jdn: number, timeZone: number): number {
  const T = (jdn - 2451545.5 - timeZone / 24) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - PI * 2 * Math.floor(L / (PI * 2));
  return Math.floor((L / PI) * 6);
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitude(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

// Standard 12-star cycle starting from Thanh Long (index 0)
const TWELVE_STARS = [
  { name: 'Thanh Long', hoangDao: true },
  { name: 'Minh Đường', hoangDao: true },
  { name: 'Thiên Hình', hoangDao: false },
  { name: 'Chu Tước', hoangDao: false },
  { name: 'Kim Quỹ', hoangDao: true },
  { name: 'Bảo Quang', hoangDao: true },
  { name: 'Bạch Hổ', hoangDao: false },
  { name: 'Ngọc Đường', hoangDao: true },
  { name: 'Thiên Lao', hoangDao: false },
  { name: 'Huyền Vũ', hoangDao: false },
  { name: 'Tư Mệnh', hoangDao: true },
  { name: 'Câu Trận', hoangDao: false },
];

// Starting Chi index of Thanh Long for each Lunar Month (1..12)
// Month 1,7 -> Tý (0); Month 2,8 -> Dần (2); Month 3,9 -> Thìn (4);
// Month 4,10 -> Ngọ (6); Month 5,11 -> Thân (8); Month 6,12 -> Tuất (10)
const THANH_LONG_START_CHI = [0, 2, 4, 6, 8, 10, 0, 2, 4, 6, 8, 10];

// Giờ Hoàng Đạo lookup by Day Chi group (chiIdx % 6)
const GIO_HOANG_DAO_BY_GROUP = [
  'Tý (23-1h), Sửu (1-3h), Mão (5-7h), Ngọ (11-13h), Thân (15-17h), Dậu (17-19h)', // Tý, Ngọ
  'Dần (3-5h), Mão (5-7h), Tỵ (9-11h), Thân (15-17h), Tuất (19-21h), Hợi (21-23h)', // Sửu, Mùi
  'Tý (23-1h), Sửu (1-3h), Thìn (7-9h), Tỵ (9-11h), Mùi (13-15h), Tuất (19-21h)', // Dần, Thân
  'Tý (23-1h), Dần (3-5h), Mão (5-7h), Ngọ (11-13h), Mùi (13-15h), Dậu (17-19h)', // Mão, Dậu
  'Dần (3-5h), Thìn (7-9h), Tỵ (9-11h), Thân (15-17h), Dậu (17-19h), Hợi (21-23h)', // Thìn, Tuất
  'Sửu (1-3h), Thìn (7-9h), Ngọ (11-13h), Mùi (13-15h), Tuất (19-21h), Hợi (21-23h)', // Tỵ, Hợi
];

export interface LunarDateInfo {
  day: number;
  month: number;
  year: number;
  leap: boolean;
  isMung1: boolean;
  isRam: boolean;
  isVegetarianDay: boolean;
  formattedShort: string; // e.g. "05/11 Âm lịch"
  specialLabel: string | null; // e.g. "Mùng 1 Âm lịch" or "Ngày Rằm (15 ÂL)"
  canChiDay: string; // e.g. "Ngày Giáp Tý"
  isHoangDao: boolean;
  starName: string;
  gioHoangDao: string;
  shouldDo: string;
  shouldAvoid: string;
}

export function convertSolarToLunar(isoDate: string, timeZone = 7): LunarDateInfo {
  const [yyStr, mmStr, ddStr] = isoDate.split('-');
  const yy = Number(yyStr);
  const mm = Number(mmStr);
  const dd = Number(ddStr);

  const dayNumber = jdFromDate(dd, mm, yy);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = Math.floor((monthStart - a11) / 29);
  let lunarLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        lunarLeap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth = lunarMonth - 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }

  const isMung1 = lunarDay === 1;
  const isRam = lunarDay === 15;
  const isVegetarianDay = isMung1 || isRam;

  const formattedShort = `${String(lunarDay).padStart(2, '0')}/${String(lunarMonth).padStart(2, '0')}${lunarLeap ? ' (N)' : ''} Âm lịch`;
  const specialLabel = isMung1
    ? 'Mùng 1 Âm lịch'
    : isRam
    ? 'Ngày Rằm (15 Âm lịch)'
    : null;

  const canIdx = (dayNumber + 9) % 10;
  const chiIdx = (dayNumber + 1) % 12;
  const canChiDay = `Ngày ${CAN[canIdx]} ${CHI[chiIdx]}`;

  const startChi = THANH_LONG_START_CHI[(lunarMonth - 1 + 12) % 12];
  const starIdx = (chiIdx - startChi + 12) % 12;
  const star = TWELVE_STARS[starIdx];

  const gioHoangDao = GIO_HOANG_DAO_BY_GROUP[chiIdx % 6];
  const shouldDo = star.hoangDao
    ? 'Khởi đầu thói quen mới, lên thực đơn ăn kiêng, tập luyện thể thao, gặp gỡ đối tác, khám sức khỏe.'
    : 'Duy trì nhịp sinh hoạt nhẹ nhàng, ăn uống thanh đạm, thiền định, nghỉ ngơi và dọn dẹp nhà cửa.';
  const shouldAvoid = star.hoangDao
    ? 'Tránh thức khuya quá sức, hạn chế đồ ăn nhiều dầu mỡ hoặc bỏ bữa.'
    : 'Hạn chế khởi sự việc lớn, tránh tranh cãi căng thẳng, hạn chế rượu bia và đồ ngọt công nghiệp.';

  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    leap: lunarLeap,
    isMung1,
    isRam,
    isVegetarianDay,
    formattedShort,
    specialLabel,
    canChiDay,
    isHoangDao: star.hoangDao,
    starName: star.name,
    gioHoangDao,
    shouldDo,
    shouldAvoid,
  };
}
