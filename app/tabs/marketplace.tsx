import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MasonryList from '@react-native-seoul/masonry-list';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { RootStackParamList } from '../navigation/StackNavigator';
import { BASE_URL } from '../utils/api';

// ---------------------------
// STATIC CATEGORIES
// ---------------------------
const categories = [
  'All',
  'Nearby',
  'Restaurants',
  'Clothes',
  'Resorts',
  'Cafes'
] as const;

type Category = typeof categories[number];

type Product = {
  product_id: number;
  name: string;
  price: number;
  category: string;
  business_id: number;
  media: string[];
  business_name?: string;
};

type Business = {
  id: number;
  name: string;
  image_url: string;
  address: string;
  category: string;
  rating: number;
  latitude?: number;
  longitude?: number;
  distance?: number;
  products?: Product[];
  productNames?: string[];
  productCategories?: string[];
};

export default function Marketplace() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [selectedStars, setSelectedStars] = useState(0);
  const [nearbyActive, setNearbyActive] = useState(false);

  const [categoryLayouts, setCategoryLayouts] = useState<{ [key: string]: number }>({});
  const categoryScrollRef = useRef<ScrollView>(null);

  const [username, setUsername] = useState('');
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [filteredBusinesses, setFilteredBusinesses] = useState<Business[]>([]);

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);

  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [nearbyData, setNearbyData] = useState<Business[] | null>(null);

  const starOptions = [1, 2, 3, 4, 5];

  const availableStars = Array.from(
    new Set(
      businesses.map(b => Math.floor(Number(b.rating))).filter(r => r > 0)
    )
  ).sort((a, b) => a - b);

  // ---------------------------
  // FETCH BUSINESS + PRODUCTS
  // ---------------------------
  const fetchBusinesses = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${BASE_URL}/load_business_owners.php`);
      const data = await res.json();

      if (!data.success) return;

      const mapped: Business[] = data.users.map((u: any) => ({
        id: u.id,
        name: u.businessname || `${u.fname} ${u.lname}`,
        image_url: u.image ? `${BASE_URL}/${u.image}` : 'https://via.placeholder.com/150',
        address: u.address || '',
        category: u.business_line || 'General',
        rating: u.rating ? Number(u.rating) : 0,
        latitude: u.latitude ? Number(u.latitude) : undefined,
        longitude: u.longitude ? Number(u.longitude) : undefined,
      }));

      // Fetch per-business products
      const fullData: Business[] = await Promise.all(
        mapped.map(async (biz) => {
          try {
            const res = await fetch(`${BASE_URL}get_products.php?business_id=${biz.id}`);
            const pdata = await res.json();

            const products: Product[] =
              pdata.success && Array.isArray(pdata.products)
                ? pdata.products.map((p: any) => ({
                    product_id: p.product_id,
                    name: p.name,
                    price: p.price,
                    category: p.category,
                    business_id: biz.id,
                    media: p.media,
                    business_name: biz.name,
                  }))
                : [];

            return {
              ...biz,
              products,
              productNames: products.map(p => (p.name ?? "").toLowerCase()),
              productCategories: products.map(p => (p.category ?? "").toLowerCase())
            };
          } catch {
            return { ...biz, products: [], productNames: [], productCategories: [] };
          }
        })
      );

      setBusinesses(fullData);
      setFilteredBusinesses(fullData);

      const flatProducts = fullData.flatMap(b => b.products || []);
      setAllProducts(flatProducts);

    } catch (e) {
      Alert.alert('Error', 'Unable to load marketplace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBusinesses(); }, []);

  useEffect(() => {
    AsyncStorage.getItem('username').then(v => v && setUsername(v));
  }, []);

  // ---------------------------
  // FETCH NEARBY BUSINESSES
  // ---------------------------
  const fetchNearby = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Allow location access.');
        return [];
      }

      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      setLoading(true);
      const res = await fetch(
        `${BASE_URL}/load_nearby_businesses.php?lat=${latitude}&lon=${longitude}`
      );
      const data = await res.json();

      if (data.success) {
        setNearbyData(data.businesses);
        return data.businesses;
      } else {
        setNearbyData([]);
        return [];
      }

    } catch (e) {
      Alert.alert('Error', 'Unable to fetch nearby.');
      return [];
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------
  // CATEGORY SELECTION
  // ---------------------------
  const onCategoryPress = async (cat: Category) => {
    if (cat === 'Nearby') {
      const newState = !nearbyActive;
      setNearbyActive(newState);

      if (newState) {
        const nearby = await fetchNearby();
        applyFilters(nearby);
      } else {
        setNearbyData(null);
        applyFilters();
      }

    } else {
      setSelectedCategory(cat);
      applyFilters();
    }
  };

  // ---------------------------
  // MAIN FILTER LOGIC (SAFE)
  // ---------------------------
  const applyFilters = (overrideData?: Business[]) => {
    const base = overrideData
      ? overrideData
      : nearbyActive && nearbyData
      ? nearbyData
      : businesses;

    const s = searchText.trim().toLowerCase();

    const filtered = base.filter(biz => {
      const bizName = (biz.name ?? "").toLowerCase();
      const bizCategory = (biz.category ?? "").toLowerCase();

      const productNames = Array.isArray(biz.productNames)
        ? biz.productNames
        : [];

      const productCategories = Array.isArray(biz.productCategories)
        ? biz.productCategories
        : [];

      const matchSearch =
        s === "" ||
        bizName.includes(s) ||
        bizCategory.includes(s) ||
        productNames.some(n => typeof n === "string" && n.includes(s)) ||
        productCategories.some(c => typeof c === "string" && c.includes(s));

      const matchCategory =
        selectedCategory === "All" ||
        (selectedCategory !== "Nearby" && biz.category === selectedCategory);

      const matchStars =
        selectedStars === 0 || Math.floor(biz.rating) === selectedStars;

      return matchSearch && matchCategory && matchStars;
    });

    setFilteredBusinesses(filtered);
  };

  // ---------------------------
  // SEARCH FILTER (Products)
  // ---------------------------
  useEffect(() => {
    const text = searchText.trim().toLowerCase();

    if (text.length === 0) {
      setFilteredProducts([]);
    } else {
      setFilteredProducts(
        allProducts.filter(
          p =>
            (p.name ?? "").toLowerCase().includes(text) ||
            (p.category ?? "").toLowerCase().includes(text)
        )
      );
    }

    applyFilters();

  }, [
    searchText,
    selectedCategory,
    selectedStars,
    nearbyActive,
    nearbyData,
    businesses
  ]);

  // ---------------------------
  // REFRESH
  // ---------------------------
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBusinesses();
    setNearbyActive(false);
    setNearbyData(null);
    setSelectedCategory('All');
    setSelectedStars(0);
    setSearchText('');
    setRefreshing(false);
  }, []);

  // ---------------------------
  // PRODUCT CARD
  // ---------------------------
const renderProductCard = ({ item }: { item: Product }) => (
  <TouchableOpacity
    style={styles.marketProductCard}
    activeOpacity={0.8}
    onPress={() =>
      navigation.navigate("ProductDetails", {
        product_id: item.product_id,
        name: item.name,
        price: item.price,
        category: item.category,
        media: item.media,
        username,
      })
    }
  >
    {item.media?.length ? (
      <Image source={{ uri: item.media[0] }} style={styles.marketProductImage} />
    ) : (
      <View style={[styles.marketProductImage, { backgroundColor: "#ddd" }]} />
    )}

    <View style={{ padding: 10 }}>
      <Text numberOfLines={1} style={styles.marketProductName}>{item.name}</Text>
      <Text style={styles.marketProductPrice}>₱{item.price}</Text>
    </View>
  </TouchableOpacity>
);

  // ---------------------------
  // BUSINESS CARD
  // ---------------------------
  const renderCard = ({ item }: { item: Business }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate('BusinessDetails', {
          id: item.id,
          name: item.name,
          image: item.image_url,
          address: item.address,
          username,
          category: item.category,
        })
      }
    >
      <Image source={{ uri: item.image_url }} style={[styles.cardImage, { height: 200 }]} />

      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>{item.name}</Text>

        <View style={styles.ratingRow}>
          {[...Array(5)].map((_, i) => (
            <Ionicons
              key={i}
              name={i < Math.floor(item.rating) ? 'star' : 'star-outline'}
              size={14}
              color="#FFD700"
            />
          ))}
          <Text style={styles.ratingText}>
            {Number(item.rating) ? Number(item.rating).toFixed(1) : '0.0'}
          </Text>
        </View>

        <Text style={styles.cardAddress}>{item.address}</Text>

        {nearbyActive && item.distance && (
          <Text style={styles.distanceText}>
            {item.distance.toFixed(2)} km away
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );

  // ---------------------------
  // UI OUTPUT
  // ---------------------------
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <ScrollView
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* TOP BAR */}
        <View style={styles.topBar}>
          <Image source={require('../../assets/images/logo.png')} style={styles.logo} />
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={18} color="gray" />
            <TextInput
              placeholder="Search..."
              style={styles.searchInput}
              value={searchText}
              onChangeText={setSearchText}
            />
          </View>
        </View>

        {/* CATEGORY FILTER */}
        <ScrollView
          ref={categoryScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categories.map(cat => {
            const isActive =
              (cat === 'Nearby' && nearbyActive) ||
              (cat === selectedCategory && cat !== 'Nearby');

            return (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryButton, isActive && styles.categoryActive]}
                onPress={() => onCategoryPress(cat)}
                onLayout={e => {
                  const x = e.nativeEvent.layout.x;
                  setCategoryLayouts(prev => ({ ...prev, [cat]: x }));
                }}
              >
                <Text style={[styles.categoryText, isActive && styles.categoryTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* STAR FILTER */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.categoryScroll, { paddingVertical: 6 }]}
        >
          {starOptions
            .filter(star => availableStars.includes(star))
            .map(star => {
              const isActive = selectedStars === star;

              return (
                <TouchableOpacity
                  key={star}
                  style={[styles.categoryButton, isActive && styles.categoryActive]}
                  onPress={() => setSelectedStars(prev => (prev === star ? 0 : star))}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {[...Array(star)].map((_, i) => (
                      <Ionicons
                        key={i}
                        name="star"
                        size={14}
                        color={isActive ? '#fff' : '#FFD700'}
                      />
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })}
        </ScrollView>

        {/* PRODUCT SECTION */}
        {searchText.trim().length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Products</Text>

            {filteredProducts.length === 0 ? (
              <Text style={{ marginLeft: 15, color: '#777' }}>No products found.</Text>
            ) : (
              <FlatList
                data={filteredProducts}
                renderItem={renderProductCard}
                keyExtractor={item => item.product_id.toString()}
                numColumns={2}
                scrollEnabled={false}
                contentContainerStyle={{ paddingHorizontal: 10 }}
                columnWrapperStyle={{ justifyContent: 'space-between' }}
              />
            )}
          </>
        )}

        {/* BUSINESS SECTION */}
        <Text style={styles.sectionTitle}>Businesses</Text>

        {loading ? (
          <View style={{ alignItems: 'center', marginTop: 20 }}>
            <ActivityIndicator size="large" color="#004225" />
          </View>
        ) : filteredBusinesses.length > 0 ? (
          <MasonryList
            data={filteredBusinesses}
            keyExtractor={(item, index) =>
              item?.id ? item.id.toString() : index.toString()
            }
            numColumns={2}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => renderCard({ item: item as Business })}
            contentContainerStyle={{ paddingBottom: 20 }}
          />
        ) : (
          <View style={styles.noResult}>
            <Text style={styles.noResultText}>No businesses found.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------
// STYLES
// ---------------------------
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#fff' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
  },

  logo: { width: 100, height: 30 },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eee',
    marginLeft: 10,
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
  },

  searchInput: { padding: 8, flex: 1 },

  categoryScroll: {
    paddingHorizontal: 10,
    paddingBottom: 5,
  },

  categoryButton: {
    borderColor: '#ccc',
    borderWidth: 1,
    height: 36,
    paddingHorizontal: 18,
    borderRadius: 18,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },

  categoryActive: {
    backgroundColor: '#004225',
    borderColor: '#004225',
  },

  categoryText: { color: '#000', fontSize: 14 },

  categoryTextActive: { color: '#fff', fontWeight: 'bold' },

  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
    paddingHorizontal: 15,
    color: '#004225',
  },
// PRODUCT CARDS MATCHING BUSINESS STYLE
marketProductCard: {
  flex: 1,
  margin: 6,
  backgroundColor: "#f9f9f9",
  borderRadius: 10,
  overflow: "hidden",
  elevation: 2,
  borderWidth: 1,
  borderColor: "#eee",
  width: "48%",
},

marketProductImage: {
  width: "100%",
  height: 200, // same height as business card image
  borderTopLeftRadius: 10,
  borderTopRightRadius: 10,
  resizeMode: "cover",
},

marketProductName: {
  fontSize: 14,
  fontWeight: "bold",
  color: "#000",
  marginBottom: 4,
},

marketProductPrice: {
  fontSize: 14,
  color: "#004225",
  fontWeight: "bold",
},


  // BUSINESS CARDS
  card: {
    flex: 1,
    margin: 6,
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    overflow: 'hidden',
    elevation: 2,
  },

  cardImage: {
    width: '100%',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },

  cardContent: { padding: 10 },

  cardTitle: { fontWeight: 'bold', fontSize: 14, marginBottom: 4 },

  cardAddress: { fontSize: 12, color: '#555', marginTop: 2 },

  distanceText: { fontSize: 12, color: '#004225', marginTop: 4 },

  ratingRow: { flexDirection: 'row', alignItems: 'center' },

  ratingText: { marginLeft: 4, fontSize: 12, color: '#444' },

  noResult: { alignItems: 'center', marginTop: 50 },

  noResultText: { fontSize: 16, color: '#999' },
});
