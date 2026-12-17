import { themedSheet, useTheme } from '../theme/Theme';
import AppModal from './AppModal';
import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  SafeAreaView,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useNavigation } from '../navigation/NavigationContext';

export default function ImageGalleryModal() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { activeModal, closeModal } = useNavigation();
  const visible = activeModal?.name === 'image-gallery';
  const imageUrl = activeModal?.params?.imageUrl;
  const images = activeModal?.params?.images?.length ? activeModal.params.images : (imageUrl ? [imageUrl] : []);
  const title = activeModal?.params?.title;
  const initialIndex = Math.max(0, Math.min(Number(activeModal?.params?.initialIndex || 0), images.length - 1));
  const { width, height } = useWindowDimensions();
  const [zoom, setZoom] = useState(false);
  const galleryRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  useEffect(() => {
    setZoom(false);
    setActiveIndex(initialIndex);
    galleryRef.current?.scrollTo({ x: initialIndex * width, animated: false });
  }, [activeModal?.name, activeModal?.params?.initialIndex, width]);

  if (!visible || !images.length) return null;

  const imageSource = (value) =>
    typeof value === 'number' || (typeof value === 'object' && !value?.uri)
      ? value
      : typeof value === 'string'
        ? { uri: value }
        : value;

  return (
    <AppModal onRequestClose={closeModal} visible={visible} animationType="fade" transparent={false}>
      <SafeAreaView style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity accessibilityLabel="Close" accessibilityRole="button" onPress={closeModal} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title || 'High-Resolution View'}
          </Text>
          <TouchableOpacity style={styles.closeBtn} accessibilityLabel={zoom ? 'Zoom out' : 'Zoom in'}
            accessibilityRole="button" onPress={() => setZoom(value => !value)}>
            <Ionicons name={zoom ? 'contract-outline' : 'expand-outline'} size={22} color={COLORS.white}/>
          </TouchableOpacity>
        </View>

        {/* Fullscreen Image Container */}
        <ScrollView
          ref={galleryRef}
          horizontal
          scrollEnabled={!zoom}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) => setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
          style={styles.imageWrapper}
        >
          {images.map((source, index) => (
            <View key={`${String(source)}-${index}`} style={{ width, height: height * 0.75 }}>
              {zoom && activeIndex === index ? <ScrollView nestedScrollEnabled>
                <ScrollView horizontal nestedScrollEnabled>
                  <Image source={imageSource(source)} style={{width:width * 2,height:height * 1.5}} resizeMode="contain"/>
                </ScrollView>
              </ScrollView> : <Image source={imageSource(source)} style={styles.image} resizeMode="contain" />}
            </View>
          ))}
        </ScrollView>

        {/* Caption bar */}
        <View style={styles.captionBar}>
          <Ionicons name="images-outline" size={14} color={COLORS.goldAccent} />
          <Text style={styles.captionText}>{images.length > 1 ? `Photo ${activeIndex + 1} of ${images.length}` : 'Product photo'}</Text>
        </View>
      </SafeAreaView>
    </AppModal>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.emeraldDark,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    zIndex: 10,
  },
  closeBtn: {
    width:44,height:44,alignItems:'center',justifyContent:'center',
  },
  headerTitle: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.white,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 12,
  },
  imageWrapper: {
    flex: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  captionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: 'rgba(20,20,20,0.8)',
  },
  captionText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '500',
  },
}));
