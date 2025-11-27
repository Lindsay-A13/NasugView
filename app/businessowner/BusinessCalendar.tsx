import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { AppEvent, EventRegistrationPayload, fetchEvents, fetchRegistrationOptions, submitEventRegistration } from '../utils/api';

export default function EventCalendar() {
  const [selectedDate, setSelectedDate] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [regModalVisible, setRegModalVisible] = useState(false);
  const [registerTarget, setRegisterTarget] = useState<AppEvent | null>(null);
  // Form state
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [invitedBy, setInvitedBy] = useState('');
  const [sex, setSex] = useState('');
  const [age, setAge] = useState('');
  const [socialClass, setSocialClass] = useState('');
  const [ofw, setOfw] = useState('');
  const [residence, setResidence] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [designation, setDesignation] = useState('');
  const [designationOther, setDesignationOther] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [ecommerce, setEcommerce] = useState('');
  const [ecommerceOther, setEcommerceOther] = useState('');
  const [ecommerceOptions, setEcommerceOptions] = useState<string[]>([
    'YES, Facebook page',
    'YES, Lazada/Shopee/Zalora',
    'YES, Other online platform',
    'NO',
    'Other',
  ]);
  const [questions, setQuestions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{[k:string]: string}>({});
  const navigation = useNavigation();
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  

  const today = new Date();

  const loadEvents = async () => {
    try {
      setLoading(true); setError(null);
      const res = await fetchEvents();
      if (!res.success) {
        setError(res.message || 'Failed to load events');
        setEvents([]);
      } else {
        setEvents(Array.isArray(res.data) ? res.data : []);
        console.log('📊 BusinessCalendar events count:', Array.isArray(res.data) ? res.data.length : 'non-array');
      }
    } catch (e: any) {
      setError(e.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadEvents(); }, []);

  

  const eventMap = useMemo(() => {
    const map: { [date: string]: AppEvent[] } = {};
    events.forEach(ev => {
      const d = (ev.date || (ev.start_at ? ev.start_at.substring(0,10) : null));
      if (!d) return;
      if (!map[d]) map[d] = [];
      map[d].push(ev);
    });
    return map;
  }, [events]);

  const markedDates: { [date: string]: any } = {};
  const now = new Date();
  const todayMidnight = new Date(); todayMidnight.setHours(0,0,0,0);
  const parseDateTime = (s?: string): Date | null => {
    if (!s) return null;
    const t = s.includes('T') ? s : s.replace(' ', 'T');
    const d = new Date(t);
    return isNaN(d.getTime()) ? null : d;
  };
  Object.keys(eventMap).forEach(date => {
    const list = eventMap[date] || [];
    const dateObj = new Date(date + 'T00:00:00');
    // Green if ANY event on that date hasn't finished yet
    let isPending = false;
    for (const ev of list) {
      const end = parseDateTime(ev.end_at);
      const start = parseDateTime(ev.start_at);
      if (end && end > now) { isPending = true; break; }
      if (!end && start && start > now) { isPending = true; break; }
    }
    // If no time info, assume future or today means pending
    if (!isPending) {
      if (dateObj >= todayMidnight) isPending = true;
    }
    markedDates[date] = {
      marked: true,
      dotColor: isPending ? '#1D9D65' : 'gray',
      selected: true,
      selectedColor: isPending ? '#1D9D65' : '#d3d3d3'
    };
  });

  

  const handleDayPress = (day: any) => {
    const date = day.dateString;
    if (eventMap[date]?.length) {
      setSelectedDate(date);
      setModalVisible(true);
    }
  };

  const selectedEvents = eventMap[selectedDate] || [];

  const getRegistrationUrl = (ev: AppEvent): string | null => {
    const possibleSources: (string | undefined)[] = [
      (ev as any).formURL,
      (ev as any).form_url,
      (ev as any).registration_url,
      ev.remark,
    ];
    const url = possibleSources.find(src => typeof src === 'string' && /https?:\/\//i.test(src || ''));
    return url || null;
  };

  const handleRegister = (ev: AppEvent) => {
    setRegisterTarget(ev);
    setRegModalVisible(true);
    setModalVisible(false);
    // reset form each time
    setEmail('');
    setFullName('');
    setInvitedBy('');
    setSex('');
    setAge('');
    setSocialClass('');
    setOfw('');
    setResidence('');
    setBusinessName('');
    setBusinessAddress('');
    setDesignation('');
    setDesignationOther('');
    setContactNumber('');
    setEcommerce('');
    setEcommerceOther('');
    setQuestions('');
  };

  const extractField = (text?: string, label?: string): string | null => {
    if (!text || !label) return null;
    const re = new RegExp(`${label}\\s*:\\s*(.+)`, 'i');
    const m = text.match(re);
    return m ? m[1].trim() : null;
  };

  const formatSchedule = (ev?: AppEvent | null): string => {
    if (!ev) return '';
    const dateStr = ev.date || (ev.start_at ? ev.start_at.substring(0,10) : undefined);
    const dateObj = dateStr ? new Date(dateStr) : null;
    const day = dateObj ? String(dateObj.getDate()).padStart(2, '0').replace(/^0/, '') : '';
    const month = dateObj ? dateObj.toLocaleString('en-US', { month: 'short' }) : '';
    const year = dateObj ? String(dateObj.getFullYear()) : '';
    const weekday = dateObj ? dateObj.toLocaleString('en-US', { weekday: 'long' }).toUpperCase() : '';

    const fmtTime = (dt?: string) => {
      if (!dt) return undefined;
      const t = dt.split(' ')[1] || dt;
      const [hStr, mStr] = (t.split(':') as string[]);
      let h = parseInt(hStr, 10);
      const m = parseInt(mStr || '0', 10);
      if (isNaN(h)) return undefined;
      const isPM = h >= 12;
      const hh = ((h + 11) % 12) + 1;
      const mm = String(m).padStart(2, '0');
      const suffix = (isPM && hh === 12) ? 'NN' : (isPM ? 'PM' : 'AM');
      return `${hh}:${mm}${suffix}`;
    };

    const startT = fmtTime(ev.start_at);
    const endT = fmtTime(ev.end_at);
    const datePart = [day, month, year].filter(Boolean).join(' ');
    const timePart = startT && endT ? `${startT}– ${endT}` : (startT || endT || '');
    return `Schedule: ${datePart}  | ${weekday} | ${timePart}`.trim();
  };

  const validateAndSubmit = async () => {
    if (!registerTarget) return;
    const errs: {[k:string]: string} = {};
    if (!/.+@.+\..+/.test(email)) errs.email = 'Valid email is required';
    if (!fullName.trim()) errs.fullName = 'Complete Name is required';
    if (!invitedBy) errs.invitedBy = 'Please select who invited you';
    if (!sex) errs.sex = 'Please select sex';
    if (!age) errs.age = 'Age is required';
    if (!socialClass) errs.socialClass = 'Please select social classification';
    if (!ofw) errs.ofw = 'Please choose Yes/No';
    if (!residence) errs.residence = 'Residence is required';
    if (!businessName) errs.businessName = 'Business name or N/A is required';
    if (!businessAddress) errs.businessAddress = 'Business address or N/A is required';
    if (!designation) errs.designation = 'Please select position/designation';
    if (designation === 'Other' && !designationOther.trim()) errs.designationOther = 'Please specify';
    if (!contactNumber) errs.contactNumber = 'Contact number is required';
    if (!ecommerce) errs.ecommerce = 'Please choose an option';
    const otherOption = ecommerceOptions.find(o => /other/i.test(o));
    if (otherOption && ecommerce === otherOption && !ecommerceOther.trim()) errs.ecommerceOther = 'Please specify platform';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const payload: EventRegistrationPayload = {
      event_id: registerTarget.event_id,
      event_title: registerTarget.title,
      event_date: registerTarget.date,
      event_time: (registerTarget.start_at || '') + ' - ' + (registerTarget.end_at || ''),
      email,
      full_name: fullName,
      invited_by: invitedBy,
      sex,
      age,
      social_class: socialClass,
      ofw,
      residence,
      business_name: businessName,
      business_address: businessAddress,
      designation,
      designation_other: designation === 'Other' ? designationOther : undefined,
      contact_number: contactNumber,
      ecommerce,
      ecommerce_other: (ecommerceOptions.find(o => /other/i.test(o)) === ecommerce) ? ecommerceOther : undefined,
      questions,
    };

    try {
      setSubmitting(true);
      const res = await submitEventRegistration(payload);
      if (res?.success) {
        alert('Registration submitted.');
        setRegModalVisible(false);
      } else {
        alert('Submission failed: ' + (res?.message || 'Unknown error'));
      }
    } catch (e: any) {
      alert('Submission error: ' + (e?.message || e));
    } finally {
      setSubmitting(false);
    }
  };

  const INVITED_BY_OPTIONS = [
    'Negosyo Center Balayan',
    'Negosyo Center Batangas City',
    'Negosyo Center Balete',
    'Negosyo Center Bauan',
    'Negosyo Center Calaca',
    'Negosyo Center Calatagan',
    'Negosyo Center Cuenca',
    'Negosyo Center Ibaan',
    'Negosyo Center Laurel',
    'Negosyo Center Lemery',
    'Negosyo Center Lian',
    'Negosyo Center Lipa City',
    'Negosyo Center Lobo',
    'Negosyo Center Mabini',
    'Negosyo Center Malvar',
    'Negosyo Center Mataas Na Kahoy',
    'Negosyo Center Nasugbu',
    'Negosyo Center Padre Garcia',
    'Negosyo Center Rosario',
    'Negosyo Center San Jose',
    'Negosyo Center San Juan',
    'Negosyo Center San Pascual',
    'Negosyo Center Santo Tomas City',
    'Negosyo Center Taal',
    'Negosyo Center Talisay',
    'Negosyo Center Tanauan City',
    'Negosyo Center Taysan',
    'Negosyo Center Tuy',
    'DTI Batangas FB Page',
  ];
  const SEX_OPTIONS = ['Male', 'Female'];
  const SOCIAL_OPTIONS = ['Abled', 'Differently-Abled', 'Indigenous Person'];
  const OFW_OPTIONS = ['Yes', 'No'];
  const DESIGNATION_OPTIONS = ['Owner/Manager', 'Employee', 'N/A', 'Other'];

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const res = await fetchRegistrationOptions();
      if (isMounted && res?.success && Array.isArray(res.ecommerce) && res.ecommerce.length) {
        setEcommerceOptions(res.ecommerce);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Negosyo Center Events</Text>
      <Calendar
        markedDates={markedDates}
        onDayPress={handleDayPress}
        theme={{
          selectedDayBackgroundColor: '#1D9D65',
          todayTextColor: '#1D9D65',
          arrowColor: '#1D9D65',
          textDayFontSize: 18,
          textMonthFontSize: 20,
          textDayHeaderFontSize: 16,
        }}
      />
      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#1D9D65" />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      )}
      {error && !loading && (
        <TouchableOpacity style={styles.errorBox} onPress={loadEvents}>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.retryText}>Tap to retry</Text>
        </TouchableOpacity>
      )}
      
      <Modal animationType="slide" transparent={true} visible={modalVisible}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Events on {selectedDate}</Text>
            {selectedEvents.map(ev => (
              <View key={ev.event_id} style={{ marginBottom: 18 }}>
                <Text style={styles.modalEventTitle}>{ev.title}</Text>
                {ev.venue ? <Text style={styles.modalText}>Venue: {ev.venue}</Text> : null}
                <TouchableOpacity style={styles.registerBtn} onPress={() => handleRegister(ev)}>
                  <Text style={styles.registerText}>Register</Text>
                </TouchableOpacity>
              </View>
            ))}
            <Pressable onPress={() => setModalVisible(false)}>
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Registration Details Modal (no external link) */}
      <Modal animationType="fade" transparent={true} visible={regModalVisible}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainerLarge}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }}>
                <Text style={styles.modalTitle}>Registration Details</Text>
                <Text style={[styles.modalEventTitle, { fontSize: 18 }]}>
                  {registerTarget?.title}
                </Text>
                {!!registerTarget?.venue && (
                  <Text style={styles.modalText}>Venue: {registerTarget.venue}</Text>
                )}
                <Text style={styles.modalText}>{formatSchedule(registerTarget)}</Text>
                {!!(registerTarget as any)?.resource_speaker && (
                  <Text style={styles.modalText}>Resource Speaker: {(registerTarget as any).resource_speaker}</Text>
                )}

                {/* Form fields */}
              <Text style={styles.fieldLabel}>Email <Text style={{ color: '#b20000' }}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="Your email"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
                {errors.email ? <Text style={styles.errorField}>{errors.email}</Text> : null}

              <Text style={styles.fieldLabel}>Complete Name (First Name, MI, Last Name) <Text style={{ color: '#b20000' }}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="Your answer"
                value={fullName}
                onChangeText={setFullName}
              />
                {errors.fullName ? <Text style={styles.errorField}>{errors.fullName}</Text> : null}

              <Text style={styles.fieldLabel}>Invited by: <Text style={{ color: '#b20000' }}>*</Text></Text>
              {INVITED_BY_OPTIONS.map(opt => (
                <Pressable key={opt} style={styles.radioRow} onPress={() => setInvitedBy(opt)}>
                  <View style={[styles.radioOuter, invitedBy === opt && styles.radioOuterActive]}>
                    {invitedBy === opt ? <View style={styles.radioInner} /> : null}
                  </View>
                  <Text style={styles.radioText}>{opt}</Text>
                </Pressable>
              ))}
              {errors.invitedBy ? <Text style={styles.errorField}>{errors.invitedBy}</Text> : null}

              <Text style={styles.fieldLabel}>Sex <Text style={{ color: '#b20000' }}>*</Text></Text>
              {SEX_OPTIONS.map(opt => (
                <Pressable key={opt} style={styles.radioRow} onPress={() => setSex(opt)}>
                  <View style={[styles.radioOuter, sex === opt && styles.radioOuterActive]}>
                    {sex === opt ? <View style={styles.radioInner} /> : null}
                  </View>
                  <Text style={styles.radioText}>{opt}</Text>
                </Pressable>
              ))}
              {errors.sex ? <Text style={styles.errorField}>{errors.sex}</Text> : null}

              <Text style={styles.fieldLabel}>Age <Text style={{ color: '#b20000' }}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="Your age"
                keyboardType="number-pad"
                value={age}
                onChangeText={setAge}
              />
              {errors.age ? <Text style={styles.errorField}>{errors.age}</Text> : null}

              <Text style={styles.fieldLabel}>Social Classification <Text style={{ color: '#b20000' }}>*</Text></Text>
              {SOCIAL_OPTIONS.map(opt => (
                <Pressable key={opt} style={styles.radioRow} onPress={() => setSocialClass(opt)}>
                  <View style={[styles.radioOuter, socialClass === opt && styles.radioOuterActive]}>
                    {socialClass === opt ? <View style={styles.radioInner} /> : null}
                  </View>
                  <Text style={styles.radioText}>{opt}</Text>
                </Pressable>
              ))}
              {errors.socialClass ? <Text style={styles.errorField}>{errors.socialClass}</Text> : null}

              <Text style={styles.fieldLabel}>OFW? <Text style={{ color: '#b20000' }}>*</Text></Text>
              {OFW_OPTIONS.map(opt => (
                <Pressable key={opt} style={styles.radioRow} onPress={() => setOfw(opt)}>
                  <View style={[styles.radioOuter, ofw === opt && styles.radioOuterActive]}>
                    {ofw === opt ? <View style={styles.radioInner} /> : null}
                  </View>
                  <Text style={styles.radioText}>{opt}</Text>
                </Pressable>
              ))}
              {errors.ofw ? <Text style={styles.errorField}>{errors.ofw}</Text> : null}

              <Text style={styles.fieldLabel}>Residence <Text style={{ color: '#b20000' }}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="Your address"
                value={residence}
                onChangeText={setResidence}
              />
              {errors.residence ? <Text style={styles.errorField}>{errors.residence}</Text> : null}

              <Text style={styles.fieldLabel}>Business Name (If not applicable, put "N/A") <Text style={{ color: '#b20000' }}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="Business name or N/A"
                value={businessName}
                onChangeText={setBusinessName}
              />
              {errors.businessName ? <Text style={styles.errorField}>{errors.businessName}</Text> : null}

              <Text style={styles.fieldLabel}>Business Address (If not applicable, put "N/A") <Text style={{ color: '#b20000' }}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="Business address or N/A"
                value={businessAddress}
                onChangeText={setBusinessAddress}
              />
              {errors.businessAddress ? <Text style={styles.errorField}>{errors.businessAddress}</Text> : null}

              <Text style={styles.fieldLabel}>Position/Designation <Text style={{ color: '#b20000' }}>*</Text></Text>
              {DESIGNATION_OPTIONS.map(opt => (
                <View key={opt}>
                  <Pressable style={styles.radioRow} onPress={() => setDesignation(opt)}>
                    <View style={[styles.radioOuter, designation === opt && styles.radioOuterActive]}>
                      {designation === opt ? <View style={styles.radioInner} /> : null}
                    </View>
                    <Text style={styles.radioText}>{opt === 'Other' ? 'Other:' : opt}</Text>
                  </Pressable>
                  {designation === 'Other' && opt === 'Other' && (
                    <TextInput
                      style={[styles.input, { marginLeft: 28 }]}
                      placeholder="Please specify"
                      value={designationOther}
                      onChangeText={setDesignationOther}
                    />
                  )}
                </View>
              ))}
              {errors.designation ? <Text style={styles.errorField}>{errors.designation}</Text> : null}
              {errors.designationOther && designation === 'Other' ? <Text style={[styles.errorField, { marginLeft: 28 }]}>{errors.designationOther}</Text> : null}

              <Text style={styles.fieldLabel}>Contact Number <Text style={{ color: '#b20000' }}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="09xx xxx xxxx"
                keyboardType="phone-pad"
                value={contactNumber}
                onChangeText={setContactNumber}
              />
              {errors.contactNumber ? <Text style={styles.errorField}>{errors.contactNumber}</Text> : null}

              <Text style={styles.fieldLabel}>Send in your questions regarding the topic (If none, please leave it blank).</Text>
              <TextInput
                style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
                placeholder="Your question"
                value={questions}
                onChangeText={setQuestions}
                multiline
                numberOfLines={4}
              />

              <Text style={styles.fieldLabel}>Doing E-commerce? <Text style={{ color: '#b20000' }}>*</Text></Text>
              {ecommerceOptions.map(opt => (
                <View key={opt}>
                  <Pressable style={styles.radioRow} onPress={() => setEcommerce(opt)}>
                    <View style={[styles.radioOuter, ecommerce === opt && styles.radioOuterActive]}>
                      {ecommerce === opt ? <View style={styles.radioInner} /> : null}
                    </View>
                    <Text style={styles.radioText}>{/other/i.test(opt) ? 'Other:' : opt}</Text>
                  </Pressable>
                  {ecommerce === opt && /other/i.test(opt) && (
                    <TextInput
                      style={[styles.input, { marginLeft: 28 }]}
                      placeholder="Please specify platform"
                      value={ecommerceOther}
                      onChangeText={setEcommerceOther}
                    />
                  )}
                </View>
              ))}
              {errors.ecommerce ? <Text style={styles.errorField}>{errors.ecommerce}</Text> : null}
              {errors.ecommerceOther && ecommerceOptions.find(o => /other/i.test(o)) === ecommerce ? (
                <Text style={[styles.errorField, { marginLeft: 28 }]}>{errors.ecommerceOther}</Text>
              ) : null}
              </ScrollView>

              <TouchableOpacity style={[styles.registerBtn, submitting && { opacity: 0.6 }]} disabled={submitting} onPress={validateAndSubmit}>
                <Text style={styles.registerText}>{submitting ? 'Submitting...' : 'Register'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setRegModalVisible(false)}>
                <Text style={styles.cancelText}>Close</Text>
              </TouchableOpacity>
            </KeyboardAvoidingView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ✅ Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
    paddingTop: 50,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backText: {
    marginLeft: 8,
    color: '#1D9D65',
    fontSize: 18,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#1D9D65',
    marginBottom: 12,
  },
  sectionHeader: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 25,
    marginBottom: 10,
    color: '#1D9D65',
  },
  eventCard: {
    backgroundColor: '#F4F4F4',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  eventDate: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1D9D65',
    marginBottom: 6,
  },
  eventTitle: {
    fontSize: 16,
    color: '#333',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalContainer: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 12,
    width: '85%',
  },
  modalContainerLarge: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    width: '95%',
    height: '95%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#1D9D65',
  },
  modalText: {
    fontSize: 16,
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#fff',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#888',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  radioOuterActive: {
    borderColor: '#1D9D65',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1D9D65',
  },
  radioText: {
    fontSize: 15,
    color: '#333',
  },
  registerBtn: {
    marginTop: 18,
    backgroundColor: '#1D9D65',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  registerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  cancelBtn: {
    marginTop: 10,
    backgroundColor: '#eee',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelText: {
    color: '#333',
    fontSize: 16,
    fontWeight: 'bold',
  },
  closeText: {
    color: 'gray',
    marginTop: 14,
    fontSize: 15,
    textAlign: 'center',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#1D9D65',
  },
  errorBox: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#ffe5e5',
    marginVertical: 8,
  },
  errorText: {
    color: '#b20000',
    fontWeight: '600',
  },
  errorField: {
    color: '#b20000',
    fontSize: 12,
    marginTop: 4,
  },
  retryText: {
    color: '#b20000',
    marginTop: 4,
  },
  emptyText: {
    textAlign: 'center',
    color: '#555',
    marginTop: 12,
  },
  modalEventTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
});
