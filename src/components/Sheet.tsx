import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, markSeen } from '../state/store';
import { useTheme } from '../theme';
import { Body, Caps, Cta, H2 } from './ui';

/** A panel that rises from the bottom, above the tab bar and the keyboard. Tap outside to close. */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaProvider>
        <Panel onClose={onClose}>{children}</Panel>
      </SafeAreaProvider>
    </Modal>
  );
}

function Panel({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.shade} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={[styles.panel, { backgroundColor: theme.soft.startsWith('rgba') ? '#7B2231' : theme.soft, paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>{children}</View>
    </KeyboardAvoidingView>
  );
}

/**
 * The explanation a tab shows the first time it's opened, and never again.
 * It replaces the lines of text that used to sit on every page.
 */
export function Intro({ id, label, title, text, cta }: { id: string; label: string; title: string; text: string; cta: string }) {
  const hydrated = useStore((s) => s.hydrated);
  const seen = useStore((s) => s.seen.includes(id));
  const done = () => markSeen(id);
  return (
    <Sheet open={hydrated && !seen} onClose={done}>
      <Caps>{label}</Caps>
      <H2 style={{ fontSize: 28, lineHeight: 31 }}>{title}</H2>
      <Body>{text}</Body>
      <Cta label={cta} onPress={done} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(12,6,7,0.62)' },
  panel: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 26, gap: 14 },
});
