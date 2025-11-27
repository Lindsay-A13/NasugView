import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { RootStackParamList } from "../navigation/StackNavigator";
import { BASE_URL } from "../utils/api";

type ProductDetailsRouteProp = RouteProp<RootStackParamList, "ProductDetails">;

export default function ProductDetails() {
  const route = useRoute<ProductDetailsRouteProp>();
  const navigation = useNavigation<any>();

  // These are passed from BusinessDetails / product list
  const { product_id, name, product_name, price, category, media } =
    route.params as any;

  const [user, setUser] = useState<any>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  // ✅ Fetch logged-in user once (for Add to Cart)
  const fetchUser = useCallback(async () => {
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
      } else {
        console.log("⚠️ No user found in storage");
      }
    } catch (err) {
      console.error("❌ Error fetching user:", err);
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchUser();
    }, [fetchUser])
  );

  const handleAddToCart = async () => {
    try {
      if (!user) {
        Alert.alert("Login Required", "Please log in to add items to your cart.");
        return;
      }

      const user_id = user.id || user.user_id;
      if (!user_id) {
        Alert.alert("Login Error", "User ID not found in storage.");
        return;
      }

      console.log("🆔 Sending user_id:", user_id);
      console.log("📦 Product ID:", product_id);

      const res = await fetch(`${BASE_URL}/add_to_cart.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id,
          product_id,
          quantity: 1,
        }),
      });

      const text = await res.text();
      console.log("🧾 Raw Add to Cart response:", text);

      let data;
      try {
        data = JSON.parse(text);
      } catch (err) {
        console.error("⚠️ Response is not valid JSON. Maybe PHP error?");
        Alert.alert("Server Error", "The server returned an invalid response.");
        return;
      }

      if (data.success) {
        Alert.alert("✅ Added to Cart", data.message || "Product added to cart.");
      } else {
        Alert.alert("Error", data.message || "Unable to add to cart.");
      }
    } catch (error) {
      console.error("❌ Add to Cart Error:", error);
      Alert.alert("Error", "Something went wrong while adding to cart.");
    }
  };

  if (loadingUser) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#27ae60" />
      </View>
    );
  }

  const images = media || [];

  const displayName = name || product_name || "Product";
  const displayPrice = product_id ? price : price; // just use from params

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {images && images.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {images.map((img: string, index: number) => (
            <Image
              key={index}
              source={{ uri: img }}
              style={styles.image}
              resizeMode="cover"
            />
          ))}
        </ScrollView>
      ) : (
        <View
          style={[
            styles.image,
            { backgroundColor: "#eee", justifyContent: "center", alignItems: "center" },
          ]}
        >
          <Text style={{ color: "#999" }}>No image available</Text>
        </View>
      )}

      <Text style={styles.title}>{displayName}</Text>
      <Text style={styles.price}>₱{displayPrice}</Text>

      {/* ✅ Add to Cart Button */}
      <TouchableOpacity style={styles.cartButton} onPress={handleAddToCart}>
        <Text style={styles.cartButtonText}>🛒 Add to Cart</Text>
      </TouchableOpacity>

      {/* If you really want, you can keep a static Reviews section or remove it completely */}
      {/* <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reviews</Text>
        <Text style={styles.noReviews}>No reviews yet.</Text>
      </View> */}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16, backgroundColor: "#fff" },
  image: {
    width: 350,
    height: 280,
    borderRadius: 10,
    alignSelf: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 8,
  },
  price: {
    fontSize: 20,
    color: "#27ae60",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 16,
  },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 8 },
  noReviews: { color: "#777", fontStyle: "italic" },
  cartButton: {
    backgroundColor: "#27ae60",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 20,
  },
  cartButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
});
