import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { PatientProfile, calculateAge, getFileUrl } from '@app/core';
import { CustomAvatar, fontFamilies } from '@app/ui';
import { withAlpha } from '../../../components/ai/aiPalette';
import { BLOOD_BG, BLOOD_COLOR } from './profileConstants';

interface ProfileHeaderCardProps {
  profile: PatientProfile;
  /** Omitted on read-only surfaces (the edit form previews itself with this card). */
  onEditPress?: () => void;
  onPhotoPress?: () => void;
  /**
   * A local `file://`/`content://` uri to show instead of the stored photo —
   * a pick that has not been uploaded yet. It must bypass `getFileUrl`, which
   * would treat it as a blob name and point it at the API.
   */
  photoPreviewUri?: string;
  /** A new photo is on its way up — the avatar shows it is busy. */
  isPhotoUploading?: boolean;
}

/** Avatar + identity + age/gender/blood chips, on the profile and its edit form. */
export const ProfileHeaderCard = memo<ProfileHeaderCardProps>(function ProfileHeaderCard({
  profile,
  onEditPress,
  onPhotoPress,
  photoPreviewUri,
  isPhotoUploading,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  // No date of birth, no age — not "0 yrs".
  const age = profile?.dateOfBirth ? calculateAge(profile.dateOfBirth) : null;

  // Brand teal in light; in dark its container tone — the drawer card's rule.
  const color = theme.dark ? theme.colors.primaryContainer : theme.colors.primary;
  const ink = theme.dark ? theme.colors.onPrimaryContainer : theme.colors.onPrimary;
  const glass = { backgroundColor: withAlpha(ink, 0.16) };

  return (
    <View style={[styles.card, { backgroundColor: color }]}>
      <View style={styles.topRow}>
        <Pressable
          onPress={onPhotoPress}
          disabled={!onPhotoPress || isPhotoUploading}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={t('photoPicker.title')}
        >
          <CustomAvatar
            type="image"
            value={photoPreviewUri || getFileUrl(profile?.photoUrl)}
            fallback={profile?.fullName}
            size={68}
          />
          {isPhotoUploading ? (
            <View style={styles.uploading}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          ) : null}
          {onPhotoPress ? (
            <View
              style={[
                styles.cameraBadge,
                { backgroundColor: theme.colors.surface, borderColor: color },
              ]}
            >
              <Icon name="camera-outline" size={11} color={theme.colors.onPrimaryContainer} />
            </View>
          ) : null}
        </Pressable>

        <View style={styles.identity}>
          <Text numberOfLines={2} style={[styles.name, { color: ink }]}>
            {profile?.fullName || t('patientProfile.title')}
          </Text>
          {/* A profile not saved yet has neither. */}
          {profile?.patientProfileId ? (
            <Text numberOfLines={1} style={[styles.meta, { color: withAlpha(ink, 0.8) }]}>
              {t('patientProfile.idLabel', { id: `PT-${profile.patientProfileId}` })}
            </Text>
          ) : null}
          {profile?.patientCode ? (
            <View style={[styles.codePill, glass]}>
              <Text numberOfLines={1} style={[styles.codeText, { color: ink }]}>
                {profile.patientCode}
              </Text>
            </View>
          ) : null}
        </View>

        {onEditPress ? (
          <Pressable
            onPress={onEditPress}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('patientProfile.editProfile')}
            style={[styles.editButton, glass]}
          >
            <Icon name="pencil-outline" size={16} color={ink} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.chipRow}>
        {age !== null ? (
          <View style={[styles.chip, glass]}>
            <Text style={[styles.chipText, { color: ink }]}>
              {t('patientProfile.years', { count: age })}
            </Text>
          </View>
        ) : null}
        {profile?.gender ? (
          <View style={[styles.chip, glass]}>
            <Text style={[styles.chipText, { color: ink }]}>
              {profile.gender}
            </Text>
          </View>
        ) : null}
        {profile?.bloodType ? (
          <View style={[styles.chip, styles.bloodChip, { backgroundColor: BLOOD_BG }]}>
            <Icon name="water" size={11} color={BLOOD_COLOR} />
            <Text style={[styles.chipText, { color: BLOOD_COLOR }]}>{profile.bloodType}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  uploading: {
    ...StyleSheet.absoluteFill,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: {
    flex: 1,
    marginLeft: 14,
  },
  name: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    lineHeight: 22,
  },
  meta: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
    marginTop: 2,
  },
  codePill: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 5,
  },
  codeText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 10,
    letterSpacing: 0.3,
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 14,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  bloodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  chipText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11,
  },
});

export default ProfileHeaderCard;
