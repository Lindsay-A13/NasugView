import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BASE_URL } from '../utils/api';

interface Order {
  order_id: string;
  product_name: string;
  product_price: string;
  product_image: string | null;
  quantity: string;
  total_price: string;
  status: string;
  reference_code: string;
  created_at: string;
}

interface GroupedOrders {
  reference_code: string;
  orders: Order[];
}

const OrdersScreen = () => {
  const [groupedOrders, setGroupedOrders] = useState<GroupedOrders[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRefs, setExpandedRefs] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const storedUserId = await AsyncStorage.getItem('userId');
        if (!storedUserId) {
          console.log('⚠️ No userId found');
          setLoading(false);
          return;
        }

        const response = await fetch(`${BASE_URL}/load_orders.php?user_id=${storedUserId}`);
        const data = await response.json();

        if (data.success) {
          const grouped: { [key: string]: Order[] } = {};
          data.orders.forEach((order: Order) => {
            if (!grouped[order.reference_code]) {
              grouped[order.reference_code] = [];
            }
            grouped[order.reference_code].push(order);
          });

          const groupedArray: GroupedOrders[] = Object.keys(grouped).map((key) => ({
            reference_code: key,
            orders: grouped[key],
          }));

          setGroupedOrders(groupedArray);
        } else {
          console.log('❌ Failed to load orders:', data.message);
        }
      } catch (error) {
        console.error('Error loading orders:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  const toggleExpand = (refCode: string) => {
    setExpandedRefs((prev) => ({
      ...prev,
      [refCode]: !prev[refCode],
    }));
  };

  const renderProduct = (item: Order) => (
    <View key={item.order_id} style={styles.card}>
      {item.product_image ? (
        <Image
          source={{ uri: `${BASE_URL}/${item.product_image}` }}
          style={styles.image}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.image, { backgroundColor: '#ddd' }]} />
      )}
      <View style={styles.details}>
        <Text style={styles.name}>{item.product_name}</Text>
        <Text style={styles.price}>₱{item.product_price}</Text>
        <Text style={styles.quantity}>Quantity: {item.quantity}</Text>
        <Text style={styles.total}>Total: ₱{item.total_price}</Text>
        <Text style={styles.status}>{item.status}</Text>
      </View>
    </View>
  );

  const renderGroup = ({ item }: { item: GroupedOrders }) => {
    const isExpanded = expandedRefs[item.reference_code];
    const showViewMore = item.orders.length > 1 && !isExpanded;

    return (
      <View style={{ marginBottom: 20 }}>
        <Text style={styles.referenceCode}>Reference: {item.reference_code}</Text>
        {isExpanded
          ? item.orders.map(renderProduct)
          : renderProduct(item.orders[0])}
        {showViewMore && (
          <TouchableOpacity onPress={() => toggleExpand(item.reference_code)}>
            <Text style={styles.viewMore}>View More ({item.orders.length - 1} more)</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  if (groupedOrders.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 16, color: '#555' }}>You have no orders yet.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={groupedOrders}
      keyExtractor={(item) => item.reference_code}
      renderItem={renderGroup}
      contentContainerStyle={{ padding: 10 }}
    />
  );
};

const styles = StyleSheet.create({
  referenceCode: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 10,
    color: '#333',
  },
  viewMore: {
    color: 'green', // changed to green
    fontWeight: 'bold',
    marginTop: 5,
    marginLeft: 10,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginBottom: 10,
    borderRadius: 10,
    overflow: 'hidden',
    elevation: 2,
  },
  image: {
    width: 100,
    height: 100,
  },
  details: {
    flex: 1,
    padding: 10,
  },
  name: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  price: {
    color: '#333',
    marginTop: 5,
  },
  quantity: {
    color: '#666',
    marginTop: 3,
  },
  total: {
    color: '#000',
    fontWeight: 'bold',
    marginTop: 5,
  },
  status: {
    color: 'red', // changed to red
    marginTop: 3,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default OrdersScreen;
