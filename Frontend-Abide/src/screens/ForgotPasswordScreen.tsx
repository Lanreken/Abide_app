import React, { useState } from 'react';
import { View, SafeAreaView, Alert, Platform } from 'react-native';
import { useTheme } from '../theme';
import { Typography, Button, Card, Input } from '../components';
import { forgotPassword } from '../api/auth';
import { validateEmail } from '../utils/validators';
import { createStyles } from './ForgotPasswordScreen.styles';

export const ForgotPasswordScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await forgotPassword(email.trim());
      Alert.alert('Request sent', response.message || 'If that email is registered, a reset link has been sent.');
      navigation.goBack();
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Unable to send password reset link.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <View style={styles.viewStyle2}>
        <Typography variant="h1" style={styles.marginBottom16} align="center">
          Forgot Password
        </Typography>
        <Typography variant="body" style={styles.marginBottom24} color={colors.textSecondary} align="center">
          Enter your email and we will send you a secure link to reset your password.
        </Typography>

        <Card variant="serenity" style={styles.marginBottom24} padding="xl">
          <Input
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            style={styles.marginBottom16}
          />

          {error ? (
            <Typography variant="caption" color={colors.error} style={styles.marginBottom16} align="center">
              {error}
            </Typography>
          ) : null}

          <Button title="Send reset link" onPress={handleSubmit} isLoading={isSubmitting} fullWidth style={styles.marginBottom16} />
          <Button title="Back to sign in" variant="ghost" onPress={() => navigation.goBack()} fullWidth />
        </Card>
      </View>
    </SafeAreaView>
  );
};
