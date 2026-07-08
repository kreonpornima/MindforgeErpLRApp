import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

class QRService {
  async claimQRCode(qrData) {
    try {
      // Get stored token and tenant ID
      const userData = await storageService.getUserData();

      if (!userData || !userData.userId) {
        return {
          success: false,
          error: 'User not authenticated',
          data: null,
        };
      }

      // You might need to adjust these based on your actual storage
      const token = userData.token || 'e194caed0002bb74c3a28716caa8085f'; // Default token
      const tenantId = userData.tenantId || '1'; // Default tenant ID

      // Prepare request data for POST method
      const requestData = {
        token: token,
        tenantid: tenantId,
        qr_data: qrData, // The scanned QR code data
        user_id: userData.userId, // Current user ID
        timestamp: new Date().toISOString(), // Add timestamp
      };

      // Use POST method for QR claim API
      const result = await apiService.postRequest(
        API_CONFIG.ENDPOINTS.QR_CLAIM,
        requestData,
      );

      if (result.success) {
        return {
          success: true,
          error: null,
          data: result.data,
          message: result.data?.msg || 'QR Code claimed successfully',
        };
      }

      return result;
    } catch (error) {
      console.error('QR Claim Error:', error);
      return {
        success: false,
        error: 'Failed to process QR code',
        data: null,
      };
    }
  }

  // Validate QR code format if needed
  validateQRCode(qrData) {
    if (!qrData || qrData.trim() === '') {
      return {
        isValid: false,
        error: 'QR code data is empty',
      };
    }

    // Add your QR code validation logic here
    // For example, check if it's a URL, specific format, etc.

    return {
      isValid: true,
      error: null,
    };
  }
}

// Create singleton instance
export const qrService = new QRService();
