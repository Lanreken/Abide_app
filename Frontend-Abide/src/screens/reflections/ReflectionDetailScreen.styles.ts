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
    marginBottom24: { marginBottom: 24 },
    viewStyle4: { flexDirection: 'row', marginBottom: 24 },
    typographyStyle5: { marginBottom: 32, lineHeight: 24, fontSize: 18 },
    cardStyle6: { marginBottom: 32, backgroundColor: colors.serenity, borderColor: colors.border },
    marginBottom16: { marginBottom: 16 },
    viewStyle7: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 },
    typographyStyle8: { marginBottom: 8, fontStyle: 'italic' },
  });
