import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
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

// Month options for dropdown
const MONTH_OPTIONS = [
  { label: "January", value: 1 },
  { label: "February", value: 2 },
  { label: "March", value: 3 },
  { label: "April", value: 4 },
  { label: "May", value: 5 },
  { label: "June", value: 6 },
  { label: "July", value: 7 },
  { label: "August", value: 8 },
  { label: "September", value: 9 },
  { label: "October", value: 10 },
  { label: "November", value: 11 },
  { label: "December", value: 12 },
];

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

type SalesItem = {
  month: string;
  total_sales: number;
  product_name?: string;
};

type TopProductItem = {
  product_id: number;
  product_name: string;
  total_sales: number;
  total_quantity: number;
  product_image?: string | null;
};

// Helper function: round down to nearest hundred
function roundDownToNearestHundred(value: number) {
  return Math.floor(value / 100) * 100;
}

export default function ProfessionalDashboard() {
  const navigation = useNavigation();

  const [loading, setLoading] = useState(true);
  const [loadingSales, setLoadingSales] = useState(true);
  const [loadingProductReviews, setLoadingProductReviews] = useState(true);
  const [loadingTopProducts, setLoadingTopProducts] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReviewItem[]>([]);

  const [salesData, setSalesData] = useState<SalesItem[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductItem[]>([]);

  const [salesFilter, setSalesFilter] = useState<"day" | "month" | "year">(
    "month"
  );
  const [dateFilter, setDateFilter] = useState(new Date()); // used for "day"
  const [showDatePicker, setShowDatePicker] = useState(false);

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(
    new Date().getMonth() + 1
  );

  // ✅ FIXED: explicitly typed as number[]
  const yearOptions: number[] = [];
  for (let y = currentYear; y >= currentYear - 4; y--) {
    yearOptions.push(y);
  }

  const [reviewSummary, setReviewSummary] = useState({
    totalReviews: 0,
    avgRating: 0,
    distribution: [0, 0, 0, 0, 0],
  });

  const businessName = "      ";
  const [businessUserId, setBusinessUserId] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<
    "Monthly Sales" | "Views" | "Engagement" | "Audience" | "Top Products"
  >("Monthly Sales");

  const lineLabels = [
    "Sep 10",
    "Sep 11",
    "Sep 12",
    "Sep 13",
    "Sep 14",
    "Sep 15",
    "Sep 16",
  ];
  const viewsData = [300, 280, 200, 120, 20, 60, 40];
  const followersData = [300, 305, 310, 320, 330, 335, 340];

  // Check for businessUserId and redirect if missing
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

  // Fetch products (if still needed elsewhere)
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

  // Fetch reviews for the business (if you still use reviewSummary somewhere)
  const fetchReviews = async () => {
    try {
      const res = await fetch(
        `${BASE_URL}/get_reviews.php?business_name=${encodeURIComponent(
          businessName
        )}`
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
    if (!businessUserId) return;
    setLoadingProductReviews(true);

    try {
      const productRes = await fetch(
        `${BASE_URL}/get_products.php?business_user_id=${businessUserId}`
      );
      const productData = await productRes.json();
      if (!productData.success || !productData.products) {
        setProductReviews([]);
        return;
      }
      const products = productData.products;

      const output: ProductReviewItem[] = [];

      for (const p of products) {
        const reviewRes = await fetch(
          `${BASE_URL}/get_product_reviews.php?product_id=${p.product_id}`
        );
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

  // Helper to build date params based on current filter
  const buildDateParam = () => {
    if (salesFilter === "day") {
      const dateStr = dateFilter.toISOString().split("T")[0];
      return `&date=${dateStr}`;
    } else if (salesFilter === "month") {
      const month = selectedMonth.toString().padStart(2, "0");
      return `&month=${month}&year=${selectedYear}`;
    } else if (salesFilter === "year") {
      return `&year=${selectedYear}`;
    }
    return "";
  };

  // Fetch order sales dynamically after businessUserId is available (for chart)
  const fetchOrderSales = async () => {
    if (!businessUserId) return;
    setLoadingSales(true);
    try {
      const dateParam = buildDateParam();

      const res = await fetch(
        `${BASE_URL}/get_order_sales.php?filter=${salesFilter}&business_user_id=${businessUserId}${dateParam}`
      );
      const data = await res.json();

      let salesArray: any[] = [];
      if (Array.isArray(data)) salesArray = data;
      else if (data.sales && Array.isArray(data.sales)) salesArray = data.sales;
      else if (data.data && Array.isArray(data.data)) salesArray = data.data;

      const mappedData: SalesItem[] = salesArray.map((item) => ({
        month: item.month || item.label || "N/A",
        total_sales: Number(item.total_sales) || 0,
        product_name: item.product_name,
      }));

      setSalesData(mappedData);
    } catch (err) {
      console.warn("Error fetching order sales:", err);
      setSalesData([]);
    } finally {
      setLoadingSales(false);
    }
  };

  // Fetch Top Products (per product) for Top Products tab, with filter
  const fetchTopProducts = async () => {
    if (!businessUserId) return;
    setLoadingTopProducts(true);
    try {
      const dateParam = buildDateParam();

      const res = await fetch(
        `${BASE_URL}/get_top_products.php?business_user_id=${businessUserId}&filter=${salesFilter}${dateParam}`
      );
      const json = await res.json();
      if (json.success && Array.isArray(json.products)) {
        setTopProducts(json.products);
      } else {
        setTopProducts([]);
      }
    } catch (err) {
      console.warn("Error fetching top products:", err);
      setTopProducts([]);
    } finally {
      setLoadingTopProducts(false);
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

  // Refetch sales when filter or date/month/year changes
  useEffect(() => {
    if (!businessUserId) return;
    fetchOrderSales();
  }, [businessUserId, salesFilter, dateFilter, selectedMonth, selectedYear]);

  // Fetch product reviews when Engagement tab is active
  useEffect(() => {
    if (activeTab === "Engagement" && businessUserId) fetchProductReviews();
  }, [activeTab, businessUserId]);

  // Fetch top products when Top Products tab is active OR filter/date/month/year changes
  useEffect(() => {
    if (activeTab === "Top Products" && businessUserId) fetchTopProducts();
  }, [activeTab, businessUserId, salesFilter, dateFilter, selectedMonth, selectedYear]);

  const totalEarnings = salesData.reduce((sum, s) => sum + s.total_sales, 0);

  if (loading || businessUserId === null) {
    return (
      <View style={styles.loadingWrapper}>
        <ActivityIndicator size="large" color="#2e7d32" />
        <Text style={{ marginTop: 8 }}>Loading insights...</Text>
      </View>
    );
  }

  // ----- Shared filter buttons (DAY | MONTH | YEAR) -----
  const renderFilterButtons = () => (
    <View style={styles.filterRow}>
      {["day", "month", "year"].map((f) => (
        <TouchableOpacity
          key={f}
          onPress={() => setSalesFilter(f as any)}
          style={[
            styles.filterChip,
            salesFilter === f && styles.filterChipActive,
          ]}
        >
          <Text
            style={[
              styles.filterChipText,
              salesFilter === f && styles.filterChipTextActive,
            ]}
          >
            {f.toUpperCase()}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  // ----- Shared dropdown controls (month/year) + date picker for day -----
  const renderFilterControls = (context: "Monthly Sales" | "Top Products") => (
    <>
      {/* Day: Date Picker button */}
      {salesFilter === "day" && (
        <>
          <TouchableOpacity
            style={styles.pickDateButton}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.pickDateButtonText}>Pick Date</Text>
          </TouchableOpacity>

          {showDatePicker && activeTab === context && (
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
        </>
      )}

      {/* Month: Month + Year dropdowns */}
      {salesFilter === "month" && (
        <View style={styles.dropdownRow}>
          <View style={styles.dropdownWrapper}>
            <Text style={styles.dropdownLabel}>Month</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={selectedMonth}
                onValueChange={(value) => setSelectedMonth(value)}
                style={styles.picker}
              >
                {MONTH_OPTIONS.map((m) => (
                  <Picker.Item
                    key={m.value}
                    label={m.label}
                    value={m.value}
                  />
                ))}
              </Picker>
            </View>
          </View>

          <View style={styles.dropdownWrapper}>
            <Text style={styles.dropdownLabel}>Year</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={selectedYear}
                onValueChange={(value) => setSelectedYear(value)}
                style={styles.picker}
              >
                {yearOptions.map((year) => (
                  <Picker.Item key={year} label={`${year}`} value={year} />
                ))}
              </Picker>
            </View>
          </View>
        </View>
      )}

      {/* Year: Year dropdown only */}
      {salesFilter === "year" && (
        <View style={styles.dropdownRow}>
          <View style={styles.dropdownWrapper}>
            <Text style={styles.dropdownLabel}>Year</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={selectedYear}
                onValueChange={(value) => setSelectedYear(value)}
                style={styles.picker}
              >
                {yearOptions.map((year) => (
                  <Picker.Item key={year} label={`${year}`} value={year} />
                ))}
              </Picker>
            </View>
          </View>
        </View>
      )}
    </>
  );

  return (
    <ScrollView style={styles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.header}>Insights{businessName}</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {(
          [
            "Monthly Sales",
            "Views",
            "Engagement",
            "Audience",
            "Top Products",
          ] as const
        ).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
          >
            <Text
              style={[styles.tabText, activeTab === tab && styles.activeTabText]}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ---------------- MONTHLY SALES ---------------- */}
      {activeTab === "Monthly Sales" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Earnings Overview</Text>

          {renderFilterButtons()}
          {renderFilterControls("Monthly Sales")}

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
                formatYLabel={(yValue) =>
                  `₱${roundDownToNearestHundred(Number(yValue))}`
                }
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

          <Text style={styles.greenText}>
            Total Earnings: ₱{totalEarnings.toFixed(2)}
          </Text>
        </View>
      )}

      {/* ---------------- VIEWS ---------------- */}
      {activeTab === "Views" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {`${viewsData.reduce((a, b) => a + b, 0)} Views`}
          </Text>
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

      {/* ---------------- ENGAGEMENT ---------------- */}
      {activeTab === "Engagement" && (
        <View style={styles.card}>
          <Text style={styles.engagementTitle}>Product Engagement</Text>

          {loadingProductReviews ? (
            <ActivityIndicator
              size="large"
              color="#2e7d32"
              style={{ marginTop: 20 }}
            />
          ) : productReviews.filter((p) => p.reviews.length > 0).length === 0 ? (
            <Text style={{ textAlign: "center", marginTop: 10 }}>
              No product reviews found.
            </Text>
          ) : (
            productReviews
              .filter((p) => p.reviews.length > 0)
              .map((item, index) => {
                const distribution = [0, 0, 0, 0, 0];
                item.reviews.forEach((r) => {
                  if (r.rating >= 1 && r.rating <= 5) distribution[r.rating - 1]++;
                });

                const totalReviews = item.reviews.length;
                const avgRating =
                  item.reviews.reduce((sum, r) => sum + r.rating, 0) /
                  Math.max(1, totalReviews);

                const maxCount = Math.max(...distribution);
                const maxBarWidth = screenWidth * 0.45;

                // Highlight entire card if avgRating < 3
                const cardStyle = [
                  styles.engagementCard,
                  avgRating < 3 && {
                    borderWidth: 2,
                    borderColor: "red",
                    backgroundColor: "#ffe5e5",
                  },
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
                        <View
                          style={[
                            styles.productImage,
                            { backgroundColor: "#ddd" },
                          ]}
                        />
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
                        const barWidth =
                          maxCount === 0
                            ? 0
                            : (count / maxCount) * maxBarWidth;
                        const isLow = i < 2;

                        return (
                          <View key={i} style={styles.starRow}>
                            <Text
                              style={[
                                styles.starLabel,
                                isLow && { color: "red" },
                              ]}
                            >
                              {i + 1}
                            </Text>
                            <View
                              style={[
                                styles.starBar,
                                {
                                  width: barWidth,
                                  backgroundColor: isLow
                                    ? "#ff9a9a"
                                    : "#a5d6a7",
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
                          rev.rating <= 2 && {
                            borderLeftColor: "red",
                            borderLeftWidth: 5,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.reviewRating,
                            rev.rating <= 2 && { color: "red" },
                          ]}
                        >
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

      {/* ---------------- AUDIENCE ---------------- */}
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

      {/* ---------------- TOP PRODUCTS ---------------- */}
      {activeTab === "Top Products" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Top Selling Products</Text>

          {renderFilterButtons()}
          {renderFilterControls("Top Products")}

          {loadingTopProducts ? (
            <ActivityIndicator size="large" color="#2e7d32" />
          ) : topProducts.length === 0 ? (
            <Text>No top selling products available.</Text>
          ) : (
            topProducts
              .sort(
                (a, b) =>
                  (b.total_sales || 0) - (a.total_sales || 0)
              )
              .map((item, index) => (
                <View key={index} style={styles.topProductCard}>
                  <View style={styles.topProductLeft}>
                    {item.product_image ? (
                      <Image
                        source={{ uri: item.product_image }}
                        style={styles.topProductImage}
                      />
                    ) : (
                      <View
                        style={[
                          styles.topProductImage,
                          { backgroundColor: "#ddd" },
                        ]}
                      />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.productTitle} numberOfLines={1}>
                        {item.product_name || "Unnamed Product"}
                      </Text>
                      <Text style={styles.soldText}>
                        {item.total_quantity} sold
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.greenText}>
                    ₱{item.total_sales.toFixed(2)}
                  </Text>
                </View>
              ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

// ---------------- STYLES ----------------
const chartConfig = {
  backgroundGradientFrom: "#fff",
  backgroundGradientTo: "#fff",
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(46, 125, 50, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  propsForDots: { r: "4", strokeWidth: "2", stroke: "#2e7d32" },
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#f9f9f9" },
  loadingWrapper: { flex: 1, justifyContent: "center", alignItems: "center" },
  headerContainer: { marginBottom: 16 },
  header: { fontSize: 24, fontWeight: "700", color: "#2e7d32" },

  tabContainer: { flexDirection: "row", marginBottom: 16, flexWrap: "wrap" },
  tab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: "#eee",
  },
  activeTab: { backgroundColor: "#2e7d32" },
  tabText: { color: "#333" },
  activeTabText: { color: "#fff" },

  card: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  cardTitle: { fontSize: 18, fontWeight: "600", marginBottom: 8 },
  greenText: { color: "#2e7d32", fontWeight: "600", marginTop: 8 },
  redText: { color: "red", fontWeight: "600" },

  chartWrapper: { alignItems: "center", marginVertical: 10 },
  chart: { borderRadius: 16 },

  engagementTitle: { fontSize: 18, fontWeight: "600", marginBottom: 12 },
  engagementCard: {
    backgroundColor: "#f0f0f0",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  productRow: { flexDirection: "row", alignItems: "center" },
  productImage: { width: 50, height: 50, borderRadius: 8, marginRight: 12 },
  productTitle: { fontSize: 16, fontWeight: "600" },
  avgRatingText: { color: "#555", marginTop: 2 },

  starRow: { flexDirection: "row", alignItems: "center", marginVertical: 2 },
  starLabel: { width: 18 },
  starBar: { height: 8, borderRadius: 4, marginHorizontal: 4 },
  starCount: { width: 30 },

  divider: { height: 1, backgroundColor: "#ddd", marginVertical: 8 },
  reviewCard: {
    backgroundColor: "#fff",
    padding: 8,
    borderRadius: 8,
    marginBottom: 6,
    borderLeftWidth: 2,
    borderLeftColor: "#2e7d32",
  },
  reviewRating: { fontWeight: "700" },
  reviewComment: { color: "#555" },
  reviewDate: { fontSize: 12, color: "#999", marginTop: 2 },

  // Filters
  filterRow: {
    flexDirection: "row",
    marginVertical: 10,
    alignItems: "center",
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginRight: 8,
    backgroundColor: "#eee",
  },
  filterChipActive: {
    backgroundColor: "#2e7d32",
  },
  filterChipText: {
    color: "#333",
    fontWeight: "600",
  },
  filterChipTextActive: {
    color: "#fff",
  },
  pickDateButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#81c784",
    borderRadius: 8,
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  pickDateButtonText: {
    color: "#fff",
    fontWeight: "600",
  },

  // Dropdowns
  dropdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },
  dropdownWrapper: {
    flex: 1,
  },
  dropdownLabel: {
    fontSize: 12,
    color: "#555",
    marginBottom: 4,
  },
  pickerContainer: {
  borderWidth: 1,
  borderColor: "#ccc",
  borderRadius: 8,
  overflow: "hidden",
  backgroundColor: "#fafafa",
  height: 48,          // more vertical space
  justifyContent: "center",
},

picker: {
  height: 48,
  width: "100%",
  fontSize: 16,
  paddingHorizontal: 8,
  lineHeight: 22,      // ensures full visibility inside picker
},



  // Top products
  topProductCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomColor: "#ddd",
    borderBottomWidth: 1,
  },
  topProductLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  topProductImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: "#ddd",
  },
  soldText: {
    fontSize: 12,
    color: "#777",
    marginTop: 2,
  },
});

