import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';

import { formatIsoDate, parseLocalDate } from '../calendar';
import { colors, radius } from '../theme';
import { Button } from './Button';

interface Props {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  minimumDate?: string;
}

function display(value: string): string {
  return parseLocalDate(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function DateField({ label, value, onChange, minimumDate }: Props) {
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(parseLocalDate(value));
  const min = minimumDate ? parseLocalDate(minimumDate) : undefined;

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: parseLocalDate(value),
        mode: 'date',
        minimumDate: min,
        onChange: (event: DateTimePickerEvent, date?: Date) => {
          if (event.type === 'set' && date) onChange(formatIsoDate(date));
        },
      });
    } else {
      setDraft(parseLocalDate(value));
      setIosOpen(true);
    }
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={open} style={styles.field} accessibilityRole="button">
        <Text style={styles.value}>{display(value)}</Text>
      </Pressable>

      {Platform.OS === 'ios' && (
        <Modal visible={iosOpen} transparent animationType="slide">
          <View style={styles.backdrop}>
            <View style={styles.sheet}>
              <Text style={styles.sheetTitle}>{label}</Text>
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                minimumDate={min}
                accentColor={colors.accent}
                onChange={(_, date) => date && setDraft(date)}
              />
              <Button
                label="Done"
                onPress={() => {
                  onChange(formatIsoDate(draft));
                  setIosOpen(false);
                }}
              />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, gap: 6 },
  label: { fontSize: 12, fontWeight: '600', color: colors.muted, textTransform: 'uppercase' },
  field: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  value: { fontSize: 15, color: colors.ink, fontWeight: '500' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 20,
    paddingBottom: 36,
    gap: 12,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
});
