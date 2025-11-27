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

  const { product_id, name, product_name, price, category, media } =
    route.params as any;

  const [product, setProduct] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  // ✅ Fetch logged-in user once
  const fetchUser = useCallback(async () => {
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        // console.log("👤 Logged in user:", parsedUser);
      } else {
        console.log("⚠️ No user found in storage");
      }
    } catch (err) {
      console.error("❌ Error fetching user:", err);
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${BASE_URL}/productDetails.php?product_id=${product_id}`
      );
      const data = await res.json();
      if (data.success) {
        setProduct(data.product);
        setReviews(data.product.reviews || []);
      } else {
        setProduct({
          name: name || product_name,
          price,
          category,
          media,
        });
      }
    } catch (err) {
      console.error("❌ Fetch error:", err);
      setProduct({
        name: name || product_name,
        price,
        category,
        media,
      });
    } finally {
      setLoading(false);
    }
  }, [product_id]);

  useFocusEffect(
    useCallback(() => {
      fetchUser();
      fetchData();
    }, [fetchUser, fetchData])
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

    // 🧩 Read as text first to debug PHP output
    const text = await res.text();
    console.log("🧾 Raw Add to Cart response:", text);

    // Try parsing JSON safely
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


  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#27ae60" />
      </View>
    );

  if (!product)
    return (
      <View style={styles.center}>
        <Text>Product not found.</Text>
      </View>
    );

  const images = product.media?.length ? product.media : media;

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
        <Image source={{ uri: product.image }} style={styles.image} />
      )}

      <Text style={styles.title}>{product.name || name || product_name}</Text>
      <Text style={styles.price}>₱{product.price || price}</Text>

      {/* ✅ Add to Cart Button */}
      <TouchableOpacity style={styles.cartButton} onPress={handleAddToCart}>
        <Text style={styles.cartButtonText}>🛒 Add to Cart</Text>
      </TouchableOpacity>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reviews</Text>
        {reviews.length > 0 ? (
          reviews.map((r, i) => (
            <View key={i} style={styles.reviewBox}>
              <Text style={styles.reviewUser}>{r.username || "Anonymous"}</Text>
              <Text style={styles.reviewDate}>
                {new Date(r.created_at).toLocaleDateString()}
              </Text>
              <Text style={styles.reviewText}>{r.comment}</Text>
              {r.image_review && (
                <Image source={{ uri: r.image_review }} style={styles.reviewImage} />
              )}
            </View>
          ))
        ) : (
          <Text style={styles.noReviews}>No reviews yet.</Text>
        )}
      </View>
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
  title: { fontSize: 22, fontWeight: "bold", textAlign: "center", marginBottom: 8 },
  price: {
    fontSize: 20,
    color: "#27ae60",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 16,
  },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 8 },
  reviewBox: {
    backgroundColor: "#f9f9f9",
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#eee",
  },
  reviewUser: { fontWeight: "bold", marginBottom: 2 },
  reviewDate: { fontSize: 12, color: "#999", marginBottom: 5 },
  reviewText: { fontSize: 15, color: "#333" },
  reviewImage: { width: 100, height: 100, borderRadius: 8, marginTop: 6 },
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
