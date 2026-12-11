import React, { useState } from 'react';
import { View, SafeAreaView, Alert } from 'react-native';
import { useTheme } from '../theme';
import { Typography, Button, Card, Input } from '../components';
import { changePassword } from '../api/users';
import { validatePassword, validatePasswordConfirmation } from '../utils/validators';
import { createStyles } from './ChangePasswordScreen.styles';

export const ChangePasswordScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);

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

    if (!currentPassword) {
      setError('Current password is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await changePassword(currentPassword, newPassword);
      Alert.alert('Password changed', response.message || 'Your password was updated successfully.');
      navigation.goBack();
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Unable to change password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <View style={styles.viewStyle2}>
        <Typography variant="h1" style={styles.marginBottom16} align="center">
          Change Password
        </Typography>
        <Typography variant="body" style={styles.marginBottom24} color={colors.textSecondary} align="center">
          Update your password with a stronger, more secure phrase.
        </Typography>

        <Card variant="serenity" style={styles.marginBottom24} padding="xl">
          <Input
            label="Current Password"
            placeholder="Enter current password"
            secureTextEntry
            value={currentPassword}
            onChangeText={setCurrentPassword}
            style={styles.marginBottom16}
          />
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

          <Button title="Update password" onPress={handleSubmit} isLoading={isSubmitting} fullWidth style={styles.marginBottom16} />
          <Button title="Cancel" variant="ghost" onPress={() => navigation.goBack()} fullWidth />
        </Card>
      </View>
    </SafeAreaView>
  );
};
