# LR Scan Parser — Grok Server (112) Build & Deploy Guide

This document describes how to build and deploy the **LR document parser** on the
**112 server** so it calls the **Grok (xAI) API** server-side, while keeping the
exact same HTTP contract the mobile app already speaks. The result is a one-line
URL swap in the React Native app — no app logic changes required.

- **App side now:** `src/lrService/services/api.js` posts to
  `https://mfnew.mindforgeerp.com/api/ai/lr` (all endpoints via `?action=`) and
  polls for results.
- **Goal:** the backend performs OCR/field extraction using Grok and returns the
  same JSON contract the app already expects.
- **Grok key never ships in the app** — it lives only on the server.

> **Backend stack note:** the production backend is **Node.js**, not PHP. The PHP
> files in §5 are a **reference implementation** that documents the exact logic
> and contract (queue + worker + Grok call + JSON schema + PDF handling). Port the
> same behaviour to your Node/Express service. The parts that are
> language-agnostic and authoritative are **§2 (API contract)**, **§5.5's Grok
> prompt + JSON schema**, **§9 (smoke tests)**, and **§13 (field mapping)**.

---

## 1. Architecture

```
┌────────────┐  multipart upload   ┌─────────────────────────────┐
│  RN App    │ ───────────────────▶│  proxy.php (router)         │
│ ScanScreen │                     │   action=upload             │
│            │ ◀─────────────────── │   → returns { queue_id }    │
└────────────┘   { queue_id }      └──────────────┬──────────────┘
       │                                          │ spawns (non-blocking)
       │  GET action=status&id=...                ▼
       │  (poll every 3s)               ┌─────────────────────┐
       │                                │  worker.php (CLI)   │
       │                                │   1. read job row   │
       │                                │   2. PDF→image      │
       │                                │   3. call Grok      │
       │                                │   4. parse JSON     │
       │                                │   5. write result   │
       │ ◀───────────────────────────── └─────────┬───────────┘
       │   { status:DONE, extracted_data, ... }   │
       │                                          ▼
       │                                  ┌───────────────┐
       │                                  │  jobs.sqlite  │
       │                                  └───────────────┘
                                                  ▲
                                                  │ Bearer key
                                          ┌───────────────┐
                                          │  api.x.ai     │
                                          │  Grok vision  │
                                          └───────────────┘
```

**Why a queue + worker?** The app's `pollUntilDone()` expects `upload` to return
immediately with a `queue_id`, then polls `status` until `DONE`/`FAILED`. Grok
vision calls take several seconds, so we process asynchronously in a background
worker and store state in SQLite. This keeps the existing polling logic intact.

---

## 2. API Contract (MUST match the app exactly)

The app code that depends on this (`src/lrService/services/api.js` +
`src/lrService/screens/ScanScreen.js`):

### 2.1 `POST proxy.php?action=upload`
Multipart form fields the app sends:

| field         | required | notes                                            |
|---------------|----------|--------------------------------------------------|
| `file`        | yes      | image/jpeg, image/png, or application/pdf        |
| `template_id` | no       | currently the LR template id                     |
| `user`        | yes      | `"MOBILE"`                                        |
| `RegID`       | no       | ERP registration id (passthrough/logging)        |
| `user_id`     | no       | ERP user id (passthrough/logging)                |
| `client_db`   | no       | optional                                         |

**Response (200):**
```json
{ "success": true, "queue_id": "a1b2c3d4e5f6" }
```
On failure the app throws if `response.ok` is false **or** `success` is not true,
so always return `{ "success": false, "error": "..." }` with a non-2xx code on error.

### 2.2 `GET proxy.php?action=status&id=<queue_id>`
**Response while processing:**
```json
{ "status": "PROCESSING" }
```
`status` ∈ `PENDING | PROCESSING | DONE | FAILED`.

**Response when done:**
```json
{
  "status": "DONE",
  "extracted_data": {
    "lr_number": "...",
    "lr_date": "10/05/2026",
    "invoice_number": "...",
    "invoice_date": "...",
    "eway_bill_no": "...",
    "eway_bill_date": "...",
    "transporter_name": "...",
    "consignor_name": "...",
    "consignee_name": "..."
  },
  "confidence": "high",
  "processing_time": 7
}
```
**Response on failure:**
```json
{ "status": "FAILED", "error_message": "Grok call failed: ..." }
```

> The app's `fillFormFromExtraction()` reads these keys: `lr_number`, `lr_date`,
> `invoice_number`, `eway_bill_no`, `transporter_name`, `invoice_date`,
> `eway_bill_date`. Keep these names exact. Extra keys are fine (shown in ResultCard).

### 2.3 `GET proxy.php?action=history&limit=10&template_id=<id>`
```json
{
  "history": [
    {
      "queue_id": "a1b2c3d4e5f6",
      "file_name": "DOC_1717000000.jpg",
      "status": "DONE",
      "template_id": 1,
      "confidence": "high",
      "processing_time": 7,
      "created_at": "2026-05-30 10:12:00",
      "created_by": "MOBILE",
      "extracted_data": { ... }
    }
  ]
}
```
The app filters to `status === 'DONE'` and strips `extracted_data` itself, but you
may include it.

### 2.4 `GET proxy.php?action=templates`
```json
{
  "templates": [
    { "TemplateID": 1, "Name": "Lorry Receipt", "Description": "LR / consignment note" }
  ]
}
```
`LrHomeScreen` renders these as the document-type cards.

---

## 3. Prerequisites on the 112 server

```bash
# PHP 8.1+ with extensions
sudo apt-get update
sudo apt-get install -y php php-cli php-curl php-sqlite3 php-mbstring php-gd

# Poppler for PDF→image (first page rendering)
sudo apt-get install -y poppler-utils   # provides pdftoppm

# A web server (pick one)
sudo apt-get install -y apache2 libapache2-mod-php   # Apache
# or
sudo apt-get install -y nginx php-fpm                 # Nginx + FPM
```

Get an xAI API key from <https://console.x.ai> and keep it **only** on this server.

---

## 4. Directory Layout

```
/var/www/lrparse/
├── proxy.php          # HTTP router: upload / status / history / templates
├── worker.php         # CLI worker: does the Grok extraction
├── grok.php           # Grok client + prompt + JSON schema
├── db.php             # SQLite open + migrate helpers
├── config.php         # secrets + tunables (chmod 600, NOT web-readable ideally)
├── templates.php      # static template list
├── storage/
│   ├── jobs.sqlite    # job/result/history table
│   └── uploads/       # saved input files (auto-pruned)
└── logs/
    └── worker.log
```

```bash
sudo mkdir -p /var/www/lrparse/storage/uploads /var/www/lrparse/logs
sudo chown -R www-data:www-data /var/www/lrparse
sudo chmod -R 770 /var/www/lrparse/storage /var/www/lrparse/logs
```

---

## 5. All the Logic (reference implementation)

### 5.1 `config.php`
```php
<?php
// /var/www/lrparse/config.php   — chmod 600, owned by www-data
return [
    'GROK_API_KEY'   => getenv('GROK_API_KEY') ?: 'xai-REPLACE_ME',
    'GROK_BASE'      => 'https://api.x.ai/v1',
    // Vision-capable model. Use the latest your account has access to.
    // Fallbacks: 'grok-2-vision-1212'. Check https://docs.x.ai/docs/models
    'GROK_MODEL'     => getenv('GROK_MODEL') ?: 'grok-2-vision-1212',
    'BASE_DIR'       => __DIR__,
    'STORAGE_DIR'    => __DIR__ . '/storage',
    'UPLOAD_DIR'     => __DIR__ . '/storage/uploads',
    'DB_PATH'        => __DIR__ . '/storage/jobs.sqlite',
    'LOG_PATH'       => __DIR__ . '/logs/worker.log',
    'PHP_BIN'        => '/usr/bin/php',
    'PDFTOPPM_BIN'   => '/usr/bin/pdftoppm',
    'MAX_BYTES'      => 15 * 1024 * 1024,  // 15 MB upload cap
    'PRUNE_HOURS'    => 24,                // delete uploads older than this
    // Optional shared secret. If set, app must send header X-API-Key.
    // Leave null to match the current app (API_KEY = null).
    'API_KEY'        => null,
];
```

> **Tip:** prefer setting `GROK_API_KEY` via an environment variable in the web
> server / systemd unit rather than hardcoding it. See §7.

### 5.2 `db.php`
```php
<?php
function db(array $cfg): PDO {
    $pdo = new PDO('sqlite:' . $cfg['DB_PATH']);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->exec('PRAGMA journal_mode=WAL;');
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS jobs (
            queue_id        TEXT PRIMARY KEY,
            file_name       TEXT,
            file_path       TEXT,
            mime            TEXT,
            template_id     INTEGER,
            status          TEXT DEFAULT 'PENDING',
            extracted_json  TEXT,
            confidence      TEXT,
            processing_time INTEGER DEFAULT 0,
            error_message   TEXT,
            created_by      TEXT,
            reg_id          TEXT,
            user_id         TEXT,
            created_at      TEXT DEFAULT (datetime('now','localtime')),
            updated_at      TEXT
        );
    ");
    return $pdo;
}
```

### 5.3 `templates.php`
```php
<?php
// Static template list. Add more rows if you support more document types.
return [
    ['TemplateID' => 1, 'Name' => 'Lorry Receipt', 'Description' => 'LR / consignment note'],
];
```

### 5.4 `proxy.php` — the router (all four actions)
```php
<?php
declare(strict_types=1);
$cfg = require __DIR__ . '/config.php';
require __DIR__ . '/db.php';

header('Content-Type: application/json');

// ---- optional auth (matches app's X-API-Key; app sends none by default) ----
if (!empty($cfg['API_KEY'])) {
    $sent = $_SERVER['HTTP_X_API_KEY'] ?? '';
    if (!hash_equals($cfg['API_KEY'], $sent)) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Unauthorized']);
        exit;
    }
}

$action = $_GET['action'] ?? '';

try {
    switch ($action) {
        case 'upload':    handle_upload($cfg);    break;
        case 'status':    handle_status($cfg);    break;
        case 'history':   handle_history($cfg);   break;
        case 'templates': handle_templates($cfg); break;
        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => "Unknown action '$action'"]);
    }
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}

// ───────────────────────────────────────────────────────────────────────────
function handle_upload(array $cfg): void {
    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'No file uploaded']);
        return;
    }
    $f = $_FILES['file'];
    if ($f['size'] > $cfg['MAX_BYTES']) {
        http_response_code(413);
        echo json_encode(['success' => false, 'error' => 'File too large']);
        return;
    }

    // Validate mime
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime  = finfo_file($finfo, $f['tmp_name']);
    finfo_close($finfo);
    $allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!in_array($mime, $allowed, true)) {
        http_response_code(415);
        echo json_encode(['success' => false, 'error' => "Unsupported type: $mime"]);
        return;
    }

    $queueId = bin2hex(random_bytes(8));
    $ext     = $mime === 'application/pdf' ? 'pdf' : explode('/', $mime)[1];
    $safe    = $queueId . '.' . $ext;
    $dest    = $cfg['UPLOAD_DIR'] . '/' . $safe;
    if (!move_uploaded_file($f['tmp_name'], $dest)) {
        throw new RuntimeException('Failed to store upload');
    }

    $pdo = db($cfg);
    $stmt = $pdo->prepare("INSERT INTO jobs
        (queue_id, file_name, file_path, mime, template_id, status, created_by, reg_id, user_id)
        VALUES (?,?,?,?,?, 'PENDING', ?,?,?)");
    $stmt->execute([
        $queueId,
        $f['name'] ?: $safe,
        $dest,
        $mime,
        isset($_POST['template_id']) ? (int)$_POST['template_id'] : null,
        $_POST['user']    ?? 'MOBILE',
        $_POST['RegID']   ?? null,
        $_POST['user_id'] ?? null,
    ]);

    // Fire-and-forget background worker (non-blocking)
    $php  = escapeshellarg($cfg['PHP_BIN']);
    $wrk  = escapeshellarg($cfg['BASE_DIR'] . '/worker.php');
    $arg  = escapeshellarg($queueId);
    $log  = escapeshellarg($cfg['LOG_PATH']);
    exec("$php $wrk $arg >> $log 2>&1 &");

    echo json_encode(['success' => true, 'queue_id' => $queueId]);
}

// ───────────────────────────────────────────────────────────────────────────
function handle_status(array $cfg): void {
    $id  = $_GET['id'] ?? '';
    $pdo = db($cfg);
    $row = $pdo->prepare("SELECT * FROM jobs WHERE queue_id = ?");
    $row->execute([$id]);
    $job = $row->fetch(PDO::FETCH_ASSOC);

    if (!$job) {
        http_response_code(404);
        echo json_encode(['error' => 'Not found']);
        return;
    }

    if ($job['status'] === 'DONE') {
        echo json_encode([
            'status'          => 'DONE',
            'extracted_data'  => json_decode($job['extracted_json'] ?: '{}', true),
            'confidence'      => $job['confidence'] ?: 'medium',
            'processing_time' => (int)$job['processing_time'],
        ]);
    } elseif ($job['status'] === 'FAILED') {
        echo json_encode([
            'status'        => 'FAILED',
            'error_message' => $job['error_message'] ?: 'Extraction failed',
        ]);
    } else {
        echo json_encode(['status' => $job['status']]);
    }
}

// ───────────────────────────────────────────────────────────────────────────
function handle_history(array $cfg): void {
    $limit = isset($_GET['limit']) ? max(1, min(50, (int)$_GET['limit'])) : 10;
    $tid   = isset($_GET['template_id']) ? (int)$_GET['template_id'] : null;
    $pdo   = db($cfg);

    $sql = "SELECT queue_id, file_name, status, template_id, confidence,
                   processing_time, created_at, created_by, extracted_json
            FROM jobs WHERE status = 'DONE'";
    $params = [];
    if ($tid !== null) { $sql .= " AND template_id = ?"; $params[] = $tid; }
    $sql .= " ORDER BY created_at DESC LIMIT ?";
    $params[] = $limit;

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $history = array_map(function ($r) {
        return [
            'queue_id'        => $r['queue_id'],
            'file_name'       => $r['file_name'],
            'status'          => $r['status'],
            'template_id'     => $r['template_id'] !== null ? (int)$r['template_id'] : null,
            'confidence'      => $r['confidence'],
            'processing_time' => (int)$r['processing_time'],
            'created_at'      => $r['created_at'],
            'created_by'      => $r['created_by'],
            'extracted_data'  => json_decode($r['extracted_json'] ?: '{}', true),
        ];
    }, $stmt->fetchAll(PDO::FETCH_ASSOC));

    echo json_encode(['history' => $history]);
}

// ───────────────────────────────────────────────────────────────────────────
function handle_templates(array $cfg): void {
    echo json_encode(['templates' => require __DIR__ . '/templates.php']);
}
```

### 5.5 `grok.php` — Grok client, prompt, and schema (the extraction brain)
```php
<?php
declare(strict_types=1);

/**
 * Convert the input file to a base64 image data URL.
 * PDFs are rendered (first page) to PNG via pdftoppm.
 * Returns [dataUrl, cleanupPath|null].
 */
function file_to_image_data_url(array $cfg, string $path, string $mime): array {
    if ($mime === 'application/pdf') {
        $out = sys_get_temp_dir() . '/' . bin2hex(random_bytes(6));
        // -r 200 = 200 DPI, -f 1 -l 1 = first page only, -png
        $cmd = sprintf(
            '%s -png -r 200 -f 1 -l 1 %s %s 2>&1',
            escapeshellarg($cfg['PDFTOPPM_BIN']),
            escapeshellarg($path),
            escapeshellarg($out)
        );
        exec($cmd, $o, $rc);
        $png = $out . '-1.png';
        if ($rc !== 0 || !file_exists($png)) {
            // pdftoppm names vary (-1 / -01); try a glob fallback
            $cand = glob($out . '*.png');
            if ($cand) { $png = $cand[0]; } else {
                throw new RuntimeException('PDF render failed: ' . implode("\n", $o));
            }
        }
        $b64 = base64_encode(file_get_contents($png));
        return ['data:image/png;base64,' . $b64, $png];
    }

    $b64 = base64_encode(file_get_contents($path));
    return ['data:' . $mime . ';base64,' . $b64, null];
}

/** JSON schema for structured Grok output — keys MUST match the app. */
function lr_json_schema(): array {
    $str = ['type' => ['string', 'null']];
    return [
        'name'   => 'lr_extraction',
        'strict' => true,
        'schema' => [
            'type' => 'object',
            'additionalProperties' => false,
            'properties' => [
                'lr_number'        => $str,
                'lr_date'          => $str,   // DD/MM/YYYY
                'invoice_number'   => $str,
                'invoice_date'     => $str,   // DD/MM/YYYY
                'eway_bill_no'     => $str,
                'eway_bill_date'   => $str,   // DD/MM/YYYY
                'transporter_name' => $str,
                'consignor_name'   => $str,
                'consignee_name'   => $str,
                'confidence'       => ['type' => 'string', 'enum' => ['high','medium','low']],
            ],
            'required' => [
                'lr_number','lr_date','invoice_number','invoice_date',
                'eway_bill_no','eway_bill_date','transporter_name',
                'consignor_name','consignee_name','confidence',
            ],
        ],
    ];
}

function lr_system_prompt(): string {
    return <<<TXT
You are an expert data-extraction engine for Indian logistics documents
(Lorry Receipts / consignment notes / transport bilty and their attached tax
invoices and e-way bills).

Extract these fields from the document image. Rules:
- Dates MUST be normalized to DD/MM/YYYY. If only partially legible, return null.
- "lr_number" is the LR / consignment note / bilty number (NOT the invoice number).
- "invoice_number" is the tax invoice / bill number. If it is not in a labelled field, check the "Private Mark" / "P.M." field (e.g. "1188*1" → return only "1188").
- "eway_bill_no" is the 12-digit e-way bill number if present.
- "transporter_name" is the transport company / carrier name.
- Use null (not empty string, not guesses) for any field you cannot read.
- Set "confidence" to high/medium/low for the overall extraction quality.
Return ONLY the structured JSON object — no prose.
TXT;
}

/**
 * Call Grok vision and return [extracted_array, confidence].
 */
function grok_extract(array $cfg, string $dataUrl): array {
    $payload = [
        'model'       => $cfg['GROK_MODEL'],
        'temperature' => 0,
        'messages'    => [
            ['role' => 'system', 'content' => lr_system_prompt()],
            ['role' => 'user', 'content' => [
                ['type' => 'text', 'text' => 'Extract the LR fields from this document.'],
                ['type' => 'image_url', 'image_url' => ['url' => $dataUrl, 'detail' => 'high']],
            ]],
        ],
        'response_format' => [
            'type'        => 'json_schema',
            'json_schema' => lr_json_schema(),
        ],
    ];

    $ch = curl_init($cfg['GROK_BASE'] . '/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 120,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $cfg['GROK_API_KEY'],
        ],
        CURLOPT_POSTFIELDS     => json_encode($payload),
    ]);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);

    if ($resp === false)      throw new RuntimeException("Grok curl error: $err");
    if ($code < 200 || $code >= 300) throw new RuntimeException("Grok HTTP $code: $resp");

    $json = json_decode($resp, true);
    $content = $json['choices'][0]['message']['content'] ?? null;
    if (!$content) throw new RuntimeException("Grok empty response: $resp");

    $data = json_decode($content, true);
    if (!is_array($data)) throw new RuntimeException("Grok non-JSON content: $content");

    $confidence = $data['confidence'] ?? 'medium';
    unset($data['confidence']);

    // Drop nulls so the app's `if (data.x)` guards behave cleanly
    $data = array_filter($data, fn($v) => $v !== null && $v !== '');

    return [$data, $confidence];
}
```

### 5.6 `worker.php` — the async processor
```php
<?php
declare(strict_types=1);
$cfg = require __DIR__ . '/config.php';
require __DIR__ . '/db.php';
require __DIR__ . '/grok.php';

$queueId = $argv[1] ?? '';
if ($queueId === '') { fwrite(STDERR, "no queue id\n"); exit(1); }

$pdo = db($cfg);
$sel = $pdo->prepare("SELECT * FROM jobs WHERE queue_id = ?");
$sel->execute([$queueId]);
$job = $sel->fetch(PDO::FETCH_ASSOC);
if (!$job) { fwrite(STDERR, "job $queueId not found\n"); exit(1); }

$mark = fn(string $st, array $ex = []) => update_job($pdo, $queueId, $st, $ex);
$mark('PROCESSING');

$start   = time();
$cleanup = null;
try {
    [$dataUrl, $cleanup] = file_to_image_data_url($cfg, $job['file_path'], $job['mime']);
    [$data, $confidence] = grok_extract($cfg, $dataUrl);

    $mark('DONE', [
        'extracted_json'  => json_encode($data),
        'confidence'      => $confidence,
        'processing_time' => time() - $start,
    ]);
    fwrite(STDOUT, "[$queueId] DONE in " . (time() - $start) . "s\n");
} catch (Throwable $e) {
    $mark('FAILED', ['error_message' => $e->getMessage()]);
    fwrite(STDERR, "[$queueId] FAILED: " . $e->getMessage() . "\n");
} finally {
    if ($cleanup && file_exists($cleanup)) @unlink($cleanup);
    prune_old_uploads($cfg);
}

function update_job(PDO $pdo, string $id, string $status, array $extra): void {
    $fields = ['status' => $status, 'updated_at' => date('Y-m-d H:i:s')];
    $fields = array_merge($fields, $extra);
    $set = implode(', ', array_map(fn($k) => "$k = :$k", array_keys($fields)));
    $stmt = $pdo->prepare("UPDATE jobs SET $set WHERE queue_id = :id");
    $fields['id'] = $id;
    $stmt->execute($fields);
}

function prune_old_uploads(array $cfg): void {
    $cutoff = time() - $cfg['PRUNE_HOURS'] * 3600;
    foreach (glob($cfg['UPLOAD_DIR'] . '/*') as $f) {
        if (is_file($f) && filemtime($f) < $cutoff) @unlink($f);
    }
}
```

---

## 6. Web server config

### 6.1 Apache (`/etc/apache2/sites-available/lrparse.conf`)
```apache
<VirtualHost *:80>
    ServerName 112.example.local        # or the bare IP
    DocumentRoot /var/www/lrparse

    <Directory /var/www/lrparse>
        Require all granted
        AllowOverride None
    </Directory>

    # Never serve secrets / db over HTTP
    <FilesMatch "\.(sqlite|log)$|config\.php|db\.php|grok\.php|worker\.php|templates\.php">
        Require all denied
    </FilesMatch>

    php_admin_value upload_max_filesize 15M
    php_admin_value post_max_size 16M

    SetEnv GROK_API_KEY "xai-REPLACE_ME"
    SetEnv GROK_MODEL   "grok-2-vision-1212"
</VirtualHost>
```
```bash
sudo a2ensite lrparse && sudo systemctl reload apache2
```

### 6.2 Nginx + PHP-FPM (`/etc/nginx/sites-available/lrparse`)
```nginx
server {
    listen 80;
    server_name 112.example.local;
    root /var/www/lrparse;
    client_max_body_size 16M;

    location ~ \.(sqlite|log)$ { deny all; }
    location ~ /(config|db|grok|worker|templates)\.php$ { deny all; }

    location / { try_files $uri $uri/ =404; }

    location = /proxy.php {
        include fastcgi_params;
        fastcgi_pass unix:/run/php/php-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $document_root/proxy.php;
        fastcgi_param GROK_API_KEY "xai-REPLACE_ME";
        fastcgi_param GROK_MODEL   "grok-2-vision-1212";
        fastcgi_read_timeout 130;
    }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/lrparse /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

> The background worker is spawned by `exec(... &)` from `proxy.php`, so it runs as
> the web user (`www-data`). Ensure `exec` is **not** in `disable_functions`
> (`php -i | grep disable_functions`). If your hardening forbids `exec`, see §10
> for a cron-based worker alternative.

---

## 7. Keeping the Grok key out of the codebase

Best: inject via the web server (`SetEnv` / `fastcgi_param` above) or a systemd
drop-in, and leave `config.php`'s default as a placeholder. Then:

```bash
# quick local test for the CLI worker
export GROK_API_KEY="xai-..."
php /var/www/lrparse/worker.php <some-queue-id>
```

`chmod 600 config.php` and make sure the deny rules in §6 block direct access.

---

## 8. Build & deploy with Claude (Desktop or CLI)

You can have Claude scaffold all of this on the 112 box. Two paths:

### 8.1 Claude Code CLI (run *on* the 112 server)
```bash
# 1. Install (one-time)
curl -fsSL https://claude.ai/install.sh | sh        # or: npm i -g @anthropic-ai/claude-code
claude --version

# 2. Make a project dir and launch Claude there
mkdir -p ~/lrparse-build && cd ~/lrparse-build
claude
```
Then paste this prompt to Claude:
```
Create a PHP 8 LR-document parser service with these files exactly as specified
in LR_GROK_SERVER.md sections 5.1–5.6: config.php, db.php, templates.php,
proxy.php, grok.php, worker.php. It must expose proxy.php with actions
upload/status/history/templates, store jobs in SQLite, render PDFs via pdftoppm,
and call the xAI Grok vision API server-side with structured JSON output whose
keys are: lr_number, lr_date, invoice_number, invoice_date, eway_bill_no,
eway_bill_date, transporter_name, consignor_name, consignee_name, confidence.
Then deploy to /var/www/lrparse, set permissions per section 4, and configure
<Apache|Nginx> per section 6. Do not hardcode the API key — read it from the
GROK_API_KEY env var.
```
Useful follow-ups for Claude:
```
Verify exec() is enabled and run the curl smoke tests from section 9.
Set up the systemd EnvironmentFile so GROK_API_KEY is injected, not hardcoded.
Tail logs/worker.log and walk me through a real upload end-to-end.
```

> Tip: copy this `LR_GROK_SERVER.md` onto the server first (`scp` it), then tell
> Claude “follow LR_GROK_SERVER.md” so it has the full spec and reference code.

### 8.2 Claude Desktop (with MCP filesystem/SSH)
1. Add a filesystem MCP server (or an SSH/remote-exec MCP) pointed at the 112 host
   in Claude Desktop settings.
2. Attach this `LR_GROK_SERVER.md` to the conversation.
3. Ask: *“Using the attached spec, create all six PHP files under /var/www/lrparse
   on the 112 server, set the permissions in §4, and the web-server config in §6.
   Inject GROK_API_KEY via env, never hardcode it.”*
4. Approve each file-write / command. Finish with the §9 smoke tests.

If Claude Desktop has no remote access, have it generate the files locally, then:
```bash
scp -r lrparse/ user@112-host:/tmp/lrparse
ssh user@112-host 'sudo cp -r /tmp/lrparse/* /var/www/lrparse/ && sudo chown -R www-data:www-data /var/www/lrparse'
```

---

## 9. Smoke tests (run after deploy)

```bash
HOST=http://112.example.local/lrparse        # adjust

# templates
curl -s "$HOST/proxy.php?action=templates" | jq

# upload an image and capture the queue id
QID=$(curl -s -F "file=@/path/to/lr.jpg" -F "user=MOBILE" -F "template_id=1" \
      "$HOST/proxy.php?action=upload" | jq -r .queue_id)
echo "queue_id=$QID"

# poll status until DONE
for i in $(seq 1 30); do
  S=$(curl -s "$HOST/proxy.php?action=status&id=$QID")
  echo "$S"
  echo "$S" | jq -e '.status=="DONE" or .status=="FAILED"' >/dev/null && break
  sleep 3
done

# history
curl -s "$HOST/proxy.php?action=history&limit=5&template_id=1" | jq
```

Test a PDF too: `-F "file=@/path/to/lr.pdf"`.

---

## 10. App-side change (1 line) + cleartext note

In `src/lrService/services/api.js` (already applied):
```js
// before
const BASE_URL = 'https://dummy.kreonsolutions.in/texai/proxy.php';
// after
const BASE_URL = 'https://mfnew.mindforgeerp.com/api/ai/lr';
```
No other app changes are needed — every call is built as `${BASE_URL}?action=...`,
so the four endpoints resolve to
`…/api/ai/lr?action=upload|status|history|templates`. Because it's **HTTPS**, no
Android cleartext exception is required.

> The cleartext config below is only relevant if you ever point the app at a
> plain-**HTTP** host. Skip it for `mfnew.mindforgeerp.com`.

`android/app/src/main/res/xml/network_security_config.xml`:
```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="true">112.example.local</domain>
  </domain-config>
</network-security-config>
```
Reference it in `AndroidManifest.xml`:
```xml
<application android:networkSecurityConfig="@xml/network_security_config" ... >
```
iOS: add an ATS exception in `Info.plist` for the host if using HTTP.

> The app's `API_KEY` constant is `null` today, so leave `config.php`'s `API_KEY`
> null for a drop-in swap. To require auth, set both to the same secret.

---

## 11. Worker without `exec()` (hardened hosts)

If `exec` is disabled, drop the spawn line in `handle_upload` and add a cron that
processes pending jobs every minute:

```bash
* * * * * www-data /usr/bin/php /var/www/lrparse/cron_worker.php >> /var/www/lrparse/logs/worker.log 2>&1
```
`cron_worker.php`:
```php
<?php
$cfg = require __DIR__ . '/config.php';
require __DIR__ . '/db.php';
$pdo = db($cfg);
$rows = $pdo->query("SELECT queue_id FROM jobs WHERE status='PENDING' LIMIT 5")
            ->fetchAll(PDO::FETCH_COLUMN);
foreach ($rows as $id) {
    passthru(escapeshellarg($cfg['PHP_BIN']) . ' ' .
             escapeshellarg(__DIR__ . '/worker.php') . ' ' . escapeshellarg($id));
}
```
Polling still works; jobs just start within ~60s.

---

## 12. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `upload` returns success but status stays `PENDING` forever | `exec()` disabled or worker can't write DB | check `disable_functions`; use §11 cron; verify `storage/` is `www-data` writable |
| `Grok HTTP 401` | bad/absent API key | confirm `GROK_API_KEY` env reaches PHP (`<?php echo getenv('GROK_API_KEY');`) |
| `Grok HTTP 404 model` | model name not on your account | set `GROK_MODEL` to a vision model you have (e.g. `grok-2-vision-1212`) |
| PDF jobs FAIL with "PDF render failed" | `pdftoppm` missing/path wrong | `which pdftoppm`; set `PDFTOPPM_BIN` |
| App shows "Upload failed" | non-2xx or `success:false` | curl the endpoint; check Apache/Nginx error log |
| Android release can't reach server | cleartext blocked | §10 network security config or use HTTPS |
| Fields blank in app but JSON has data | key names mismatch | keys must be `lr_number`,`lr_date`,`invoice_number`,`eway_bill_no`,`transporter_name`,`invoice_date`,`eway_bill_date` |

---

## 13. Field mapping reference (server JSON → app)

| Grok JSON key      | App state (`ScanScreen.fillFormFromExtraction`) |
|--------------------|--------------------------------------------------|
| `lr_number`        | `setLrNo(...)`                                   |
| `lr_date`          | `setLrDate(parseDateString(...))`                |
| `invoice_number`   | `setInvoiceNumber(...)` + auto-match invoice list|
| `eway_bill_no`     | `setEwayBill(...)`                               |
| `transporter_name` | `setTransporter(...)`                            |
| `invoice_date` / `eway_bill_date` | `setInvoiceDate(...)`             |
| `confidence`       | shown in `ResultCard` badge                      |
| others (`consignor_name`, `consignee_name`, …) | listed in ResultCard |

Keep these names stable and the app needs **zero** logic changes — only the
`BASE_URL` swap in §10.

---

## 14. Crop & Adjust step (mobile)

After Camera/Gallery capture (images only — PDFs skip this), the app shows a
full-screen **Crop & Adjust** step before upload
(`src/lrService/components/CropAdjustModal.js`):

* **Crop box** — draggable corner handles; starts at the full frame. Tighten it
  to just the LR so the LR fills the frame (much better LLM extraction).
* **Auto-detect LR** — heuristic that snaps the crop box to the central region.
  (Swap in a native edge detector to snap to the largest bright rectangle.)
* **Rotation** — `↺ 90°` `⟲ 180°` `↻ 90°` `Reset`. The backend applies
  EXIF-orientation auto-rotation, but EXIF is often missing/wrong (gallery,
  WhatsApp), so the user can bake an upright rotation here.
* **Confirm & Upload** runs the crop/rotate and continues into the existing
  upload + extraction flow; **Cancel** discards the scan.

The crop/rotate is baked into a new JPEG by
`src/lrService/services/imageManipulation.js` using two native libs:
`@react-native-community/image-editor` (crop) and
`@bam.tech/react-native-image-resizer` (rotate). Both are lazy-required, so the
screen degrades gracefully (uploads the original) if a native rebuild hasn't run.
Run `npm install` and rebuild the app (`pod install` for iOS).

## 15. Additive `client_data` fields (mobile)

All optional — when absent, the app falls back to the current manual behaviour.

| `client_data` key       | App behaviour (`ScanScreen`)                                  |
|-------------------------|--------------------------------------------------------------|
| `party_id`              | pre-selects the Party dropdown                               |
| `matched_via`           | `gstin`/`eway_bill`/`invoice` → authoritative, silent select; `gstin` also shows a green "GSTIN match" badge; `fuzzy_name` → warn badge "Auto-selected (best guess)" |
| `lr_match_status`       | drives the 4-case decision tree below                       |
| `existing_lr_no` / `existing_lr_date` | the LR already on file (shown in popups B/C/A) |
| `scanned_lr_no`         | the LR read off the current scan (popup B)                  |
| `invoice_number` / `party_name` | shown in the decision popups                        |

### Duplicate-LR decision tree (`lr_match_status`)

`src/lrService/components/LrMatchPopup.js` + `ScanScreen.applyLrMatch`:

| `lr_match_status`       | UX                          | Submit |
|-------------------------|-----------------------------|--------|
| `fresh`                 | no popup                    | enabled |
| `same_lr_saved`         | Popup A (block, allow open) | disabled |
| `different_lr_saved`    | Popup B (warn, decide)      | disabled until "Replace with scanned" |
| `saved_but_scan_missing`| Popup C (info, verify)      | disabled |

Backwards compatibility: if `lr_match_status` is missing (older API), it falls
back to the binary `lr_already_assigned` flag (`true` → popup A, else `fresh`).
If `client_data` is null, the manual pick flow is used.

> **Note:** "Open existing LR" loads the existing LR into the entry form for
> editing in-place (this app has no separate LR Update Entry screen). When such
> a screen is added, swap `handleOpenExistingLr` to navigate with
> `party_id` + `entryno` (= `invoice_number`).
