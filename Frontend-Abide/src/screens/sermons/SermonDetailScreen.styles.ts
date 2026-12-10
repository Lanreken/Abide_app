import { StyleSheet } from 'react-native';
import type { useTheme } from '../../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    scrollViewStyle2: { flex: 1, padding: 24 },
    viewStyle3: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    paddingHorizontal0: { paddingHorizontal: 0 },
    marginBottom8: { marginBottom: 8 },
    marginBottom4: { marginBottom: 4 },
    marginBottom24: { marginBottom: 24 },
    typographyStyle4: { marginBottom: 32, lineHeight: 24, fontSize: 18 },
    marginBottom32: { marginBottom: 32 },
    marginBottom16: { marginBottom: 16 },
    cardStyle5: { backgroundColor: colors.wisdom, borderColor: colors.border, marginBottom: 8 },
  });
