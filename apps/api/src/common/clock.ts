import { BUSINESS_RULES } from "@nghe-ke/shared";

export interface Clock {
  now(): Date;
}

export const SYSTEM_CLOCK: Clock = {
  now: () => new Date(),
};

const VN_DATE_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_RULES.TIMEZONE_VN,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Ngày dương lịch theo giờ Việt Nam (Asia/Ho_Chi_Minh), dạng YYYY-MM-DD (docs/15 mục 2.7). */
export function vnDateOf(d: Date): string {
  return VN_DATE_FMT.format(d);
}

/** Thời điểm 00:00:00+07:00 của ngày Việt Nam chứa `d`, quy đổi sang Date UTC để truyền tham số SQL. */
export function vnDayStartUtc(d: Date): Date {
  return new Date(`${vnDateOf(d)}T00:00:00+07:00`);
}
