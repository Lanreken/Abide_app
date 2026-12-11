import React, { useState, useEffect } from 'react';
import { View, SafeAreaView, Alert, Platform } from 'react-native';
import { useTheme } from '../theme';
import { Typography, Button, Card, Input } from '../components';
import { resetPassword } from '../api/auth';
import { validatePassword, validatePasswordConfirmation } from '../utils/validators';
import { useRoute } from '@react-navigation/native';
import { createStyles } from './ResetPasswordScreen.styles';

export const ResetPasswordScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const route = useRoute();
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const searchParams = new URLSearchParams(window.location.search);
      const queryToken = searchParams.get('token');
      if (queryToken) {
        setToken(queryToken);
      }
    } else {
      const routeToken = (route.params as any)?.token;
      if (routeToken) {
        setToken(routeToken);
      }
    }
  }, [route.params]);

  const handleSubmit = async () => {
    setError(null);

    if (!token) {
      setError('Password reset token is missing.');
      return;
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    const confirmError = validatePasswordConfirmation(newPassword, confirmPassword);
    if (confirmError) {
      setError(confirmError);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await resetPassword(token, newPassword);
      Alert.alert('Password reset', response.message || 'Your password has been reset successfully.');
      navigation.navigate('Login');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Unable to reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <View style={styles.viewStyle2}>
        <Typography variant="h1" style={styles.marginBottom16} align="center">
          Reset Password
        </Typography>
        <Typography variant="body" style={styles.marginBottom24} color={colors.textSecondary} align="center">
          Create a new secure password for your Sanctuary account.
        </Typography>

        <Card variant="serenity" style={styles.marginBottom24} padding="xl">
          <Input
            label="New Password"
            placeholder="New secure password"
            secureTextEntry
            value={newPassword}
            onChangeText={setNewPassword}
            style={styles.marginBottom16}
          />
          <Input
            label="Confirm New Password"
            placeholder="Confirm new password"
            secureTextEntry
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            style={styles.marginBottom16}
          />

          {error ? (
            <Typography variant="caption" color={colors.error} style={styles.marginBottom16} align="center">
              {error}
            </Typography>
          ) : null}

          <Button title="Reset password" onPress={handleSubmit} isLoading={isSubmitting} fullWidth style={styles.marginBottom16} />
          <Button title="Back to login" variant="ghost" onPress={() => navigation.navigate('Login')} fullWidth />
        </Card>
      </View>
    </SafeAreaView>
  );
};
