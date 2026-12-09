import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, ActivityIndicator } from 'react-native';
import colors from '../../../../theme/colors';

// total - amountPaid, floored at 0 — mirrors web's projectClientsSlice.pendingAmount.
export const pendingAmount = inv => Math.max(0, Number(inv.total) - Number(inv.amountPaid ?? 0));

export default function RecordPaymentModal({ target, amount, onAmountChange, note, onNoteChange, onSave, onClose, saving }) {
  return (
    <Modal visible={!!target} animationType="fade" transparent onRequestClose={onClose}>
      <View style={s.modalBg}>
        <View style={s.modalCard}>
          <Text style={s.modalTitle}>Record Payment</Text>
          {target && (
            <Text style={s.hintText}>
              Total {Number(target.total).toFixed(2)} · Paid {Number(target.amountPaid ?? 0).toFixed(2)} · Pending {pendingAmount(target).toFixed(2)}
            </Text>
          )}
          <Text style={s.label}>Amount</Text>
          <TextInput style={s.input} keyboardType="decimal-pad" value={amount} onChangeText={onAmountChange} placeholder="0.00" placeholderTextColor="#999" />
          <Text style={s.label}>Note (optional)</Text>
          <TextInput style={s.input} value={note} onChangeText={onNoteChange} placeholder="e.g. bank transfer, cheque #..." placeholderTextColor="#999" />
          <View style={s.modalActions}>
            <TouchableOpacity style={s.cancelBtn} onPress={onClose}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity style={[s.saveBtn, { backgroundColor: '#16a34a' }]} onPress={onSave} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.saveText}>Record Payment</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '88%' },
  modalTitle: { fontSize: 18, fontFamily: 'Outfit-Bold', color: '#0f172a', marginBottom: 8 },
  hintText: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#9ca3af', marginTop: 4, marginBottom: 6 },
  label: { fontSize: 13, fontFamily: 'Outfit-Medium', color: '#374151', marginBottom: 4, marginTop: 4 },
  input: { borderWidth: 1.5, borderColor: '#D0D5DD', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, fontFamily: 'Outfit-Regular', color: '#111' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontFamily: 'Outfit-Medium', color: '#64748b' },
  saveBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontFamily: 'Outfit-SemiBold', color: '#fff' },
});
