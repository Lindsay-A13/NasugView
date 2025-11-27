import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BASE_URL } from "../utils/api";

type NotificationItem = {
  id: number;
  user_id: number;
  type: "order" | "event" | "reminder";
  title: string;
  message: string;
  reference_code?: string;
  is_read: 0 | 1;
  created_at: string;
};

export default function Notifications() {
  const navigation = useNavigation<any>();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const id = await AsyncStorage.getItem("user_id");
      if (id) setUserId(parseInt(id));
    };
    fetchUser();
  }, []);

  const fetchNotifications = async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const res = await fetch(`${BASE_URL}/get_notifications.php`);
      const json = await res.json();
      if (json.success && Array.isArray(json.notifications)) {
        setNotifications(json.notifications);
      } else {
        setNotifications([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (userId) fetchNotifications();
  }, [userId]);

  const markAsRead = async (id: number) => {
    try {
      const formData = new FormData();
      formData.append("id", id.toString());
      await fetch(`${BASE_URL}/mark_notification_read.php`, { method: "POST", body: formData });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handlePress = (item: NotificationItem) => {
    if (!item.is_read) markAsRead(item.id);

    if (item.reference_code) {
      navigation.navigate("OrderDetails", { reference_code: item.reference_code });
    } else {
      Alert.alert(item.title, item.message);
    }
  };

  const renderItem = ({ item }: { item: NotificationItem }) => (
    <TouchableOpacity
      style={[styles.card, item.is_read === 0 && styles.unreadCard]}
      onPress={() => handlePress(item)}
    >
      <View style={styles.cardHeader}>
        <Ionicons
          name={item.type === "order" ? "cart-outline" : "notifications-outline"}
          size={20}
          color="#333"
          style={{ marginRight: 6 }}
        />
        <Text style={styles.cardTitle}>{item.title}</Text>
        <Text style={styles.time}>{item.created_at}</Text>
      </View>
      <Text style={styles.message}>{item.message}</Text>
      {item.reference_code && <Text style={styles.link}>View Details</Text>}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#2e7d32" />
      ) : notifications.length > 0 ? (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={fetchNotifications} />
          }
          contentContainerStyle={{ paddingBottom: 40 }}
        />
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No notifications found.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  card: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#eee",
  },
  unreadCard: {
    backgroundColor: "#eaf8f0", // green for unread
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  cardTitle: { fontWeight: "bold", flex: 1 },
  time: { fontSize: 12, color: "#777" },
  message: { fontSize: 13, color: "#444", marginBottom: 6 },
  link: { color: "#0080ff", fontWeight: "500", fontSize: 13 },
  emptyContainer: { alignItems: "center", justifyContent: "center", marginTop: 40 },
  emptyText: { fontSize: 16, color: "#777" },
});
