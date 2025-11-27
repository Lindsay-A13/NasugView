import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { RootStackParamList } from '../navigation/StackNavigator';
import { BASE_URL } from '../utils/api';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Tabs'>;

interface NotificationItem {
  id: number;
  user_id: number;
  business_id: number;
  businessname: string;
  order_reference: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export default function Notifications() {
  const navigation = useNavigation<NavigationProp>();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<number | null>(null);

  useEffect(() => {
    const fetchUserId = async () => {
      try {
        const stored = await AsyncStorage.getItem('userId');
        if (stored) setUserId(Number(stored));
      } catch (err) {
        console.error("Failed to load userId:", err);
      }
    };
    fetchUserId();
  }, []);

  useEffect(() => {
    if (userId) fetchNotifications();
  }, [userId]);

  const fetchNotifications = async () => {
    if (!userId) return;
    setLoading(true);

    try {
      const response = await fetch(`${BASE_URL}get_notifications.php?user_id=${userId}`);
      const raw = await response.text();

      if (!raw || raw.trim() === "" || raw.trim().startsWith("<")) {
        Alert.alert("Error", "Server returned invalid response.");
        return;
      }

      const json = JSON.parse(raw);
      if (json.success === true) {
        setNotifications(json.notifications || []);
      } else {
        Alert.alert("Warning", json.message || "Failed to fetch notifications.");
      }

    } catch (err) {
      Alert.alert("Error", "Something went wrong while fetching notifications.");
    } finally {
      setLoading(false);
    }
  };

  const handlePress = async (notif: NotificationItem) => {
    if (notif.is_read === 0) {
      try {
        const res = await fetch(`${BASE_URL}mark_notification_read.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notification_id: notif.id }),
        });
        const json = await res.json();
        if (json.success) {
          setNotifications(prev =>
            prev.map(n => (n.id === notif.id ? { ...n, is_read: 1 } : n))
          );
        }
      } catch (err) {
        console.error("Error marking notification read:", err);
      }
    }

    if (notif.order_reference) {
      navigation.navigate('OrderDetails', { reference_code: notif.order_reference });
    }
  };

  const getDateLabel = (createdAt: string) => {
    const notifDate = new Date(createdAt);
    const now = new Date();
    const diffTime = now.getTime() - notifDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0 && now.getDate() === notifDate.getDate()) return "Today";
    if (diffDays <= 1) return "Yesterday";
    return notifDate.toLocaleDateString();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ flexGrow: 1 }}>
      {loading ? (
        <ActivityIndicator size="large" color="#2e7d32" />
      ) : notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No notifications yet.</Text>
        </View>
      ) : (
        notifications.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.card, item.is_read === 0 && styles.unread]}
            onPress={() => handlePress(item)}
          >
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.message}>{item.message}</Text>
            <Text style={styles.subText}>From: {item.businessname}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
              <Text style={styles.time}>{new Date(item.created_at).toLocaleTimeString()}</Text>
              <Text style={styles.dateLabel}>{getDateLabel(item.created_at)}</Text>
            </View>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15, backgroundColor: '#fff' },
  card: { backgroundColor: '#f9f9f9', padding: 12, borderRadius: 8, marginBottom: 12 },
  unread: { backgroundColor: '#eaf8f0', borderColor: '#4CAF50', borderWidth: 1 },
  title: { fontWeight: 'bold', fontSize: 15 },
  message: { marginTop: 6, color: '#444' },
  subText: { fontSize: 13, color: '#555', marginTop: 4 },
  time: { fontSize: 12, color: '#777' },
  dateLabel: { fontSize: 12, color: '#2e7d32', fontWeight: 'bold' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 50 },
  emptyText: { fontSize: 16, color: '#777' },
});
