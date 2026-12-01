import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { extractTimetable } from '../src/api';
import { Button } from '../src/components/Button';
import { DateField } from '../src/components/DateField';
import { API_URL, MAX_IMAGE_WIDTH, MAX_UPLOAD_BYTES } from '../src/config';
import { colors, radius } from '../src/theme';

interface PickedImage {
  uri: string;
  width: number;
  height: number;
  fileSize?: number;
}

/** Default semester: Sept 15 → Jan 31, or Feb 1 → June 30. */
function defaultSemester(): { start: string; end: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  if (m >= 8) return { start: `${y}-09-15`, end: `${y + 1}-01-31` };
  if (m === 1) return { start: `${y - 1}-09-15`, end: `${y}-01-31` };
  return { start: `${y}-02-01`, end: `${y}-06-30` };
}

/** Downscale + re-encode as JPEG: smaller upload, faster local inference. */
async function prepareImage(image: PickedImage) {
  const context = ImageManipulator.manipulate(image.uri);
  if (image.width > MAX_IMAGE_WIDTH) context.resize({ width: MAX_IMAGE_WIDTH });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return { uri: saved.uri, name: 'timetable.jpg', mimeType: 'image/jpeg' };
}

export default function UploadScreen() {
  const semester = defaultSemester();
  const [image, setImage] = useState<PickedImage | null>(null);
  const [start, setStart] = useState(semester.start);
  const [end, setEnd] = useState(semester.end);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_UPLOAD_BYTES) {
      setError('The image must be smaller than 20 MB.');
      return;
    }
    setError(null);
    setImage({ uri: asset.uri, width: asset.width, height: asset.height, fileSize: asset.fileSize });
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera access needed', 'Allow camera access to photograph your timetable.');
      return;
    }
    accept(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }));
  };

  const pickFromGallery = async () => {
    accept(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }));
  };

  const datesValid = start < end;
  const canSubmit = !!image && datesValid && !uploading;

  const submit = async () => {
    if (!image || !canSubmit) return;
    setError(null);
    setUploading(true);
    try {
      const prepared = await prepareImage(image);
      const job = await extractTimetable(prepared, start, end);
      setImage(null);
      router.push({ pathname: '/job/[id]', params: { id: job.jobId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to start timetable extraction.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <Image source={require('../assets/logo.png')} style={styles.logo} />
          <Text style={styles.brandText}>
            Timetable <Text style={{ color: colors.accent }}>AI</Text>
          </Text>
        </View>

        <Text style={styles.eyebrow}>SMART SCHEDULING</Text>
        <Text style={styles.title}>
          Turn your timetable{'\n'}
          <Text style={{ color: colors.accent }}>into a calendar.</Text>
        </Text>
        <Text style={styles.subtitle}>
          Snap or pick a clear photo of your weekly timetable. We'll extract your classes and put
          them in your phone's calendar.
        </Text>

        {image ? (
          <View style={styles.previewCard}>
            <Image
              source={{ uri: image.uri }}
              style={[styles.preview, { aspectRatio: image.width / image.height || 1.4 }]}
              resizeMode="contain"
            />
            <Pressable onPress={() => setImage(null)} style={styles.removeImage}>
              <Text style={styles.removeImageText}>Remove image</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.pickRow}>
            <Pressable style={styles.pickTile} onPress={takePhoto} accessibilityRole="button">
              <Text style={styles.pickIcon}>📷</Text>
              <Text style={styles.pickLabel}>Take photo</Text>
            </Pressable>
            <Pressable style={styles.pickTile} onPress={pickFromGallery} accessibilityRole="button">
              <Text style={styles.pickIcon}>🖼️</Text>
              <Text style={styles.pickLabel}>From gallery</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Semester dates</Text>
          <Text style={styles.sectionHint}>Used to repeat your classes every week</Text>
          <View style={styles.dates}>
            <DateField label="Starts" value={start} onChange={setStart} />
            <DateField label="Ends" value={end} onChange={setEnd} minimumDate={start} />
          </View>
          {!datesValid && <Text style={styles.error}>The end date must be after the start date.</Text>}
        </View>

        {error && <Text style={styles.errorBox}>{error}</Text>}

        <Button
          label={uploading ? 'Uploading…' : 'Extract timetable →'}
          onPress={submit}
          disabled={!canSubmit}
          loading={uploading}
        />

        <Text style={styles.server}>Server: {API_URL}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 22, paddingBottom: 48, gap: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 12 },
  logo: { width: 30, height: 30, borderRadius: 8 },
  brandText: { fontSize: 17, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
  eyebrow: { fontSize: 12, fontWeight: '700', color: colors.accent, letterSpacing: 1.2 },
  title: { fontSize: 32, fontWeight: '800', color: colors.ink, lineHeight: 38, letterSpacing: -0.8 },
  subtitle: { fontSize: 15, color: colors.muted, lineHeight: 22 },
  pickRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  pickTile: {
    flex: 1,
    aspectRatio: 1.1,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#c7cdf8',
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pickIcon: { fontSize: 30 },
  pickLabel: { fontSize: 15, fontWeight: '700', color: colors.accentDark },
  previewCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    gap: 6,
  },
  preview: { width: '100%', borderRadius: radius.md, backgroundColor: colors.canvas },
  removeImage: { alignSelf: 'center', padding: 6 },
  removeImageText: { color: colors.error, fontWeight: '600' },
  section: { gap: 6, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sectionHint: { fontSize: 13, color: colors.muted, marginBottom: 6 },
  dates: { flexDirection: 'row', gap: 12 },
  error: { color: colors.error, fontSize: 13 },
  errorBox: {
    color: colors.error,
    backgroundColor: colors.errorSoft,
    borderColor: colors.errorLine,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 14,
  },
  server: { textAlign: 'center', fontSize: 12, color: colors.muted },
});
