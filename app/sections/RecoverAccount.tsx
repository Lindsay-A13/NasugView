import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { RootStackParamList } from '../navigation/StackNavigator';
import { BASE_URL } from '../utils/api';

type NavProp = NativeStackNavigationProp<RootStackParamList, 'RecoverAccount'>;

const RecoverAccount = () => {
  const navigation = useNavigation<NavProp>();

  const [step, setStep] = useState<'identifier' | 'code'>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async () => {
    if (!identifier.trim()) {
      Alert.alert('Missing Information', 'Please enter your email or username.');
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(`${BASE_URL}request_recover_account.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier }),
      });

      const text = await res.text();
      console.log('🔁 request_recover_account RAW response:', text);

      let data: any;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error('❌ JSON parse error on request_recover_account:', e);
        Alert.alert(
          'Server Error',
          'Unexpected server response while requesting recovery code.',
        );
        return;
      }

      if (data.success) {
        Alert.alert(
          'Code Sent',
          'A recovery code has been sent to your registered email address.',
        );
        setStep('code');
      } else {
        Alert.alert('Error', data.message || 'Unable to process recovery request.');
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!code.trim()) {
      Alert.alert('Missing Code', 'Please enter the recovery code you received.');
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(`${BASE_URL}verify_recover_account.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, code }),
      });

      const text = await res.text();
      console.log('✅ verify_recover_account RAW response:', text);

      let data: any;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error('❌ JSON parse error on verify_recover_account:', e);
        Alert.alert(
          'Server Error',
          'Unexpected server response while verifying the code.',
        );
        return;
      }

      if (data.success) {
        Alert.alert('Account Restored', 'Your account has been restored. You can now log in.', [
          {
            text: 'OK',
            onPress: () => {
              navigation.navigate('Login');
            },
          },
        ]);
      } else {
        Alert.alert('Error', data.message || 'Invalid or expired code.');
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    navigation.navigate('Login');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0} // adjust if header height changes
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.logo}
          />

          <Text style={styles.title}>Recover Your Account</Text>
          <Text style={styles.subtitle}>
            {step === 'identifier'
              ? 'If you previously deleted your account, you can restore it using your email or username.'
              : 'Enter the 6-digit recovery code sent to your email to restore your account.'}
          </Text>

          {step === 'identifier' ? (
            <>
              <Text style={styles.label}>Email or Username</Text>
              <TextInput
                style={styles.input}
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="Enter your email or username"
                placeholderTextColor="#888"
                autoCapitalize="none"
                returnKeyType="done"
              />

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleRequestCode}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryButtonText}>Send Recovery Code</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.label}>Email or Username</Text>
              <TextInput
                style={[styles.input, { marginBottom: 10 }]}
                value={identifier}
                editable={false}
              />

              <Text style={styles.label}>Recovery Code</Text>
              <TextInput
                style={styles.input}
                value={code}
                onChangeText={setCode}
                placeholder="Enter 6-digit code"
                placeholderTextColor="#888"
                keyboardType="number-pad"
                maxLength={6}
                returnKeyType="done"
              />

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleVerifyCode}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryButtonText}>Verify & Restore</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => setStep('identifier')}
                disabled={loading}
              >
                <Text style={styles.secondaryButtonText}>Change email/username</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity style={styles.backLogin} onPress={handleBackToLogin}>
            <Text style={styles.backLoginText}>← Back to Login</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default RecoverAccount;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f4f7',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#fff',
    width: '100%',
    borderRadius: 16,
    padding: 24,
    elevation: 8,
    alignItems: 'center',
  },
  logo: {
    width: 160,
    height: 70,
    resizeMode: 'contain',
    marginBottom: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0b0a0a',
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#555',
    textAlign: 'center',
    marginBottom: 18,
  },
  label: {
    width: '100%',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 5,
    color: '#333',
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fafafa',
    color: '#333',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 14,
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: '#2e7d32',
    paddingVertical: 12,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButton: {
    marginTop: 10,
  },
  secondaryButtonText: {
    color: '#0066cc',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  backLogin: {
    marginTop: 16,
  },
  backLoginText: {
    fontSize: 13,
    color: '#555',
    textDecorationLine: 'underline',
  },
});
