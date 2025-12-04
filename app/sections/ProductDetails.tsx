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

type Review = {
  review_id: number;
  user_id: number;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
};

export default function ProductDetails() {
  const route = useRoute<ProductDetailsRouteProp>();
  const navigation = useNavigation<any>();

  const { product_id, name, product_name, price, media } =
    route.params as any;

  const [user, setUser] = useState<any>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  const fetchUser = useCallback(async () => {
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (storedUser) setUser(JSON.parse(storedUser));
    } catch (e) {
      console.error("Error fetching user:", e);
    } finally {
      setLoadingUser(false);
    }
  }, []);

  const fetchReviews = useCallback(async () => {
    try {
      setLoadingReviews(true);
      const res = await fetch(
        `${BASE_URL}/get_product_reviews.php?product_id=${product_id}`
      );
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error("Invalid reviews JSON:", text);
        return;
      }
      if (data.success) {
        setReviews(data.reviews || []);
      }
    } catch (e) {
      console.error("Error loading reviews:", e);
    } finally {
      setLoadingReviews(false);
    }
  }, [product_id]);

  useFocusEffect(
    useCallback(() => {
      fetchUser();
      fetchReviews();
    }, [fetchUser, fetchReviews])
  );

  const handleAddToCart = async () => {
    if (!user) return Alert.alert("Login Required", "Please log in first.");

    try {
      const res = await fetch(`${BASE_URL}/add_to_cart.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user.id,
          product_id,
          quantity: 1,
        }),
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error("Invalid cart JSON:", text);
        return Alert.alert("Error", "Server returned invalid response.");
      }

      if (data.success) {
        Alert.alert("Success", "Product added to cart!");
      } else {
        Alert.alert("Error", data.message || "Unable to add to cart.");
      }
    } catch (err) {
      console.error("Cart error:", err);
      Alert.alert("Error", "Something went wrong.");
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
  const displayName = name || product_name;

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length
      : 0;

  const Star = ({ filled }: { filled: boolean }) => (
    <Text style={filled ? styles.starFilled : styles.starEmpty}>★</Text>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Images */}
      {images.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {images.map((img: string, i: number) => (
            <Image key={i} source={{ uri: img }} style={styles.image} />
          ))}
        </ScrollView>
      ) : (
        <View style={[styles.image, styles.noImage]}>
          <Text>No image</Text>
        </View>
      )}

      <Text style={styles.title}>{displayName}</Text>
      <Text style={styles.price}>₱{price}</Text>

      {/* ⭐ Average Rating */}
      <View style={styles.ratingRow}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} filled={i <= Math.round(averageRating)} />
        ))}
        <Text style={styles.ratingText}>
          {reviews.length > 0
            ? `${averageRating.toFixed(1)} (${reviews.length})`
            : "No reviews yet"}
        </Text>
      </View>

      {/* Add to Cart only */}
      <TouchableOpacity style={styles.cartButton} onPress={handleAddToCart}>
        <Text style={styles.cartButtonText}>🛒 Add to Cart</Text>
      </TouchableOpacity>

      {/* Reviews List (read-only) */}
      <View className="section" style={styles.section}>
        <Text style={styles.sectionTitle}>Reviews</Text>

        {loadingReviews ? (
          <ActivityIndicator size="small" color="#27ae60" />
        ) : reviews.length === 0 ? (
          <Text style={styles.noReviews}>No reviews yet.</Text>
        ) : (
          reviews.map((rev) => (
            <View key={rev.review_id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewName}>
                  {rev.user_name || "Customer"}
                </Text>
                <View style={{ flexDirection: "row" }}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} filled={i <= rev.rating} />
                  ))}
                </View>
              </View>
              <Text style={styles.reviewComment}>{rev.comment}</Text>
              <Text style={styles.reviewDate}>{rev.created_at}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { padding: 16, backgroundColor: "#fff" },
  image: {
    width: 300,
    height: 240,
    borderRadius: 10,
    marginRight: 10,
  },
  noImage: {
    backgroundColor: "#eee",
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 10,
  },
  price: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#27ae60",
    textAlign: "center",
    marginVertical: 10,
  },

  ratingRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 16,
    alignItems: "center",
  },
  starFilled: { fontSize: 26, color: "#f1c40f", marginHorizontal: 2 },
  starEmpty: { fontSize: 26, color: "#ccc", marginHorizontal: 2 },
  ratingText: { marginLeft: 8, color: "#555" },

  cartButton: {
    backgroundColor: "#27ae60",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 20,
  },
  cartButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },

  // Reviews List
  section: { marginTop: 10 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 10 },
  noReviews: { color: "#777", fontStyle: "italic", textAlign: "center" },

  reviewCard: {
    backgroundColor: "#f3f3f3",
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  reviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  reviewName: { fontWeight: "bold" },
  reviewComment: { marginTop: 4, fontSize: 14 },
  reviewDate: { marginTop: 4, fontSize: 11, color: "#888" },
});
