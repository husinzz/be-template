import moment from "moment";

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const WEEK = 7 * DAY;
export const MONTH = 30 * DAY;
export const YEAR = 365 * DAY;

export const TIME = {
  ONE_SECOND: SECOND,
  FIVE_SECONDS: 5 * SECOND,
  TEN_SECONDS: 10 * SECOND,
  HALF_MINUTE: 30 * SECOND,
  ONE_MINUTE: MINUTE,
  FIVE_MINUTES: 5 * MINUTE,
  TEN_MINUTES: 10 * MINUTE,
  HALF_HOUR: 30 * MINUTE,
  ONE_HOUR: HOUR,
  ONE_DAY: DAY,
  ONE_WEEK: WEEK,
};

export function dateNow() {
  return moment().utcOffset("+0700").format("YYYY-MM-DD HH:mm:ss");
}

export function ISO8601() {
  return moment().utcOffset("+0700").format("YYYY-MM-DD[T]HH:mm:ss.SSS[Z]");
}

export function EpochToISO8601(x: string) {
  return moment(+x * 1000).format("YYYY-MM-DD[T]HH:mm:ss.SSS[Z]");
}
