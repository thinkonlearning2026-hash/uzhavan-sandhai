import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ProductVariant } from '../lib/types';
import { formatPaise } from '../lib/format';
import { colors, radius, shadow, createStyles } from '../constants/theme';

const PRESET_GRAMS = [250, 500, 1000];
const MIN_GRAMS = 50;

interface Props {
  visible: boolean;
  onClose: () => void;
  productName: string;
  // Only the rate (price per unitQty) is actually needed here — a cart
  // line has these two without carrying the full ProductVariant shape.
  variant: Pick<ProductVariant, 'unitQty' | 'price'>;
  // Existing cart qty (same unit as CartLine.qty, i.e. a multiple of
  // variant.unitQty) to prefill the picker when editing what's already
  // in the cart, rather than always resetting to the 500g default.
  initialQty?: number;
  onConfirm: (qty: number) => void;
}

// Lets a customer pick exactly how much of a weighed item (vegetables,
// fruits — sold "Per kg") they want, instead of being stuck adding whole
// kg at a time. Quick presets cover the common amounts; the always-visible
// input covers everything else (237g of ginger, 1.5kg of onions, ...).
export function WeightPickerModal({
  visible,
  onClose,
  productName,
  variant,
  initialQty,
  onConfirm,
}: Props) {
  const unitKg = Number(variant.unitQty) || 1;
  const [gramsText, setGramsText] = useState('500');

  useEffect(() => {
    if (visible) {
      const grams = initialQty ? Math.round(initialQty * unitKg * 1000) : 500;
      setGramsText(String(grams));
    }
  }, [visible, initialQty, unitKg]);

  const grams = parseInt(gramsText, 10) || 0;
  const valid = grams >= MIN_GRAMS;
  const qty = grams / 1000 / unitKg;
  const price = Math.round(variant.price * qty);

  function confirm() {
    if (!valid) return;
    onConfirm(qty);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>
              {productName}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          <Text style={styles.subtitle}>How much do you need?</Text>

          <View style={styles.presetRow}>
            {PRESET_GRAMS.map((g) => {
              const active = grams === g;
              const label = g >= 1000 ? `${g / 1000} kg` : `${g} g`;
              return (
                <Pressable
                  key={g}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => setGramsText(String(g))}
                >
                  <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.customLabel}>Or enter exact grams</Text>
          <View style={styles.customRow}>
            <TextInput
              style={[styles.customInput, !valid && styles.customInputInvalid]}
              keyboardType="number-pad"
              value={gramsText}
              onChangeText={(t) => setGramsText(t.replace(/[^0-9]/g, ''))}
            />
            <Text style={styles.customUnit}>grams</Text>
          </View>
          {!valid && <Text style={styles.error}>Enter at least {MIN_GRAMS}g</Text>}

          <Pressable
            style={[styles.confirmBtn, !valid && styles.confirmBtnDisabled]}
            disabled={!valid}
            onPress={confirm}
          >
            <Text style={styles.confirmBtnText}>
              {valid ? `Add · ${formatPaise(price)}` : 'Add'}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = createStyles(() => ({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  card: {
    width: '100%',
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 20,
    paddingBottom: 32,
    ...shadow,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: colors.text, flex: 1, marginRight: 12 },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 14 },
  presetRow: { flexDirection: 'row', gap: 10 },
  presetChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
  },
  presetChipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  presetChipText: { fontWeight: '700', color: colors.textMuted },
  presetChipTextActive: { color: colors.onPrimaryLight },
  customLabel: { fontSize: 12, color: colors.textMuted, marginTop: 18, marginBottom: 6 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  customInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  customInputInvalid: { borderColor: colors.danger },
  customUnit: { color: colors.textMuted, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  confirmBtn: {
    marginTop: 20,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmBtnDisabled: { opacity: 0.5 },
  confirmBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
}));
