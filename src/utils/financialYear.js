export const getCurrentFinancialYear = () => {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth(); // 0-based

  let startYear, endYear;

  if (currentMonth >= 3) {
    // April or after
    startYear = currentYear;
    endYear = currentYear + 1;
  } else {
    startYear = currentYear - 1;
    endYear = currentYear;
  }

  return {
    fromDate: new Date(startYear, 3, 1), // 1 April
    toDate: new Date(endYear, 2, 31), // 31 March
  };
};
