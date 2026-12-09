import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, ActivityIndicator, ScrollView, Switch } from 'react-native';
import DatePicker from '../../../../components/Ui/DatePicker';
import colors from '../../../../theme/colors';

const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'PKR', 'INR', 'AED', 'SAR', 'BDT', 'CAD', 'AUD', 'NZD', 'SGD', 'MYR', 'THB', 'JPY', 'CNY', 'KRW', 'TRY', 'ZAR', 'NGN'];

export function generateInstallmentRows(count, total, existingRows) {
  const base = parseFloat((total / count).toFixed(2));
  return Array.from({ length: count }, (_, i) => ({
    amount: i === count - 1 ? parseFloat((total - base * (count - 1)).toFixed(2)) : base,
    dueDate: existingRows[i]?.dueDate ?? '',
  }));
}

export default function InvoiceFormModal({ visible, editingInvoice, form, onFormChange, onSave, onClose, saving }) {
  const invSubtotal = form.lineItems.reduce((sum, li) => sum + (parseFloat(li.amount) || 0), 0);
  const taxRateNum = parseFloat(form.taxRate) || 0;
  const invTax = form.applyTax ? parseFloat(((invSubtotal * taxRateNum) / 100).toFixed(2)) : 0;
  const invTotal = invSubtotal + invTax;
  const thirdPartyPctNum = parseFloat(form.thirdPartyPercentage) || 0;
  const invThirdParty = form.thirdPartyEnabled ? parseFloat(((invTotal * thirdPartyPctNum) / 100).toFixed(2)) : 0;

  const set = (k, v) => onFormChange({ ...form, [k]: v });
  const toggleInstallments = enabled => {
    const rows = enabled ? generateInstallmentRows(form.installmentCount, invTotal, form.installmentRows) : [];
    onFormChange({ ...form, installmentsEnabled: enabled, installmentRows: rows });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={s.modalBg}>
        <View style={s.modalCard}>
          <Text style={s.modalTitle}>{editingInvoice ? 'Edit Invoice' : 'New Invoice'}</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={s.label}>Invoice Date</Text>
            <DatePicker value={form.issueDate} onDateChange={v => set('issueDate', v)} placeholder="Invoice date" />
            <Text style={s.label}>Line Items</Text>
            {form.lineItems.map((li, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 6, marginBottom: 6, alignItems: 'center' }}>
                <TextInput style={[s.input, { flex: 2 }]} placeholder="Description" placeholderTextColor="#999" value={li.description}
                  onChangeText={v => set('lineItems', form.lineItems.map((x, i) => i === idx ? { ...x, description: v } : x))} />
                <TextInput style={[s.input, { flex: 1 }]} placeholder="Amount" placeholderTextColor="#999" keyboardType="decimal-pad" value={li.amount}
                  onChangeText={v => set('lineItems', form.lineItems.map((x, i) => i === idx ? { ...x, amount: v } : x))} />
                <TouchableOpacity disabled={form.lineItems.length === 1} onPress={() => set('lineItems', form.lineItems.filter((_, i) => i !== idx))}>
                  <Text style={{ color: form.lineItems.length === 1 ? '#d1d5db' : '#ef4444', fontSize: 18 }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity style={s.addLineBtn} onPress={() => set('lineItems', [...form.lineItems, { description: '', amount: '' }])}>
              <Text style={s.addLineBtnText}>+ Add Line</Text>
            </TouchableOpacity>

            <View style={s.switchRow}>
              <Text style={s.switchLabel}>Apply Tax</Text>
              <Switch value={form.applyTax} onValueChange={v => set('applyTax', v)} trackColor={{ false: '#e5e7eb', true: colors.primary + '80' }} thumbColor={form.applyTax ? colors.primary : '#fff'} />
            </View>
            {form.applyTax && (
              <TextInput style={s.input} placeholder="Tax rate %" placeholderTextColor="#999" keyboardType="decimal-pad" value={form.taxRate} onChangeText={v => set('taxRate', v)} />
            )}

            <View style={s.switchRow}>
              <Text style={s.switchLabel}>3rd Party %</Text>
              <Switch value={form.thirdPartyEnabled} onValueChange={v => set('thirdPartyEnabled', v)} trackColor={{ false: '#e5e7eb', true: colors.primary + '80' }} thumbColor={form.thirdPartyEnabled ? colors.primary : '#fff'} />
            </View>
            {form.thirdPartyEnabled && (
              <>
                <TextInput style={s.input} placeholder="3rd party %" placeholderTextColor="#999" keyboardType="decimal-pad" value={form.thirdPartyPercentage} onChangeText={v => set('thirdPartyPercentage', v)} />
                <Text style={s.hintText}>Internal only by default — the client's total is unaffected; this is what you net after the 3rd party's cut.</Text>
                <View style={s.switchRow}>
                  <Text style={s.switchLabel}>Show 3rd-party cut to client</Text>
                  <Switch value={form.showThirdPartyToClient} onValueChange={v => set('showThirdPartyToClient', v)} trackColor={{ false: '#e5e7eb', true: colors.primary + '80' }} thumbColor={form.showThirdPartyToClient ? colors.primary : '#fff'} />
                </View>
              </>
            )}

            <View style={s.switchRow}>
              <Text style={s.switchLabel}>Send to Client{editingInvoice?.sentToClientAt ? ' (already sent)' : ''}</Text>
              <Switch value={form.sendToClient} onValueChange={v => set('sendToClient', v)} trackColor={{ false: '#e5e7eb', true: colors.primary + '80' }} thumbColor={form.sendToClient ? colors.primary : '#fff'} />
            </View>

            <View style={s.summaryBox}>
              <View style={s.summaryLine}><Text style={s.invSummaryLabel}>Subtotal</Text><Text style={s.invSummaryValue}>{invSubtotal.toFixed(2)}</Text></View>
              {form.applyTax && <View style={s.summaryLine}><Text style={s.invSummaryLabel}>Tax ({taxRateNum}%)</Text><Text style={s.invSummaryValue}>{invTax.toFixed(2)}</Text></View>}
              <View style={[s.summaryLine, { borderTopWidth: 1, borderColor: '#e5e7eb', paddingTop: 4, marginTop: 4 }]}><Text style={s.summaryLabelBold}>Total (client owes)</Text><Text style={s.summaryValueBold}>{invTotal.toFixed(2)}</Text></View>
              {form.thirdPartyEnabled && (
                <>
                  <View style={s.summaryLine}><Text style={[s.invSummaryLabel, { color: '#b45309' }]}>3rd Party Cut ({thirdPartyPctNum}%)</Text><Text style={[s.invSummaryValue, { color: '#b45309' }]}>-{invThirdParty.toFixed(2)}</Text></View>
                  <View style={s.summaryLine}><Text style={[s.summaryLabelBold, { color: '#15803d' }]}>You Net</Text><Text style={[s.summaryValueBold, { color: '#15803d' }]}>{(invTotal - invThirdParty).toFixed(2)}</Text></View>
                </>
              )}
            </View>

            <Text style={s.label}>Currency</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity style={[s.chip, !form.currency && s.chipActive]} onPress={() => set('currency', '')}><Text style={[s.chipText, !form.currency && s.chipTextActive]}>Default</Text></TouchableOpacity>
                {CURRENCY_OPTIONS.map(c => (
                  <TouchableOpacity key={c} style={[s.chip, form.currency === c && s.chipActive]} onPress={() => set('currency', c)}><Text style={[s.chipText, form.currency === c && s.chipTextActive]}>{c}</Text></TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={s.label}>Notes</Text>
            <TextInput style={s.input} placeholder="Optional notes…" placeholderTextColor="#999" value={form.notes} onChangeText={v => set('notes', v)} />

            <View style={s.installBox}>
              <View style={s.switchRow}>
                <Text style={s.switchLabel}>Split into installments</Text>
                <Switch value={form.installmentsEnabled} onValueChange={toggleInstallments} trackColor={{ false: '#e5e7eb', true: colors.primary + '80' }} thumbColor={form.installmentsEnabled ? colors.primary : '#fff'} />
              </View>
              {form.installmentsEnabled && (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Text style={s.label}>Count</Text>
                    <TextInput style={[s.input, { width: 60 }]} keyboardType="number-pad" value={String(form.installmentCount)}
                      onChangeText={v => { const count = Math.max(2, parseInt(v, 10) || 2); onFormChange({ ...form, installmentCount: count, installmentRows: generateInstallmentRows(count, invTotal, form.installmentRows) }); }} />
                  </View>
                  {form.installmentRows.map((row, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 6, alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, color: '#6b7280', width: 20 }}>#{i + 1}</Text>
                      <TextInput style={[s.input, { flex: 1 }]} keyboardType="decimal-pad" value={String(row.amount)}
                        onChangeText={v => set('installmentRows', form.installmentRows.map((r, idx) => idx === i ? { ...r, amount: parseFloat(v) || 0 } : r))} />
                      <DatePicker
                        value={row.dueDate}
                        onDateChange={v => set('installmentRows', form.installmentRows.map((r, idx) => idx === i ? { ...r, dueDate: v } : r))}
                        placeholder="Due date"
                        style={{ flex: 1, marginBottom: 0 }}
                      />
                    </View>
                  ))}
                </>
              )}
            </View>
          </ScrollView>
          <View style={s.modalActions}>
            <TouchableOpacity style={s.cancelBtn} onPress={onClose}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
            <TouchableOpacity style={s.saveBtn} onPress={onSave} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.saveText}>{editingInvoice ? 'Update Invoice' : 'Create Invoice'}</Text>}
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
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#f4f6f9', borderWidth: 1, borderColor: '#e0e0e0' },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontFamily: 'Outfit-Medium', color: '#555' },
  chipTextActive: { color: '#fff' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontFamily: 'Outfit-Medium', color: '#64748b' },
  saveBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontFamily: 'Outfit-SemiBold', color: '#fff' },
  addLineBtn: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, borderRadius: 8, paddingVertical: 8, alignItems: 'center', marginBottom: 10 },
  addLineBtnText: { fontSize: 12, fontFamily: 'Outfit-SemiBold', color: colors.primary },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 6 },
  switchLabel: { fontSize: 13, fontFamily: 'Outfit-Medium', color: '#374151' },
  summaryBox: { backgroundColor: '#f9fafb', borderRadius: 8, padding: 12, marginTop: 10 },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  invSummaryLabel: { fontSize: 12, fontFamily: 'Outfit-Regular', color: '#6b7280' },
  invSummaryValue: { fontSize: 12, fontFamily: 'Outfit-Medium', color: '#111827' },
  summaryLabelBold: { fontSize: 13, fontFamily: 'Outfit-Bold', color: '#111827' },
  summaryValueBold: { fontSize: 13, fontFamily: 'Outfit-Bold', color: '#111827' },
  installBox: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12, marginTop: 10 },
});
