import React from 'react';
import { Text, TextProps, TextStyle, StyleSheet } from 'react-native';
import { useTheme, typography } from '../theme';

interface TypographyProps extends TextProps {
  variant?: 'h1' | 'h2' | 'h3' | 'h4' | 'body' | 'bodyLarge' | 'caption' | 'button' | 'scripture' | 'quote';
  color?: string;
  align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  italic?: boolean;
}

export const Typography: React.FC<TypographyProps> = ({
  children,
  variant = 'body',
  color,
  align = 'left',
  weight,
  italic = false,
  style,
  ...props
}) => {
  const { colors } = useTheme();

  const getFontWeight = (defaultWeight: TextStyle['fontWeight']): TextStyle['fontWeight'] => {
    if (weight === 'medium') return '500';
    if (weight === 'semibold') return '600';
    return weight ?? defaultWeight;
  };

  const getVariantStyle = (): TextStyle => {
    const baseStyle: Pick<TextStyle, 'fontStyle' | 'textAlign'> = {
      fontStyle: italic ? 'italic' : 'normal',
      textAlign: align,
    };

    switch (variant) {
      case 'h1':
        return {
          ...baseStyle,
          fontFamily: typography.primary,
          fontSize: typography.sizes.huge,
          fontWeight: getFontWeight('bold'),
          lineHeight: 56,
        };
      case 'h2':
        return {
          ...baseStyle,
          fontFamily: typography.primary,
          fontSize: typography.sizes.xxxl,
          fontWeight: getFontWeight('bold'),
          lineHeight: 40,
        };
      case 'h3':
        return {
          ...baseStyle,
          fontFamily: typography.primary,
          fontSize: typography.sizes.xxl,
          fontWeight: getFontWeight('600'),
          lineHeight: 32,
        };
      case 'h4':
        return {
          ...baseStyle,
          fontFamily: typography.primary,
          fontSize: typography.sizes.xl,
          fontWeight: getFontWeight('600'),
          lineHeight: 28,
        };
      case 'bodyLarge':
        return {
          ...baseStyle,
          fontFamily: typography.primary,
          fontSize: typography.sizes.lg,
          fontWeight: getFontWeight('normal'),
          lineHeight: 28,
        };
      case 'button':
        return {
          ...baseStyle,
          fontFamily: typography.secondary,
          fontSize: typography.sizes.md,
          fontWeight: getFontWeight('600'),
          lineHeight: 24,
        };
      case 'caption':
        return {
          ...baseStyle,
          fontFamily: typography.secondary,
          fontSize: typography.sizes.sm,
          fontWeight: getFontWeight('normal'),
          lineHeight: 20,
        };
      case 'scripture':
        return {
          ...baseStyle,
          fontFamily: typography.scripture,
          fontSize: typography.sizes.lg,
          fontWeight: getFontWeight('normal'),
          lineHeight: 32,
          fontStyle: 'italic',
        };
      case 'quote':
        return {
          ...baseStyle,
          fontFamily: typography.primary,
          fontSize: typography.sizes.lg,
          fontWeight: getFontWeight('normal'),
          lineHeight: 28,
          fontStyle: 'italic',
        };
      case 'body':
      default:
        return {
          ...baseStyle,
          fontFamily: typography.primary,
          fontSize: typography.sizes.md,
          fontWeight: weight || 'normal',
          lineHeight: 24,
        };
    }
  };

  return (
    <Text
      style={[
        getVariantStyle(),
        { color: color || colors.text },
        style,
      ]}
      {...props}
    >
      {children}
    </Text>
  );
};
