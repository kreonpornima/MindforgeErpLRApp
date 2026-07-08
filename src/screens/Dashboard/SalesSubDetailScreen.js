import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  Pressable,
  BackHandler,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { Dropdown } from 'react-native-element-dropdown';
import { useSalesViewModel } from '../../ViewModel/SalesViewModel';
import SalesItem from '../../components/dashboard/SalesItem';
import DateRangeModal from '../../components/DateRangeModal';
import { useSalesSubDetailViewModel } from '../../ViewModel/SalesSubDetailViewModel';
import { buildSalesRows, shareAsCSV, shareAsPDF } from '../../utils/shareExport';
import { useFocusEffect } from '@react-navigation/native';

const SalesSubDetailScreen = ({ navigation, route }) => {
  const selectedItem = route?.params?.data || {};
  // Remove unwanted keys
  const keys = Object.keys(selectedItem).filter(
    k =>
      k.toLowerCase() !== 'netamt' &&
      !k.toLowerCase().includes('qty') &&
      !k.toLowerCase().includes('uom'),
  );

  // First remaining key is our title
  const titleKey = keys[0];

  const dynamicTitle = selectedItem[titleKey] || 'SALES';
  const {
    summary,
    list,
    groupList,
    selectedGroup,
    setSelectedGroup,
    loadSales,
    formatCurrency,
    formatDate,
    dateRange,
    setDateRange,
    loading,
  } = useSalesSubDetailViewModel(
    route?.params?.groupBy,
    route?.params?.voucherType || 'SALES',
    dynamicTitle,
  );

  //console.log('groupby===', route?.params?.groupBy);
  const [modalVisible, setModalVisible] = useState(false);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [sortType, setSortType] = useState(null);
  const [sortMenuVisible, setSortMenuVisible] = useState(false);
  const [shareMenuVisible, setShareMenuVisible] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const titleScrollRef = useRef(null);

  useEffect(() => {
    if (isSearchMode) return;
    let timeoutId;
    let isAtEnd = false;
    const scroll = () => {
      if (!titleScrollRef.current) return;
      if (!isAtEnd) {
        titleScrollRef.current.scrollToEnd({ animated: true });
        isAtEnd = true;
      } else {
        titleScrollRef.current.scrollTo({ x: 0, animated: true });
        isAtEnd = false;
      }
      timeoutId = setTimeout(scroll, 2500);
    };
    timeoutId = setTimeout(scroll, 1500);
    return () => clearTimeout(timeoutId);
  }, [dynamicTitle, isSearchMode]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (isSearchMode) {
          setIsSearchMode(false);
          setSearchText('');
          return true;
        }
        navigation.goBack();
        return true;
      });
      return () => subscription.remove();
    }, [navigation, isSearchMode]),
  );

  /* ---------------- SEARCH FILTER ---------------- */

  const filteredList = list.filter(item =>
    JSON.stringify(item).toLowerCase().includes(searchText.toLowerCase()),
  );

  /* ---------------- SORT ---------------- */

  const SORT_OPTIONS = [
    { key: 'alpha', label: 'Alphabetically' },
    { key: 'low_high', label: 'Lower to Highest' },
    { key: 'high_low', label: 'Highest to Lowest' },
  ];

  const sortedList = (() => {
    if (!sortType) return filteredList;
    const sorted = [...filteredList];
    if (sortType === 'alpha') {
      sorted.sort((a, b) => {
        const ks = Object.keys(a).filter(k => k !== 'netamt');
        const qtyKey = ks.find(k => k.toLowerCase().includes('qty'));
        const uomKey = ks.find(k => k.toLowerCase().includes('uom'));
        const tKey = ks.find(k => k !== qtyKey && k !== uomKey);
        const titleA = (a[tKey] ?? '').toString().toLowerCase();
        const titleB = (b[tKey] ?? '').toString().toLowerCase();
        return titleA.localeCompare(titleB);
      });
    } else if (sortType === 'low_high') {
      sorted.sort((a, b) => Number(a.netamt || 0) - Number(b.netamt || 0));
    } else if (sortType === 'high_low') {
      sorted.sort((a, b) => Number(b.netamt || 0) - Number(a.netamt || 0));
    }
    return sorted;
  })();

  /* ---------------- SHARE ---------------- */

  const handleShare = async format => {
    setShareMenuVisible(false);
    setIsSharing(true);
    try {
      const rows = buildSalesRows(sortedList, summary, formatCurrency);
      if (format === 'pdf') {
        await shareAsPDF(rows, dynamicTitle);
      } else {
        await shareAsCSV(rows, dynamicTitle);
      }
    } catch (err) {
      console.warn('Share error:', err);
    } finally {
      setIsSharing(false);
    }
  };

  /* ---------------- RENDER ---------------- */

  return (
    <SafeAreaView style={styles.container}>
      {/* ---------------- HEADER ---------------- */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (isSearchMode) {
              setIsSearchMode(false);
              setSearchText('');
            } else {
              navigation.goBack();
            }
          }}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>

        {isSearchMode ? (
          <TextInput
            style={styles.searchInput}
            placeholder="Search..."
            placeholderTextColor="#ddd"
            value={searchText}
            onChangeText={setSearchText}
            autoFocus
          />
        ) : (
          <ScrollView
            ref={titleScrollRef}
            horizontal
            scrollEnabled={false}
            showsHorizontalScrollIndicator={false}
            style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>{dynamicTitle}</Text>
          </ScrollView>
        )}

        {!isSearchMode && (
          <View style={styles.iconRow}>
            <TouchableOpacity onPress={() => setIsSearchMode(true)}>
              <MaterialCommunityIcons name="magnify" size={22} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setShareMenuVisible(true)} disabled={isSharing}>
              {isSharing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <MaterialCommunityIcons name="share-variant" size={22} color="#fff" />
              )}
            </TouchableOpacity>

            <MaterialCommunityIcons
              name="calendar-month-outline"
              size={22}
              color="#fff"
              onPress={() => setModalVisible(true)}
            />
          </View>
        )}
      </View>

      {/* ---------------- SUMMARY SECTION ---------------- */}
      <View style={styles.summaryContainer}>
        <View style={styles.amountRow}>
          <Text style={styles.totalAmount}>
            {formatCurrency(summary.totalAmount)}
          </Text>
          <TouchableOpacity
            style={styles.sortButton}
            onPress={() => setSortMenuVisible(true)}>
            <MaterialCommunityIcons
              name={sortType ? 'sort-variant' : 'sort'}
              size={22}
              color={sortType ? '#FFD700' : '#fff'}
            />
          </TouchableOpacity>
        </View>

        <Text style={styles.dateText}>
          {formatDate(dateRange.fromDate)} to {formatDate(dateRange.toDate)}
        </Text>

        <View style={styles.groupRow}>
          <Text style={{ color: '#fff', marginRight: 10 }}>Group By:</Text>

          <Dropdown
            style={styles.dropdown}
            containerStyle={{ borderRadius: 8 }}
            data={groupList}
            labelField="Groupname"
            valueField="Groupid"
            value={selectedGroup?.Groupid}
            onChange={item => {
              if (item?.Groupname?.toLowerCase() === 'bill wise') {
                navigation.navigate('SalesFullDetailScreen', {
                  data: selectedItem,
                  dateRange: dateRange,
                  voucherType: route?.params?.voucherType || 'SALES',
                  groupByName: item.Groupname,
                });
              } else {
                setSelectedGroup(item);
                loadSales(item, dateRange, dynamicTitle);
              }
            }}
          />
        </View>
      </View>

      {/* ---------------- LIST ---------------- */}
      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={sortedList}
          keyExtractor={(item, index) => index.toString()}
          renderItem={({ item }) => {
            return (
              <SalesItem
                item={item}
                formatCurrency={formatCurrency}
                onPress={() =>
                  navigation.navigate('SalesFullDetailScreen', {
                    data: item,
                    dateRange: dateRange,
                    voucherType: route?.params?.voucherType || 'SALES',
                    groupByName: selectedGroup?.Groupname,
                  })
                }
              />
            );
          }}
          contentContainerStyle={{
            paddingBottom: 20,
          }}
        />
      )}

      {/* ---------------- SHARE MODAL ---------------- */}
      <Modal
        transparent
        animationType="slide"
        visible={shareMenuVisible}
        onRequestClose={() => setShareMenuVisible(false)}>
        <Pressable
          style={styles.shareOverlay}
          onPress={() => setShareMenuVisible(false)}>
          <View style={styles.shareSheet}>
            <View style={styles.shareHandle} />
            <Text style={styles.shareTitle}>Export & Share</Text>
            <View style={styles.shareOptions}>
              <TouchableOpacity
                style={styles.shareOption}
                onPress={() => handleShare('pdf')}>
                <View style={[styles.shareIconBox, { backgroundColor: '#ff5252' }]}>
                  <MaterialCommunityIcons name="file-pdf-box" size={28} color="#fff" />
                </View>
                <Text style={styles.shareOptionLabel}>PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.shareOption}
                onPress={() => handleShare('csv')}>
                <View style={[styles.shareIconBox, { backgroundColor: '#2e7d32' }]}>
                  <MaterialCommunityIcons name="file-delimited-outline" size={28} color="#fff" />
                </View>
                <Text style={styles.shareOptionLabel}>CSV</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* ---------------- SORT MODAL ---------------- */}
      <Modal
        transparent
        animationType="fade"
        visible={sortMenuVisible}
        onRequestClose={() => setSortMenuVisible(false)}>
        <Pressable
          style={styles.sortOverlay}
          onPress={() => setSortMenuVisible(false)}>
          <View style={styles.sortMenu}>
            <Text style={styles.sortMenuTitle}>Sort By</Text>
            {SORT_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[
                  styles.sortOption,
                  sortType === opt.key && styles.sortOptionActive,
                ]}
                onPress={() => {
                  setSortType(sortType === opt.key ? null : opt.key);
                  setSortMenuVisible(false);
                }}>
                <Text
                  style={[
                    styles.sortOptionText,
                    sortType === opt.key && styles.sortOptionTextActive,
                  ]}>
                  {opt.label}
                </Text>
                {sortType === opt.key && (
                  <MaterialCommunityIcons
                    name="check"
                    size={18}
                    color="#4a76b8"
                  />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* ---------------- DATE MODAL ---------------- */}
      <DateRangeModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onDone={range => {
          setDateRange(range);
          loadSales(selectedGroup, range, dynamicTitle);
        }}
      />
    </SafeAreaView>
  );
};

export default SalesSubDetailScreen;

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },

  header: {
    height: 60,
    backgroundColor: '#4a76b8',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  headerTitleContainer: {
    flex: 1,
    marginHorizontal: 10,
    overflow: 'hidden',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },

  iconRow: {
    flexDirection: 'row',
    width: 90,
    justifyContent: 'space-between',
  },

  summaryContainer: {
    backgroundColor: '#4a76b8',
    padding: 16,
  },

  totalAmount: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },

  dateText: {
    color: '#fff',
    marginTop: 5,
  },

  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },

  dropdown: {
    flex: 1,
    height: 40,
    backgroundColor: '#fff',
    borderRadius: 6,
    paddingHorizontal: 8,
  },

  searchInput: {
    flex: 1,
    marginLeft: 15,
    color: '#fff',
    fontSize: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#fff',
    paddingVertical: 4,
  },

  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sortButton: {
    padding: 4,
  },

  sortOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 130,
    paddingRight: 16,
  },

  sortMenu: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingVertical: 6,
    minWidth: 200,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },

  sortMenuTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#999',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: '#eee',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },

  sortOptionActive: {
    backgroundColor: '#eef2fb',
  },

  sortOptionText: {
    fontSize: 15,
    color: '#333',
  },

  sortOptionTextActive: {
    color: '#4a76b8',
    fontWeight: '600',
  },

  shareOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  shareSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  shareHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  shareTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 20,
  },
  shareOptions: {
    flexDirection: 'row',
    gap: 20,
  },
  shareOption: {
    alignItems: 'center',
  },
  shareIconBox: {
    width: 60,
    height: 60,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  shareOptionLabel: {
    fontSize: 13,
    color: '#555',
    fontWeight: '600',
  },
});
