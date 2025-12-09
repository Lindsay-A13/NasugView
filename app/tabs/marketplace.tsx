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
  'Cafes',
] as const;

type Category = (typeof categories)[number];

type ProductSort = 'price_asc' | 'price_desc';

type Product = {
  product_id: number;
  name: string;
  price: number;
  category: string;
  business_id: number;
  media: string[];

  business_name?: string;
  business_address?: string;
  distance?: number;

  average_rating?: number;
  review_count?: number;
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
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [selectedStars, setSelectedStars] = useState(0);
  const [nearbyActive, setNearbyActive] = useState(false);

  const [username, setUsername] = useState('');
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [filteredBusinesses, setFilteredBusinesses] = useState<Business[]>([]);

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);

  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [nearbyData, setNearbyData] = useState<Business[] | null>(null);

  const [productSort, setProductSort] = useState<ProductSort>('price_asc');
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
const hasSearch = searchText.trim().length > 0;

  const starOptions = [1, 2, 3, 4, 5];

  const categoryScrollRef = useRef<ScrollView>(null);
  const [categoryLayouts, setCategoryLayouts] =
    useState<{ [key: string]: number }>({});

  const availableStars = Array.from(
    new Set(
      businesses.map(b => Math.floor(Number(b.rating))).filter(r => r > 0),
    ),
  ).sort((a, b) => a - b);

  // ---------------------------
  // FETCH BUSINESSES + PRODUCTS
  // ---------------------------
  const fetchBusinesses = async () => {
    try {
      setLoading(true);

      const res = await fetch(`${BASE_URL}/load_business_owners.php`);
      const data = await res.json();
      if (!data.success) return;

      const mapped: Business[] = data.users.map((u: any) => ({
        id: Number(u.id),
        name: u.businessname || `${u.fname} ${u.lname}`,
        image_url: u.image ? `${BASE_URL}/${u.image}` : '',
        address: u.address ?? '',
        category: u.business_line ?? 'General',
        rating: Number(u.rating ?? 0),
        latitude: u.latitude ? Number(u.latitude) : undefined,
        longitude: u.longitude ? Number(u.longitude) : undefined,
      }));

      const fullData: Business[] = await Promise.all(
        mapped.map(async biz => {
          try {
            const res = await fetch(
              `${BASE_URL}get_products.php?business_id=${biz.id}`,
            );
            const pdata = await res.json();

            const products: Product[] =
              pdata.success && Array.isArray(pdata.products)
                ? pdata.products.map((p: any) => ({
                    product_id: Number(p.product_id),
                    name: p.name,
                    price: Number(p.price),
                    category: p.category,
                    business_id: biz.id,
                    media: Array.isArray(p.media)
                      ? p.media
                      : p.media
                      ? [p.media]
                      : [],
                    business_name: biz.name,
                    business_address: biz.address,
                    average_rating: Number(p.average_rating ?? 0),
                    review_count: Number(p.review_count ?? 0),
                  }))
                : [];

            return {
              ...biz,
              products,
              productNames: products.map(p =>
                (p.name ?? '').toLowerCase(),
              ),
              productCategories: products.map(p =>
                (p.category ?? '').toLowerCase(),
              ),
            };
          } catch {
            return {
              ...biz,
              products: [],
              productNames: [],
              productCategories: [],
            };
          }
        }),
      );

      setBusinesses(fullData);
      setFilteredBusinesses(fullData);

      const flatProducts = fullData.flatMap(b => b.products || []);
      setAllProducts(flatProducts);
    } catch (err) {
      Alert.alert('Error', 'Unable to load marketplace');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBusinesses();
  }, []);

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
        `${BASE_URL}/load_nearby_businesses.php?lat=${latitude}&lon=${longitude}`,
      );
      const data = await res.json();

     if (data.success) {
  // 1) Build a map: business_id → distance (from PHP)
  const distanceMap = new Map<number, number>();
  data.businesses.forEach((b: any) => {
    const id = Number(b.id);
    const dist = Number(b.distance);
    if (!isNaN(id) && !isNaN(dist)) {
      distanceMap.set(id, dist);
    }
  });

  // 2) Use the existing `businesses` array (same as All tab)
  //    so category / products / etc. are identical
  const nearbyFull: Business[] = businesses
    .filter(biz => distanceMap.has(biz.id))
    .map(biz => ({
      ...biz,
      distance: distanceMap.get(biz.id)!,
    }));

  setNearbyData(nearbyFull);
  return nearbyFull;
} else {
  setNearbyData([]);
  return [];
}

    } catch (e) {
      Alert.alert('Error', 'Unable to fetch nearby businesses.');
      return [];
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------
  // CATEGORY SELECT
  // ---------------------------
  const onCategoryPress = async (cat: Category) => {
    if (cat === 'Nearby') {
      const newState = !nearbyActive;
      setNearbyActive(newState);
      setSelectedStars(0);

      if (newState) {
        const near = await fetchNearby();
        applyFilters(near);
      } else {
        setNearbyData(null);
        applyFilters();
      }
      return;
    }

    setSelectedCategory(cat);
    applyFilters();
  };

// ---------------------------
// BUSINESS FILTERS
// ---------------------------
const applyFilters = (overrideData?: Business[]) => {
  const base =
    overrideData ??
    (nearbyActive && nearbyData ? nearbyData : businesses);

  const s = searchText.trim().toLowerCase();

  const filtered = base.filter((biz: any) => {
    const bizName = (biz.name ?? '').toLowerCase();
    const bizCategory = (biz.category ?? '').toLowerCase();

    const productNames = biz.productNames ?? [];
    const productCats = biz.productCategories ?? [];

    const matchSearch =
      s === '' ||
      bizName.includes(s) ||
      bizCategory.includes(s) ||
      productNames.some((n: string) => n.includes(s)) ||
      productCats.some((c: string) => c.includes(s));

    const matchCategory =
      selectedCategory === 'All' ||
      selectedCategory === 'Nearby' ||
      (biz.category &&
        biz.category.toLowerCase() === selectedCategory.toLowerCase());

    const matchStars =
      selectedStars === 0 ||
      Math.floor(Number(biz.rating)) === selectedStars;

    return matchSearch && matchCategory && matchStars;
  });

  setFilteredBusinesses(filtered as Business[]);
};


  // ---------------------------
  // PRODUCT FILTER + SORT
  // ---------------------------
  useEffect(() => {
    const text = searchText.trim().toLowerCase();
    let results: Product[] = [];

    const productRatingMap = new Map<number, number>();
    allProducts.forEach(p =>
      productRatingMap.set(
        p.product_id,
        Math.floor(Number(p.average_rating ?? 0)),
      ),
    );

    // NEARBY MODE
    if (nearbyActive && nearbyData && nearbyData.length > 0) {
      const distanceMap = new Map<number, number>();
      nearbyData.forEach(b =>
        distanceMap.set(Number(b.id), Number(b.distance)),
      );

      results = allProducts
        .filter(p => distanceMap.has(p.business_id))
        .map(p => ({
          ...p,
          distance: distanceMap.get(p.business_id),
        }));

      if (text.length > 0) {
        results = results.filter(
          p =>
            (p.name ?? '').toLowerCase().includes(text) ||
            (p.category ?? '').toLowerCase().includes(text),
        );
      }
    } else {
      // NORMAL MODE
      results = [...allProducts];

      if (text.length > 0) {
        results = results.filter(
          p =>
            (p.name ?? '').toLowerCase().includes(text) ||
            (p.category ?? '').toLowerCase().includes(text),
        );
      }
    }

    // PRODUCT STAR FILTER (by product rating)
    if (selectedStars > 0) {
      results = results.filter(p => {
        const pr = productRatingMap.get(p.product_id) || 0;
        return pr === selectedStars;
      });
    }

    // SORT BY PRICE
    if (productSort === 'price_asc') {
      results = [...results].sort(
        (a, b) => Number(a.price) - Number(b.price),
      );
    } else if (productSort === 'price_desc') {
      results = [...results].sort(
        (a, b) => Number(b.price) - Number(a.price),
      );
    }

    setFilteredProducts(results);
    applyFilters();
  }, [
    searchText,
    nearbyActive,
    nearbyData,
    productSort,
    selectedStars,
    selectedCategory,
    businesses,
    allProducts,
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
    setProductSort('price_asc');
    setSortDropdownOpen(false);
    setRefreshing(false);
  }, []);

  // ---------------------------
  // PRODUCT CARD
  // ---------------------------
  const renderProductCard = ({ item }: { item: Product }) => {
    const biz = businesses.find(b => b.id === item.business_id);
    const address = item.business_address ?? biz?.address ?? '';

    let distance: number | undefined = undefined;
    if (nearbyActive) {
      const d = item.distance ?? biz?.distance;
      if (typeof d === 'number' && !isNaN(d)) distance = d;
    }

    const formattedPrice = Number(item.price).toFixed(2);

    const stars = Math.round(item.average_rating ?? 0);
    const starIcons = [...Array(5)].map((_, i) => (
      <Ionicons
        key={i}
        name={i < stars ? 'star' : 'star-outline'}
        size={13}
        color="#FFD700"
        style={{ marginRight: 1 }}
      />
    ));

    return (
      <TouchableOpacity
        style={styles.marketProductCard}
        activeOpacity={0.8}
        onPress={() =>
          navigation.navigate('ProductDetails', {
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
          <Image
            source={{ uri: item.media[0] }}
            style={styles.marketProductImage}
          />
        ) : (
          <View
            style={[styles.marketProductImage, { backgroundColor: '#ddd' }]}
          />
        )}

        <View style={{ padding: 10 }}>
          <Text numberOfLines={1} style={styles.marketProductName}>
            {item.name}
          </Text>

          {item.business_name && (
            <Text numberOfLines={1} style={styles.marketProductBusiness}>
              {item.business_name}
            </Text>
          )}

          <Text style={styles.marketProductPrice}>₱{formattedPrice}</Text>

          {(item.average_rating ?? 0) > 0 && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginTop: 2,
                marginBottom: 3,
              }}
            >
              {starIcons}
              <Text style={{ fontSize: 11, color: '#555', marginLeft: 4 }}>
                {(item.average_rating ?? 0).toFixed(1)} ({item.review_count})
              </Text>
            </View>
          )}

          {!!address && (
            <Text numberOfLines={1} style={styles.marketProductAddress}>
              {address}
            </Text>
          )}

          {typeof distance === 'number' && (
            <Text style={styles.marketProductDistance}>
              {distance.toFixed(2)} km away
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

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
      <Image
        source={{ uri: item.image_url }}
        style={[styles.cardImage, { height: 200 }]}
      />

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
            {Number(item.rating).toFixed(1)}
          </Text>
        </View>

        <Text style={styles.cardAddress}>{item.address}</Text>

        {nearbyActive && typeof item.distance === 'number' && (
          <Text style={styles.distanceText}>
            {item.distance.toFixed(2)} km away
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );

  // ---------------------------
  // UI
  // ---------------------------
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <ScrollView
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* TOP BAR */}
        <View style={styles.topBar}>
          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.logo}
          />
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
                style={[
                  styles.categoryButton,
                  isActive && styles.categoryActive,
                ]}
                onPress={() => onCategoryPress(cat)}
                onLayout={e => {
                  const x = e.nativeEvent.layout.x;
                  setCategoryLayouts(prev => ({ ...prev, [cat]: x }));
                }}
              >
                <Text
                  style={[
                    styles.categoryText,
                    isActive && styles.categoryTextActive,
                  ]}
                >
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
          contentContainerStyle={[
            styles.categoryScroll,
            { paddingVertical: 0, paddingBottom: 0 },
          ]}
        >
          {starOptions
            .filter(star => availableStars.includes(star))
            .map(star => {
              const isActive = selectedStars === star;
              return (
                <TouchableOpacity
                  key={star}
                  style={[
                    styles.categoryButton,
                    isActive && styles.categoryActive,
                  ]}
                  onPress={() =>
                    setSelectedStars(prev => (prev === star ? 0 : star))
                  }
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

     {/* PRODUCTS (only show when searching) */}
{hasSearch && (
  <>
    {/* PRODUCTS HEADER */}
    <View style={styles.productsHeaderRow}>
      <Text style={styles.sectionTitle}>Products</Text>

      <View style={styles.sortDropdownWrapper}>
        <TouchableOpacity
          style={styles.sortDropdownButton}
          onPress={() => setSortDropdownOpen(prev => !prev)}
          activeOpacity={0.8}
        >
          <Ionicons
            name={productSort === 'price_desc' ? 'arrow-up' : 'arrow-down'}
            size={14}
            color="#004225"
            style={{ marginRight: 4 }}
          />
          <Text style={styles.sortDropdownText}>
            {productSort === 'price_desc'
              ? 'Price (High to Low)'
              : 'Price (Low to High)'}
          </Text>
          <Ionicons
            name={sortDropdownOpen ? 'chevron-up' : 'chevron-down'}
            size={16}
            color="#004225"
            style={{ marginLeft: 4 }}
          />
        </TouchableOpacity>

        {sortDropdownOpen && (
          <View style={styles.sortDropdownMenu}>
            <TouchableOpacity
              style={styles.sortDropdownItem}
              onPress={() => {
                setProductSort('price_asc');
                setSortDropdownOpen(false);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="arrow-down"
                  size={14}
                  color="#004225"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.sortDropdownItemText}>
                  Price (Low to High)
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sortDropdownItem}
              onPress={() => {
                setProductSort('price_desc');
                setSortDropdownOpen(false);
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons
                  name="arrow-up"
                  size={14}
                  color="#004225"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.sortDropdownItemText}>
                  Price (High to Low)
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>

    {/* PRODUCT LIST */}
    {filteredProducts.length === 0 ? (
      <Text style={{ marginLeft: 15, color: '#777' }}>
        No products found.
      </Text>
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

  productsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    marginTop: 4,
    marginBottom: 8,
  },

  sortDropdownWrapper: { position: 'relative' },

  sortDropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fff',
  },

  sortDropdownText: {
    fontSize: 12,
    color: '#004225',
    fontWeight: '600',
  },

  sortDropdownMenu: {
    position: 'absolute',
    top: 30,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    paddingVertical: 4,
    minWidth: 160,
    elevation: 4,
    zIndex: 10,
  },

  sortDropdownItem: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  sortDropdownItemText: {
    fontSize: 12,
    color: '#333',
  },

  marketProductCard: {
    flex: 1,
    margin: 6,
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    overflow: 'hidden',
    elevation: 2,
    borderWidth: 1,
    borderColor: '#eee',
    width: '48%',
  },

  marketProductImage: {
    width: '100%',
    height: 200,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    resizeMode: 'cover',
  },

  marketProductName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 2,
  },

  marketProductBusiness: {
    fontSize: 11,
    color: '#555',
    marginBottom: 4,
  },

  marketProductPrice: {
    fontSize: 14,
    color: '#004225',
    fontWeight: 'bold',
    marginBottom: 2,
  },

  marketProductAddress: {
    fontSize: 11,
    color: '#555',
  },

  marketProductDistance: {
    fontSize: 11,
    color: '#004225',
    marginTop: 2,
  },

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

  noResult: {
    alignItems: 'center',
    marginTop: 50,
  },

  noResultText: {
    fontSize: 16,
    color: '#999',
  },
});
