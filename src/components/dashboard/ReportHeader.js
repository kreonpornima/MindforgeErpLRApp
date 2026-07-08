import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const ReportHeader = ({
  title,
  onBack,
  onCalendarPress,
  onSharePress,
  searchText,
  setSearchText,
}) => {
  const [isSearchMode, setIsSearchMode] = useState(false);

  return (
    <View style={styles.header}>
      {/* LEFT BUTTON */}
      <TouchableOpacity
        onPress={() => {
          if (isSearchMode) {
            setIsSearchMode(false);
            setSearchText('');
          } else {
            onBack();
          }
        }}
      >
        <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
      </TouchableOpacity>

      {/* CENTER */}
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
        <Text style={styles.title}>{title}</Text>
      )}

      {/* RIGHT ICONS */}
      {!isSearchMode && (
        <View style={styles.iconRow}>
          <TouchableOpacity onPress={() => setIsSearchMode(true)}>
            <MaterialCommunityIcons name="magnify" size={22} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity onPress={onSharePress}>
            <MaterialCommunityIcons
              name="share-variant"
              size={22}
              color="#fff"
            />
          </TouchableOpacity>

          <TouchableOpacity onPress={onCalendarPress}>
            <MaterialCommunityIcons
              name="calendar-month-outline"
              size={22}
              color="#fff"
            />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default ReportHeader;

const styles = StyleSheet.create({
  header: {
    height: 60,
    backgroundColor: '#4a76b8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  iconRow: {
    flexDirection: 'row',
    width: 90,
    justifyContent: 'space-between',
  },
  searchInput: {
    flex: 1,
    marginLeft: 15,
    color: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#fff',
  },
});
