import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { activityInk, activitySand } from './activity-header';

type Props = PropsWithChildren<{ title: string; saving: boolean; onClose: () => void }>;

export function ReminderSheet({ title, saving, onClose, children }: Props) {
  const { bottom } = useSafeAreaInsets();

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable accessible={false} onPress={onClose} style={styles.backdrop} />
        <View role="dialog" accessibilityLabel={title} accessibilityViewIsModal style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: 20 + bottom }]}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              <Pressable accessibilityRole="button" disabled={saving} onPress={onClose} style={styles.cancel}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(36, 18, 44, 0.44)' },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '92%', backgroundColor: activitySand, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  content: { paddingTop: 13, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9, marginBottom: 8 },
  title: { color: activityInk, fontSize: 23, fontWeight: '700', flexShrink: 1 },
  cancel: { minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' },
  cancelText: { color: '#56245A', fontSize: 15, fontWeight: '600' },
});
