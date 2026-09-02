import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

// Resolve the RegID for the active company. As elsewhere in the app, RegID
// encodes tenant + company + division + year, so the backend needs nothing more
// to scope the Stock Report to the selected company (e.g. Jainar).
async function baseParams(extra = {}) {
  const userData = await storageService.getUserData();
  return {
    type: 'general.php',
    RegID:
      (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
    user_id: userData?.userId || userData?.user_id,
    ...extra,
  };
}

// Dropdowns are ID-based: the SPs return { name, id } and filter by the id
// (qualityid → design, designid → shade, and ids → report). So each option's
// value is the ID and its label is the name.
function toOption(item, labelKeys, idKeys) {
  const label = labelKeys.map(k => item[k]).find(x => x != null);
  const value = idKeys.map(k => item[k]).find(x => x != null);
  return { label: String(label ?? 'Unknown'), value: value ?? '' };
}

export const stockReportService = {
  // Case 50 — Quality Name list (distinct `quality` from report data)
  fetchQualityList: async () => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.STOCK_REPORT_QUALITY,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const data = (result.data || []).map(item =>
        toOption(item, ['quality', 'Quality', 'name'], ['qualityid', 'QualityId', 'id']),
      );
      return { success: true, data };
    } catch (error) {
      console.error('StockReport fetchQualityList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  // Case 51 — Design list (distinct `design`, scoped to quality if any)
  fetchDesignList: async (quality = '') => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.STOCK_REPORT_DESIGN,
        quality: quality ?? '',
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const data = (result.data || []).map(item =>
        toOption(item, ['design', 'Design', 'name'], ['designid', 'DesignId', 'id']),
      );
      return { success: true, data };
    } catch (error) {
      console.error('StockReport fetchDesignList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  // Case 52 — Shade list (distinct `shade`, scoped to quality + design if any)
  fetchShadeList: async (quality = '', design = '') => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.STOCK_REPORT_SHADE,
        quality: quality ?? '',
        design: design ?? '',
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const data = (result.data || []).map(item =>
        toOption(item, ['shade', 'Shade', 'name'], ['shadeid', 'ShadeId', 'id']),
      );
      return { success: true, data };
    } catch (error) {
      console.error('StockReport fetchShadeList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  // Case 74 — Grade Group list (independent, session-only — not cascaded).
  fetchGradeGroupList: async () => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.STOCK_REPORT_GRADEGROUP,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const data = (result.data || []).map(item =>
        toOption(
          item,
          ['gradegroup', 'GradeGroup', 'gradegroupname', 'name'],
          ['gradegroupid', 'GradeGroupId', 'id', 'gradegroup', 'GradeGroup'],
        ),
      );
      return { success: true, data };
    } catch (error) {
      console.error('StockReport fetchGradeGroupList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  // Case 53 — Report rows. Every filter is optional; blanks widen the report.
  // Maps the full selectable column set from app_stockreport_data. Columns the
  // SP doesn't (yet) return simply fall back to '-'/0, so this stays safe whether
  // or not the wider SP is deployed — the screen decides which to actually show.
  fetchReport: async ({ quality = '', design = '', shade = '', gradegroup = '' } = {}) => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.STOCK_REPORT_DATA,
        quality: quality ?? '',
        design: design ?? '',
        shade: shade ?? '',
        // Forwarded for when app_stockreport_data is extended to accept a
        // @GradeGroup filter; case 53 ignores it until then (harmless).
        gradegroup: gradegroup ?? '',
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const data = (result.data || []).map(item => ({
        'Quality Name': item.quality ?? item.Quality ?? '-',
        'Design No': item.design ?? item.Design ?? '-',
        'Shade No': item.shade ?? item.Shade ?? '-',
        Grade: item.grade ?? item.Grade ?? '-',
        'Balance Qty': item.balqty ?? item.BalanceQty ?? 0,
        'Barcode No': item.barcode ?? item.Barcode ?? '-',
        'Lot No': item.lotno ?? item.LotNo ?? '-',
        Process: item.process ?? item.Process ?? '-',
        Rack: item.rack ?? item.Rack ?? '-',
        Brand: item.brand ?? '-',
        Register: item.register ?? item.Register ?? '-',
      }));
      return { success: true, data };
    } catch (error) {
      console.error('StockReport fetchReport error:', error);
      return { success: false, data: [], error: error.message };
    }
  },
};
