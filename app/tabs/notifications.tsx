import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import type { RootStackParamList } from '../navigation/StackNavigator';
import { BASE_URL } from '../utils/api';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Tabs'>;

interface NotificationItem {
  id: number;
  user_id?: number;
  business_id?: number;
  review_id?: number;
  businessname: string;
  order_reference?: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string | Date;
}

interface GroupedNotifications {
  label: string;
  items: NotificationItem[];
}

export default function Notifications() {
  const navigation = useNavigation<NavigationProp>();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const storedUserId = await AsyncStorage.getItem('userId');
        const storedRole = await AsyncStorage.getItem('role');
        if (storedUserId) setUserId(Number(storedUserId));
        if (storedRole) setRole(storedRole);
      } catch (err) {
        console.error("Failed to load user data:", err);
      }
    };
    fetchUserData();
  }, []);

  useEffect(() => {
    if (userId && role) fetchNotifications();
  }, [userId, role]);

  const fetchNotifications = async () => {
    if (!userId || !role) return;
    setLoading(true);

    try {
      let fetchedNotifications: NotificationItem[] = [];

      if (role === 'business_owner') {
        const businessId = await AsyncStorage.getItem('businessUserId');
        if (!businessId) return;

        const resp = await fetch(`${BASE_URL}get_business_notifications.php?business_user_id=${businessId}`);
        const raw = await resp.text();
        if (!raw || raw.trim() === "" || raw.trim().startsWith("<")) {
          Alert.alert("Error", "Server returned invalid response.");
          return;
        }
        const json = JSON.parse(raw);
        if (json.success === true) {
          fetchedNotifications = (json.notifications || []).map((n: NotificationItem) => ({
            ...n,
            created_at: new Date(n.created_at)
          }));
        }

        // Fetch expiring products
        const expResp = await fetch(`${BASE_URL}get_expiring_products.php?business_user_id=${businessId}`);
        const expRaw = await expResp.text();
        const expJson = JSON.parse(expRaw);
        if (expJson.success === true) {
          const expiringNotifications: NotificationItem[] = expJson.products.map((p: any, index: number) => ({
            id: 100000 + index,
            business_id: Number(businessId),
            businessname: "",
            title: "Product Expiring Soon",
            message: `${p.productname} will expire on ${new Date(p.expiration_date).toLocaleDateString()}`,
            is_read: 0,
            created_at: new Date(), // Use current date for "Today"/"Yesterday" label
            review_id: p.product_id,
          }));
          fetchedNotifications = [...fetchedNotifications, ...expiringNotifications];
        }
      } else {
        const resp = await fetch(`${BASE_URL}get_notifications.php?user_id=${userId}`);
        const raw = await resp.text();
        const json = JSON.parse(raw);
        if (json.success === true) {
          fetchedNotifications = (json.notifications || []).map((n: NotificationItem) => ({
            ...n,
            created_at: new Date(n.created_at)
          }));
        }
      }

      // Sort newest → oldest
      fetchedNotifications.sort((a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setNotifications(fetchedNotifications);

    } catch (err) {
      Alert.alert("Error", "Something went wrong while fetching notifications.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchNotifications();
  }, [userId, role]);

  const handlePress = async (notif: NotificationItem) => {
    // Mark as read automatically
    if (notif.is_read === 0) {
      try {
        await fetch(`${BASE_URL}mark_business_notification_read.php`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notification_id: notif.id }),
        });

        setNotifications(prev =>
          prev.map(n => (n.id === notif.id ? { ...n, is_read: 1 } : n))
        );
      } catch (err) {
        console.error("Error marking notification read:", err);
      }
    }

    // BUSINESS OWNER NAVIGATIONS
    if (role === 'business_owner') {
      if (notif.title.toLowerCase().includes("expiring") && notif.review_id) {
        const username = await AsyncStorage.getItem('username') || '';
        navigation.navigate('InventoryScreen', {
          username,
          product_id: Number(notif.review_id),
        });
        return;
      }

      if (notif.review_id) {
        // Pass only review ID, fetch details in Review screen
        navigation.navigate('Review', {
          id: Number(notif.review_id),
        });
        return;
      }

      if (notif.business_id) {
        navigation.navigate('BusinessDetails', {
          id: notif.business_id,
          name: notif.businessname,
          image: '',
          address: '',
          username: '',
        });
        return;
      }
    }

    // CUSTOMER SIDE
    if (notif.review_id) {
      navigation.navigate('OrderDetails', { reference_code: String(notif.review_id) });
      return;
    }
  };

  const getManilaDate = (date: string | Date) => {
    const d = typeof date === 'string' ? new Date(date + ' UTC') : new Date(date);
    return new Date(d.getTime() + 8 * 60 * 60 * 1000);
  };

  const formatTime12h = (date: Date) => {
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    return `${hours}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const getDateLabel = (createdAt: Date | string) => {
    const notifDate = getManilaDate(createdAt);
    const now = getManilaDate(new Date());

    const isSameDay =
      notifDate.getFullYear() === now.getFullYear() &&
      notifDate.getMonth() === now.getMonth() &&
      notifDate.getDate() === now.getDate();

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);

    const isYesterday =
      notifDate.getFullYear() === yesterday.getFullYear() &&
      notifDate.getMonth() === yesterday.getMonth() &&
      notifDate.getDate() === yesterday.getDate();

    if (isSameDay) return "Today";
    if (isYesterday) return "Yesterday";
    return notifDate.toLocaleDateString();
  };

  const groupedNotifications: GroupedNotifications[] = [];
  const groups: { [key: string]: NotificationItem[] } = {};

  notifications.forEach(notif => {
    const label = getDateLabel(notif.created_at);
    if (!groups[label]) groups[label] = [];
    groups[label].push(notif);
  });

  Object.keys(groups).forEach(label => {
    groups[label].sort((a, b) =>
      getManilaDate(b.created_at).getTime() - getManilaDate(a.created_at).getTime()
    );
    groupedNotifications.push({ label, items: groups[label] });
  });

  const orderLabels = ["Today", "Yesterday"];

  groupedNotifications.sort((a, b) => {
    const aIndex = orderLabels.indexOf(a.label);
    const bIndex = orderLabels.indexOf(b.label);
    if (aIndex === -1 && bIndex === -1)
      return getManilaDate(b.items[0].created_at).getTime() - getManilaDate(a.items[0].created_at).getTime();
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {loading ? (
        <ActivityIndicator size="large" color="#2e7d32" />
      ) : notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No notifications yet.</Text>
        </View>
      ) : (
        groupedNotifications.map(group => (
          <View key={group.label}>
            <Text style={styles.groupLabel}>{group.label.toUpperCase()}</Text>
            {group.items.map(item => {
              const notifDate = getManilaDate(item.created_at);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.card, item.is_read === 0 ? styles.unread : null]}
                  onPress={() => handlePress(item)}
                >
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.message}>{item.message}</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text style={styles.time}>{formatTime12h(notifDate)}</Text>
                    <Text style={styles.dateLabel}>{notifDate.toLocaleDateString()}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15, backgroundColor: '#fff' },
  groupLabel: { fontSize: 16, fontWeight: 'bold', marginTop: 10, marginBottom: 6, color: '#2e7d32' },
  card: { backgroundColor: '#f9f9f9', padding: 12, borderRadius: 8, marginBottom: 12 },
  unread: { backgroundColor: '#eaf8f0', borderColor: '#4CAF50', borderWidth: 1 },
  title: { fontWeight: 'bold', fontSize: 15 },
  message: { marginTop: 6, color: '#444' },
  time: { fontSize: 12, color: '#777' },
  dateLabel: { fontSize: 12, color: '#2e7d32', fontWeight: 'bold' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 50 },
  emptyText: { fontSize: 16, color: '#777' },
});