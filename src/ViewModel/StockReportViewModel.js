import { useState, useEffect } from 'react';
import { stockReportService } from '../services/stockReportService';
import { useLazyList } from '../hooks/useLazyList';

/**
 * Stock Report screen logic.
 *
 * Filters cascade Quality → Design → Shade, and every filter is OPTIONAL:
 *  - changing Quality reloads the Design list and clears Design + Shade
 *  - changing Design reloads the Shade list and clears Shade
 *  - leaving a filter blank simply widens the report
 *
 * Records are only fetched when the user taps "Proceed".
 */
export const useStockReportViewModel = () => {
  // Selected filter values
  const [quality, setQuality] = useState(null);
  const [design, setDesign] = useState(null);
  const [shade, setShade] = useState(null);
  const [gradegroup, setGradegroup] = useState(null);

  // Dropdown option lists — Quality loads on first open, Design/Shade cascade.
  // Grade Group is independent (session-only SP), so it also loads on first open.
  const qualitySrc = useLazyList(stockReportService.fetchQualityList, 'stockReport/quality');
  const gradeGroupSrc = useLazyList(stockReportService.fetchGradeGroupList, 'stockReport/gradegroup');
  const [designList, setDesignList] = useState([]);
  const [shadeList, setShadeList] = useState([]);

  // Report results
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Quality changed → reload designs (scoped to the quality id), clear lower
  // filters. Designs load only once a quality is chosen (avoids pulling the whole
  // master list / the empty-quality error path).
  useEffect(() => {
    setDesign(null);
    setShade(null);
    if (!quality) {
      setDesignList([]);
      return;
    }
    (async () => {
      const res = await stockReportService.fetchDesignList(quality);
      setDesignList(res.success ? res.data : []);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality]);

  // Design changed → reload shades (scoped to the design id), clear shade.
  useEffect(() => {
    setShade(null);
    if (!design) {
      setShadeList([]);
      return;
    }
    (async () => {
      const res = await stockReportService.fetchShadeList(quality, design);
      setShadeList(res.success ? res.data : []);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design]);

  const handleProceed = async () => {
    setLoading(true);
    setHasSearched(true);
    const res = await stockReportService.fetchReport({
      quality: quality || '',
      design: design || '',
      shade: shade || '',
      gradegroup: gradegroup || '',
    });
    setRecords(res.success ? res.data : []);
    setLoading(false);
    return res;
  };

  const handleClear = () => {
    setQuality(null);
    setDesign(null);
    setShade(null);
    setGradegroup(null);
    setRecords([]);
    setHasSearched(false);
  };

  return {
    // filter values
    quality, setQuality,
    design, setDesign,
    shade, setShade,
    gradegroup, setGradegroup,
    // option lists
    qualityList: qualitySrc.data,
    qualityLoading: qualitySrc.loading,
    loadQualityList: qualitySrc.load,
    gradeGroupList: gradeGroupSrc.data,
    gradeGroupLoading: gradeGroupSrc.loading,
    loadGradeGroupList: gradeGroupSrc.load,
    designList, shadeList,
    // results
    records, loading, hasSearched,
    // actions
    handleProceed, handleClear,
  };
};
