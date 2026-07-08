import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
  TextInput,
  Animated,
  Modal,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';

const { height: WINDOW_HEIGHT } = Dimensions.get('window');

const MultiSelectDropdown = ({
  label,
  data = [],
  value = [],
  onChange,
  placeholder = 'Select options',
  loading = false,
  disabled = false,
  searchable = true,
  maxHeight = 300,
  ...props
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [dropdownPosition, setDropdownPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
  });
  const animatedValue = useRef(new Animated.Value(0)).current;
  const dropdownRef = useRef(null);

  // Filter data based on search text
  const filteredData = data.filter(
    item =>
      item.label?.toLowerCase().includes(searchText.toLowerCase()) ||
      item.value?.toString().toLowerCase().includes(searchText.toLowerCase()),
  );

  // Toggle dropdown visibility with animation
  const toggleDropdown = () => {
    if (disabled || loading || data.length === 0) return;

    if (!isVisible && dropdownRef.current) {
      dropdownRef.current.measure((fx, fy, width, height, px, py) => {
        setDropdownPosition({
          top: py + height + 5,
          left: px,
          width: width,
        });
      });
    }

    setIsVisible(!isVisible);
    Animated.timing(animatedValue, {
      toValue: isVisible ? 0 : 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  };

  // Handle item selection
  const handleSelectItem = itemValue => {
    const newValue = [...value];
    const index = newValue.indexOf(itemValue);

    if (index > -1) {
      // Remove if already selected
      newValue.splice(index, 1);
    } else {
      // Add if not selected
      newValue.push(itemValue);
    }

    onChange(newValue);
  };

  // Handle select all
  const handleSelectAll = () => {
    if (value.length === data.length) {
      // Deselect all
      onChange([]);
    } else {
      // Select all
      onChange(data.map(item => item.value));
    }
  };

  // Get selected labels
  const getSelectedLabels = () => {
    if (value.length === 0) return placeholder;

    const selectedItems = data.filter(item => value.includes(item.value));

    if (selectedItems.length === 1) {
      return selectedItems[0].label;
    }

    return `${selectedItems.length} selected`;
  };

  // Render dropdown item
  const renderItem = ({ item }) => {
    const isSelected = value.includes(item.value);

    return (
      <TouchableOpacity
        style={styles.dropdownItem}
        onPress={() => handleSelectItem(item.value)}
      >
        <View style={styles.itemCheckbox}>
          <Icon
            name={isSelected ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={20}
            color={isSelected ? COLORS.primary : COLORS.gray}
          />
        </View>
        <Text style={[styles.itemText, isSelected && styles.itemTextSelected]}>
          {item.label}
        </Text>
        {item.count && (
          <View style={styles.itemBadge}>
            <Text style={styles.itemBadgeText}>{item.count}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Render dropdown header
  const renderHeader = () => (
    <View style={styles.dropdownHeader}>
      <View style={styles.headerLeft}>
        <Text style={styles.selectedCountText}>{value.length} selected</Text>
      </View>
      <TouchableOpacity
        style={styles.selectAllButton}
        onPress={handleSelectAll}
      >
        <Text style={styles.selectAllText}>
          {value.length === data.length ? 'Deselect All' : 'Select All'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  // Render search input
  const renderSearch = () => (
    <View style={styles.searchContainer}>
      <Icon
        name="magnify"
        size={20}
        color={COLORS.gray}
        style={styles.searchIcon}
      />
      <TextInput
        style={styles.searchInput}
        placeholder="Search..."
        value={searchText}
        onChangeText={setSearchText}
        placeholderTextColor={COLORS.gray}
      />
      {searchText.length > 0 && (
        <TouchableOpacity onPress={() => setSearchText('')}>
          <Icon name="close-circle" size={18} color={COLORS.gray} />
        </TouchableOpacity>
      )}
    </View>
  );

  // Render empty state
  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Icon name="information-outline" size={40} color={COLORS.gray} />
      <Text style={styles.emptyText}>
        {loading ? 'Loading...' : 'No options available'}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Label */}
      {label && <Text style={styles.label}>{label}</Text>}

      {/* Main dropdown trigger */}
      <TouchableOpacity
        ref={dropdownRef}
        style={[
          styles.dropdownTrigger,
          disabled && styles.disabledTrigger,
          isVisible && styles.triggerActive,
        ]}
        onPress={toggleDropdown}
        disabled={disabled || loading}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.placeholderText,
            value.length > 0 && styles.selectedText,
            disabled && styles.disabledText,
          ]}
          numberOfLines={1}
        >
          {getSelectedLabels()}
        </Text>
        <View style={styles.triggerRight}>
          {value.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{value.length}</Text>
            </View>
          )}
          <Icon
            name={isVisible ? 'chevron-up' : 'chevron-down'}
            size={24}
            color={disabled ? COLORS.gray : COLORS.darkGray}
          />
        </View>
      </TouchableOpacity>

      {/* Loading indicator */}
      {loading && (
        <View style={styles.loadingContainer}>
          <Icon name="loading" size={16} color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      )}

      {/* Dropdown modal */}
      <Modal
        visible={isVisible}
        transparent
        animationType="fade"
        onRequestClose={toggleDropdown}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={toggleDropdown}
        >
          <View
            style={[
              styles.dropdownContainer,
              {
                top: Math.min(
                  dropdownPosition.top,
                  WINDOW_HEIGHT - maxHeight - 50,
                ),
                left: dropdownPosition.left,
                width: dropdownPosition.width,
                maxHeight: maxHeight,
              },
            ]}
            onStartShouldSetResponder={() => true}
          >
            {/* Header with select all */}
            {data.length > 0 && renderHeader()}

            {/* Search input */}
            {searchable && data.length > 0 && renderSearch()}

            {/* Options list */}
            {filteredData.length > 0 ? (
              <FlatList
                data={filteredData}
                renderItem={renderItem}
                keyExtractor={item => item.value.toString()}
                showsVerticalScrollIndicator={true}
                style={styles.listContainer}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
              />
            ) : (
              renderEmpty()
            )}

            {/* Done button for mobile */}
            <TouchableOpacity
              style={styles.doneButton}
              onPress={toggleDropdown}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SIZES.medium,
  },
  label: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
    marginBottom: SIZES.small,
  },
  dropdownTrigger: {
    height: 50,
    borderColor: COLORS.gray,
    borderWidth: 1,
    borderRadius: SIZES.base,
    paddingHorizontal: SIZES.medium,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  disabledTrigger: {
    backgroundColor: COLORS.lightGray,
    opacity: 0.6,
  },
  triggerActive: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },
  placeholderText: {
    fontSize: SIZES.medium,
    color: COLORS.gray,
    fontFamily: FONTS.regular,
    flex: 1,
  },
  selectedText: {
    color: COLORS.darkGray,
    fontFamily: FONTS.medium,
  },
  disabledText: {
    color: COLORS.gray,
  },
  triggerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.small,
  },
  badge: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.small,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.small,
    marginTop: SIZES.small,
  },
  loadingText: {
    fontSize: SIZES.small,
    color: COLORS.primary,
    fontFamily: FONTS.regular,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dropdownContainer: {
    position: 'absolute',
    backgroundColor: COLORS.white,
    borderRadius: SIZES.base,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SIZES.medium,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    backgroundColor: COLORS.lightGray + '20',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.small,
  },
  selectedCountText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  selectAllButton: {
    paddingVertical: SIZES.small / 2,
    paddingHorizontal: SIZES.small,
    borderRadius: SIZES.base,
    backgroundColor: COLORS.primary + '10',
  },
  selectAllText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SIZES.small,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    backgroundColor: COLORS.white,
  },
  searchIcon: {
    marginRight: SIZES.small,
  },
  searchInput: {
    flex: 1,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    padding: 0,
  },
  listContainer: {
    maxHeight: 200,
  },
  listContent: {
    paddingBottom: SIZES.small,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SIZES.small,
    paddingHorizontal: SIZES.medium,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray + '30',
  },
  itemCheckbox: {
    marginRight: SIZES.small,
  },
  itemText: {
    flex: 1,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  itemTextSelected: {
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  itemBadge: {
    backgroundColor: COLORS.lightGray,
    borderRadius: 10,
    paddingHorizontal: SIZES.small,
    paddingVertical: 2,
  },
  itemBadgeText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  emptyContainer: {
    padding: SIZES.large,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: SIZES.small,
    textAlign: 'center',
  },
  doneButton: {
    padding: SIZES.medium,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
  },
  doneButtonText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
});

export default MultiSelectDropdown;
