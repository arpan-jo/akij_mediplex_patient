import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppointmentSummary, formatLongDate, getDoctorPhotoUrl, stripHonorific, to12Hour } from '@app/core';
import { CustomAvatar, cardOutline, fontFamilies, useAppTheme } from '@app/ui';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { STATUS_LABEL_KEY, doctorDisplayName, statusTone } from '../appointments/appointmentUi';

interface NextAppointmentCardProps {
  next: AppointmentSummary | null;
  isLoading: boolean;
  onOpen: (appointment: AppointmentSummary) => void;
  onSeeAll: () => void;
  onBook: () => void;
}

/** One fact of the visit in a column of the strip — the date, the time, the token. */
const Fact = ({ icon, label, value, divided }: { icon: string; label: string; value: string; divided?: boolean }) => {
  const theme = useAppTheme();
  return (
    <View style={[styles.fact, divided && styles.factDivided, divided && { borderLeftColor: theme.colors.outlineVariant }]}>
      <View style={styles.factLabelRow}>
        <Icon name={icon} size={13} color={theme.colors.onPrimaryContainer} />
        <Text numberOfLines={1} style={[styles.factLabel, { color: theme.colors.onSurfaceVariant }]}>
          {label}
        </Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.factValue, { color: theme.colors.onSurface }]}>
        {value || '—'}
      </Text>
    </View>
  );
};

/**
 * The portal's "Next appointment", a card under its own heading: the doctor and where the visit stands, then the day, the time and
 * the token in a strip — or, with nothing ahead, the way to book one.
 */
export const NextAppointmentCard = memo<NextAppointmentCardProps>(function NextAppointmentCard({
  next,
  isLoading,
  onOpen,
  onSeeAll,
  onBook,
}) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const months = useMonthNames();
  const muted = theme.colors.onSurfaceVariant;
  const cardStyle = [styles.card, { backgroundColor: theme.colors.surface }];

  const head = (
    <View style={styles.head}>
      <Text style={[styles.headTitle, { color: theme.colors.onSurface }]}>{t('dashboard.nextAppointment')}</Text>
      {/* Always, as on the portal — with nothing upcoming it still leads to past appointments. */}
      <Pressable onPress={onSeeAll} hitSlop={8} accessibilityRole="button">
        <Text style={[styles.seeAllText, { color: theme.colors.onPrimaryContainer }]}>{t('dashboard.seeAll')}</Text>
      </Pressable>
    </View>
  );

  if (isLoading && !next) {
    return (
      <View>
        {head}
        <View style={[cardStyle, styles.loading]}>
          <ActivityIndicator color={theme.colors.onPrimaryContainer} />
        </View>
      </View>
    );
  }

  if (!next) {
    return (
      <View>
        {head}
        <View style={cardStyle}>
        <View style={styles.emptyRow}>
          <View style={[styles.emptyIcon, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon name="calendar-blank-outline" size={24} color={theme.colors.onPrimaryContainer} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>{t('dashboard.noUpcoming')}</Text>
            <Text style={[styles.emptyHint, { color: muted }]}>{t('dashboard.noUpcomingHint')}</Text>
          </View>
        </View>
        <Pressable
          onPress={onBook}
          accessibilityRole="button"
          style={({ pressed }) => [styles.bookButton, { backgroundColor: theme.colors.primary, opacity: pressed ? 0.9 : 1 }]}
        >
          <Icon name="plus" size={18} color={theme.colors.onPrimary} />
          <Text style={[styles.bookText, { color: theme.colors.onPrimary }]}>{t('dashboard.bookAppointment')}</Text>
        </Pressable>
        </View>
      </View>
    );
  }

  const status = statusTone(next?.status, theme.dark);
  const name = doctorDisplayName(next?.doctorName) || t('dashboard.doctor');
  const photo = getDoctorPhotoUrl(next?.doctorPhotoUrl, next?.doctorEmployeeId, next?.accountId);
  const role = next?.doctorSpecialty || next?.doctorDesignation || '';

  return (
    <View>
    {head}
    <Pressable
      onPress={() => onOpen(next)}
      accessibilityRole="button"
      accessibilityLabel={`${t('dashboard.nextAppointment')}: ${name}`}
      style={({ pressed }) => [...cardStyle, { opacity: pressed ? 0.95 : 1 }]}
    >
      <View style={styles.doctor}>
        <CustomAvatar
          type={photo ? 'image' : 'text'}
          value={photo || stripHonorific(next?.doctorName) || '?'}
          fallback={stripHonorific(next?.doctorName) || '?'}
          size={54}
        />
        <View style={styles.flex}>
          <Text numberOfLines={1} style={[styles.name, { color: theme.colors.onSurface }]}>
            {name}
          </Text>
          {role ? (
            <Text numberOfLines={1} style={[styles.role, { color: theme.colors.onTertiaryContainer }]}>
              {role}
            </Text>
          ) : null}
        </View>
        <View style={[styles.status, { backgroundColor: status.tint }]}>
          <View style={[styles.statusDot, { backgroundColor: status.color }]} />
          <Text style={[styles.statusText, { color: status.color }]}>{t(STATUS_LABEL_KEY[next?.status] ?? '')}</Text>
        </View>
      </View>

      <View style={[styles.facts, { backgroundColor: theme.colors.background }]}>
        <Fact icon="calendar-blank-outline" label={t('dashboard.date')} value={formatLongDate(next?.date ?? '', months)} />
        <Fact icon="clock-outline" label={t('dashboard.time')} value={next?.time ? to12Hour(next.time) : ''} divided />
        <Fact icon="pound" label={t('dashboard.tokenLabel')} value={next?.token ? `#${next.token}` : ''} divided />
      </View>
    </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    ...cardOutline,
    borderRadius: 20,
    padding: 16,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 12,
  },
  headTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 17,
  },
  seeAllText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 110,
  },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
  },
  emptyHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  bookButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    minHeight: 46,
    marginTop: 14,
  },
  bookText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  doctor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  name: {
    fontFamily: fontFamilies.bold,
    fontSize: 16.5,
  },
  role: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    marginTop: 1,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11.5,
  },
  facts: {
    flexDirection: 'row',
    borderRadius: 16,
    paddingVertical: 10,
    marginTop: 14,
  },
  fact: {
    flex: 1,
    paddingHorizontal: 10,
  },
  factDivided: {
    borderLeftWidth: 1,
  },
  factLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  factLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 11,
  },
  factValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    marginTop: 3,
  },
});

export default NextAppointmentCard;
