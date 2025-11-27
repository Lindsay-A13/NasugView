import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { AppEvent, fetchEvents } from '../utils/api';

export default function EventCalendar() {
  const navigation = useNavigation();
  const { date } = useLocalSearchParams();

  const today = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadEvents = async () => {
    try {
      setLoading(true);
      setError(null);
      // Optionally you can send a date range (e.g. current month)
      const res = await fetchEvents();
      if (!res.success) {
        setError(res.message || 'Failed to load events');
        setEvents([]);
      } else {
        setEvents(Array.isArray(res.data) ? res.data : []);
        console.log('🗓️ EventCalendar loaded events count:', Array.isArray(res.data) ? res.data.length : 'non-array');
      }
    } catch (e: any) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadEvents(); }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadEvents();
  };

  useEffect(() => {
    if (date && typeof date === 'string') {
      setSelectedDate(date);
    } else {
      setSelectedDate(today);
    }
  }, [date]);

  const handleDayPress = (day: any) => {
    setSelectedDate(day.dateString);
  };

  const markedDates: { [key: string]: any } = {
    [today]: {
      selected: true,
      selectedColor: '#2ecc71',
    },
  };

  if (selectedDate && selectedDate !== today) {
    markedDates[selectedDate] = {
      selected: true,
      selectedColor: 'white',
      customStyles: {
        container: {
          borderColor: '#2ecc71',
          borderWidth: 2,
          borderRadius: 16,
        },
        text: {
          color: '#2ecc71',
        },
      },
    };
  }

  // Map dynamic events to markedDates (only start date per event)
  events.forEach(ev => {
    const d = ev.date || (ev.start_at ? ev.start_at.substring(0,10) : undefined);
    if (!d) return;
    markedDates[d] = {
      selected: true,
      selectedColor: '#3498db',
    };
  });

  const eventsForSelected = useMemo(() => {
    if (!selectedDate) return [] as AppEvent[];
    return events.filter(ev => {
      const startDate = ev.date || (ev.start_at ? ev.start_at.substring(0,10) : null);
      return startDate === selectedDate;
    });
  }, [selectedDate, events]);

  return (
    <View style={styles.container}>
      {/* 🔝 Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.title}>Event Calendar</Text>
      </View>

      {/* 🔹 Legend */}
      <View style={styles.legendContainer}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#3498db' }]} />
          <Text style={styles.legendText}>Event</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#2ecc71' }]} />
          <Text style={styles.legendText}>Today</Text>
        </View>
      </View>

      {/* 📅 Calendar */}
      <Calendar
        current={selectedDate || today}
        onDayPress={handleDayPress}
        markedDates={markedDates}
        markingType="custom"
        theme={{
          arrowColor: '#004225',
          todayTextColor: '#004225',
          monthTextColor: '#004225',
          textSectionTitleColor: '#004225',
        }}
      />

      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#004225" />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      )}
      {error && !loading && (
        <TouchableOpacity style={styles.errorBox} onPress={loadEvents}>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.retryText}>Tap to retry</Text>
        </TouchableOpacity>
      )}

      {/* 📌 Event Info (Dynamic) */}
      {!loading && !error && selectedDate && eventsForSelected.length > 0 && (
        <ScrollView
          style={styles.eventsList}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {eventsForSelected.map(ev => (
            <View key={ev.event_id} style={styles.eventCard}>
              <Text style={styles.eventTitle}>{ev.title}</Text>
              {ev.venue ? <Text style={styles.eventMeta}>{ev.venue}</Text> : null}
              <Text style={styles.eventMeta}>
                {ev.start_at ? new Date(ev.start_at).toLocaleString() : ''}
                {ev.end_at ? ' - ' + new Date(ev.end_at).toLocaleString() : ''}
              </Text>
              {ev.status ? <Text style={styles.statusBadge}>{ev.status}</Text> : null}
            </View>
          ))}
        </ScrollView>
      )}
      {!loading && !error && selectedDate && eventsForSelected.length === 0 && (
        <View style={styles.eventCard}> 
          <Text style={styles.eventMeta}>No events for this date.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 10,
    paddingHorizontal: 15,
    backgroundColor: '#f9f9f9',
    borderBottomWidth: 1,
    borderColor: '#ddd',
  },
  backButton: {
    marginRight: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
  },
  legendColor: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 6,
  },
  legendText: {
    fontSize: 14,
    color: '#333',
  },
  eventCard: {
    marginTop: 20,
    marginHorizontal: 20,
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 4,
  },
  eventTitle: { fontSize: 16, fontWeight: '600', color: '#222' },
  eventMeta: { fontSize: 13, color: '#555', marginTop: 4 },
  statusBadge: { marginTop: 6, fontSize: 12, color: '#004225', fontWeight: '600' },
  loadingBox: { marginTop: 20, alignItems: 'center' },
  loadingText: { marginTop: 8, color: '#004225' },
  errorBox: { marginTop: 20, marginHorizontal: 20, backgroundColor: '#ffecec', padding: 14, borderRadius: 8 },
  errorText: { color: '#b00020', fontWeight: '600' },
  retryText: { marginTop: 4, color: '#b00020', fontSize: 12 },
  eventsList: { flex: 1, marginTop: 10 },
});

