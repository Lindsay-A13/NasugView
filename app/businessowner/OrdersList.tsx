import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { BASE_URL } from "../utils/api";

interface OrderGroup {
  reference_code: string;
  total_amount: string | number;
  item_count: number;
  date: string;
}

export default function OrdersList() {
  const [activeTab, setActiveTab] = useState<"pending" | "history">("pending");
  const [orders, setOrders] = useState<OrderGroup[]>([]);
  const [history, setHistory] = useState<OrderGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [businessUserId, setBusinessUserId] = useState<number | null>(null);

  const navigation = useNavigation<any>();

  // Load businessUserId from AsyncStorage
  useEffect(() => {
    const fetchUserId = async () => {
      try {
        const storedId = await AsyncStorage.getItem("businessUserId");
        if (storedId) {
          setBusinessUserId(Number(storedId));
        } else {
          console.warn("⚠️ No business user ID found. Please login first.");
        }
      } catch (err) {
        console.error("Error reading AsyncStorage:", err);
      }
    };
    fetchUserId();
  }, []);

  const fetchOrders = async () => {
    if (!businessUserId) return;
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/get_orders.php?business_user_id=${businessUserId}`);
      const json = await res.json();
      setOrders(json.success && Array.isArray(json.orders) ? json.orders : []);
    } catch (err) {
      console.error("Error fetching pending orders:", err);
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchHistory = async () => {
    if (!businessUserId) return;
    setLoadingHistory(true);
    try {
      const res = await fetch(`${BASE_URL}/get_order_history.php?business_user_id=${businessUserId}`);
      const json = await res.json();
      setHistory(json.success && Array.isArray(json.orders) ? json.orders : []);
    } catch (err) {
      console.error("Error fetching order history:", err);
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (businessUserId) {
      fetchOrders();
      fetchHistory();
    }
  }, [businessUserId]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
    fetchHistory();
  };

  const renderItem = ({ item }: { item: OrderGroup }) => {
    const totalAmount = parseFloat(item.total_amount as any) || 0;
    return (
      <TouchableOpacity style={styles.card} onPress={() => navigation.navigate("OrderDetails", { reference_code: item.reference_code })}>
        <View style={styles.cardHeader}>
          <Text style={styles.refCode}>{item.reference_code}</Text>
          <Text style={styles.date}>{item.date ? new Date(item.date).toLocaleDateString() : "-"}</Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.amount}>₱{totalAmount.toFixed(2)}</Text>
          <Text style={styles.items}>🛒 {item.item_count || 0} items</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>📦 Orders</Text>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={[styles.tab, activeTab === "pending" && styles.activeTab]} onPress={() => setActiveTab("pending")}>
          <Text style={activeTab === "pending" ? styles.activeText : styles.tabText}>Pending</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === "history" && styles.activeTab]} onPress={() => setActiveTab("history")}>
          <Text style={activeTab === "history" ? styles.activeText : styles.tabText}>History</Text>
        </TouchableOpacity>
      </View>

      {/* Pending Orders */}
      {activeTab === "pending" ? (
        loading ? <ActivityIndicator size="large" color="#2e7d32" /> :
        orders.length > 0 ? (
          <FlatList
            data={orders}
            keyExtractor={(item) => item.reference_code}
            renderItem={renderItem}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            contentContainerStyle={{ paddingBottom: 40 }}
          />
        ) : (
          <View style={styles.emptyContainer}><Text style={styles.emptyText}>No pending orders found.</Text></View>
        )
      ) : (
        loadingHistory ? <ActivityIndicator size="large" color="#2e7d32" /> :
        history.length > 0 ? (
          <FlatList
            data={history}
            keyExtractor={(item) => item.reference_code + "_h"}
            renderItem={renderItem}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            contentContainerStyle={{ paddingBottom: 40 }}
          />
        ) : (
          <View style={styles.emptyContainer}><Text style={styles.emptyText}>No order history yet.</Text></View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9", padding: 16 },
  title: { fontSize: 22, fontWeight: "700", color: "#333", marginBottom: 12, textAlign: "center" },
  tabBar: { flexDirection: "row", marginBottom: 12, backgroundColor: "#fff", borderRadius: 10, overflow: "hidden" },
  tab: { flex: 1, paddingVertical: 12, alignItems: "center" },
  tabText: { color: "#555", fontSize: 15, fontWeight: "600" },
  activeTab: { backgroundColor: "#e8f5e9", borderBottomWidth: 3, borderBottomColor: "#2e7d32" },
  activeText: { color: "#2e7d32", fontWeight: "700", fontSize: 15 },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 16, marginBottom: 10, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  refCode: { fontWeight: "bold", color: "#2e7d32", fontSize: 16 },
  date: { color: "#777", fontSize: 13 },
  cardBody: { flexDirection: "row", justifyContent: "space-between" },
  amount: { fontSize: 18, fontWeight: "bold", color: "#333" },
  items: { color: "#555", fontSize: 14 },
  emptyContainer: { alignItems: "center", justifyContent: "center", marginTop: 40 },
  emptyText: { fontSize: 16, color: "#777" },
});
