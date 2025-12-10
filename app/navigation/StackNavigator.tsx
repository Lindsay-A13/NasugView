import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { StatusBar } from 'react-native';

// Business Owner Screens
import BusinessCalendar from '../businessowner/BusinessCalendar';
import BusinessProfile from '../businessowner/BusinessProfile';
import InventoryScreen from '../businessowner/InventoryScreen';
import OrderDetails from '../businessowner/OrderDetails';
import OrdersList from '../businessowner/OrdersList';
import ProfessionalDashboard from '../businessowner/ProfessionalDashboard';

// Shared Screens
import Tabs from '../index';
import Login from '../login';
import MyCart from '../sections/MyCart';
import SettingsSection from '../sections/SettingsScreen';
import Signup from '../signup';

// User / Consumer Screens
import BusinessDetails from '../sections/BusinessDetails';
import EventCalendar from '../sections/EventCalendar';
import Orders from '../sections/Orders';
import ProductDetails from '../sections/ProductDetails';
import RecoverAccount from '../sections/RecoverAccount';
import Review from '../sections/Review';
import SubmitReview from '../sections/SubmitReview';
import SubmitReviewNo from '../sections/SubmitReviewNo';

export type RootStackParamList = {
  Login: undefined;
  Signup: undefined;

  Tabs: { username: string; profileImage?: string; coverImage?: string };
  Home2: { username: string; profileImage?: string; coverImage?: string };
  Profile: undefined;

  EventCalendar: undefined;
  BusinessCalendar: undefined;

  MyCart: { username?: string };
  Marketplace: undefined;
  Ureviews: { username: string };

  BusinessDetails: {
    id?: number;
    name: string;
    image: string;
    address: string;
    username: string;
    category?: string;
  };

  Review: {
    id: number;
    name?: string;
    image?: string;
    address?: string;
    username?: string;
    category?: string;
  };

  SubmitReview: {
    id: number;
    name: string;
    image: any;
    address: string;
    username: string;
    category?: string;
    fname: string;
    lname: string;
  };

  SubmitReviewNo: {
    id: number;
    name: string;
    image: string;
    address: string;
    username: string;
    category?: string;
    fname: string;
    lname: string;
  };

  BusinessProfile: undefined;

  ProfessionalDashboard: {
    username: string;
    profileImage?: string;
    coverImage?: string;
  };

  ProductDetails: {
    product_id: number;
    name: string;
    price: number;
    category: string;
    media: string[];
    username: string;
  };

  InventoryScreen: {
    username?: string;
    profileImage?: string;
    coverImage?: string;
    product_id?: number;
  };

  RecoverAccount: undefined;

  SettingsSection: undefined;
  Orders: undefined; // consumer orders

  OrdersList: undefined;

  OrderDetails: { reference_code: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function StackNavigator() {
  return (
    <>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="dark-content"
      />
      <Stack.Navigator
        initialRouteName="Login"
        screenOptions={{ headerShown: false }}
      >
        {/* Auth */}
        <Stack.Screen name="Login" component={Login} />
        <Stack.Screen name="Signup" component={Signup} />
        <Stack.Screen name="MyCart" component={MyCart} />

        <Stack.Screen
          name="RecoverAccount"
          component={RecoverAccount}
          options={{
            headerShown: true,
            title: 'Recover Account',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />

        {/* Tabs */}
        <Stack.Screen name="Tabs" component={Tabs} />

        {/* Event / Business Calendars */}
        <Stack.Screen name="EventCalendar" component={EventCalendar} />
        <Stack.Screen
          name="BusinessCalendar"
          component={BusinessCalendar}
          options={{
            headerShown: true,
            title: 'Business Calendar',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />

        {/* Business Details */}
        <Stack.Screen
          name="BusinessDetails"
          component={BusinessDetails}
          options={{ headerShown: true, title: 'Business Details' }}
        />

        {/* Product Details */}
        <Stack.Screen
          name="ProductDetails"
          component={ProductDetails}
          options={{
            headerShown: true,
            title: 'Product Details',
            headerStyle: { backgroundColor: '#fff' },
            headerTintColor: '#000',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />

        {/* Review Screens */}
        <Stack.Screen
          name="Review"
          component={Review}
          options={{ headerShown: true, title: 'Write a Review' }}
        />
        <Stack.Screen
          name="SubmitReview"
          component={SubmitReview}
          options={{
            headerShown: true,
            title: 'Submit a Review',
            headerStyle: { backgroundColor: '#fff' },
            headerTintColor: 'black',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
        <Stack.Screen
          name="SubmitReviewNo"
          component={SubmitReviewNo}
          options={{
            headerShown: true,
            title: 'Submit a Review',
            headerStyle: { backgroundColor: '#fff' },
            headerTintColor: 'black',
          }}
        />

        {/* Business Owner Screens */}
        <Stack.Screen
          name="BusinessProfile"
          component={BusinessProfile}
          options={{
            headerShown: true,
            title: 'Business Profile',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
          }}
        />

        <Stack.Screen
          name="ProfessionalDashboard"
          component={ProfessionalDashboard}
          options={{
            headerShown: true,
            title: 'Professional Dashboard',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
          }}
        />

        <Stack.Screen
          name="InventoryScreen"
          component={InventoryScreen}
          options={{
            headerShown: true,
            title: 'Inventory',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />

        {/* Business Owner Orders */}
        <Stack.Screen
          name="OrdersList"
          component={OrdersList}
          options={{
            headerShown: true,
            title: 'Orders List',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
        <Stack.Screen
          name="OrderDetails"
          component={OrderDetails}
          options={{
            headerShown: true,
            title: 'Order Details',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />

        {/* Settings Section */}
        <Stack.Screen
          name="SettingsSection"
          component={SettingsSection}
          options={{
            headerShown: true,
            title: 'Settings & Profile',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />

        {/* Consumer Orders */}
        <Stack.Screen
          name="Orders"
          component={Orders}
          options={{
            headerShown: true,
            title: 'My Orders',
            headerStyle: { backgroundColor: '#2e7d32' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: 'bold' },
          }}
        />
      </Stack.Navigator>
    </>
  );
}
