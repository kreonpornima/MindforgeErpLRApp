import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../config/api';

class StorageService {
  // Store string data
  async setItem(key, value) {
    try {
      await AsyncStorage.setItem(
        key,
        typeof value === 'string' ? value : JSON.stringify(value),
      );
      return true;
    } catch (error) {
      console.error('Error storing data:', error);
      return false;
    }
  }

  // Get string data
  async getItem(key) {
    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      console.error('Error retrieving data:', error);
      return null;
    }
  }

  // Get parsed JSON data
  async getObject(key) {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error('Error retrieving object:', error);
      return null;
    }
  }

  // Remove item
  async removeItem(key) {
    try {
      await AsyncStorage.removeItem(key);
      return true;
    } catch (error) {
      console.error('Error removing data:', error);
      return false;
    }
  }

  // Clear all storage
  async clear() {
    try {
      await AsyncStorage.clear();
      return true;
    } catch (error) {
      console.error('Error clearing storage:', error);
      return false;
    }
  }

  // User specific methods
  async setUserData(userData) {
    if (!userData) return false;

    const storageOperations = [
      this.setItem(STORAGE_KEYS.USER_DATA, userData),
      this.setItem(STORAGE_KEYS.USER_ID, userData.user_id || ''),
      this.setItem(STORAGE_KEYS.USER_NAME, userData.Name || ''),
      this.setItem(STORAGE_KEYS.USER_EMAIL, userData.Username || ''),
      this.setItem(STORAGE_KEYS.ROLE, userData.Role?.toString() || ''),
      this.setItem(
        STORAGE_KEYS.COMPANY_ID,
        userData.LastCompanyID?.toString() || '',
      ),
      this.setItem(
        STORAGE_KEYS.DIVISION_ID,
        userData.LastDivisionID?.toString() || '',
      ),
      this.setItem(STORAGE_KEYS.GROUP_ID, userData.GroupID?.toString() || ''),
      this.setItem(
        STORAGE_KEYS.DEVELOPER_GROUP_ID,
        userData.DeveloperGroupID?.toString() || '',
      ),
      this.setItem(STORAGE_KEYS.CATEGORY, userData.Category?.toString() || ''),
    ];

    try {
      await Promise.all(storageOperations);
      return true;
    } catch (error) {
      console.error('Error storing user data:', error);
      return false;
    }
  }

  async getUserData() {
    try {
      const [
        userData,
        userId,
        userName,
        userEmail,
        role,
        companyId,
        divisionId,
        groupId,
        developerGroupId,
        category,
      ] = await Promise.all([
        this.getObject(STORAGE_KEYS.USER_DATA),
        this.getItem(STORAGE_KEYS.USER_ID),
        this.getItem(STORAGE_KEYS.USER_NAME),
        this.getItem(STORAGE_KEYS.USER_EMAIL),
        this.getItem(STORAGE_KEYS.ROLE),
        this.getItem(STORAGE_KEYS.COMPANY_ID),
        this.getItem(STORAGE_KEYS.DIVISION_ID),
        this.getItem(STORAGE_KEYS.GROUP_ID),
        this.getItem(STORAGE_KEYS.DEVELOPER_GROUP_ID),
        this.getItem(STORAGE_KEYS.CATEGORY),
      ]);

      return {
        userData,
        userId,
        userName,
        userEmail,
        role,
        companyId,
        divisionId,
        groupId,
        developerGroupId,
        category,
      };
    } catch (error) {
      console.error('Error retrieving user data:', error);
      return null;
    }
  }

  async isUserLoggedIn() {
    const userData = await this.getObject(STORAGE_KEYS.USER_DATA);
    return !!userData;
  }

  async logout() {
    const keysToRemove = Object.values(STORAGE_KEYS);
    try {
      await AsyncStorage.multiRemove(keysToRemove);
      return true;
    } catch (error) {
      console.error('Error during logout:', error);
      return false;
    }
  }

  // Company Selection Methods
  async setSelectedCompany(companyData) {
    try {
      if (!companyData) {
        console.error('No company data provided');
        return false;
      }

      // Store the complete company data
      await this.setItem(STORAGE_KEYS.SELECTED_COMPANY, companyData);

      // Also update individual fields for backward compatibility
      const updateOperations = [
        this.setItem(
          STORAGE_KEYS.COMPANY_ID,
          companyData.CompanyID?.toString() || '',
        ),
        this.setItem(
          STORAGE_KEYS.DIVISION_ID,
          companyData.DivisionID?.toString() || '',
        ),
        this.setItem(
          STORAGE_KEYS.GROUP_ID,
          companyData.GroupID?.toString() || '',
        ),
      ];

      await Promise.all(updateOperations);

      console.log('Company data stored successfully:', {
        CompanyID: companyData.CompanyID,
        CompanyName: companyData.CompanyName,
        DivisionID: companyData.DivisionID,
        DivisionName: companyData.DivisionName,
      });

      return true;
    } catch (error) {
      console.error('Error storing selected company:', error);
      return false;
    }
  }

  async getSelectedCompany() {
    try {
      const companyData = await this.getObject(STORAGE_KEYS.SELECTED_COMPANY);

      if (!companyData) {
        console.log('No company data found in storage');
        return null;
      }

      // Ensure we have all required fields with fallbacks
      const completeCompanyData = {
        RegID: companyData.RegID || companyData.regId || null,
        CompanyID: companyData.CompanyID || companyData.companyId || null,
        DivisionID: companyData.DivisionID || companyData.divisionId || null,
        Year: companyData.Year || companyData.year || null,
        CompanyName:
          companyData.CompanyName ||
          companyData.companyName ||
          'Unknown Company',
        DivisionName:
          companyData.DivisionName ||
          companyData.divisionName ||
          'Unknown Division',
        GroupName:
          companyData.GroupName || companyData.groupName || 'Unknown Group',
        GroupID: companyData.GroupID || companyData.groupId || null,
      };

      return completeCompanyData;
    } catch (error) {
      console.error('Error retrieving selected company:', error);
      return null;
    }
  }

  async clearSelectedCompany() {
    try {
      await this.removeItem(STORAGE_KEYS.SELECTED_COMPANY);
      console.log('Selected company data cleared');
      return true;
    } catch (error) {
      console.error('Error clearing selected company:', error);
      return false;
    }
  }

  // Check if company is selected
  async isCompanySelected() {
    const companyData = await this.getSelectedCompany();
    return !!companyData && !!companyData.CompanyID;
  }

  // Get current company name for display
  async getCurrentCompanyName() {
    const companyData = await this.getSelectedCompany();
    return companyData?.CompanyName || 'No Company Selected';
  }

  async getCurrentRegId() {
    const companyData = await this.getSelectedCompany();
    return companyData?.RegID || '13';
  }

  // Get current company details for API calls
  async getCurrentCompanyDetails() {
    const companyData = await this.getSelectedCompany();

    if (!companyData) {
      return null;
    }

    return {
      CompanyID: companyData.CompanyID,
      DivisionID: companyData.DivisionID,
      GroupID: companyData.GroupID,
      Year: companyData.Year,
      CompanyName: companyData.CompanyName,
      DivisionName: companyData.DivisionName,
      RegID: companyData.RegID,
    };
  }
}

// Create singleton instance
export const storageService = new StorageService();
