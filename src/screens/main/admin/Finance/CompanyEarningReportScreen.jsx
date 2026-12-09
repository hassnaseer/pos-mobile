import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Modal } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import apiClient from '../../../../services/api/globalApi';
import { useCurrency, CURRENCY_SYMBOLS } from '../../../../context/CurrencyContext';
import DatePicker from '../../../../components/Ui/DatePicker';
import colors from '../../../../theme/colors';

// Same period-filter shape as FinanceDashboardScreen.jsx
const DATE_MODES = [
  { label: 'Today', value: 'daily' },
  { label: 'This Week', value: 'weekly' },
  { label: 'This Month', value: 'monthly' },
  { label: 'This Year', value: 'yearly' },
  { label: 'All Time', value: 'all' },
  { label: 'Custom', value: 'custom' },
];
const CURRENCY_OPTIONS = Object.keys(CURRENCY_SYMBOLS);

const fmtDate = d => d.toISOString().slice(0, 10);
function getDateRange(mode, customStart, customEnd) {
  const today = new Date();
  if (mode === 'all') return {};
  if (mode === 'custom') return { startDate: customStart || undefined, endDate: customEnd || undefined };
  if (mode === 'daily') return { startDate: fmtDate(today), endDate: fmtDate(today) };
  if (mode === 'weekly') { const s = new Date(today); s.setDate(today.getDate() - 6); return { startDate: fmtDate(s), endDate: fmtDate(today) }; }
  if (mode === 'monthly') { const s = new Date(today); s.setDate(today.getDate() - 29); return { startDate: fmtDate(s), endDate: fmtDate(today) }; }
  if (mode === 'yearly') return { startDate: `${today.getFullYear()}-01-01`, endDate: fmtDate(today) };
  return {};
}

function monthLabel(period) {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

const useCompanyEarningReport = (startDate, endDate) =>
  useQuery({
    queryKey: ['company-earning-report', startDate, endDate],
    queryFn: async () => {
      const qs = new URLSearchParams({ ...(startDate ? { startDate } : {}), ...(endDate ? { endDate } : {}) }).toString();
      const res = await apiClient.get(`/admin/finance-dashboard/company-earning-report${qs ? `?${qs}` : ''}`);
      return res?.data ?? res ?? null;
    },
  });

function SummaryCard({ label, value, color }) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, { color }]}>{value}</Text>
    </View>
  );
}

export default function CompanyEarningReportScreen() {
  const navigation = useNavigation();
  const { currency: bizCurrency, rates } = useCurrency();
  const [dateMode, setDateMode] = useState('monthly');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showModePicker, setShowModePicker] = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState(bizCurrency);
  const [expanded, setExpanded] = useState({});

  const { startDate, endDate } = useMemo(() => getDateRange(dateMode, customStart, customEnd), [dateMode, customStart, customEnd]);
  const { data: report, isLoading, isFetching, refetch } = useCompanyEarningReport(startDate, endDate);

  const fmt = usdAmt => {
    const displayAmt = (usdAmt ?? 0) * (rates?.[displayCurrency] ?? 1);
    const sym = CURRENCY_SYMBOLS[displayCurrency] ?? displayCurrency + ' ';
    return `${sym}${displayAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const activeMode = DATE_MODES.find(m => m.value === dateMode);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.heading}>Company Earning Report</Text>
        <Text style={styles.subHeading}>Month-by-month audit of earnings, salaries, and expenses</Text>
        <View style={styles.filterRow}>
          <TouchableOpacity style={styles.filterSelect} onPress={() => setShowModePicker(true)}>
            <Text style={styles.filterSelectText}>{activeMode?.label ?? 'Period'}</Text>
            <Text style={styles.filterChevron}>▾</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.filterSelect} onPress={() => setShowCurrencyPicker(true)}>
            <Text style={styles.filterSelectText}>{displayCurrency}</Text>
            <Text style={styles.filterChevron}>▾</Text>
          </TouchableOpacity>
        </View>
        {dateMode === 'custom' && (
          <View style={styles.customRow}>
            <DatePicker value={customStart} onDateChange={setCustomStart} placeholder="Start" style={{ flex: 1, marginBottom: 0 }} />
            <DatePicker value={customEnd} onDateChange={setCustomEnd} placeholder="End" style={{ flex: 1, marginBottom: 0 }} />
          </View>
        )}
      </View>

      <Modal visible={showModePicker} transparent animationType="fade" onRequestClose={() => setShowModePicker(false)}>
        <TouchableOpacity style={styles.pickerBackdrop} activeOpacity={1} onPress={() => setShowModePicker(false)}>
          <View style={styles.pickerSheet}>
            {DATE_MODES.map(m => (
              <TouchableOpacity key={m.value} style={styles.pickerOption} onPress={() => { setDateMode(m.value); setShowModePicker(false); }}>
                <Text style={[styles.pickerOptionText, dateMode === m.value && { color: colors.primary, fontFamily: 'Outfit-SemiBold' }]}>{m.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={showCurrencyPicker} transparent animationType="fade" onRequestClose={() => setShowCurrencyPicker(false)}>
        <TouchableOpacity style={styles.pickerBackdrop} activeOpacity={1} onPress={() => setShowCurrencyPicker(false)}>
          <View style={styles.pickerSheet}>
            <ScrollView>
              {CURRENCY_OPTIONS.map(c => (
                <TouchableOpacity key={c} style={styles.pickerOption} onPress={() => { setDisplayCurrency(c); setShowCurrencyPicker(false); }}>
                  <Text style={[styles.pickerOptionText, displayCurrency === c && { color: colors.primary, fontFamily: 'Outfit-SemiBold' }]}>{c} — {CURRENCY_SYMBOLS[c]}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {isLoading && !report ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isFetching} onRefresh={refetch} tintColor={colors.primary} />}
        >
          {report && (
            <>
              <View style={styles.summaryGrid}>
                <SummaryCard label="Total Earning" value={fmt(report.totals.totalEarning)} color="#7c3aed" />
                <SummaryCard label="Salaries" value={report.salaryDataIncluded ? fmt(report.totals.salariesPaid) : '—'} color="#2563eb" />
                <SummaryCard label="Expenses" value={report.expenseDataIncluded ? fmt(report.totals.expensesPaid) : '—'} color="#d97706" />
                <SummaryCard label="Net" value={fmt(report.totals.net)} color={report.totals.net >= 0 ? '#059669' : '#dc2626'} />
              </View>

              {report.periods.length === 0 ? (
                <Text style={styles.empty}>No data for the selected period.</Text>
              ) : report.periods.map(p => {
                const isOpen = !!expanded[p.period];
                return (
                  <View key={p.period} style={styles.monthCard}>
                    <TouchableOpacity style={styles.monthHeader} onPress={() => setExpanded(e => ({ ...e, [p.period]: !e[p.period] }))}>
                      <Text style={styles.monthChevron}>{isOpen ? '▾' : '▸'}</Text>
                      <Text style={styles.monthTitle}>{monthLabel(p.period)}</Text>
                      <Text style={[styles.monthNet, { color: p.net >= 0 ? '#059669' : '#dc2626' }]}>{fmt(p.net)}</Text>
                    </TouchableOpacity>
                    <View style={styles.monthMetaRow}>
                      <Text style={styles.monthMeta}>Earning {fmt(p.totalEarning)}</Text>
                      <Text style={styles.monthMeta}>Salaries {report.salaryDataIncluded ? fmt(p.salariesPaid) : '—'}</Text>
                      <Text style={styles.monthMeta}>Expenses {report.expenseDataIncluded ? fmt(p.expensesPaid) : '—'}</Text>
                    </View>
                    {isOpen && (
                      <>
                        <View style={styles.projectList}>
                          <Text style={styles.sectionLabel}>Projects</Text>
                          {p.projects.length === 0 ? (
                            <Text style={styles.emptySmall}>No data found</Text>
                          ) : p.projects.map(row => (
                            <TouchableOpacity
                              key={row.projectId}
                              style={styles.projectRow}
                              onPress={() => navigation.navigate('ProjectDetail', { projectId: row.projectId })}
                            >
                              <View style={{ flex: 1 }}>
                                <Text style={styles.projectName} numberOfLines={1}>{row.projectName}</Text>
                                <Text style={styles.projectSub}>Profit {fmt(row.profit)} · {row.serviceChargePct}%</Text>
                              </View>
                              <Text style={styles.projectEarning}>{fmt(row.earning)}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>

                        <View style={styles.projectList}>
                          <Text style={styles.sectionLabel}>Salaries Paid</Text>
                          {(p.salaries ?? []).length === 0 ? (
                            <Text style={styles.emptySmall}>No data found</Text>
                          ) : p.salaries.map((row, i) => (
                            <View key={i} style={styles.dataRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.dataName} numberOfLines={1}>{row.employeeName}</Text>
                                <Text style={styles.dataSub}>{row.date}</Text>
                              </View>
                              <Text style={styles.dataAmount}>{fmt(row.amount)}</Text>
                            </View>
                          ))}
                        </View>

                        <View style={styles.projectList}>
                          <Text style={styles.sectionLabel}>Expenses Added</Text>
                          {(p.expenses ?? []).length === 0 ? (
                            <Text style={styles.emptySmall}>No data found</Text>
                          ) : p.expenses.map((row, i) => (
                            <View key={i} style={styles.dataRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.dataName} numberOfLines={1}>{row.category ?? 'N/A'}</Text>
                                <Text style={styles.dataSub}>{row.date}</Text>
                              </View>
                              <Text style={styles.dataAmount}>{fmt(row.amount)}</Text>
                            </View>
                          ))}
                        </View>
                      </>
                    )}
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  header: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#eee' },
  heading: { fontSize: 18, fontFamily: 'Outfit-Bold', color: '#111827' },
  subHeading: { fontSize: 12, fontFamily: 'Outfit-Regular', color: '#6b7280', marginTop: 2 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  filterSelect: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  filterSelectText: { fontSize: 12, fontFamily: 'Outfit-SemiBold', color: '#374151' },
  filterChevron: { fontSize: 10, color: '#9ca3af' },
  customRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  pickerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  pickerSheet: { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: 360, padding: 8 },
  pickerOption: { paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderColor: '#f0f0f0' },
  pickerOptionText: { fontSize: 14, fontFamily: 'Outfit-Regular', color: '#111827' },
  content: { padding: 16, gap: 10, paddingBottom: 32 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  summaryCard: { flexBasis: '47%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  summaryLabel: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#6b7280' },
  summaryValue: { fontSize: 16, fontFamily: 'Outfit-Bold', marginTop: 2 },
  empty: { textAlign: 'center', color: '#9ca3af', fontFamily: 'Outfit-Regular', marginTop: 40 },
  emptySmall: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#9ca3af', paddingVertical: 6 },
  monthCard: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', padding: 12 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  monthChevron: { fontSize: 12, color: '#9ca3af', width: 14 },
  monthTitle: { flex: 1, fontSize: 14, fontFamily: 'Outfit-SemiBold', color: '#111827' },
  monthNet: { fontSize: 14, fontFamily: 'Outfit-Bold' },
  monthMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6, paddingLeft: 22 },
  monthMeta: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#6b7280' },
  projectList: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#f3f4f6', gap: 2 },
  sectionLabel: { fontSize: 10, fontFamily: 'Outfit-SemiBold', color: '#9ca3af', textTransform: 'uppercase', marginBottom: 4 },
  projectRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 },
  projectName: { fontSize: 13, fontFamily: 'Outfit-Medium', color: colors.primary },
  projectSub: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#9ca3af', marginTop: 1 },
  projectEarning: { fontSize: 13, fontFamily: 'Outfit-SemiBold', color: '#7c3aed' },
  dataRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 },
  dataName: { fontSize: 13, fontFamily: 'Outfit-Medium', color: '#111827' },
  dataSub: { fontSize: 11, fontFamily: 'Outfit-Regular', color: '#9ca3af', marginTop: 1 },
  dataAmount: { fontSize: 13, fontFamily: 'Outfit-SemiBold', color: '#374151' },
});
