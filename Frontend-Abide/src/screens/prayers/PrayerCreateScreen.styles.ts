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
    viewStyle5: { flex: 1, marginBottom: 24, minHeight: 220 },
    marginBottom16: { marginBottom: 16 },
    viewStyle6: { flexDirection: 'row', gap: 16, marginBottom: 24 },
    buttonStyle7: { flex: 1, marginRight: 8 },
    viewStyle8: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, backgroundColor: colors.surface, padding: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
    fontWeight700: { fontWeight: '700' },
    marginBottom32: { marginBottom: 32 },
  });
