import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Platform, TouchableOpacity, Text, Modal } from 'react-native';
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
import { AD_UNIT_ID } from '../config';
import { Colors, Spacing, BorderRadius, FontSizes, FontWeights, Shadows } from '../constants/theme';

interface AdBannerProps {
  unitId?: string;
  visible: boolean;
  onClose: () => void;
}

const AdBanner: React.FC<AdBannerProps> = ({ unitId, visible, onClose }) => {
  const [adUnitId, setAdUnitId] = useState<string>(TestIds.BANNER);

  useEffect(() => {
    if (unitId) {
      setAdUnitId(unitId);
    } else {
      const platformAdUnitId = Platform.OS === 'ios' ? AD_UNIT_ID.ios : AD_UNIT_ID.android;
      if (platformAdUnitId) {
        setAdUnitId(platformAdUnitId);
      }
    }
  }, [unitId]);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.adContainer}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
          <View style={styles.adWrapper}>
            <BannerAd
              unitId={adUnitId}
              size={BannerAdSize.BANNER}
              requestOptions={{
                requestNonPersonalizedAdsOnly: true,
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  adContainer: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    paddingTop: Spacing.xl,
    alignItems: 'center',
    ...Shadows.lg,
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  closeButtonText: {
    fontSize: FontSizes.lg,
    color: Colors.textDark,
    fontWeight: FontWeights.bold,
  },
  adWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AdBanner;

