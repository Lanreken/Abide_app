import React, { useState, useEffect, useRef } from 'react';
import { View, SafeAreaView, Linking, Alert, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import { Typography, Button, Card, Input } from '../components';
import { useAuthStore } from '../store/auth';
import { loginWithEmail, registerWithEmail, getGoogleLoginUrl, getAppleLoginUrl, exchangeGoogleAuth, exchangeAppleAuth } from '../api/auth';
import { validateEmail, validatePassword, validatePasswordConfirmation } from '../utils/validators';
import { createStyles } from './LoginScreen.styles';

const isWeb = Platform.OS === 'web';
const OAUTH_REDIRECT_URI = isWeb
  ? window.location.origin
  : 'sanctuary://oauth';

type OAuthProvider = 'google' | 'apple';

export const LoginScreen = () => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { login } = useAuthStore();
  const navigation = useNavigation<any>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(null);
  const pendingProviderRef = useRef<OAuthProvider | null>(null);

  useEffect(() => {
    pendingProviderRef.current = pendingProvider;
  }, [pendingProvider]);

  useEffect(() => {
    const processOAuthUrl = async (url: string) => {
      const parsedUrl = new URL(url, isWeb ? window.location.href : undefined);
      const code = parsedUrl.searchParams.get('code');
      const errorParam = parsedUrl.searchParams.get('error');
      const provider = pendingProviderRef.current;
      setPendingProvider(null);

      if (errorParam) {
        setError(errorParam);
        return;
      }

      if (!code || !provider) {
        return;
      }

      try {
        setIsSubmitting(true);
        const oauthResponse = provider === 'google'
          ? await exchangeGoogleAuth(code)
          : await exchangeAppleAuth(code, OAUTH_REDIRECT_URI);

        await login(
          {
            access_token: oauthResponse.access_token,
            refresh_token: oauthResponse.refresh_token,
          },
          {
            id: oauthResponse.user.id,
            email: oauthResponse.user.email,
            name: oauthResponse.user.name,
            profile_picture_url: oauthResponse.user.profile_picture_url,
            created_at: oauthResponse.user.created_at || new Date().toISOString(),
            last_login_at: oauthResponse.user.last_login_at || new Date().toISOString(),
          }
        );
      } catch (e: any) {
        setError(e.response?.data?.detail || e.message || 'OAuth login failed');
        Alert.alert('OAuth login failed', e.message || 'Unable to complete sign-in.');
      } finally {
        setIsSubmitting(false);
      }
    };

    if (isWeb) {
      const url = window.location.href;
      if (url.includes('code=') || url.includes('error=')) {
        processOAuthUrl(url);
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      return;
    }

    const handleUrl = async ({ url }: { url: string }) => {
      if (!url.startsWith('sanctuary://oauth')) {
        return;
      }
      await processOAuthUrl(url);
    };

    const subscription = Linking.addEventListener('url', handleUrl);

    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) {
        handleUrl({ url: initialUrl });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const handleSubmit = async () => {
    setError(null);
    setIsSubmitting(true);

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      setIsSubmitting(false);
      return;
    }

    if (isRegisterMode) {
      const passwordError = validatePassword(password);
      if (passwordError) {
        setError(passwordError);
        setIsSubmitting(false);
        return;
      }

      const confirmError = validatePasswordConfirmation(password, confirmPassword);
      if (confirmError) {
        setError(confirmError);
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const response = isRegisterMode
        ? await registerWithEmail(email.trim(), password, name.trim() || undefined)
        : await loginWithEmail(email.trim(), password);

      await login(
        {
          access_token: response.access_token,
          refresh_token: response.refresh_token,
        },
        {
          id: response.user.id,
          email: response.user.email,
          name: response.user.name,
          profile_picture_url: response.user.profile_picture_url,
          created_at: response.user.created_at || new Date().toISOString(),
          last_login_at: response.user.last_login_at || new Date().toISOString(),
        }
      );
    } catch (e: any) {
      setError(e.response?.data?.detail || e.message || 'Unable to login');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    navigation.navigate('ForgotPassword');
  };

  const handleOAuthLogin = async (provider: OAuthProvider) => {
    setError(null);
    setPendingProvider(provider);
    pendingProviderRef.current = provider;

    try {
      const authUrl = provider === 'google'
        ? await getGoogleLoginUrl(OAUTH_REDIRECT_URI)
        : await getAppleLoginUrl(OAUTH_REDIRECT_URI);

      if (isWeb) {
        window.location.assign(authUrl);
        return;
      }

      const canOpen = await Linking.canOpenURL(authUrl);
      if (!canOpen) {
        throw new Error('Unable to open the OAuth URL on this device.');
      }

      await Linking.openURL(authUrl);
    } catch (e: any) {
      setError(e.response?.data?.detail || e.message || 'Unable to open OAuth login');
      Alert.alert('OAuth login failed', e.message || 'Unable to open the login page.');
    }
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <View style={styles.viewStyle2}>
        <View style={styles.viewStyle3}>
          <Typography variant="h1" style={styles.marginBottom8} align="center">
            Sanctuary
          </Typography>
          <Typography variant="bodyLarge" align="center" color={colors.textSecondary}>
            Your faith-based emotional wellness companion
          </Typography>
        </View>

        <Card variant="serenity" style={styles.marginBottom24} padding="xl">
          <Typography variant="h3" style={styles.marginBottom24} align="center">
            {isRegisterMode ? 'Create your sanctuary' : 'Welcome back'}
          </Typography>

          {isRegisterMode && (
            <Input
              label="Name"
              placeholder="Your full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              style={styles.marginBottom16}
            />
          )}

          <Input
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            style={styles.marginBottom16}
          />

          <Input
            label="Password"
            placeholder="Enter your password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.marginBottom16}
          />

          {isRegisterMode && (
            <Input
              label="Confirm Password"
              placeholder="Confirm your password"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              style={styles.marginBottom16}
            />
          )}

          {error ? (
            <Typography variant="caption" color={colors.error} style={styles.marginBottom16} align="center">
              {error}
            </Typography>
          ) : null}

          <Button
            title={isRegisterMode ? 'Create sanctuary' : 'Enter sanctuary'}
            onPress={handleSubmit}
            isLoading={isSubmitting}
            fullWidth
            style={styles.marginBottom16}
          />

          {!isRegisterMode && (
            <Button
              title="Forgot password?"
              variant="ghost"
              onPress={handleForgotPassword}
              fullWidth
              style={styles.marginBottom16}
            />
          )}

          <Button
            title={isRegisterMode ? 'Already have a sanctuary? Sign in' : 'New here? Create sanctuary'}
            variant="ghost"
            onPress={() => setIsRegisterMode(!isRegisterMode)}
            fullWidth
          />
        </Card>

        <Card style={styles.padding24}>
          <Typography variant="caption" color={colors.textSecondary} style={styles.marginBottom16} align="center">
            Continue with
          </Typography>
          <View style={styles.gap12}>
            <Button
              title="Continue with Google"
              variant="outline"
              onPress={() => handleOAuthLogin('google')}
              fullWidth
            />
            {Platform.OS === 'ios' && (
              <Button
                title="Continue with Apple"
                variant="outline"
                onPress={() => handleOAuthLogin('apple')}
                fullWidth
              />
            )}
          </View>
        </Card>
      </View>
    </SafeAreaView>
  );
};
