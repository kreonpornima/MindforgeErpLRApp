import React, { useEffect, useState, useCallback } from 'react';
import { View, FlatList, ActivityIndicator, StyleSheet } from 'react-native';
import ReportHeader from '../dashboard/ReportHeader';
import ReportSummary from '../dashboard/ReportSummary';
import ReportListItem from '../dashboard/ReportListItem';
import DateRangeModal from '../../components/DateRangeModal';
import { fetchGroupBy, fetchReportList } from '../../services/reportApi';
import { formatToApiDate } from '../../utils/dateFormatter';

const ReportTemplate = ({
  title,
  voucherType,
  regId,
  userId,
  compId,
  fromDate,
  toDate,
  navigation,
}) => {
  const [groupList, setGroupList] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [data, setData] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [dateRange, setDateRange] = useState({
    fromDate,
    toDate,
  });

  /* ---------------- LOAD GROUP BY ---------------- */

  useEffect(() => {
    loadGroupBy();
  }, []);

  const loadGroupBy = async () => {
    try {
      const res = await fetchGroupBy(regId, userId);

      if (res?.data?.length > 0) {
        setGroupList(res.data);
        setSelectedGroup(res.data[0]);
        loadList(res.data[0], dateRange);
      }
    } catch (e) {
      console.log('GroupBy Error:', e);
    }
  };

  /* ---------------- LOAD LIST ---------------- */

  const loadList = async (groupObj, rangeObj = dateRange) => {
    try {
      setLoading(true);

      const res = await fetchReportList({
        regId,
        userId,
        compId,
        fromDate: formatToApiDate(rangeObj.fromDate),
        toDate: formatToApiDate(rangeObj.toDate),
        voucherType,
        groupId: groupObj?.Groupid,
      });

      if (res?.data) {
        setData(res.data);
      } else {
        setData([]);
      }

      setLoading(false);
    } catch (e) {
      setLoading(false);
      console.log('List API Error:', e);
    }
  };

  /* ---------------- TOTAL CALCULATION ---------------- */

  const totalAmount = data.reduce(
    (sum, item) => sum + Number(item.netamt || 0),
    0,
  );

  /* ---------------- SEARCH FILTER ---------------- */

  const filteredData = data.filter(item =>
    JSON.stringify(item).toLowerCase().includes(searchText.toLowerCase()),
  );

  /* ---------------- RENDER ---------------- */

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <ReportHeader
        title={title}
        searchText={searchText}
        setSearchText={setSearchText}
        onBack={() => navigation.goBack()}
        onCalendarPress={() => setModalVisible(true)}
        onSharePress={() => console.log('Share Clicked')}
      />

      {/* SUMMARY */}
      <ReportSummary
        totalAmount={totalAmount}
        fromDate={dateRange.fromDate}
        toDate={dateRange.toDate}
        groupList={groupList}
        selectedGroup={selectedGroup}
        onChangeGroup={group => {
          setSelectedGroup(group);
          loadList(group);
        }}
      />

      {/* LIST */}
      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={(item, index) => index.toString()}
          renderItem={({ item }) => (
            <ReportListItem
              item={item}
              onPress={() =>
                navigation.navigate('NextScreen', {
                  itemData: item,
                  voucherType,
                  fromDate: dateRange.fromDate,
                  toDate: dateRange.toDate,
                })
              }
            />
          )}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}

      {/* DATE MODAL */}
      <DateRangeModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onDone={range => {
          setDateRange(range);
          loadList(selectedGroup, range);
        }}
      />
    </View>
  );
};

export default ReportTemplate;

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f2',
  },
});
