import React, { useState } from 'react';
import { View, SafeAreaView, FlatList } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Card, Tag, Button } from '../../components';
import { getReflections } from '../../api/reflections';
import { useFocusEffect } from '@react-navigation/native';
import { createStyles } from './ReflectionsListScreen.styles';

const MOCK_REFLECTIONS = [
  { id: '1', title: 'Morning Clarity', date: 'Today, 8:00 AM', preview: 'Woke up feeling surprisingly refreshed. Need to hold onto this momentum.', emotions: ['Peace', 'Clarity'] },
  { id: '2', title: 'Work Stress', date: 'Yesterday', preview: 'Overwhelmed by the upcoming deadline. Praying for guidance and focus.', emotions: ['Anxious', 'Overwhelmed'] },
];

export const ReflectionsListScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [reflections, setReflections] = useState<any[]>(MOCK_REFLECTIONS);
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    React.useCallback(() => {
      const fetchReflections = async () => {
        try {
          const data = await getReflections();
          // Assuming data is an array or data.items
          setReflections(Array.isArray(data) ? data : (data.items || MOCK_REFLECTIONS));
        } catch (error) {
          console.log('API not available, using mock data for reflections list');
          setReflections(MOCK_REFLECTIONS);
        } finally {
          setIsLoading(false);
        }
      };

      fetchReflections();
    }, [])
  );

  const renderItem = ({ item }: { item: any }) => (
    <Card style={styles.marginBottom16} onTouchEnd={() => navigation.navigate('ReflectionDetail', { id: item.id })}>
      <View style={styles.viewStyle1}>
        <Typography variant="h3">{item.title}</Typography>
        <Typography variant="caption" color={colors.textSecondary}>{item.date}</Typography>
      </View>
      <View style={styles.viewStyle2}>
        {item.emotions.map((emotion: string) => (
          <Tag key={emotion} label={emotion} />
        ))}
      </View>
      <Typography variant="body" numberOfLines={2} color={colors.textSecondary}>
        {item.preview}
      </Typography>
    </Card>
  );

  return (
    <SafeAreaView style={styles.safeAreaViewStyle3}>
      <View style={styles.viewStyle4}>
        <View style={styles.viewStyle5}>
          <Typography variant="h1">Reflections</Typography>
          <Button
            title="+ New"
            onPress={() => navigation.navigate('ReflectionCreate')}
            style={styles.buttonStyle6}
          />
        </View>

        <FlatList
          data={reflections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.viewStyle7}>
              <Typography variant="body" color={colors.textSecondary}>No reflections yet. Start by writing one!</Typography>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
};
