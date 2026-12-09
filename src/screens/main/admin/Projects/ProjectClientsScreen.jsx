import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, RefreshControl,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../../../services/api/globalApi';
import { useAuth } from '../../../../context/AuthContext';
import { useCurrency, CURRENCY_SYMBOLS } from '../../../../context/CurrencyContext';
import HeaderAddButton from '../../../../components/Ui/HeaderAddButton';
import colors from '../../../../theme/colors';

import ClientFormModal from './ClientFormModal';
import PortalAccessModal from './PortalAccessModal';
import CurrencyPickerModal from './CurrencyPickerModal';
import InvoicesSheet from './InvoicesSheet';

const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'PKR', 'INR', 'AED', 'SAR', 'BDT', 'CAD', 'AUD', 'NZD', 'SGD', 'MYR', 'THB', 'JPY', 'CNY', 'KRW', 'TRY', 'ZAR', 'NGN'];
const EMPTY = { name: '', contactPerson: '', email: '', phone: '', company: '', notes: '' };

const useClients = () =>
  useQuery({
    queryKey: ['project-clients'],
    queryFn: async () => { const r = await apiClient.get('/admin/project-clients'); return r?.data ?? r ?? []; },
    staleTime: 30_000,
  });

const useProjectsForEarning = enabled =>
  useQuery({
    queryKey: ['projects-earning'],
    queryFn: async () => { const r = await apiClient.get('/admin/projects'); return r?.data ?? r ?? []; },
    enabled,
  });

const useInvoiceSummary = enabled =>
  useQuery({
    queryKey: ['client-invoice-summary'],
    queryFn: async () => { const r = await apiClient.get('/admin/project-clients/invoice-summary'); return r?.data ?? r ?? null; },
    enabled,
  });

const usePortalStatus = (clientId, enabled) =>
  useQuery({
    queryKey: ['portal-status', clientId],
    queryFn: async () => { const r = await apiClient.get(`/admin/project-clients/${clientId}/portal-status`); return r?.data ?? r ?? null; },
    enabled: enabled && !!clientId,
  });

function PortalBadge({ clientId, canPortal }) {
  const { data: status } = usePortalStatus(clientId, canPortal);
  if (!status?.hasPortalAccess) return null;
  return <View style={s.portalBadge}><Text style={s.portalBadgeText}>Portal</Text></View>;
}

const ProjectClientsScreen = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { fmt: fmtMoney, currency: bizCurrency, rates } = useCurrency();
  const hasPortalPerm = user?.permissionCodes?.includes('access_client_portal') ?? false;
  const hasInvoicePerm = user?.permissionCodes?.includes('client_invoice') ?? false;
  const hasProjectsPerm = !user?.permissionCodes?.length || user.permissionCodes.includes('manage_projects');

  const { data: raw = [], isLoading, refetch } = useClients();
  const list = Array.isArray(raw) ? raw : (raw?.data ?? []);
  const { data: summary } = useInvoiceSummary(hasInvoicePerm);
  const { data: projectsRaw = [] } = useProjectsForEarning(hasProjectsPerm);
  const projects = Array.isArray(projectsRaw) ? projectsRaw : (projectsRaw?.data ?? []);
  const totalCompanyEarningUSD = projects.reduce((sum, p) => sum + (p.companyEarning ?? 0), 0);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [invoiceClient, setInvoiceClient] = useState(null);
  const [portalClient, setPortalClient] = useState(null);
  const [portalPassword, setPortalPassword] = useState('');
  const [portalExpiresAt, setPortalExpiresAt] = useState('');
  const [displayCurrency, setDisplayCurrency] = useState(bizCurrency);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  // Convert an amount stored in `cur` to the chosen display currency.
  // rates[X] = X units per 1 USD, so: amount / rates[cur] = USD, then * rates[displayCurrency].
  const toDC = (amount, cur) => {
    const effectiveCur = cur || bizCurrency;
    const fromRate = rates?.[effectiveCur] ?? 1;
    const toRate = rates?.[displayCurrency] ?? 1;
    return fromRate > 0 ? amount * toRate / fromRate : amount;
  };
  // Sum a field across the invoice-summary's per-currency breakdown with proper
  // conversion — matches web's kpiAmt (frontend/src/app/pages/admin/project-clients/index.tsx:93-98).
  const kpiAmt = field => {
    const sym = CURRENCY_SYMBOLS[displayCurrency] ?? displayCurrency + ' ';
    if (!summary?.byCurrency) return `${sym}0.00`;
    const total = Object.entries(summary.byCurrency).reduce((acc, [cur, amounts]) => acc + toDC(amounts[field], cur), 0);
    return `${sym}${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  // Company earning from projects is USD-denominated — convert for display
  // (matches web's companyEarningFmt, index.tsx:101-106).
  const companyEarningFmt = () => {
    const sym = CURRENCY_SYMBOLS[displayCurrency] ?? displayCurrency + ' ';
    const displayAmt = totalCompanyEarningUSD * (rates?.[displayCurrency] ?? 1);
    return `${sym}${displayAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const save = useMutation({
    mutationFn: data => editing
      ? apiClient.patch(`/admin/project-clients/${editing.id}`, data)
      : apiClient.post('/admin/project-clients', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['project-clients'] }); setShowModal(false); },
    onError: () => Alert.alert('Error', 'Failed to save client'),
  });

  const remove = useMutation({
    mutationFn: id => apiClient.delete(`/admin/project-clients/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project-clients'] }),
  });

  const grantPortal = useMutation({
    mutationFn: ({ id, email, password, portalExpiresAt: expiresAt }) => apiClient.post(`/admin/project-clients/${id}/portal-access`, { email, password, portalExpiresAt: expiresAt || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['portal-status', portalClient?.id] });
      Alert.alert('Success', 'Portal access granted — welcome email sent');
      setPortalClient(null); setPortalPassword(''); setPortalExpiresAt('');
    },
    onError: err => Alert.alert('Error', typeof err === 'string' ? err : 'Failed to grant portal access'),
  });

  const revokePortal = useMutation({
    mutationFn: id => apiClient.delete(`/admin/project-clients/${id}/portal-access`),
    onSuccess: (_, id) => { qc.invalidateQueries({ queryKey: ['portal-status', id] }); Alert.alert('Success', 'Portal access revoked'); },
    onError: () => Alert.alert('Error', 'Failed to revoke portal access'),
  });

  const openAdd = () => { setEditing(null); setForm(EMPTY); setShowModal(true); };
  const openEdit = c => { setEditing(c); setForm({ name: c.name, contactPerson: c.contactPerson ?? '', email: c.email ?? '', phone: c.phone ?? '', company: c.company ?? '', notes: c.notes ?? '' }); setShowModal(true); };
  const handleDelete = c => Alert.alert('Delete Client', `Delete "${c.name}"? Their linked projects will remain but will show no client.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(c.id) },
  ]);
  const handleGrantPortal = () => {
    if (!portalPassword) { Alert.alert('Error', 'Password is required'); return; }
    grantPortal.mutate({ id: portalClient.id, email: portalClient.email ?? '', password: portalPassword, portalExpiresAt });
  };
  const handleRevokePortal = client => Alert.alert('Revoke Portal Access', `Remove portal access for "${client.name}"? They will no longer be able to log in.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Revoke', style: 'destructive', onPress: () => revokePortal.mutate(client.id) },
  ]);
  const openClientMenu = async item => {
    const options = [];
    if (hasInvoicePerm) options.push({ text: 'Invoices', onPress: () => setInvoiceClient(item) });
    if (hasPortalPerm) {
      let status = qc.getQueryData(['portal-status', item.id]);
      if (status === undefined) {
        try {
          const res = await apiClient.get(`/admin/project-clients/${item.id}/portal-status`);
          status = res?.data ?? res ?? null;
          qc.setQueryData(['portal-status', item.id], status);
        } catch { status = null; }
      }
      if (status?.hasPortalAccess) options.push({ text: 'Revoke Portal Access', style: 'destructive', onPress: () => handleRevokePortal(item) });
      else options.push({ text: 'Portal Access', onPress: () => setPortalClient(item) });
    }
    options.push({ text: 'Edit', onPress: () => openEdit(item) });
    options.push({ text: 'Delete', style: 'destructive', onPress: () => handleDelete(item) });
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(item.name, undefined, options);
  };

  return (
    <View style={s.root}>
      <View style={s.topBar}>
        <Text style={s.heading}>Clients</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {hasInvoicePerm && summary && (
            <TouchableOpacity style={s.currencySelect} onPress={() => setShowCurrencyPicker(true)}>
              <Text style={s.currencySelectText}>{displayCurrency} ▾</Text>
            </TouchableOpacity>
          )}
          <HeaderAddButton onPress={openAdd} label="Add" />
        </View>
      </View>

      <CurrencyPickerModal
        visible={showCurrencyPicker}
        options={CURRENCY_OPTIONS}
        symbols={CURRENCY_SYMBOLS}
        selected={displayCurrency}
        onSelect={c => { setDisplayCurrency(c); setShowCurrencyPicker(false); }}
        onClose={() => setShowCurrencyPicker(false)}
      />

      {hasInvoicePerm && summary && (
        <View style={s.summaryGrid}>
          <View style={[s.summaryCard, { backgroundColor: '#eff6ff' }]}><Text style={s.summaryLabel}>Total Invoice</Text><Text style={[s.summaryValue, { color: '#1d4ed8' }]}>{kpiAmt('earning')}</Text></View>
          {hasProjectsPerm && (
            <View style={[s.summaryCard, { backgroundColor: '#f5f3ff' }]}><Text style={s.summaryLabel}>Company Earning</Text><Text style={[s.summaryValue, { color: '#6d28d9' }]}>{companyEarningFmt()}</Text></View>
          )}
          <View style={[s.summaryCard, { backgroundColor: '#f0fdf4' }]}><Text style={s.summaryLabel}>Invoice Paid</Text><Text style={[s.summaryValue, { color: '#15803d' }]}>{kpiAmt('paid')}</Text></View>
          <View style={[s.summaryCard, { backgroundColor: '#fefce8' }]}><Text style={s.summaryLabel}>Pending</Text><Text style={[s.summaryValue, { color: '#a16207' }]}>{kpiAmt('pending')}</Text></View>
        </View>
      )}

      {!hasPortalPerm && (
        <View style={s.portalNotice}><Text style={s.portalNoticeText}>Client Portal is not included in your plan. Upgrade to give clients login access to their project dashboards.</Text></View>
      )}

      <FlatList
        data={list}
        keyExtractor={c => String(c.id)}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={!isLoading && <Text style={s.empty}>No clients yet.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.card} onPress={() => openClientMenu(item)} activeOpacity={0.7}>
            <View style={s.avatar}><Text style={s.avatarText}>{(item.name ?? 'C')[0].toUpperCase()}</Text></View>
            <View style={s.info}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={s.name}>{item.name}</Text>
                <PortalBadge clientId={item.id} canPortal={hasPortalPerm} />
              </View>
              <Text style={s.sub}>{[item.company, item.contactPerson, item.phone, item.email].filter(Boolean).join(' · ')}</Text>
            </View>
            <Text style={s.menuDots}>⋮</Text>
          </TouchableOpacity>
        )}
      />

      <ClientFormModal
        visible={showModal}
        editing={editing}
        form={form}
        onFormChange={setForm}
        onSave={() => save.mutate(form)}
        onClose={() => setShowModal(false)}
        saving={save.isPending}
      />

      {invoiceClient && (
        <InvoicesSheet client={invoiceClient} onClose={() => setInvoiceClient(null)} canInvoice={hasInvoicePerm} fmtMoney={fmtMoney}
          onRefreshSummary={() => qc.invalidateQueries({ queryKey: ['client-invoice-summary'] })} />
      )}

      <PortalAccessModal
        client={portalClient}
        password={portalPassword}
        onPasswordChange={setPortalPassword}
        expiresAt={portalExpiresAt}
        onExpiresAtChange={setPortalExpiresAt}
        onGrant={handleGrantPortal}
        onClose={() => { setPortalClient(null); setPortalPassword(''); setPortalExpiresAt(''); }}
        saving={grantPortal.isPending}
      />
    </View>
  );
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f6f9' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  heading: { fontSize: 18, fontFamily: 'Outfit-Bold', color: '#0f172a' },
  currencySelect: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  currencySelectText: { fontSize: 12, fontFamily: 'Outfit-SemiBold', color: '#374151' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12 },
  summaryCard: { flexBasis: '47%', flexGrow: 1, borderRadius: 12, padding: 12 },
  summaryLabel: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#6b7280', marginBottom: 2 },
  summaryValue: { fontSize: 15, fontFamily: 'Outfit-Bold' },
  portalNotice: { backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fde68a', borderRadius: 10, margin: 12, padding: 12 },
  portalNoticeText: { fontSize: 12, fontFamily: 'Outfit-Regular', color: '#b45309' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 12, marginTop: 8, borderRadius: 10, padding: 12, gap: 10, borderWidth: 1, borderColor: '#eee' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  avatarText: { color: colors.primary, fontFamily: 'Outfit-Bold', fontSize: 16 },
  info: { flex: 1 },
  name: { fontSize: 14, fontFamily: 'Outfit-SemiBold', color: '#0f172a' },
  sub: { fontSize: 12, fontFamily: 'Outfit-Regular', color: '#64748b', marginTop: 2 },
  portalBadge: { backgroundColor: '#dcfce7', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  portalBadgeText: { fontSize: 9, fontFamily: 'Outfit-SemiBold', color: '#15803d' },
  menuDots: { fontSize: 20, color: '#9ca3af', paddingHorizontal: 4 },
  empty: { textAlign: 'center', color: '#94a3b8', fontFamily: 'Outfit-Regular', marginTop: 40 },
});

export default ProjectClientsScreen;
