import { themedSheet, useTheme } from '../theme/Theme';
import AppModal from './AppModal';
import React, { useState } from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { orderDocument, documentHtml } from '../services/orderDocument';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useNavigation } from '../navigation/NavigationContext';

export default function InvoiceViewerModal() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { activeModal, closeModal } = useNavigation();
  const visible = activeModal?.name === 'invoice-viewer';
  const order = activeModal?.params?.order;
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState('');
  React.useEffect(() => { setExportError(''); }, [order?.id]);
  if (!visible || !order) return null;
  const receipt = orderDocument(order);

  async function exportPdf() {
    if (busy) return;
    setBusy(true);
    setExportError('');
    try {
      const html = documentHtml(receipt);
      if (Platform.OS === 'web') {
        const page = window.open('', '_blank');
        if (!page) throw new Error('Allow the print window to open and try again.');
        page.opener = null;
        page.document.write(html);
        page.document.close();
        page.focus();
        page.print();
      } else if (await Sharing.isAvailableAsync()) {
        const { uri } = await Print.printToFileAsync({ html });
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else {
        await Print.printAsync({ html });
      }
    } catch {
      setExportError('Could not open the document. Check that printing or sharing is available and try again.');
    } finally {
      setBusy(false);
    }
  }

  const rows = entries => entries.map(([label, value]) => (
    <View style={styles.metaRow} key={label}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text selectable style={styles.metaVal}>{value}</Text>
    </View>
  ));
  return (
    <AppModal visible onRequestClose={closeModal} animationType="slide">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close document" onPress={closeModal} style={styles.headerIconBtn}>
            <Ionicons name="close" size={22} color={COLORS.emeraldPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{receipt.title}</Text>
          <View style={{ width: 44 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.invoicePaper}>
            <Text style={styles.brandTitle}>SellFastBuyFast</Text>
            <View style={styles.metaTable}>{rows(receipt.meta)}</View>
            <Text style={styles.sectionKicker}>ITEMS</Text>
            {receipt.items.map((line, index) => (
              <View style={styles.itemCard} key={index}>
                <View style={styles.itemTextWrap}>
                  <Text style={styles.itemName}>{line.name}</Text>
                  <Text style={styles.itemQty}>{line.detail}</Text>
                </View>
                <Text style={styles.itemTotal}>{line.amount}</Text>
              </View>
            ))}
            <View style={styles.metaTable}>{rows(receipt.amounts)}</View>
          </View>
          {!!exportError && <Text accessibilityRole="alert">{exportError}</Text>}
          <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.downloadBtn} onPress={exportPdf}>
            <Ionicons name="document-outline" size={18} color="#fff" />
            <Text style={styles.downloadText}>{busy ? 'Opening document…' : 'Print or save PDF'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </AppModal>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header:UI.topBar,
  headerIconBtn:UI.iconButton,
  headerTitle:UI.topTitle,
  scrollContent: {
    padding: 18,
    paddingBottom: 110,
    gap: 16,
  },
  invoicePaper: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  brandTitle: {
    fontSize: 18,
    fontFamily: 'PlayfairDisplay-Bold',
    fontWeight: '700',
    color: COLORS.emeraldPrimary,
  },
  metaTable: {
    marginVertical: 14,
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  metaVal: {
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: 12,
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionKicker: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: COLORS.goldAccent,
    letterSpacing: 1,
    marginBottom: 10,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.warmSurface,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  itemTextWrap: {
    flex: 1,
  },
  itemName: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  itemQty: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  itemTotal: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: COLORS.emeraldPrimary,
  },
  downloadBtn: {
    backgroundColor: COLORS.brand,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  downloadText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
}));
