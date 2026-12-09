import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, ActivityIndicator } from 'react-native';
import DatePicker from '../../../../components/Ui/DatePicker';
import colors from '../../../../theme/colors';

export default function PortalAccessModal({ client, password, onPasswordChange, expiresAt, onExpiresAtChange, onGrant, onClose, saving }) {
  return (
    <Modal visible={!!client} animationType="fade" transparent>
      <View style={s.modalBg}>
        <View style={s.modalCard}>
          <Text style={s.modalTitle}>Grant Portal Access</Text>
          <Text style={s.hintText}>Set login credentials for {client?.name}. A welcome email will be sent.</Text>
          <Text style={s.label}>Login Email</Text>
          <TextInput style={[s.input, { backgroundColor: '#f9fafb', color: '#6b7280' }]} value={client?.email ?? ''} editable={false} />
          <Text style={s.label}>Password *</Text>
          <TextInput style={s.input} value={password} onChangeText={onPasswordChange} placeholder="Set a password" placeholderTextColor="#999" secureTextEntry />
          <Text style={s.hintText}>Client can change this from their profile after login.</Text>
          <Text style={s.label}>Access Expires</Text>
          <DatePicker value={expiresAt} onDateChange={onExpiresAtChange} placeholder="No expiry" />
          <Text style={s.hintText}>Optional. Leave blank for access that never expires. Login is blocked after this date.</Text>
          <View style={s.modalActions}>
            <TouchableOpacity style={s.cancelBtn} onPress={onClose}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity style={s.saveBtn} onPress={onGrant} disabled={saving || !password}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.saveText}>Grant Access & Send Email</Text>}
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
