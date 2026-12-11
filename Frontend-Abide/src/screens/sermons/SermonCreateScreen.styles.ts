import { StyleSheet } from 'react-native';
import type { useTheme } from '../../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    flex1: { flex: 1 },
    scrollViewStyle2: { flex: 1, padding: 24 },
    viewStyle3: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    inputStyle4: { marginBottom: 16, fontSize: 20, fontWeight: '700', backgroundColor: 'transparent', borderWidth: 0 },
    inputStyle5: { marginBottom: 16, backgroundColor: 'transparent', borderWidth: 0 },
    typographyStyle6: { marginBottom: 16, fontSize: 14, color: colors.textSecondary },
    viewStyle7: { flex: 1, marginBottom: 24, minHeight: 300 },
    buttonStyle8: { marginBottom: 32, marginTop: 16 },
  });
