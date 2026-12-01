import { Platform } from 'react-native';
// Legacy API: the new object-oriented API isn't available in Expo Go yet.
import * as Calendar from 'expo-calendar/legacy';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { calendarUrl } from './api';
import { DAYS } from './theme';
import type { AiTimetableEntry } from './types';

const CALENDAR_TITLE = 'Timetable AI';

/** "2026-09-15" -> local Date at midnight (avoids UTC shift of new Date(str)). */
export function parseLocalDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function firstOccurrence(semesterStart: Date, weekday: number): Date {
  const date = new Date(semesterStart);
  const diff = (weekday - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + diff);
  return date;
}

function atTime(date: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const result = new Date(date);
  result.setHours(h, m, 0, 0);
  return result;
}

export async function findExistingCalendar(): Promise<Calendar.Calendar | undefined> {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  return calendars.find((c) => c.title === CALENDAR_TITLE && c.allowsModifications);
}

async function createAppCalendar(): Promise<string> {
  if (Platform.OS === 'ios') {
    const defaultCalendar = await Calendar.getDefaultCalendarAsync();
    return Calendar.createCalendarAsync({
      title: CALENDAR_TITLE,
      color: '#4f46e5',
      entityType: Calendar.EntityTypes.EVENT,
      sourceId: defaultCalendar.source.id,
      source: defaultCalendar.source,
      name: CALENDAR_TITLE,
    });
  }

  return Calendar.createCalendarAsync({
    title: CALENDAR_TITLE,
    color: '#4f46e5',
    entityType: Calendar.EntityTypes.EVENT,
    source: { isLocalAccount: true, name: CALENDAR_TITLE, type: Calendar.SourceType.LOCAL },
    name: CALENDAR_TITLE,
    ownerAccount: 'personal',
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
  });
}

export async function requestCalendarAccess(): Promise<boolean> {
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  return status === 'granted';
}

/**
 * Writes every class as a weekly recurring event into a dedicated
 * "Timetable AI" calendar. If that calendar already exists it is
 * replaced, so re-importing never duplicates classes.
 */
export async function addToDeviceCalendar(
  entries: AiTimetableEntry[],
  semesterStart: string,
  semesterEnd: string
): Promise<number> {
  const existing = await findExistingCalendar();
  if (existing) {
    await Calendar.deleteCalendarAsync(existing.id);
  }

  const calendarId = await createAppCalendar();
  const start = parseLocalDate(semesterStart);
  const end = parseLocalDate(semesterEnd);
  end.setHours(23, 59, 59, 0);

  let created = 0;

  for (const entry of entries) {
    const day = DAYS.find((d) => d.key === entry.day);
    if (!day) continue;

    const first = firstOccurrence(start, day.weekday);
    if (first > end) continue;

    const notes = [
      entry.teacher && `Teacher: ${entry.teacher}`,
      entry.type && `Type: ${entry.type}`,
      entry.group && `Group: ${entry.group}`,
    ]
      .filter(Boolean)
      .join('\n');

    await Calendar.createEventAsync(calendarId, {
      title: entry.subject,
      location: entry.room || undefined,
      notes: notes || undefined,
      startDate: atTime(first, entry.start_time),
      endDate: atTime(first, entry.end_time),
      timeZone: 'Africa/Tunis',
      alarms: [{ relativeOffset: -15 }],
      recurrenceRule: {
        frequency: Calendar.Frequency.WEEKLY,
        endDate: end,
      },
    });
    created++;
  }

  return created;
}

/** Downloads the backend-generated .ics and opens the share sheet. */
export async function shareIcsFile(jobId: string): Promise<void> {
  const destination = new File(Paths.cache, `timetable-${jobId}.ics`);
  if (destination.exists) destination.delete();

  const file = await File.downloadFileAsync(calendarUrl(jobId), destination);

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/calendar',
    UTI: 'public.calendar-event',
    dialogTitle: 'Open timetable in…',
  });
}
