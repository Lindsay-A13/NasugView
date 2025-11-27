import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GestureHandlerRootView, Swipeable } from 'react-native-gesture-handler';
import { BASE_URL } from '../utils/api';

interface CartItem { 
  cart_id: number;
  product_id: number;
  name: string;
  price: number;
  media: string[];
  quantity: number;
}

export default function MyCart() {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<number[]>([]);
  const [user, setUser] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [referenceCode, setReferenceCode] = useState('');
  const navigation = useNavigation<any>();

  useEffect(() => {
    const fetchUserAndCart = async () => {
      try {
        const userData = await AsyncStorage.getItem('user');
        if (userData) {
          const parsedUser = JSON.parse(userData);
          setUser(parsedUser);
          fetchCart(parsedUser.id);
        } else {
          Alert.alert('Login Required', 'Please login first to view your cart.');
        }
      } catch (error) {
        console.error('⚠️ Error fetching user data:', error);
      }
    };
    fetchUserAndCart();
  }, []);

  const fetchCart = async (userId: number) => {
    try {
      const response = await fetch(`${BASE_URL}/get_cart.php?user_id=${userId}`);
      const json = await response.json();
      if (json.success) {
        const fixedCart = json.cart.map((item: CartItem) => {
          let mediaArray: string[] = [];
          if (item.media) {
            if (typeof item.media === 'string') {
              try {
                mediaArray = JSON.parse(item.media);
              } catch {
                mediaArray = [];
              }
            } else {
              mediaArray = item.media;
            }
            mediaArray = mediaArray.map((m) =>
              m.startsWith('http') ? m : `${BASE_URL}/uploads/${m.replace('uploads/', '')}`
            );
          }
          return { ...item, media: mediaArray };
        });
        setCartItems(fixedCart);
      } else {
        setCartItems([]);
      }
    } catch (error) {
      console.error('⚠️ Error loading cart:', error);
    }
  };

  const removeItem = async (cartId: number) => {
    try {
      const response = await fetch(`${BASE_URL}/remove_from_cart.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cart_id: cartId }),
      });
      const json = await response.json();
      if (json.success) setCartItems(cartItems.filter((item) => item.cart_id !== cartId));
      else Alert.alert('Error', 'Failed to remove item.');
    } catch (error) {
      console.error('⚠️ Error removing item:', error);
    }
  };

  const toggleSelect = (cartId: number) => {
    setSelectedItems((prev) =>
      prev.includes(cartId) ? prev.filter((id) => id !== cartId) : [...prev, cartId]
    );
  };

  const updateQuantity = (cartId: number, change: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.cart_id === cartId) {
            const newQty = item.quantity + change;
            if (newQty <= 0) {
              removeItem(cartId);
              setSelectedItems((sel) => sel.filter((id) => id !== cartId));
              return null;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const calculateTotal = () => {
    return cartItems
      .filter((item) => selectedItems.includes(item.cart_id))
      .reduce((sum, item) => sum + item.price * item.quantity, 0)
      .toFixed(2);
  };

 const confirmOrder = async () => {
  if (!user) {
    Alert.alert('Login Required', 'Please login first to place an order.');
    return;
  }

  if (selectedItems.length === 0) {
    Alert.alert('No Items Selected', 'Please select items to order.');
    return;
  }

  const batchCode = 'ORD-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  setReferenceCode(batchCode);

  const orderData = cartItems
    .filter((item) => selectedItems.includes(item.cart_id))
    .map((item) => ({
      user_id: user.id,
      product_id: item.product_id,
      quantity: item.quantity,
      price: item.price,
      batch_code: batchCode,
    }));

  try {
    const response = await fetch(`${BASE_URL}place_order.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orders: orderData }),
    });

    // Get raw response text
    const rawText = await response.text();
    console.log("📦 RAW place_order.php response:", rawText);

    // Attempt JSON parsing
    let json;
    try {
      json = JSON.parse(rawText);
    } catch {
      Alert.alert("Server Error", "The server returned an invalid response.\n\nCheck console logs.");
      console.log("❌ JSON PARSE FAILED. Raw text:", rawText);
      return;
    }

    // Successful order
    if (json.success) {
      setModalVisible(true);
      setCartItems(prev => prev.filter(item => !selectedItems.includes(item.cart_id)));
      setSelectedItems([]);
      return;
    }

    // Error handled by PHP
    Alert.alert("Error", json.message || "Order failed.");
    console.log("❌ SERVER ERROR:", json);

  } catch (error) {
    console.log("⚠️ NETWORK/REQUEST ERROR:", error);
    Alert.alert("Network Error", "Unable to confirm order. Try again.");
  }
};



  const renderRightActions = (cartId: number) => {
    return (
      <TouchableOpacity style={styles.deleteBtn} onPress={() => removeItem(cartId)}>
        <Text style={styles.deleteText}>Delete</Text>
      </TouchableOpacity>
    );
  };

  const renderItem = ({ item }: { item: CartItem }) => {
    const isSelected = selectedItems.includes(item.cart_id);

    return (
      <Swipeable renderRightActions={() => renderRightActions(item.cart_id)}>
        <View style={[styles.cartItem]}>
          <TouchableOpacity
            onPress={() => toggleSelect(item.cart_id)}
            style={[styles.checkbox, isSelected && styles.checkedBox]}
          >
            {isSelected && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <Image
            source={
              item.media?.[0]
                ? { uri: item.media[0] }
                : { uri: 'https://via.placeholder.com/80' }
            }
            style={styles.image}
          />

          <View style={styles.info}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.price}>₱{item.price}</Text>

            <View style={styles.qtyContainer}>
              <TouchableOpacity
                onPress={() => updateQuantity(item.cart_id, -1)}
                style={styles.qtyButton}
              >
                <Text style={styles.qtyText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.qtyNumber}>{item.quantity}</Text>
              <TouchableOpacity
                onPress={() => updateQuantity(item.cart_id, 1)}
                style={styles.qtyButton}
              >
                <Text style={styles.qtyText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Swipeable>
    );
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <View style={styles.headerContainer}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Cart</Text>
        </View>

        {user ? (
          cartItems.length > 0 ? (
            <>
              <FlatList
                data={cartItems}
                keyExtractor={(item) => item.cart_id.toString()}
                renderItem={renderItem}
                contentContainerStyle={{ paddingBottom: 180, paddingTop: 10 }}
              />

              <View style={styles.footer}>
                <Text style={styles.totalText}>Total: ₱{calculateTotal()}</Text>
                <TouchableOpacity style={styles.confirmBtn} onPress={confirmOrder}>
                  <Text style={styles.confirmText}>Checkout</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Your cart is empty.</Text>
              <Text style={styles.emptySubText}>Add items to get started!</Text>
            </View>
          )
        ) : (
          <Text style={styles.loginMsg}>Please login to view your cart.</Text>
        )}

        {/* Confirmation Modal */}
        <Modal
          transparent
          animationType="fade"
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalMessage}>Your order has been confirmed</Text>
              <Text style={styles.modalCode}>{referenceCode}</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.modalButton}
              >
                <Text style={styles.modalButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 16,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: '#ccc',
  },
  backBtn: { paddingRight: 12, paddingVertical: 8 },
  backText: { fontSize: 29, color: '#000', fontWeight: 'bold' },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#000' },
  cartItem: {
    flexDirection: 'row',
    backgroundColor: '#f2f2f2',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    padding: 8,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#ccc',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedBox: {
    borderColor: '#2e7d32',
    backgroundColor: '#2e7d32',
  },
  checkmark: { color: '#fff', fontWeight: 'bold' },
  image: { width: 80, height: 80, borderRadius: 10 },
  info: { flex: 1, marginLeft: 12 },
  name: { fontSize: 16, fontWeight: 'bold' },
  price: { fontSize: 14, color: '#333' },
  qtyContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  qtyButton: {
    backgroundColor: '#2e7d32',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  qtyText: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
  qtyNumber: { marginHorizontal: 12, fontSize: 16 },
  deleteBtn: {
    backgroundColor: '#e74c3c',
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    marginVertical: 6,
    borderRadius: 10,
  },
  deleteText: { color: '#fff', fontWeight: 'bold' },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
  },
  totalText: { fontSize: 20, fontWeight: 'bold' },
  confirmBtn: {
    backgroundColor: '#2e7d32',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  confirmText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  loginMsg: { textAlign: 'center', marginTop: 30, fontSize: 16, color: '#888' },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  emptyText: {
    fontSize: 20,
    color: '#888',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  emptySubText: {
    fontSize: 16,
    color: '#aaa',
    textAlign: 'center',
    marginTop: 4,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  modalMessage: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalCode: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#2e7d32',
    textAlign: 'center',
    marginBottom: 24,
  },
  modalButton: {
    backgroundColor: '#2e7d32',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
