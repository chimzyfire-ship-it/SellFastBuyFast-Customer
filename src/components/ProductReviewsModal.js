import { themedSheet, useTheme } from '../theme/Theme';
import { feedbackLabels } from '../services/feedback';
import AppModal from './AppModal';
import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useNavigation } from '../navigation/NavigationContext';

export default function ProductReviewsModal() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { activeModal, closeModal } = useNavigation();
  const visible = activeModal?.name === 'product-reviews';
  const product = activeModal?.params?.product;
  const reviews = Array.isArray(product?.reviews) ? product.reviews : [];
  const reviewCount = Number(product?.reviewCount || reviews.length);
  const ratingAverage = Number(product?.ratingAverage);

  if (!visible || !product) return null;

  return (
    <AppModal onRequestClose={closeModal} visible={visible} animationType="slide">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityLabel="Close reviews" accessibilityRole="button" onPress={closeModal} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={COLORS.emeraldPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>Ratings & Reviews</Text>
          <View style={styles.closeBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {reviewCount > 0 && Number.isFinite(ratingAverage) ? (
            <View style={styles.ratingSummaryCard}>
              <Text style={styles.scoreBig}>{ratingAverage.toFixed(1)}</Text>
              <View>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons key={star} name={star <= Math.round(ratingAverage) ? 'star' : 'star-outline'} size={15} color={COLORS.goldAccent} />
                  ))}
                </View>
                <Text style={styles.scoreSub}>Based on {reviewCount} buyer {reviewCount === 1 ? 'review' : 'reviews'}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}><Ionicons name="star-outline" size={25} color={COLORS.goldAccent} /></View>
              <Text style={styles.emptyTitle}>No customer ratings yet</Text>
              <Text style={styles.emptyCopy}>Reviews will appear here when verified buyer reviews are available.</Text>
            </View>
          )}

          {reviews.map((review) => (
            <View key={review.id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewerInfo}>
                  <Text style={styles.reviewerName}>{review.name || 'Verified buyer'}</Text>
                  {review.verified && <Text style={styles.verifiedText}>Verified purchase</Text>}
                </View>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons key={star} name={star <= Number(review.rating) ? 'star' : 'star-outline'} size={12} color={COLORS.goldAccent} />
                  ))}
                </View>
              </View>
              {!!review.date && <Text style={styles.reviewDate}>{review.date}</Text>}
              {!!feedbackLabels[review.feedback] && <Text style={styles.reviewBody}>{feedbackLabels[review.feedback]}</Text>}
              {!!review.text && <Text style={styles.reviewBody}>{review.text}</Text>}
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppModal>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: UI.topBar,
  closeBtn: UI.iconButton,
  headerTitle: UI.topTitle,
  scrollContent: { padding: 20, gap: 14 },
  ratingSummaryCard: { backgroundColor: COLORS.surface, borderRadius: 18, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 15, borderWidth: 1, borderColor: COLORS.borderLight },
  scoreBig: { fontSize: 34, fontFamily: 'PlayfairDisplay-Bold', fontWeight: '700', color: COLORS.emeraldPrimary },
  starsRow: { flexDirection: 'row', gap: 2, marginBottom: 4 },
  scoreSub: { fontSize: 12, color: COLORS.textSecondary },
  emptyState: { backgroundColor: COLORS.surface, borderRadius: 18, borderWidth: 1, borderColor: COLORS.borderLight, alignItems: 'center', padding: 24 },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.warmSurface, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.emeraldPrimary, marginBottom: 5 },
  emptyCopy: { maxWidth: 280, textAlign: 'center', color: COLORS.textSecondary, fontSize: 12, lineHeight: 18 },
  reviewCard: { backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.borderLight, padding: 16 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  reviewerInfo: { flex: 1 },
  reviewerName: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  verifiedText: { fontSize: 10, color: COLORS.successGreen, fontWeight: '600', marginTop: 3 },
  reviewDate: { color: COLORS.textMuted, fontSize: 10, marginTop: 4 },
  reviewBody: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 10 },
}));
