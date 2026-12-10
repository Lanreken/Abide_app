import { StyleSheet } from 'react-native';
import type { useTheme } from '../../theme';

type ThemeColors = ReturnType<typeof useTheme>['colors'];

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    urgencyDot: { width: 12, height: 12, marginTop: 8, borderRadius: 9999 },
    safeAreaViewStyle1: { backgroundColor: colors.background, flex: 1 },
    scrollViewStyle2: { flex: 1, padding: 24 },
    viewStyle3: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    paddingHorizontal0: { paddingHorizontal: 0 },
    viewStyle4: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
    typographyStyle5: { flex: 1, marginRight: 16 },
    marginBottom24: { marginBottom: 24 },
    typographyStyle6: { marginBottom: 32, lineHeight: 24, fontSize: 18 },
    viewStyle7: { flexDirection: 'row', marginBottom: 32 },
    marginBottom32: { marginBottom: 32 },
    marginBottom16: { marginBottom: 16 },
    cardStyle8: { backgroundColor: colors.serenity, borderColor: colors.border },
    typographyStyle9: { marginBottom: 8, fontStyle: 'italic' },
    cardStyle10: { marginBottom: 32, borderStyle: 'dashed', borderWidth: 2, borderColor: colors.border },
    marginBottom8: { marginBottom: 8 },
    inputStyle11: { marginBottom: 16, backgroundColor: colors.surface },
    cardStyle12: { marginBottom: 32, backgroundColor: colors.peace, borderColor: colors.border },
  });
