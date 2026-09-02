/**
 * LR Parser API Service (Grok-powered Node.js backend)
 * Handles upload, polling, templates, and history
 */

import { storageService } from '../../services/storageService';

// Node.js LR parser backend (Grok-powered) on mfnew.mindforgeerp.com.
// All endpoints are routed via the ?action= query param:
//   POST ?action=upload (multipart)  → { success, queue_id }
//   GET  ?action=status&id=<qid>     → { status, extracted_data, ... }
//   GET  ?action=history&limit&template_id
//   GET  ?action=templates
const BASE_URL = 'https://mfms.mindforgeerp.com/api/ai/lr';

// Optional: set API key if auth is enabled on the backend (sent as X-API-Key)
const API_KEY = null; // e.g. 'your-secret-key'

const headers = () => {
  const h = {};
  if (API_KEY) h['X-API-Key'] = API_KEY;
  return h;
};

// ---- Logger ----

function logRequest(method, url, extraInfo = {}) {
  console.log('════════════════════════════════');
  console.log(`📤 API REQUEST`);
  console.log(`   Method : ${method}`);
  console.log(`   URL    : ${url}`);
  if (Object.keys(extraInfo).length > 0) {
    console.log(`   Info   :`, JSON.stringify(extraInfo, null, 2));
  }
  console.log('────────────────────────────────');
}

function logResponse(url, status, data) {
  const icon = status >= 200 && status < 300 ? '✅' : '❌';
  console.log(`📥 API RESPONSE ${icon}`);
  console.log(`   URL    : ${url}`);
  console.log(`   Status : ${status}`);
  // Log summary instead of full payload
  if (data.history) {
    console.log(`   Items  : ${data.history.length}`);
  } else {
    console.log(`   Body   :`, JSON.stringify(data, null, 2));
  }
  console.log('════════════════════════════════');
}

function logError(url, error) {
  console.log('════════════════════════════════');
  console.log(`💥 API ERROR`);
  console.log(`   URL    : ${url}`);
  console.log(`   Error  : ${error.message}`);
  console.log('════════════════════════════════');
}

/**
 * Upload file for extraction
 */
export async function uploadFile(
  fileUri,
  fileName,
  fileType,
  templateId = null,
  user = 'MOBILE',
  clientDB = null,
  docType = null,
) {
  const url = `${BASE_URL}?action=upload`;
  const formData = new FormData();

  let cleanUri = fileUri;
  if (
    !cleanUri.startsWith('file://') &&
    !cleanUri.startsWith('content://') &&
    cleanUri.startsWith('/')
  ) {
    cleanUri = 'file://' + cleanUri;
  }

  formData.append('file', {
    uri: cleanUri,
    name: fileName,
    type: fileType || 'image/jpeg',
  });

  if (templateId) formData.append('template_id', String(templateId));
  formData.append('user', user);
  if (clientDB) formData.append('client_db', clientDB);
  // Selects the AI_Doc_Templates row set (e.g. 'BIL' for Purchase Bill scans).
  // Omitted → server defaults to 'LR' (unchanged behavior for existing callers).
  if (docType) formData.append('doc_type', docType);

  // Append RegID and user_id
  try {
    const userData = await storageService.getUserData();
    const regId = await storageService.getCurrentRegId();
    if (regId || userData?.userData?.RegID) {
      formData.append('RegID', String(regId || userData?.userData?.RegID));
    }
    if (userData?.userId || userData?.user_id) {
      formData.append('user_id', String(userData?.userId || userData?.user_id));
    }
  } catch (e) {
    console.warn('Could not attach RegID/user_id:', e.message);
  }

  console.log('formData==', formData);

  logRequest('POST', url, { fileName, templateId, user });

  try {
    const h = headers();
    const response = await fetch(url, {
      method: 'POST',
      headers: Object.keys(h).length > 0 ? h : undefined,
      body: formData,
    });

    const data = await response.json();
    logResponse(url, response.status, data);

    if (!response.ok || !data.success) {
      throw new Error(
        `Upload failed\nStatus: ${response.status}\nResponse: ${JSON.stringify(
          data,
          null,
          2,
        )}`,
      );
    }

    return data;
  } catch (err) {
    logError(url, err);
    throw err;
  }
}

/**
 * Poll extraction status
 */
export async function getStatus(queueId) {
  const url = `${BASE_URL}?action=status&id=${queueId}`;

  try {
    const response = await fetch(url, { headers: headers() });
    const data = await response.json();

    console.log(
      `🔄 POLL  qid=${queueId}  status=${data.status || 'unknown'}  http=${
        response.status
      }`,
    );

    // On terminal states, log full response so extracted_data (data shown in ResultCard) is visible
    if (data.status === 'DONE' || data.status === 'FAILED') {
      console.log('════════════════════════════════');
      console.log(`📥 STATUS RESPONSE  qid=${queueId}  status=${data.status}`);
      console.log(`   URL    : ${url}`);
      console.log(`   Body   :`, JSON.stringify(data, null, 2));
      console.log('════════════════════════════════');
    }

    if (!response.ok && data.error) {
      throw new Error(
        `Status check failed\nStatus: ${
          response.status
        }\nResponse: ${JSON.stringify(data, null, 2)}`,
      );
    }

    return data;
  } catch (err) {
    logError(url, err);
    throw err;
  }
}

/**
 * Get available templates
 */
export async function getTemplates() {
  const url = `${BASE_URL}?action=templates`;

  logRequest('GET', url);

  try {
    const response = await fetch(url, { headers: headers() });
    const data = await response.json();
    logResponse(url, response.status, data);

    return data.templates || [];
  } catch (err) {
    logError(url, err);
    throw err;
  }
}

/**
 * Get extraction history
 */
export async function getHistory(limit = 10, user = null, templateId = null) {
  let url = `${BASE_URL}?action=history&limit=${limit}`;
  if (user) url += `&user=${encodeURIComponent(user)}`;
  if (templateId) url += `&template_id=${templateId}`;

  logRequest('GET', url);

  try {
    const response = await fetch(url, { headers: headers() });
    const data = await response.json();
    logResponse(url, response.status, data);

    // Strip extracted_data and filter to DONE items only
    const history = (data.history || [])
      .filter(item => item.status === 'DONE')
      .map(item => ({
        queue_id: item.queue_id,
        file_name: item.file_name,
        status: item.status,
        template_id: item.template_id,
        confidence: item.confidence,
        processing_time: item.processing_time,
        created_at: item.created_at,
        created_by: item.created_by,
      }));

    return history;
  } catch (err) {
    logError(url, err);
    throw err;
  }
}

/**
 * Poll until extraction completes or fails
 */
export function pollUntilDone(
  queueId,
  onProgress,
  interval = 3000,
  timeout = 180000,
) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    const timer = setInterval(async () => {
      try {
        const elapsed = Math.round((Date.now() - startTime) / 1000);

        if (Date.now() - startTime > timeout) {
          clearInterval(timer);
          reject(new Error(`Timeout after ${timeout / 1000}s`));
          return;
        }

        const data = await getStatus(queueId);

        if (onProgress) onProgress(data.status, elapsed);

        if (data.status === 'DONE') {
          clearInterval(timer);
          resolve(data);
        } else if (data.status === 'FAILED') {
          clearInterval(timer);
          reject(new Error(data.error_message || 'Extraction failed'));
        }
      } catch (err) {
        console.warn('Poll error:', err.message);
      }
    }, interval);
  });
}
