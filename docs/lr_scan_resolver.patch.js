/**
 * LR Scan Resolver — drop-in for the Node `api/ai/lr` backend.
 *
 * Implements the agreed Case 1 / 2 / 3 with the fix for the Ranjit issue:
 * the scanned invoice ("15099/3") is normalized so it matches how the ERP
 * stores it ("015099") — stripping the "/n" part-suffix and ignoring leading
 * zeros — and when a number repeats it picks the newest / transporter-matching
 * row instead of failing.
 *
 * `pool` is the per-tenant mssql connection the backend already opens from
 * Aireg (Ip/Port/DbName/creds). Nothing about the connection changes — only
 * the matching query. Uses the `mssql` package (request().input(...)).
 *
 * Returns the same client_data shape the app already consumes, or null.
 */

// "15099/3" -> "15099" ; "FS/2627/000818" -> "FS/2627/000818" (no trailing /<digits>)
// We only strip a SUFFIX that is "/<digits>" (a copy/part marker), not internal slashes.
function stripPartSuffix(s) {
  if (s == null) return '';
  return String(s).trim().replace(/\/\d+\s*$/, '');
}

// numeric core for leading-zero-insensitive compare; null if not purely numeric
function numericCore(s) {
  const core = stripPartSuffix(s).replace(/^0+/, '');
  return /^\d+$/.test(core) ? core : null;
}

/**
 * CASE 1 — E-Way Bill match.
 * acc_ewaybill_up.Response_EwaybillNo = eway  →  entryid  →  acc_trns row.
 */
async function matchByEway(pool, ewayBillNo) {
  if (!ewayBillNo) return null;
  const r = await pool.request()
    .input('eway', ewayBillNo)
    .query(`
      SELECT TOP 1 b.id, b.uniqueid, b.entryno, b.entrydt, b.partyid, b.name AS party_name, b.transportid
      FROM acc_ewaybill_up e
      JOIN acc_trns b ON b.id = TRY_CAST(e.entryid AS INT)
      WHERE e.Response_EwaybillNo = @eway
        AND ISNULL(e.Response_EwaybillNo,'') <> ''
      ORDER BY e.id DESC`);
  return r.recordset[0] || null;
}

/**
 * CASE 2 — Invoice match (the part that was failing for Ranjit).
 * Ranking, best first:
 *   1 exact entryno/billno  ·  2 suffix-stripped exact  ·  3 numeric (leading-zero-insensitive)
 * Tie-break: same transporter as the LR first, then newest (id DESC).
 */
async function matchByInvoice(pool, invoiceNo, transportId = null) {
  if (!invoiceNo) return null;
  const stripped = stripPartSuffix(invoiceNo);
  const numCore  = numericCore(invoiceNo);

  const r = await pool.request()
    .input('inv',     invoiceNo)
    .input('stripped', stripped)
    .input('numCore',  numCore)        // may be null
    .input('trans',    transportId)    // may be null
    .query(`
      SELECT TOP 1
             b.id, b.uniqueid, b.entryno, b.entrydt, b.partyid, b.name AS party_name, b.transportid,
             CASE
               WHEN b.entryno = @inv      OR b.billno = @inv      THEN 1
               WHEN b.entryno = @stripped OR b.billno = @stripped THEN 2
               WHEN @numCore IS NOT NULL AND TRY_CAST(b.entryno AS INT) = TRY_CAST(@numCore AS INT) THEN 3
               ELSE 9
             END AS match_rank
      FROM acc_trns b
      WHERE b.entryno = @inv OR b.billno = @inv
         OR b.entryno = @stripped OR b.billno = @stripped
         OR (@numCore IS NOT NULL AND TRY_CAST(b.entryno AS INT) = TRY_CAST(@numCore AS INT))
      ORDER BY
        match_rank ASC,
        CASE WHEN @trans IS NOT NULL AND b.transportid = @trans THEN 0 ELSE 1 END,  -- prefer same transporter
        b.id DESC`);                                                                 -- then newest
  return r.recordset[0] || null;
}

/**
 * CASE 3 — Duplicate LR check.
 * Same LR No + Transport already in acc_lrupdate(_det) → already exists.
 */
async function isDuplicateLr(pool, lrNo, transportId) {
  if (!lrNo) return false;
  const r = await pool.request()
    .input('lrno',  lrNo)
    .input('trans', transportId)
    .query(`
      SELECT TOP 1 1 AS hit
      FROM acc_lrupdate_det d
      WHERE d.lrno = @lrno
        AND (@trans IS NULL OR d.transportid = @trans)`);
  return r.recordset.length > 0;
}

/**
 * Orchestrator — returns the client_data the app expects, or null.
 */
async function resolveScan(pool, { ewayBillNo, invoiceNo, lrNo, transportId = null }) {
  // Case 1 first (strongest), then Case 2.
  let bill = await matchByEway(pool, ewayBillNo);
  let matchedVia = bill ? 'eway_bill' : null;

  if (!bill) {
    bill = await matchByInvoice(pool, invoiceNo, transportId);
    if (bill) matchedVia = 'invoice';
  }

  if (!bill) return null;  // nothing matched → app keeps Party/Invoice blank

  const duplicate = await isDuplicateLr(pool, lrNo, bill.transportid);

  return {
    entry_id:        bill.id,
    uniqueid:        bill.uniqueid,
    invoice_number:  bill.entryno,
    invoice_date:    bill.entrydt,
    party_id:        bill.partyid,
    party_name:      bill.party_name,
    transport_id:    bill.transportid,
    matched_via:     matchedVia,
    lr_already_exists: duplicate,   // Case 3 → app shows "Already Exists" and blocks save
    scanned_lr_no:   lrNo,
  };
}

module.exports = { resolveScan, matchByInvoice, matchByEway, isDuplicateLr, stripPartSuffix, numericCore };
