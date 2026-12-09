import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView } from 'react-native';
import colors from '../../../../theme/colors';

export default function CurrencyPickerModal({ visible, options, symbols, selected, onSelect, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose}>
        <View style={s.sheet}>
          <ScrollView>
            {options.map(c => (
              <TouchableOpacity key={c} style={s.option} onPress={() => onSelect(c)}>
                <Text style={[s.optionText, selected === c && s.optionTextActive]}>{c} — {symbols[c]}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: 360, padding: 8 },
  option: { paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderColor: '#f0f0f0' },
  optionText: { fontSize: 14, fontFamily: 'Outfit-Regular', color: '#111827' },
  optionTextActive: { color: colors.primary, fontFamily: 'Outfit-SemiBold' },
});
