// context/CompanyContext.js
import React, { createContext, useState, useContext } from 'react';

const CompanyContext = createContext();

export const CompanyProvider = ({ children }) => {
  const [isCompanyPopupVisible, setCompanyPopupVisible] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);

  const showCompanyPopup = () => {
    setCompanyPopupVisible(true);
  };

  const hideCompanyPopup = () => {
    setCompanyPopupVisible(false);
  };

  const handleCompanySelect = companyData => {
    setSelectedCompany(companyData);
    // Company data is already stored in AsyncStorage by the popup component
    console.log('Company selected:', companyData);
  };

  return (
    <CompanyContext.Provider
      value={{
        isCompanyPopupVisible,
        selectedCompany,
        showCompanyPopup,
        hideCompanyPopup,
        handleCompanySelect,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
};

export const useCompany = () => {
  const context = useContext(CompanyContext);
  if (!context) {
    throw new Error('useCompany must be used within a CompanyProvider');
  }
  return context;
};
