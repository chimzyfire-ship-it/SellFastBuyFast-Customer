import { themedSheet, useTheme } from '../../theme/Theme';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import CatalogueResults from '../../components/CatalogueResults';
import { useNavigation } from '../../navigation/NavigationContext';

export default function MerchantStoreScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { currentRoute, goBack } = useNavigation();
  const { merchantId, merchantName } = currentRoute.params || {};
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" accessibilityRole="button" style={styles.backButton} onPress={goBack}>
          <Ionicons name="arrow-back" size={22} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
        <Ionicons name="storefront-outline" size={23} color={COLORS.emeraldLight}/>
        <Text accessibilityRole="header" style={[styles.headerTitle,{flex:1,textAlign:'left'}]} numberOfLines={1}>{merchantName || 'Merchant store'}</Text>
      </View>
      {merchantId ? <CatalogueResults key={merchantId} merchantId={merchantId}
        heading="Shop this store" emptyText="This store has no available listings." /> :
        <Text style={styles.sectionHeader}>This store is unavailable.</Text>}
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ UI }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: UI.topBar,
  backButton: UI.iconButton,
  headerTitle: UI.topTitle,
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 16,
  },
}));
