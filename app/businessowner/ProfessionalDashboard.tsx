import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import { StackActions, useNavigation } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LineChart } from "react-native-chart-kit";
import { BASE_URL } from "../utils/api";

const screenWidth = Dimensions.get("window").width;

type Product = {
  product_id?: number;
  name: string;
  price: string | number;
  category?: string;
  media?: string[];
};

type Review = {
  username?: string;
  fname?: string;
  lname?: string;
  comment: string;
  rating: number;
  created_at: string;
  image_path?: string | null;
  profile_image?: string | null;
};

type ProductReviewItem = {
  product_id: number;
  product_name: string;
  product_image?: string | null;
  reviews: Review[];
};

// Helper function: round down to nearest hundred
function roundDownToNearestHundred(value: number) {
  return Math.floor(value / 100) * 100;
}

export default function ProfessionalDashboard() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [loadingSales, setLoadingSales] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReviewItem[]>([]);
  const [loadingProductReviews, setLoadingProductReviews] = useState(false);

  const [salesData, setSalesData] = useState<{ month: string; total_sales: number }[]>([]);
  const [salesFilter, setSalesFilter] = useState<"day" | "month" | "year">("month");
  const [dateFilter, setDateFilter] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [reviewSummary, setReviewSummary] = useState({
    totalReviews: 0,
    avgRating: 0,
    distribution: [0, 0, 0, 0, 0],
  });

  const businessName = "      ";
  const [businessUserId, setBusinessUserId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"Monthly Sales" | "Views" | "Engagement" | "Audience">(
    "Monthly Sales"
  );

  const lineLabels = ["Sep 10", "Sep 11", "Sep 12", "Sep 13", "Sep 14", "Sep 15", "Sep 16"];
  const viewsData = [300, 280, 200, 120, 20, 60, 40];
  const followersData = [300, 305, 310, 320, 330, 335, 340];

  // ✅ Check for businessUserId and redirect if missing
  useEffect(() => {
    const fetchUserId = async () => {
      try {
        const storedId = await AsyncStorage.getItem("businessUserId");
        if (storedId) {
          setBusinessUserId(Number(storedId));
        } else {
          alert("⚠️ No business user ID found. Please login first.");
          navigation.dispatch(StackActions.replace("Login"));
        }
      } catch (err) {
        console.warn("Error reading AsyncStorage:", err);
      }
    };
    fetchUserId();
  }, []);

  // Fetch products
  const fetchProducts = async () => {
    try {
      const res = await fetch(`${BASE_URL}/get_products.php`);
      const data = await res.json();
      if (Array.isArray(data)) setProducts(data);
    } catch (err) {
      console.warn("Error fetching products:", err);
      setProducts([]);
    }
  };

  // Fetch reviews
  const fetchReviews = async () => {
    try {
      const res = await fetch(
        `${BASE_URL}/get_reviews.php?business_name=${encodeURIComponent(businessName)}`
      );
      const json = await res.json();

      if (json.success) {
        setReviews(json.reviews);

        const total = json.reviews.length;
        const avg =
          json.reviews.reduce((sum: number, r: Review) => sum + r.rating, 0) /
          Math.max(1, total);

        setReviewSummary({
          totalReviews: total,
          avgRating: avg,
          distribution: json.star_counts || [0, 0, 0, 0, 0],
        });
      }
    } catch (err) {
      console.warn("Error fetching reviews:", err);
      setReviews([]);
    }
  };

  // Fetch product reviews for Engagement tab
  const fetchProductReviews = async () => {
    try {
      if (!businessUserId) return;
      setLoadingProductReviews(true);

      const productRes = await fetch(`${BASE_URL}/get_products.php?business_user_id=${businessUserId}`);
      const productData = await productRes.json();
      if (!productData.success || !productData.products) {
        setProductReviews([]);
        return;
      }
      const products = productData.products;

      const output: ProductReviewItem[] = [];

      for (const p of products) {
        const reviewRes = await fetch(`${BASE_URL}/get_product_reviews.php?product_id=${p.product_id}`);
        const reviewData = await reviewRes.json();

        output.push({
          product_id: p.product_id,
          product_name: p.product_name || p.name || "Unnamed Product",
          product_image: p.media && p.media.length > 0 ? p.media[0] : null,
          reviews: reviewData.success ? reviewData.reviews : [],
        });
      }

      setProductReviews(output);
    } catch (err) {
      console.warn("Error fetching product reviews:", err);
      setProductReviews([]);
    } finally {
      setLoadingProductReviews(false);
    }
  };

  // Fetch order sales dynamically after businessUserId is available
  const fetchOrderSales = async () => {
    if (!businessUserId) return;
    setLoadingSales(true);
    try {
      let dateParam = "";
      if (salesFilter === "day") {
        dateParam = `&date=${dateFilter.toISOString().split("T")[0]}`;
      } else if (salesFilter === "month") {
        const month = (dateFilter.getMonth() + 1).toString().padStart(2, "0");
        dateParam = `&month=${month}&year=${dateFilter.getFullYear()}`;
      } else if (salesFilter === "year") {
        dateParam = `&year=${dateFilter.getFullYear()}`;
      }

      const res = await fetch(
        `${BASE_URL}/get_order_sales.php?filter=${salesFilter}&business_user_id=${businessUserId}${dateParam}`
      );
      const data = await res.json();

      let salesArray: any[] = [];
      if (Array.isArray(data)) salesArray = data;
      else if (data.sales && Array.isArray(data.sales)) salesArray = data.sales;
      else if (data.data && Array.isArray(data.data)) salesArray = data.data;

      const mappedData = salesArray.map((item) => ({
        month: item.month || item.label || "N/A",
        total_sales: Number(item.total_sales) || 0,
      }));

      setSalesData(mappedData);
    } catch (err) {
      console.warn("Error fetching order sales:", err);
      setSalesData([]);
    } finally {
      setLoadingSales(false);
    }
  };

  // Fetch all other data on first load
  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([fetchProducts(), fetchReviews()]);
      setLoading(false);
    })();
  }, []);

  // Refetch sales when filter or date changes
  useEffect(() => {
    if (!businessUserId) return;
    fetchOrderSales();
  }, [businessUserId, salesFilter, dateFilter]);

  // Fetch product reviews when Engagement tab is active
  useEffect(() => {
    if (activeTab === "Engagement") fetchProductReviews();
  }, [activeTab, businessUserId]);

  const totalEarnings = salesData.reduce((sum, s) => sum + s.total_sales, 0);

  if (loading || businessUserId === null) {
    return (
      <View style={styles.loadingWrapper}>
        <ActivityIndicator size="large" color="#2e7d32" />
        <Text style={{ marginTop: 8 }}>Loading insights...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.header}>Insights{businessName}</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {(["Monthly Sales", "Views", "Engagement", "Audience"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* MONTHLY SALES */}
      {activeTab === "Monthly Sales" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Earnings Overview</Text>
          <View style={{ flexDirection: "row", marginVertical: 10, alignItems: "center" }}>
            {["day", "month", "year"].map((f) => (
              <TouchableOpacity
                key={f}
                onPress={() => setSalesFilter(f as any)}
                style={{
                  padding: 8,
                  marginRight: 8,
                  borderRadius: 8,
                  backgroundColor: salesFilter === f ? "#2e7d32" : "#eee",
                }}
              >
                <Text style={{ color: salesFilter === f ? "#fff" : "#333", fontWeight: "600" }}>
                  {f.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={{ padding: 8, backgroundColor: "#81c784", borderRadius: 8, marginLeft: 8 }}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>Pick Date</Text>
            </TouchableOpacity>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={dateFilter}
              mode="date"
              display="default"
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) setDateFilter(selectedDate);
              }}
            />
          )}

          {loadingSales ? (
            <Text>Loading sales data...</Text>
          ) : salesData.length > 0 ? (
            <View style={styles.chartWrapper}>
              <LineChart
                data={{
                  labels: salesData.map((s) => s.month),
                  datasets: [{ data: salesData.map((s) => s.total_sales) }],
                }}
                width={screenWidth - 32}
                height={220}
                fromZero
                segments={5}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
                formatYLabel={(yValue) => `₱${roundDownToNearestHundred(Number(yValue))}`}
                onDataPointClick={(data) => {
                  const value = data.value;
                  const label = salesData[data.index]?.month || "N/A";
                  alert(`Date: ${label}\nSales: ₱${value.toFixed(2)}`);
                }}
              />
            </View>
          ) : (
            <Text>No sales data for selected period.</Text>
          )}

          <Text style={styles.greenText}>Total Earnings: ₱{totalEarnings.toFixed(2)}</Text>
        </View>
      )}

      {/* VIEWS */}
      {activeTab === "Views" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{`${viewsData.reduce((a, b) => a + b, 0)} Views`}</Text>
          <Text style={styles.redText}>↓ 86% from previous 7 days</Text>
          <View style={styles.chartWrapper}>
            <LineChart
              data={{ labels: lineLabels, datasets: [{ data: viewsData }] }}
              width={screenWidth - 32}
              height={200}
              chartConfig={chartConfig}
              bezier
              style={styles.chart}
            />
          </View>
        </View>
      )}

{/* ENGAGEMENT */}
{activeTab === "Engagement" && (
  <View style={styles.card}>
    <Text style={styles.engagementTitle}>Product Engagement</Text>

    {loadingProductReviews ? (
      <ActivityIndicator size="large" color="#2e7d32" style={{ marginTop: 20 }} />
    ) : productReviews.filter(p => p.reviews.length > 0).length === 0 ? (
      <Text style={{ textAlign: "center", marginTop: 10 }}>No product reviews found.</Text>
    ) : (
      productReviews
        .filter(p => p.reviews.length > 0)
        .map((item, index) => {
          const distribution = [0, 0, 0, 0, 0];
          item.reviews.forEach(r => {
            if (r.rating >= 1 && r.rating <= 5) distribution[r.rating - 1]++;
          });

          const totalReviews = item.reviews.length;
          const avgRating =
            item.reviews.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, totalReviews);

          const maxCount = Math.max(...distribution);
          const maxBarWidth = screenWidth * 0.45;

          // Highlight entire card if avgRating < 3
          const cardStyle = [
            styles.engagementCard,
            avgRating < 3 && { borderWidth: 2, borderColor: "red", backgroundColor: "#ffe5e5" },
          ];

          return (
            <View key={index} style={cardStyle}>

              {/* Product Info Header */}
              <View style={styles.productRow}>
                {item.product_image ? (
                  <Image
                    source={{ uri: item.product_image }}
                    style={styles.productImage}
                  />
                ) : (
                  <View style={[styles.productImage, { backgroundColor: "#ddd" }]} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.productTitle} numberOfLines={1}>
                    {item.product_name}
                  </Text>
                  <Text style={styles.avgRatingText}>
                    ⭐ {avgRating.toFixed(1)} • {totalReviews} review
                    {totalReviews > 1 ? "s" : ""}
                  </Text>
                </View>
              </View>

              {/* Rating Scale */}
              <View style={{ marginVertical: 10 }}>
                {distribution.map((count, i) => {
                  const barWidth = maxCount === 0 ? 0 : (count / maxCount) * maxBarWidth;
                  const isLow = i < 2;

                  return (
                    <View key={i} style={styles.starRow}>
                      <Text style={[styles.starLabel, isLow && { color: "red" }]}>
                        {i + 1}
                      </Text>
                      <View
                        style={[
                          styles.starBar,
                          {
                            width: barWidth,
                            backgroundColor: isLow ? "#ff9a9a" : "#a5d6a7",
                          },
                        ]}
                      />
                      <Text style={styles.starCount}>{count}</Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.divider} />

              {/* Review Cards */}
              {item.reviews.map((rev, rIndex) => (
                <View
                  key={rIndex}
                  style={[
                    styles.reviewCard,
                    rev.rating <= 2 && { borderLeftColor: "red", borderLeftWidth: 5 },
                  ]}
                >
                  <Text style={[styles.reviewRating, rev.rating <= 2 && { color: "red" }]}>
                    ⭐ {rev.rating}
                  </Text>
                  <Text style={styles.reviewComment} numberOfLines={3}>
                    {rev.comment}
                  </Text>
                  <Text style={styles.reviewDate}>
                    {new Date(rev.created_at).toLocaleDateString()}
                  </Text>
                </View>
              ))}
            </View>
          );
        })
    )}
  </View>
)}

      {/* AUDIENCE */}
      {activeTab === "Audience" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>340 Total Followers</Text>
          <Text style={styles.greenText}>↑ 1% from previous 7 days</Text>
          <View style={styles.chartWrapper}>
            <LineChart
              data={{ labels: lineLabels, datasets: [{ data: followersData }] }}
              width={screenWidth - 32}
              height={200}
              chartConfig={chartConfig}
              bezier
              style={styles.chart}
            />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const chartConfig = {
  backgroundColor: "#e5f5e0",
  backgroundGradientFrom: "#e5f5e0",
  backgroundGradientTo: "#c7e9c0",
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(34, 139, 34, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(34, 34, 34, ${opacity})`,
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5fdf5", padding: 16 },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    justifyContent: "space-between",
  },
  header: { fontSize: 20, fontWeight: "700", color: "#1b5e20" },
  tabContainer: { flexDirection: "row", marginBottom: 12 },
  tab: { flex: 1, padding: 10, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "#ccc" },
  activeTab: { borderBottomColor: "#2e7d32" },
  tabText: { fontSize: 14, color: "#666" },
  activeTabText: { fontWeight: "bold", color: "#2e7d32" },
  card: {
    backgroundColor: "white",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    elevation: 2,
  },
  cardTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 6, color: "#1b5e20" },
  redText: { color: "red", fontSize: 14 },
  greenText: { color: "green", fontSize: 14, marginBottom: 10 },
  sectionHeader: { fontSize: 16, fontWeight: "600", marginTop: 16, marginBottom: 8, color: "#1b5e20" },
  productHeader: { fontSize: 15, fontWeight: "600", marginBottom: 6, color: "#2e7d32" },
  reviewBox: { backgroundColor: "#f0f0f0", padding: 10, marginBottom: 8, borderRadius: 8 },
  reviewer: { fontWeight: "600", marginBottom: 2 },
  chartWrapper: { alignItems: "center", marginVertical: 8 },
  chart: { borderRadius: 12 }, // ✅ Added for TypeScript fix
  loadingWrapper: { flex: 1, justifyContent: "center", alignItems: "center" },
  productCard: {
  backgroundColor: "white",
  padding: 12,
  borderRadius: 10,
  marginBottom: 12,
  elevation: 2,
},
engagementTitle: {
  fontSize: 18,
  fontWeight: "700",
  color: "#1b5e20",
  marginBottom: 10,
},

engagementCard: {
  backgroundColor: "#ffffff",
  padding: 14,
  borderRadius: 14,
  elevation: 3,
  marginBottom: 15,
},

productRow: {
  flexDirection: "row",
  alignItems: "center",
  marginBottom: 10,
},

productImage: {
  width: 60,
  height: 60,
  borderRadius: 10,
  marginRight: 10,
  backgroundColor: "#eee",
},

productTitle: {
  fontSize: 15,
  fontWeight: "700",
  color: "#333",
},

avgRatingText: {
  fontSize: 12,
  color: "#666",
},

starRow: {
  flexDirection: "row",
  alignItems: "center",
  marginBottom: 5,
},

starLabel: {
  width: 20,
  fontSize: 12,
  color: "#444",
},

starBar: {
  height: 10,
  borderRadius: 6,
  marginHorizontal: 6,
},

starCount: {
  fontSize: 12,
  width: 20,
},

divider: {
  height: 1,
  backgroundColor: "#eee",
  marginVertical: 10,
},

reviewCard: {
  backgroundColor: "#f5f5f5",
  padding: 10,
  borderRadius: 10,
  marginBottom: 10,
},

reviewRating: {
  fontWeight: "700",
  marginBottom: 4,
},

reviewComment: {
  fontSize: 13,
  marginBottom: 4,
  color: "#333",
},

reviewDate: {
  fontSize: 11,
  color: "#777",
},

});
