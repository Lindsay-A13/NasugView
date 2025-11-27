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

interface OrderItem {
  order_id: number;
  product_name: string;
  product_price: number;
  product_image?: string;
  quantity: number;
  total_price: number;
  status: string;
}

export default function OrderDetails() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { reference_code } = route.params;
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    fetchOrderDetails();
  }, []);

  const fetchOrderDetails = async () => {
    try {
      const res = await fetch(
        `${BASE_URL}/load_orders2.php?reference_code=${reference_code}`
      );
      const json = await res.json();
      if (json.success) {
        setOrders(json.orders);
      } else {
        console.error("Error:", json.message);
      }
    } catch (err) {
      console.error("Error fetching details:", err);
    } finally {
      setLoading(false);
    }
  };

  // CONFIRM ORDER BUTTON ACTION
  const confirmOrder = async () => {
    try {
      setConfirming(true);
      const formData = new FormData();
      formData.append("reference_code", reference_code);

      const res = await fetch(`${BASE_URL}/confirm_order.php`, {
        method: "POST",
        body: formData,
      });

      const json = await res.json();

      if (json.success) {
        Alert.alert("Success", "Order confirmed successfully.");
        fetchOrderDetails(); // refresh list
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

  const renderItem = ({ item }: { item: OrderItem }) => (
    <View style={styles.itemCard}>
      <Image
        source={{
          uri: item.product_image
            ? `${BASE_URL}/${item.product_image}`
            : "https://via.placeholder.com/80",
        }}
        style={styles.image}
      />
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{item.product_name}</Text>
        <Text style={styles.detail}>Qty: {item.quantity}</Text>
        <Text style={styles.price}>
          ₱{parseFloat(item.total_price.toString() || "0").toFixed(2)}
        </Text>
      </View>
    </View>
  );

  const isAlreadyConfirmed =
    orders.length > 0 && orders[0].status.toLowerCase() === "confirmed";

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
        </TouchableOpacity>
        <Text style={styles.title}>Order {reference_code}</Text>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#2e7d32"
          style={{ marginTop: 30 }}
        />
      ) : orders.length > 0 ? (
        <>
          <FlatList
            data={orders}
            keyExtractor={(item) => item.order_id.toString()}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: 40 }}
          />

          {/* CONFIRM ORDER BUTTON */}
          {!isAlreadyConfirmed && (
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={confirmOrder}
              disabled={confirming}
            >
              <Text style={styles.confirmText}>
                {confirming ? "Confirming..." : "Confirm Order"}
              </Text>
            </TouchableOpacity>
          )}

          {isAlreadyConfirmed && (
            <Text style={styles.confirmedLabel}>
              ✔ This order is already confirmed.
            </Text>
          )}
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No products found for this order.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  title: { fontSize: 20, fontWeight: "bold", color: "#333" },

  itemCard: {
    flexDirection: "row",
    backgroundColor: "#f9f9f9",
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    elevation: 2,
  },
  image: { width: 80, height: 80, borderRadius: 10, marginRight: 10 },
  name: { fontSize: 16, fontWeight: "bold", color: "#222" },
  detail: { color: "#555", marginTop: 4 },
  price: { color: "#2e7d32", fontWeight: "bold", marginTop: 4 },

  confirmBtn: {
    backgroundColor: "#2e7d32",
    padding: 15,
    borderRadius: 12,
    marginTop: 10,
  },
  confirmText: { color: "#fff", textAlign: "center", fontWeight: "bold" },
  confirmedLabel: {
    marginTop: 10,
    textAlign: "center",
    color: "#2e7d32",
    fontWeight: "bold",
  },

  emptyContainer: { alignItems: "center", justifyContent: "center", marginTop: 40 },
  emptyText: { fontSize: 16, color: "#777" },
});
