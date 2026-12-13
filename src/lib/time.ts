import { format, formatDistanceToNow } from 'date-fns';
import { ro as roLocale } from 'date-fns/locale';
import { toZonedTime } from 'date-fns-tz';

export const BUCHAREST_TZ = 'Europe/Bucharest';

export function toBucharestDate(input: Date | string | number): Date {
  const d = input instanceof Date ? input : new Date(input);
  return toZonedTime(d, BUCHAREST_TZ);
}

export function formatRoDateTime(input: Date | string | number): string {
  const zoned = toBucharestDate(input);
  return format(zoned, 'd MMM yyyy, HH:mm', { locale: roLocale });
}

export function formatRoDate(input: Date | string | number): string {
  const zoned = toBucharestDate(input);
  return format(zoned, 'd MMM yyyy', { locale: roLocale });
}

export function formatRoTime(input: Date | string | number): string {
  const zoned = toBucharestDate(input);
  return format(zoned, 'HH:mm:ss', { locale: roLocale });
}

export function formatRoRelative(input: Date | string | number): string {
  const d = input instanceof Date ? input : new Date(input);
  return formatDistanceToNow(d, { addSuffix: true, locale: roLocale });
}

export function getBucharestHour(date: Date = new Date()): number {
  const zoned = toBucharestDate(date);
  return zoned.getHours();
}
