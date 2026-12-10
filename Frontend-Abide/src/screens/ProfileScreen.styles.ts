import { StyleSheet } from 'react-native';
import { spacing } from '../theme';
import type { useTheme } from '../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    flex1: { flex: 1 },
    padding: { padding: spacing.lg },
    marginBottom24: { marginBottom: 24 },
    cardStyle2: { marginBottom: 24, alignItems: 'center', paddingVertical: 32 },
    viewStyle3: { width: 80, height: 80, borderRadius: 9999, backgroundColor: colors.primary + '1A', marginBottom: 16, alignItems: 'center', justifyContent: 'center' },
    marginBottom4: { marginBottom: 4 },
    marginTop8: { marginTop: 8 },
    marginBottom16: { marginBottom: 16 },
    gap12: { gap: 12 },
    viewStyle4: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    viewStyle5: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    marginBottom32: { marginBottom: 32 },
    marginBottom12: { marginBottom: 12 },
    marginTop12: { marginTop: 12 },
    borderColorError: { borderColor: colors.error },
  });
