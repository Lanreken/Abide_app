import { StyleSheet } from 'react-native';
import { spacing } from '../theme';
import type { useTheme } from '../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    padding: { padding: spacing.lg },
    viewStyle2: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    marginBottom4: { marginBottom: 4 },
    marginBottom24: { marginBottom: 24 },
    typographyStyle3: { marginBottom: 12, fontWeight: '700', color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
    viewStyle4: { flexDirection: 'row', gap: 12, marginBottom: 16 },
    typographyStyle5: { marginBottom: 16, lineHeight: 26 },
    marginBottom16: { marginBottom: 16 },
    marginTop8: { marginTop: 8 },
    viewStyle6: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24, gap: 16 },
    cardStyle7: { flex: 1, alignItems: 'center', paddingVertical: 24 },
    viewStyle8: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 8 },
    paddingVertical0: { paddingVertical: 0 },
    marginBottom12: { marginBottom: 12 },
    gap12: { gap: 12 },
    viewStyle9: { flexDirection: 'row', marginBottom: 12, flexWrap: 'wrap' },
  });
