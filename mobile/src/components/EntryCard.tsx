import { memo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, DAYS, dayLabel, radius } from '../theme';
import type { EditableEntry } from '../types';

interface Props {
  entry: EditableEntry;
  index: number;
  editable: boolean;
  initiallyOpen?: boolean;
  onChange: (key: string, patch: Partial<EditableEntry>) => void;
  onRemove: (key: string) => void;
}

const TYPES = ['cours', 'TD', 'TP'];

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  flex = 1,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numbers-and-punctuation';
  flex?: number;
}) {
  return (
    <View style={{ flex, gap: 4 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        autoCorrect={false}
      />
    </View>
  );
}

function EntryCardBase({ entry, index, editable, initiallyOpen, onChange, onRemove }: Props) {
  const [open, setOpen] = useState(!!initiallyOpen);
  const errors = entry.issues.filter((i) => i.severity === 'ERROR');
  const warnings = entry.issues.filter((i) => i.severity === 'WARNING');
  const unsure = entry.uncertainties?.length > 0;

  const borderColor = errors.length
    ? colors.errorLine
    : warnings.length || unsure
      ? '#f3dca6'
      : colors.line;

  const set = (patch: Partial<EditableEntry>) => onChange(entry.key, patch);

  return (
    <View style={[styles.card, { borderColor }]}>
      <Pressable
        style={styles.header}
        onPress={() => editable && setOpen((o) => !o)}
        accessibilityRole="button"
      >
        <View style={styles.number}>
          <Text style={styles.numberText}>{index + 1}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.subject} numberOfLines={2}>
            {entry.subject || 'Untitled class'}
          </Text>
          <Text style={styles.meta}>
            {dayLabel(entry.day)} · {entry.start_time}–{entry.end_time}
            {entry.room ? ` · ${entry.room}` : ''}
          </Text>
          {!!entry.teacher && <Text style={styles.meta}>{entry.teacher}</Text>}
        </View>
        {editable && <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>}
      </Pressable>

      {[...errors, ...warnings].map((issue, i) => (
        <Text
          key={`${issue.type}-${i}`}
          style={[styles.issue, issue.severity === 'ERROR' ? styles.issueError : styles.issueWarn]}
        >
          {issue.severity === 'ERROR' ? '● ' : '▲ '}
          {issue.message}
        </Text>
      ))}
      {entry.uncertainties?.map((u, i) => (
        <Text key={`u-${i}`} style={[styles.issue, styles.issueWarn]}>
          ? AI unsure: {u}
        </Text>
      ))}

      {editable && open && (
        <View style={styles.form}>
          <Text style={styles.fieldLabel}>Day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chips}>
              {DAYS.map((d) => {
                const active = d.key === entry.day;
                return (
                  <Pressable
                    key={d.key}
                    onPress={() => set({ day: d.key })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {d.short}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.row}>
            <Field
              label="Start"
              value={entry.start_time}
              onChangeText={(v) => set({ start_time: v })}
              placeholder="08:30"
              keyboardType="numbers-and-punctuation"
            />
            <Field
              label="End"
              value={entry.end_time}
              onChangeText={(v) => set({ end_time: v })}
              placeholder="10:00"
              keyboardType="numbers-and-punctuation"
            />
          </View>

          <Field label="Subject" value={entry.subject} onChangeText={(v) => set({ subject: v })} />
          <Field label="Teacher" value={entry.teacher ?? ''} onChangeText={(v) => set({ teacher: v })} />

          <View style={styles.row}>
            <Field label="Room" value={entry.room ?? ''} onChangeText={(v) => set({ room: v })} />
            <Field
              label="Group"
              value={entry.group ?? ''}
              onChangeText={(v) => set({ group: v || null })}
            />
          </View>

          <Text style={styles.fieldLabel}>Type</Text>
          <View style={styles.chips}>
            {TYPES.map((t) => {
              const active = (entry.type ?? '').toLowerCase() === t.toLowerCase();
              return (
                <Pressable
                  key={t}
                  onPress={() => set({ type: t })}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{t}</Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable onPress={() => onRemove(entry.key)} style={styles.remove}>
            <Text style={styles.removeText}>Remove this class</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export const EntryCard = memo(EntryCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  header: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  subject: { fontSize: 16, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  chevron: { fontSize: 16, color: colors.muted, paddingHorizontal: 4 },
  issue: { fontSize: 13, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 10 },
  issueError: { color: colors.error, backgroundColor: colors.errorSoft },
  issueWarn: { color: colors.warning, backgroundColor: colors.warningSoft },
  form: { gap: 12, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 4 },
  row: { flexDirection: 'row', gap: 10 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.muted, textTransform: 'uppercase' },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.canvas,
  },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.ink, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  remove: { alignSelf: 'flex-start', paddingVertical: 6 },
  removeText: { color: colors.error, fontWeight: '600' },
});
