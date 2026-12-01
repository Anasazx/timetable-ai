import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { confirmTimetable, getJobStatus } from '../../src/api';
import { addToDeviceCalendar, requestCalendarAccess, shareIcsFile } from '../../src/calendar';
import { Button } from '../../src/components/Button';
import { EntryCard } from '../../src/components/EntryCard';
import { POLL_INTERVAL_MS } from '../../src/config';
import { colors, DAYS, radius } from '../../src/theme';
import type {
  AiTimetableEntry,
  EditableEntry,
  ExtractionJobStatusResponse,
} from '../../src/types';

let keySeq = 0;
const newKey = () => `e${++keySeq}`;

function toEditable(job: ExtractionJobStatusResponse): EditableEntry[] {
  const entries = job.result?.entries ?? [];
  return entries.map((entry, index) => ({
    ...entry,
    uncertainties: entry.uncertainties ?? [],
    key: newKey(),
    issues: (job.validationIssues ?? []).filter((i) => i.entryIndex === index),
  }));
}

function toPayload(entries: EditableEntry[]): AiTimetableEntry[] {
  return entries.map(({ key, issues, ...entry }) => ({
    ...entry,
    start_time: entry.start_time.trim(),
    end_time: entry.end_time.trim(),
    subject: entry.subject.trim(),
  }));
}

function sortByDayAndTime<T extends AiTimetableEntry>(entries: T[]): T[] {
  const order = (day: string) => {
    const i = DAYS.findIndex((d) => d.key === day);
    return i === -1 ? 99 : i;
  };
  return [...entries].sort(
    (a, b) => order(a.day) - order(b.day) || a.start_time.localeCompare(b.start_time)
  );
}

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [job, setJob] = useState<ExtractionJobStatusResponse | null>(null);
  const [entries, setEntries] = useState<EditableEntry[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [addingToCalendar, setAddingToCalendar] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [newEntryKey, setNewEntryKey] = useState<string | null>(null);
  const mounted = useRef(true);

  // ---- Polling --------------------------------------------------------------
  useEffect(() => {
    mounted.current = true;
    let timer: ReturnType<typeof setTimeout>;
    const startedAt = Date.now();

    const poll = async () => {
      try {
        const response = await getJobStatus(id);
        if (!mounted.current) return;
        setJob(response);
        setElapsed(Math.round((Date.now() - startedAt) / 1000));

        if (response.status === 'PROCESSING') {
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        } else {
          setEntries(toEditable(response));
        }
      } catch (e) {
        if (mounted.current) {
          setFetchError(e instanceof Error ? e.message : 'Unable to retrieve the extraction status.');
        }
      }
    };

    poll();
    return () => {
      mounted.current = false;
      clearTimeout(timer);
    };
  }, [id]);

  // ---- Editing ----------------------------------------------------------------
  const updateEntry = useCallback((key: string, patch: Partial<EditableEntry>) => {
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));
  }, []);

  const removeEntry = useCallback((key: string) => {
    setEntries((list) => list.filter((e) => e.key !== key));
  }, []);

  const addEntry = () => {
    const key = newKey();
    setNewEntryKey(key);
    setEntries((list) => [
      ...list,
      {
        key,
        issues: [],
        day: 'Lundi',
        start_time: '08:00',
        end_time: '09:30',
        subject: '',
        teacher: '',
        room: '',
        group: null,
        type: 'cours',
        uncertainties: [],
      },
    ]);
  };

  const confirm = async () => {
    if (!job || confirming) return;
    setConfirming(true);
    try {
      const response = await confirmTimetable(job.jobId, {
        entries: toPayload(entries),
        questions_for_user: [],
      });
      setJob(response);
      setEntries(toEditable(response));
      if (response.status === 'NEEDS_CONFIRMATION') {
        Alert.alert('Some classes still need fixing', 'Check the entries marked in red.');
      }
    } catch (e) {
      Alert.alert('Could not confirm', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setConfirming(false);
    }
  };

  // ---- Calendar ---------------------------------------------------------------
  const addToCalendar = async () => {
    if (!job) return;
    const granted = await requestCalendarAccess();
    if (!granted) {
      Alert.alert('Calendar access needed', 'Allow calendar access in Settings to add your classes.');
      return;
    }

    const run = async () => {
      setAddingToCalendar(true);
      try {
        const count = await addToDeviceCalendar(
          toPayload(entries),
          job.semesterStart,
          job.semesterEnd
        );
        Alert.alert('Added to your calendar', `${count} weekly classes added to the "Timetable AI" calendar.`);
      } catch (e) {
        Alert.alert('Could not add to calendar', e instanceof Error ? e.message : 'Unknown error');
      } finally {
        setAddingToCalendar(false);
      }
    };

    Alert.alert(
      'Add to calendar?',
      'Classes go into a separate "Timetable AI" calendar. If you imported before, the old one is replaced.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add', onPress: run },
      ]
    );
  };

  const shareIcs = async () => {
    if (!job) return;
    setSharing(true);
    try {
      await shareIcsFile(job.jobId);
    } catch (e) {
      Alert.alert('Could not share file', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSharing(false);
    }
  };

  const errorCount = useMemo(
    () => entries.reduce((n, e) => n + e.issues.filter((i) => i.severity === 'ERROR').length, 0),
    [entries]
  );
  const questions = job?.result?.questions_for_user ?? [];

  // ---- Render -------------------------------------------------------------------
  if (fetchError || job?.status === 'FAILED') {
    return (
      <View style={styles.center}>
        <View style={styles.errorIcon}>
          <Text style={styles.errorIconText}>!</Text>
        </View>
        <Text style={styles.stateTitle}>Something went wrong</Text>
        <Text style={styles.stateText}>{fetchError ?? job?.error ?? 'Timetable extraction failed.'}</Text>
        <Button label="Try again" variant="secondary" onPress={() => router.back()} style={styles.wide} />
      </View>
    );
  }

  if (!job || job.status === 'PROCESSING') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.stateTitle}>Analyzing your timetable</Text>
        <Text style={styles.stateText}>
          Reading subjects, teachers, rooms and times. A local model can take a minute or two.
        </Text>
        {elapsed > 0 && <Text style={styles.elapsed}>{elapsed}s</Text>}
      </View>
    );
  }

  if (job.status === 'COMPLETED') {
    const sorted = sortByDayAndTime(entries);
    return (
      <SafeAreaView style={styles.flex} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.successBadge}>
            <Text style={styles.successText}>✓ Calendar ready</Text>
          </View>
          <Text style={styles.heading}>{entries.length} classes, every week</Text>
          <Text style={styles.subheading}>
            From {job.semesterStart} to {job.semesterEnd}
          </Text>

          {DAYS.map((day) => {
            const dayEntries = sorted.filter((e) => e.day === day.key);
            if (!dayEntries.length) return null;
            return (
              <View key={day.key} style={styles.dayBlock}>
                <Text style={styles.dayTitle}>{day.label}</Text>
                {dayEntries.map((e) => (
                  <View key={e.key} style={styles.slot}>
                    <Text style={styles.slotTime}>
                      {e.start_time}
                      {'\n'}
                      <Text style={styles.slotTimeEnd}>{e.end_time}</Text>
                    </Text>
                    <View style={styles.slotBody}>
                      <Text style={styles.slotSubject}>{e.subject}</Text>
                      <Text style={styles.slotMeta}>
                        {[e.room, e.type, e.teacher].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            );
          })}
        </ScrollView>

        <View style={styles.footer}>
          <Button label="Add to my calendar" onPress={addToCalendar} loading={addingToCalendar} />
          <View style={styles.footerRow}>
            <Button label="Share .ics" variant="ghost" onPress={shareIcs} loading={sharing} style={styles.flex} />
            <Button label="Scan another" variant="ghost" onPress={() => router.dismissTo('/')} style={styles.flex} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // NEEDS_CONFIRMATION
  return (
    <SafeAreaView style={styles.flex} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={100}
      >
        <FlatList
          data={entries}
          keyExtractor={(e) => e.key}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={styles.heading}>{entries.length} classes found</Text>
              <Text style={styles.subheading}>
                Tap a class to fix it. Nothing goes to your calendar until you confirm.
              </Text>
              {errorCount > 0 && (
                <Text style={[styles.banner, styles.bannerError]}>
                  {errorCount} issue{errorCount > 1 ? 's' : ''} must be fixed before confirming
                </Text>
              )}
              {questions.map((q, i) => (
                <Text key={i} style={[styles.banner, styles.bannerWarn]}>
                  AI question: {q}
                </Text>
              ))}
            </View>
          }
          renderItem={({ item, index }) => (
            <EntryCard
              entry={item}
              index={index}
              editable
              initiallyOpen={item.key === newEntryKey || item.issues.some((i) => i.severity === 'ERROR')}
              onChange={updateEntry}
              onRemove={removeEntry}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListFooterComponent={
            <Button label="+ Add a class" variant="secondary" onPress={addEntry} style={{ marginTop: 14 }} />
          }
        />

        <View style={styles.footer}>
          <Button
            label="Confirm timetable"
            onPress={confirm}
            loading={confirming}
            disabled={entries.length === 0}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  stateTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, textAlign: 'center', marginTop: 8 },
  stateText: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22 },
  elapsed: { fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  wide: { alignSelf: 'stretch', marginTop: 8 },
  errorIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorIconText: { color: colors.error, fontSize: 26, fontWeight: '800' },
  content: { padding: 18, paddingBottom: 28 },
  listHeader: { gap: 8, marginBottom: 14 },
  heading: { fontSize: 24, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  subheading: { fontSize: 14, color: colors.muted, lineHeight: 20, marginBottom: 4 },
  banner: { fontSize: 14, borderRadius: radius.md, padding: 12, overflow: 'hidden' },
  bannerError: { color: colors.error, backgroundColor: colors.errorSoft },
  bannerWarn: { color: colors.warning, backgroundColor: colors.warningSoft },
  footer: {
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
  },
  footerRow: { flexDirection: 'row', gap: 10 },
  successBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.successSoft,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  successText: { color: colors.success, fontWeight: '700', fontSize: 13 },
  dayBlock: { marginTop: 18, gap: 8 },
  dayTitle: { fontSize: 13, fontWeight: '700', color: colors.accent, textTransform: 'uppercase', letterSpacing: 1 },
  slot: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  slotTime: { width: 48, fontSize: 14, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  slotTimeEnd: { fontWeight: '500', color: colors.muted },
  slotBody: { flex: 1, gap: 2 },
  slotSubject: { fontSize: 15, fontWeight: '700', color: colors.ink },
  slotMeta: { fontSize: 13, color: colors.muted },
});
