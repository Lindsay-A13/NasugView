import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BASE_URL } from "../utils/api";

export default function OrderDetails() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { reference_code } = route.params;
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    fetchOrderDetails();
  }, []);

  const fetchOrderDetails = async () => {
    try {
      const res = await fetch(`${BASE_URL}/load_orders2.php?reference_code=${reference_code}`);
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        console.error("JSON parse error:", text);
        Alert.alert("Error", "Failed to load order details.");
        setLoading(false);
        return;
      }
      if (json.success) setOrders(json.orders);
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Something went wrong while fetching order details.");
    } finally {
      setLoading(false);
    }
  };

  const confirmOrder = async () => {
    try {
      setConfirming(true);

      const formData = new FormData();
      formData.append("reference_code", reference_code);

      // Send request to PHP
      const res = await fetch(`${BASE_URL}/confirm_order.php`, { method: "POST", body: formData });
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        console.error("JSON parse error:", text);
        Alert.alert("Error", "Invalid server response.");
        setConfirming(false);
        return;
      }

      if (json.success) {
        Alert.alert("Success", json.message || "Order confirmed.");
        fetchOrderDetails(); // refresh orders
      } else {
        Alert.alert("Error", json.message || "Failed to confirm order.");
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Something went wrong.");
    } finally {
      setConfirming(false);
    }
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.itemCard}>
      <Image
        source={{ uri: item.product_image ? `${BASE_URL}/${item.product_image}` : "https://via.placeholder.com/80" }}
        style={styles.image}
      />
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{item.product_name}</Text>
        <Text style={styles.detail}>Qty: {item.quantity}</Text>
        <Text style={styles.price}>₱{parseFloat(item.total_price || 0).toFixed(2)}</Text>
      </View>
    </View>
  );

  const isAlreadyConfirmed = orders.length > 0 && orders[0].status?.toLowerCase() === "confirmed";

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Order {reference_code}</Text>
      {loading ? (
        <ActivityIndicator size="large" color="#2e7d32" />
      ) : (
        <>
          <FlatList
            data={orders}
            keyExtractor={(item) => item.order_id.toString()}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: 40 }}
          />
          {!isAlreadyConfirmed && (
            <TouchableOpacity style={styles.confirmBtn} onPress={confirmOrder} disabled={confirming}>
              <Text style={styles.confirmText}>{confirming ? "Confirming..." : "Confirm Order"}</Text>
            </TouchableOpacity>
          )}
          {isAlreadyConfirmed && <Text style={styles.confirmedLabel}>✔ Order already confirmed.</Text>}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  title: { fontSize: 20, fontWeight: "bold", marginBottom: 10 },
  itemCard: { flexDirection: "row", backgroundColor: "#f9f9f9", padding: 12, borderRadius: 12, marginBottom: 10 },
  image: { width: 80, height: 80, borderRadius: 10, marginRight: 10 },
  name: { fontWeight: "bold", fontSize: 16 },
  detail: { color: "#555", marginTop: 4 },
  price: { color: "#2e7d32", fontWeight: "bold", marginTop: 4 },
  confirmBtn: { backgroundColor: "#2e7d32", padding: 15, borderRadius: 12, marginTop: 10 },
  confirmText: { color: "#fff", textAlign: "center", fontWeight: "bold" },
  confirmedLabel: { marginTop: 10, textAlign: "center", color: "#2e7d32", fontWeight: "bold" },
});
