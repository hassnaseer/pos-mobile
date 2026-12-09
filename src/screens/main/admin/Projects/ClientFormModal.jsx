import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, ActivityIndicator, ScrollView } from 'react-native';
import PhoneInput from '../../../../components/PhoneInput/PhoneInput';
import colors from '../../../../theme/colors';

const FIELDS = [
  ['name', 'Name *'],
  ['company', 'Company'],
  ['contactPerson', 'Contact Person'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['notes', 'Notes'],
];

export default function ClientFormModal({ visible, editing, form, onFormChange, onSave, onClose, saving }) {
  const set = k => v => onFormChange({ ...form, [k]: v });

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={s.modalBg}>
        <View style={s.modalCard}>
          <Text style={s.modalTitle}>{editing ? 'Edit Client' : 'Add Client'}</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {FIELDS.map(([k, lbl]) => (
              <View key={k} style={s.field}>
                {k === 'phone' ? (
                  <PhoneInput label={lbl} value={form[k]} onChange={set(k)} placeholder="Phone number" />
                ) : (
                  <>
                    <Text style={s.label}>{lbl}</Text>
                    <TextInput style={s.input} value={form[k]} onChangeText={set(k)} placeholder={lbl} placeholderTextColor="#999"
                      keyboardType={k === 'email' ? 'email-address' : 'default'} autoCapitalize="none" />
                  </>
                )}
              </View>
            ))}
          </ScrollView>
          <View style={s.modalActions}>
            <TouchableOpacity style={s.cancelBtn} onPress={onClose}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity style={s.saveBtn} onPress={onSave} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.saveText}>{editing ? 'Update' : 'Create'}</Text>}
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
  field: { marginBottom: 10 },
  label: { fontSize: 13, fontFamily: 'Outfit-Medium', color: '#374151', marginBottom: 4, marginTop: 4 },
  input: { borderWidth: 1.5, borderColor: '#D0D5DD', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, fontFamily: 'Outfit-Regular', color: '#111' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontFamily: 'Outfit-Medium', color: '#64748b' },
  saveBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontFamily: 'Outfit-SemiBold', color: '#fff' },
});
