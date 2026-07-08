<?php
/**
 * Local Media Upload Fallback
 * Used when client API is not configured - uploads to local server
 */

session_start();
header('Content-Type: application/json; charset=utf-8');

// Verify user is logged in
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

// Include required files
require_once '../dbClass.php';
require_once '../includes/media-popup-helper.php';

// Configuration
define('LOCAL_MEDIA_PATH', dirname(__DIR__) . '/img/');
define('LOCAL_MEDIA_URL', 'img/');
define('MAX_FILE_SIZE', 10 * 1024 * 1024); // 10MB default

// Default allowed extensions - extended to cover common business file types
$ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'rtf', 'zip', 'rar', '7z'];

// Dangerous extensions that should never be allowed regardless of field config
$BLOCKED_EXTENSIONS = ['exe', 'bat', 'cmd', 'com', 'msi', 'scr', 'pif', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ps1', 'php', 'phtml', 'asp', 'aspx', 'jsp', 'cgi', 'sh', 'bash', 'htaccess'];

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        throw new Exception('Method not allowed');
    }

    $fileData = null;
    $originalFileName = null;
    $fileType = null;
    $fileSize = 0;
    $folder = $_POST['folder'] ?? 'img/';

    // If field's allowed types are passed, merge with default list
    $fieldAllowedTypes = $_POST['allowedTypes'] ?? '';
    if (!empty($fieldAllowedTypes)) {
        $fieldTypes = array_map('trim', explode(',', strtolower($fieldAllowedTypes)));
        // Filter out blocked extensions and merge with defaults
        $fieldTypes = array_filter($fieldTypes, function($t) use ($BLOCKED_EXTENSIONS) {
            return !empty($t) && !in_array($t, $BLOCKED_EXTENSIONS);
        });
        $ALLOWED_EXTENSIONS = array_unique(array_merge($ALLOWED_EXTENSIONS, $fieldTypes));
    }

    // Check for file upload
    if (isset($_FILES['file']) && $_FILES['file']['error'] === UPLOAD_ERR_OK) {
        $fileData = file_get_contents($_FILES['file']['tmp_name']);
        $originalFileName = $_FILES['file']['name'];
        $fileType = $_FILES['file']['type'];
        $fileSize = $_FILES['file']['size'];
    }
    // Check for base64 data
    else {
        $input = file_get_contents('php://input');
        $json = json_decode($input, true);

        if ($json && isset($json['file'])) {
            $base64Data = $json['file'];
            if (strpos($base64Data, 'data:') === 0) {
                if (preg_match('/data:([^;]+);base64,(.+)/', $base64Data, $matches)) {
                    $fileType = $matches[1];
                    $fileData = base64_decode($matches[2]);
                }
            } else {
                $fileData = base64_decode($base64Data);
                $fileType = $json['type'] ?? 'application/octet-stream';
            }
            $originalFileName = $json['filename'] ?? 'upload_' . time();
            $fileSize = strlen($fileData);
            $folder = $json['folder'] ?? $folder;
        }
    }

    if ($fileData === null || $fileSize === 0) {
        throw new Exception('No file data received');
    }

    // Validate file size
    $maxSize = getEffectiveMaxFileSize($_POST['otherAttributes'] ?? '');
    if ($fileSize > ($maxSize * 1024 * 1024)) {
        throw new Exception("File too large. Maximum: {$maxSize}MB");
    }

    // Get and validate extension
    $extension = strtolower(pathinfo($originalFileName, PATHINFO_EXTENSION));
    if (!in_array($extension, $ALLOWED_EXTENSIONS)) {
        throw new Exception("File type not allowed: {$extension}");
    }

    // Ensure folder path is safe
    $folder = preg_replace('/[^a-zA-Z0-9_\/]/', '', $folder);
    $folder = rtrim($folder, '/') . '/';

    // Normalize folder - remove leading 'img/' if present since LOCAL_MEDIA_PATH already points to img/
    $subFolder = $folder;
    if (strpos($folder, 'img/') === 0) {
        $subFolder = substr($folder, 4); // Remove 'img/' prefix
    }

    // Create folder if not exists
    $fullFolderPath = LOCAL_MEDIA_PATH . $subFolder;
    if (!is_dir($fullFolderPath)) {
        if (!mkdir($fullFolderPath, 0755, true)) {
            throw new Exception('Failed to create storage directory');
        }
    }

    // Generate secure random filename
    $secureFileName = bin2hex(random_bytes(16)) . '.' . $extension;
    $filePath = $fullFolderPath . $secureFileName;

    // Save file
    if (file_put_contents($filePath, $fileData) === false) {
        throw new Exception('Failed to save file');
    }

    // Insert into database
    $userId = intval($_SESSION['user_id']);
    $relativePath = $folder . $secureFileName;

    $sql = "INSERT INTO kmainmedia (MediaName, MediaType, MediaFolder, OriginalFileName,
                                    FieldFolder, FullServerPath, FileSize, UploadedBy, UploadedAt)
            VALUES ('" . db::getInstance()->real_escape_string($secureFileName) . "',
                    '" . db::getInstance()->real_escape_string($extension) . "',
                    '" . db::getInstance()->real_escape_string($folder) . "',
                    '" . db::getInstance()->real_escape_string($originalFileName) . "',
                    '" . db::getInstance()->real_escape_string($folder) . "',
                    '" . db::getInstance()->real_escape_string($filePath) . "',
                    $fileSize,
                    $userId,
                    GETDATE())";

    $result = db::getInstance()->db_insertQuery($sql, "media-local-upload");

    if (!$result || !isset($result['last_id'])) {
        unlink($filePath); // Cleanup on failure
        throw new Exception('Database insert failed');
    }

    $mediaId = $result['last_id'];

    echo json_encode([
        'success' => true,
        'mediaId' => $mediaId,
        'filePath' => $folder . $secureFileName,  // $folder already contains 'img/' or full path
        'fileName' => $secureFileName,
        'originalFileName' => $originalFileName,
        'fileType' => $extension,
        'fileSize' => $fileSize,
        'folder' => $folder,
        'isLocal' => true
    ]);

} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
