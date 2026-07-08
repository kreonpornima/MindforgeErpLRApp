import { useState, useEffect } from 'react';
import { stockReportService } from '../services/stockReportService';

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

  // Dropdown option lists
  const [qualityList, setQualityList] = useState([]);
  const [designList, setDesignList] = useState([]);
  const [shadeList, setShadeList] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);

  // Report results
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Quality list once on mount.
  useEffect(() => {
    (async () => {
      setDropdownLoading(true);
      const res = await stockReportService.fetchQualityList();
      if (res.success) setQualityList(res.data);
      setDropdownLoading(false);
    })();
  }, []);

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
    });
    setRecords(res.success ? res.data : []);
    setLoading(false);
    return res;
  };

  const handleClear = () => {
    setQuality(null);
    setDesign(null);
    setShade(null);
    setRecords([]);
    setHasSearched(false);
  };

  return {
    // filter values
    quality, setQuality,
    design, setDesign,
    shade, setShade,
    // option lists
    qualityList, designList, shadeList,
    dropdownLoading,
    // results
    records, loading, hasSearched,
    // actions
    handleProceed, handleClear,
  };
};
