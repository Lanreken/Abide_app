import React, { useEffect, useState } from 'react';
import { View, SafeAreaView, ScrollView, Animated } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import { Typography, Card, Tag, Button } from '../components';
import { BibleVerseModal } from '../components/BibleVerseModal';
import { useAuthStore } from '../store/auth';
import { getDailyAffirmation } from '../api/affirmations';
import { getUserStats } from '../api/users';
import { createStyles } from './HomeScreen.styles';

export const HomeScreen = () => {
  const navigation = useNavigation<any>();
  const { colors, spacing } = useTheme();
  const styles = createStyles(colors);
  const { user } = useAuthStore();
  const [affirmationData, setAffirmationData] = useState<any>(null);
  const [affirmationType, setAffirmationType] = useState<'spiritual' | 'general'>('spiritual');
  const [verseModalVisible, setVerseModalVisible] = useState(false);
  const [stats, setStats] = useState({ reflections: 0, answered_prayers: 0 });
  const fadeAnim = new Animated.Value(0);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getDailyAffirmation();
        setAffirmationData(data);
        setAffirmationType(data?.spiritual ? 'spiritual' : data?.general ? 'general' : 'spiritual');

        const statsData = await getUserStats();
        setStats({
          reflections: statsData.reflections_count || 0,
          answered_prayers: statsData.answered_prayers || 0
        });
      } catch (error) {
        console.log('API not available, using mock data');
        // Fallback to mock data
        setAffirmationData({
          spiritual: { affirmation: "I am fearfully and wonderfully made.", verse_reference: "Psalm 139:14" }
        });
        setAffirmationType('spiritual');
        setStats({
          reflections: 12,
          answered_prayers: 5
        });
      }
    };

    fetchData();
  }, []);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <Animated.ScrollView
        contentContainerStyle={styles.padding}
        style={{ opacity: fadeAnim }}
      >
        <View style={styles.viewStyle2}>
          <View>
            <Typography variant="h2" style={styles.marginBottom4}>
              {getGreeting()}, {user?.name || 'Friend'}
            </Typography>
            <Typography variant="body" color={colors.textSecondary}>
              Welcome to your sanctuary of peace
            </Typography>
          </View>
        </View>

        <Card variant="serenity" style={styles.marginBottom24} padding="xl">
          <Typography variant="caption" style={styles.typographyStyle3}>
            Daily Affirmation
          </Typography>
          {(affirmationData?.spiritual && affirmationData?.general) && (
            <View style={styles.viewStyle4}>
              <Button
                title="Spiritual"
                variant={affirmationType === 'spiritual' ? 'spiritual' : 'outline'}
                size="sm"
                onPress={() => setAffirmationType('spiritual')}
              />
              <Button
                title="General"
                variant={affirmationType === 'general' ? 'spiritual' : 'outline'}
                size="sm"
                onPress={() => setAffirmationType('general')}
              />
            </View>
          )}
          <Typography variant="scripture" style={styles.typographyStyle5}>
            "{(affirmationData?.[affirmationType]?.affirmation || affirmationData?.spiritual?.affirmation || affirmationData?.general?.affirmation || 'I am fearfully and wonderfully made.')}"
          </Typography>
          <Typography variant="caption" align="right" color={colors.textSecondary} style={styles.marginBottom16}>
            {(affirmationData?.[affirmationType]?.verse_reference || affirmationData?.spiritual?.verse_reference || affirmationData?.general?.verse_reference || 'Psalm 139:14')}
          </Typography>
          <View style={styles.marginTop8}>
            <Button
              title="Read full chapter"
              variant="ghost"
              size="sm"
              onPress={() => setVerseModalVisible(true)}
              disabled={!affirmationData?.[affirmationType]?.verse_reference && !affirmationData?.spiritual?.verse_reference && !affirmationData?.general?.verse_reference}
            />
          </View>
        </Card>

        <BibleVerseModal
          visible={verseModalVisible}
          reference={affirmationData?.[affirmationType]?.verse_reference || affirmationData?.spiritual?.verse_reference || affirmationData?.general?.verse_reference || 'Psalm 139:14'}
          onClose={() => setVerseModalVisible(false)}
        />

        <View style={styles.viewStyle6}>
          <Card variant="peace" style={styles.cardStyle7} padding="lg">
            <Typography variant="h2" color={colors.accent} style={styles.marginBottom4}>
              {stats.reflections}
            </Typography>
            <Typography variant="caption" color={colors.textSecondary} align="center">
              Reflections
            </Typography>
          </Card>
          <Card variant="hope" style={styles.cardStyle7} padding="lg">
            <Typography variant="h2" color={colors.success} style={styles.marginBottom4}>
              {stats.answered_prayers}
            </Typography>
            <Typography variant="caption" color={colors.textSecondary} align="center">
              Answered Prayers
            </Typography>
          </Card>
        </View>

        <View style={styles.viewStyle8}>
          <Typography variant="h3">Your Journey</Typography>
          <Button variant="ghost" title="View All" size="sm" style={styles.paddingVertical0} />
        </View>

        <Card variant="wisdom" style={styles.marginBottom16} padding="lg">
          <Typography variant="h4" style={styles.marginBottom12}>Your Spiritual Path</Typography>
          <View style={styles.gap12}>
            <Button
              title="Open Reflections"
              onPress={() => navigation.navigate('Reflections')}
              fullWidth
            />
            <Button
              title="Open Prayers"
              onPress={() => navigation.navigate('Prayers')}
              variant="outline"
              fullWidth
            />
            <Button
              title="Answered Prayers"
              onPress={() => navigation.navigate('Prayers', { screen: 'PrayersList', params: { initialFilter: 'answered' } })}
              variant="success"
              fullWidth
            />
          </View>
        </Card>

        <Card variant="grace" style={styles.marginBottom16} padding="lg">
          <View style={styles.viewStyle9}>
            <Tag label="Gratitude" variant="spiritual" size="sm" />
            <Tag label="Peace" variant="spiritual" size="sm" />
            <Tag label="Hope" variant="spiritual" size="sm" />
          </View>
          <Typography variant="body" style={styles.marginBottom12}>
            Felt a deep sense of peace today during my morning walk. I realized how much I have to be thankful for...
          </Typography>
          <Typography variant="caption" color={colors.textSecondary}>
            Today, 9:00 AM
          </Typography>
        </Card>

      </Animated.ScrollView>
    </SafeAreaView>
  );
};
