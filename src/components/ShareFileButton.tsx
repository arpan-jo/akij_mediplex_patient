import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ActivityIndicator, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useShareFile, useStores, type ShareFileConfig } from '@app/core';

/** The round header button that sends one file out through the phone's share list. */
export const ShareFileButton = memo<ShareFileConfig>(function ShareFileButton({
  url,
  filename,
  localPath,
  contentType,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { toastStore } = useStores();
  const { share, cancel, isSharing } = useShareFile();

  // Another tab leaves this screen mounted, so leaving it that way is told apart here.
  useFocusEffect(useCallback(() => cancel, [cancel]));

  const handleShare = useCallback(async () => {
    const outcome = await share({ url, filename, localPath, contentType });
    if (outcome?.hasFailed) toastStore?.show(outcome?.serverMessage || t('fileViewer.shareFailed'), 'error');
  }, [share, url, filename, localPath, contentType, toastStore, t]);

  return (
    <Pressable
      onPress={handleShare}
      disabled={isSharing}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={t('fileViewer.share')}
      accessibilityState={{ busy: isSharing }}
      style={[styles.button, { backgroundColor: theme.colors.primaryContainer }]}
    >
      {isSharing ? (
        <ActivityIndicator size={16} color={theme.colors.onPrimaryContainer} />
      ) : (
        <Icon name="share-variant-outline" size={20} color={theme.colors.onPrimaryContainer} />
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ShareFileButton;
