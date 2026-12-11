import React, { useState } from 'react';
import { View, SafeAreaView, FlatList, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme';
import { Typography, Card, Button } from '../../components';
import { getSermons } from '../../api/sermons';
import { useFocusEffect } from '@react-navigation/native';
import { createStyles } from './SermonsListScreen.styles';

export const SermonsListScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [sermons, setSermons] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    React.useCallback(() => {
      const fetchSermons = async () => {
        try {
          const data = await getSermons();
          setSermons(Array.isArray(data) ? data : (data.items || []));
        } catch (error) {
          console.log('API not available, using mock data for sermons list');
          setSermons([{ id: '1', title: 'Faith Over Fear', preacher: 'Pastor John', date: '2023-11-05' }]);
        } finally {
          setIsLoading(false);
        }
      };

      fetchSermons();
    }, [])
  );

  const renderItem = ({ item }: { item: any }) => (
    <Card style={styles.marginBottom16} onTouchEnd={() => navigation.navigate('SermonDetail', { id: item.id })}>
      <View style={styles.marginBottom8}>
        <Typography variant="h3">{item.title}</Typography>
        <Typography variant="caption" color={colors.textSecondary}>By {item.preacher}</Typography>
      </View>
      <Typography variant="caption" color={colors.textSecondary}>{new Date(item.date).toLocaleDateString()}</Typography>
    </Card>
  );

  return (
    <SafeAreaView style={styles.safeAreaViewStyle1}>
      <View style={styles.viewStyle2}>
        <View style={styles.viewStyle3}>
          <Typography variant="h1">Sermons</Typography>
          <Button
            title="+ New"
            onPress={() => navigation.navigate('SermonCreate')}
            style={styles.buttonStyle4}
          />
        </View>

        <FlatList
          data={sermons}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.viewStyle5}>
              <Typography variant="body" color={colors.textSecondary}>
                No sermons recorded yet.
              </Typography>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
};
