import React, { useState } from 'react';
import { View, SafeAreaView, FlatList, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Card, Tag, Button } from '../../components';
import { getPrayers } from '../../api/prayers';
import { useFocusEffect } from '@react-navigation/native';
import { createStyles } from './PrayersListScreen.styles';

const MOCK_PRAYERS = [
  { id: '1', title: 'Guidance for New Job', status: 'pending', themes: ['Career', 'Guidance'], urgency: 'high' },
  { id: '2', title: 'Healing for Mom', status: 'answered', themes: ['Health', 'Family'], urgency: 'medium' },
];

export const PrayersListScreen = ({ navigation, route }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [prayers, setPrayers] = useState<any[]>(MOCK_PRAYERS);
  const [filter, setFilter] = useState<'pending' | 'answered'>(route?.params?.initialFilter || 'pending');
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    React.useCallback(() => {
      const fetchPrayers = async () => {
        try {
          const data = await getPrayers();
          setPrayers(Array.isArray(data) ? data : (data.items || MOCK_PRAYERS));
        } catch (error) {
          console.log('API not available, using mock data for prayers list');
          setPrayers(MOCK_PRAYERS);
        } finally {
          setIsLoading(false);
        }
      };

      fetchPrayers();
    }, [])
  );

  const filteredPrayers = prayers.filter(p => p.status === filter);

  const renderItem = ({ item }: { item: any }) => (
    <Card style={styles.marginBottom16} onTouchEnd={() => navigation.navigate('PrayerDetail', { id: item.id })}>
      <View style={styles.viewStyle1}>
        <Typography variant="h3">{item.title}</Typography>
        <View
          style={[
            styles.urgencyDot,
            { backgroundColor: item.urgency === 'high' ? colors.error : colors.warning },
          ]}
        />
      </View>
      <View style={styles.row}>
        {item.themes.map((theme: string) => (
          <Tag key={theme} label={theme} />
        ))}
      </View>
    </Card>
  );

  return (
    <SafeAreaView style={styles.safeAreaViewStyle2}>
      <View style={styles.viewStyle3}>
        <View style={styles.viewStyle4}>
          <Typography variant="h1">Prayers</Typography>
          <Button
            title="+ New"
            onPress={() => navigation.navigate('PrayerCreate')}
            style={styles.buttonStyle5}
          />
        </View>

        <View style={styles.viewStyle6}>
          <TouchableOpacity
            style={[styles.filterButton, filter === 'pending' && styles.activeFilterButton]}
            onPress={() => setFilter('pending')}
          >
            <Typography variant="button" color={filter === 'pending' ? colors.primary : colors.textSecondary}>Pending</Typography>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterButton, filter === 'answered' && styles.activeFilterButton]}
            onPress={() => setFilter('answered')}
          >
            <Typography variant="button" color={filter === 'answered' ? colors.primary : colors.textSecondary}>Answered</Typography>
          </TouchableOpacity>
        </View>

        <FlatList
          data={filteredPrayers}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.viewStyle7}>
              <Typography variant="body" color={colors.textSecondary}>
                No {filter} prayers.
              </Typography>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
};
