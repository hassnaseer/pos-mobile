import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ActivityIndicator, ScrollView, Alert, Share } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../../../services/api/globalApi';
import colors from '../../../../theme/colors';
import InvoiceFormModal from './InvoiceFormModal';
import RecordPaymentModal, { pendingAmount } from './RecordPaymentModal';

const STATUS_COLOR = {
  Paid: { bg: '#dcfce7', text: '#15803d' },
  'Payment Submitted': { bg: '#dbeafe', text: '#1d4ed8' },
  'Partially Paid': { bg: '#f3e8ff', text: '#7c3aed' },
  Draft: { bg: '#f3f4f6', text: '#4b5563' },
};
const DEFAULT_STATUS_COLOR = { bg: '#fef3c7', text: '#b45309' };
const EMPTY_INVOICE = {
  lineItems: [{ description: '', amount: '' }], issueDate: new Date().toISOString().slice(0, 10), notes: '', applyTax: false, taxRate: '', currency: '',
  installmentsEnabled: false, installmentCount: 2, installmentRows: [],
  thirdPartyEnabled: false, thirdPartyPercentage: '', showThirdPartyToClient: false, sendToClient: false,
};

export default function InvoicesSheet({ client, onClose, canInvoice, fmtMoney, onRefreshSummary }) {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [form, setForm] = useState(EMPTY_INVOICE);
  const [expanded, setExpanded] = useState({});
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');

  const { data: raw = [], isLoading } = useQuery({
    queryKey: ['client-invoices', client?.id],
    queryFn: async () => { const r = await apiClient.get(`/admin/project-clients/${client.id}/invoices`); return r?.data ?? r ?? []; },
    enabled: !!client,
  });
  const invoices = Array.isArray(raw) ? raw : (raw?.data ?? []);

  const save = useMutation({
    mutationFn: data => editingInvoice
      ? apiClient.patch(`/admin/project-clients/${client.id}/invoices/${editingInvoice.id}`, data)
      : apiClient.post(`/admin/project-clients/${client.id}/invoices`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['client-invoices', client.id] }); setCreateOpen(false); onRefreshSummary(); },
    onError: () => Alert.alert('Error', 'Failed to save invoice'),
  });
  const removeInvoice = useMutation({
    mutationFn: id => apiClient.delete(`/admin/project-clients/${client.id}/invoices/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['client-invoices', client.id] }); onRefreshSummary(); },
  });
  const payInstallment = useMutation({
    mutationFn: ({ invoiceId, installmentId }) => apiClient.patch(`/admin/project-clients/${client.id}/invoices/${invoiceId}/installments/${installmentId}/pay`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['client-invoices', client.id] }); onRefreshSummary(); },
  });
  const recordPayment = useMutation({
    mutationFn: ({ invoiceId, amount, note }) => apiClient.patch(`/admin/project-clients/${client.id}/invoices/${invoiceId}/record-payment`, { amount, note }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['client-invoices', client.id] }); onRefreshSummary(); setPaymentTarget(null); },
    onError: () => Alert.alert('Error', 'Failed to record payment'),
  });

  const openCreate = () => { setEditingInvoice(null); setForm(EMPTY_INVOICE); setCreateOpen(true); };
  const openEdit = inv => {
    setEditingInvoice(inv);
    const hasTax = Number(inv.taxRate) > 0;
    setForm({
      lineItems: inv.lineItems?.length ? inv.lineItems.map(l => ({ description: l.description, amount: String(l.amount) })) : [{ description: '', amount: '' }],
      issueDate: (inv.issueDate ?? inv.createdAt ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10),
      notes: inv.notes ?? '', applyTax: hasTax, taxRate: hasTax ? String(inv.taxRate) : '',
      currency: inv.currency ?? '', installmentsEnabled: inv.installmentsEnabled ?? false,
      installmentCount: inv.installments?.length ?? 2,
      installmentRows: (inv.installments ?? []).map(i => ({ amount: Number(i.amount), dueDate: String(i.dueDate ?? '').slice(0, 10) })),
      thirdPartyEnabled: inv.thirdPartyEnabled ?? false, thirdPartyPercentage: inv.thirdPartyPercentage != null ? String(inv.thirdPartyPercentage) : '',
      showThirdPartyToClient: inv.showThirdPartyToClient ?? false, sendToClient: !!inv.sentToClientAt,
    });
    setCreateOpen(true);
  };
  const openRecordPayment = inv => {
    setPaymentTarget(inv);
    setPaymentAmount(pendingAmount(inv) > 0 ? String(pendingAmount(inv)) : '');
    setPaymentNote('');
  };
  const handleRecordPayment = () => {
    const amount = parseFloat(paymentAmount) || 0;
    if (amount <= 0) { Alert.alert('Error', 'Enter a valid payment amount'); return; }
    recordPayment.mutate({ invoiceId: paymentTarget.id, amount, note: paymentNote || undefined });
  };
  const handleSaveInvoice = () => {
    const validItems = form.lineItems.filter(li => li.description.trim());
    if (!validItems.length) { Alert.alert('Error', 'Add at least one line item with a description.'); return; }
    if (form.installmentsEnabled && form.installmentRows.some(r => !r.dueDate)) { Alert.alert('Error', 'Set a due date for all installments.'); return; }
    const taxRateNum = parseFloat(form.taxRate) || 0;
    const thirdPartyPctNum = parseFloat(form.thirdPartyPercentage) || 0;
    save.mutate({
      lineItems: validItems.map(l => ({ description: l.description, amount: parseFloat(l.amount) || 0 })),
      issueDate: form.issueDate || undefined,
      notes: form.notes, taxRate: form.applyTax ? taxRateNum : 0,
      currency: form.currency || undefined, thirdPartyEnabled: form.thirdPartyEnabled,
      thirdPartyPercentage: form.thirdPartyEnabled ? thirdPartyPctNum : 0,
      showThirdPartyToClient: form.thirdPartyEnabled ? form.showThirdPartyToClient : false,
      sendToClient: form.sendToClient,
      installmentsEnabled: form.installmentsEnabled,
      installments: form.installmentsEnabled ? form.installmentRows.map((r, i) => ({ installmentNumber: i + 1, amount: r.amount, dueDate: r.dueDate })) : [],
    });
  };
  const shareInvoice = inv => {
    const sym = inv.currency ? `${inv.currency} ` : '';
    const lines = (inv.lineItems ?? []).map(l => `  ${l.description}: ${sym}${Number(l.amount).toFixed(2)}`).join('\n');
    const msg = `Invoice — ${client.name}\nStatus: ${inv.status}\nDate: ${new Date(inv.createdAt).toLocaleDateString()}\n\n${lines}\n\nSubtotal: ${sym}${Number(inv.subtotal).toFixed(2)}${Number(inv.taxRate) > 0 ? `\nTax (${Number(inv.taxRate)}%): ${sym}${Number(inv.taxAmount).toFixed(2)}` : ''}\nTotal: ${sym}${Number(inv.total).toFixed(2)}${inv.notes ? `\n\nNotes: ${inv.notes}` : ''}`;
    Share.share({ message: msg, title: `Invoice — ${client.name}` });
  };

  return (
    <Modal visible={!!client} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.sheetBg}>
        <View style={s.sheetCard}>
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle}>{client?.name} — Invoices</Text>
            <TouchableOpacity onPress={onClose}><Text style={s.closeX}>✕</Text></TouchableOpacity>
          </View>
          <TouchableOpacity style={s.newInvoiceBtn} onPress={openCreate}><Text style={s.newInvoiceBtnText}>+ New Invoice</Text></TouchableOpacity>
          {isLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} /> : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
              {invoices.length === 0 ? <Text style={s.empty}>No invoices yet.</Text> : invoices.map(inv => {
                const badge = STATUS_COLOR[inv.status] ?? DEFAULT_STATUS_COLOR;
                return (
                  <View key={inv.id} style={s.invoiceCard}>
                    <View style={s.invoiceTop}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                          <View style={[s.badge, { backgroundColor: badge.bg }]}><Text style={[s.badgeText, { color: badge.text }]}>{inv.status}</Text></View>
                          {inv.installmentsEnabled && <View style={s.installBadge}><Text style={s.installBadgeText}>{inv.installments?.length ?? 0} installments</Text></View>}
                        </View>
                        <Text style={s.invoiceTotal}>{inv.currency ? `${inv.currency} ` : ''}{Number(inv.total).toFixed(2)}</Text>
                        {Number(inv.taxRate) > 0 && <Text style={s.invoiceSub}>Subtotal {Number(inv.subtotal).toFixed(2)} + Tax {Number(inv.taxRate)}%</Text>}
                        {inv.thirdPartyEnabled && <Text style={s.invoiceSubAmber}>3rd party {Number(inv.thirdPartyPercentage)}%: -{Number(inv.thirdPartyAmount).toFixed(2)} · Net {(Number(inv.total) - Number(inv.thirdPartyAmount)).toFixed(2)}{inv.showThirdPartyToClient ? ' · visible to client' : ''}</Text>}
                        {Number(inv.amountPaid) > 0 && inv.status !== 'Paid' && (
                          <Text style={s.invoiceSub}>Paid {Number(inv.amountPaid).toFixed(2)} · Pending {pendingAmount(inv).toFixed(2)}</Text>
                        )}
                        {inv.sentToClientAt && <Text style={s.invoiceSub}>Sent to client {new Date(inv.sentToClientAt).toLocaleDateString()}</Text>}
                        <Text style={s.invoiceDate}>{new Date(inv.createdAt).toLocaleDateString()}</Text>
                      </View>
                      <View style={{ gap: 6 }}>
                        {inv.status !== 'Paid' && (
                          <TouchableOpacity onPress={() => openRecordPayment(inv)}><Text style={[s.iconBtn, { color: '#15803d' }]}>Record Payment</Text></TouchableOpacity>
                        )}
                        <TouchableOpacity onPress={() => shareInvoice(inv)}><Text style={s.iconBtn}>Share</Text></TouchableOpacity>
                        <TouchableOpacity onPress={() => openEdit(inv)}><Text style={s.iconBtn}>Edit</Text></TouchableOpacity>
                        <TouchableOpacity onPress={() => Alert.alert('Delete Invoice', 'Delete this invoice?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => removeInvoice.mutate(inv.id) }])}><Text style={[s.iconBtn, { color: '#dc2626' }]}>Delete</Text></TouchableOpacity>
                      </View>
                    </View>
                    {inv.installmentsEnabled && inv.installments?.length > 0 && (
                      <View style={{ marginTop: 8 }}>
                        <TouchableOpacity onPress={() => setExpanded(p => ({ ...p, [inv.id]: !p[inv.id] }))}>
                          <Text style={s.expandLink}>{expanded[inv.id] ? '▲ Hide' : '▼ Show'} installments</Text>
                        </TouchableOpacity>
                        {expanded[inv.id] && inv.installments.map(inst => (
                          <View key={inst.id} style={s.instRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={s.instText}>#{inst.installmentNumber} · {inv.currency ? `${inv.currency} ` : ''}{Number(inst.amount).toFixed(2)}{inst.dueDate ? ` · ${new Date(inst.dueDate).toLocaleDateString()}` : ''}</Text>
                            </View>
                            {inst.status === 'Paid' ? (
                              <View style={s.paidBadge}><Text style={s.paidBadgeText}>Paid</Text></View>
                            ) : (
                              <TouchableOpacity style={s.markPaidBtn} onPress={() => payInstallment.mutate({ invoiceId: inv.id, installmentId: inst.id })}>
                                <Text style={s.markPaidText}>Mark Paid</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}

          <InvoiceFormModal
            visible={createOpen}
            editingInvoice={editingInvoice}
            form={form}
            onFormChange={setForm}
            onSave={handleSaveInvoice}
            onClose={() => setCreateOpen(false)}
            saving={save.isPending}
          />

          <RecordPaymentModal
            target={paymentTarget}
            amount={paymentAmount}
            onAmountChange={setPaymentAmount}
            note={paymentNote}
            onNoteChange={setPaymentNote}
            onSave={handleRecordPayment}
            onClose={() => setPaymentTarget(null)}
            saving={recordPayment.isPending}
          />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  sheetBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheetCard: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '92%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontSize: 17, fontFamily: 'Outfit-Bold', color: '#0f172a' },
  closeX: { fontSize: 18, color: '#9ca3af', padding: 4 },
  newInvoiceBtn: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, marginTop: 10 },
  newInvoiceBtnText: { color: '#fff', fontFamily: 'Outfit-SemiBold', fontSize: 13 },
  empty: { textAlign: 'center', color: '#94a3b8', fontFamily: 'Outfit-Regular', marginTop: 40 },
  invoiceCard: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 14, marginBottom: 10 },
  invoiceTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  badgeText: { fontSize: 10, fontFamily: 'Outfit-SemiBold' },
  installBadge: { backgroundColor: '#f3e8ff', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  installBadgeText: { fontSize: 10, fontFamily: 'Outfit-SemiBold', color: '#7c3aed' },
  invoiceTotal: { fontSize: 17, fontFamily: 'Outfit-Bold', color: '#0f172a', marginTop: 4 },
  invoiceSub: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#9ca3af' },
  invoiceSubAmber: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#b45309' },
  invoiceDate: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#9ca3af', marginTop: 4 },
  iconBtn: { fontSize: 12, fontFamily: 'Outfit-SemiBold', color: colors.primary },
  expandLink: { fontSize: 11, fontFamily: 'Outfit-SemiBold', color: '#6b7280' },
  instRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f9fafb', borderRadius: 8, padding: 8, marginTop: 6 },
  instText: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#374151' },
  paidBadge: { backgroundColor: '#dcfce7', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  paidBadgeText: { fontSize: 10, fontFamily: 'Outfit-SemiBold', color: '#15803d' },
  markPaidBtn: { borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  markPaidText: { fontSize: 10, fontFamily: 'Outfit-SemiBold', color: '#374151' },
});
