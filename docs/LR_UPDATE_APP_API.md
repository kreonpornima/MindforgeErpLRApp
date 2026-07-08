# LR Update — Mobile App API (`/api/ai/lr/app`)

The LR Update flow (pick **party → invoice → enter LR → save**) used to call the
legacy `general.php` cases 36–39, which invoked the `app_lr_*` stored procedures
**directly**. That coupled the app to one tenant's SP layout.

The new API moves that resolution server-side. The app talks to four
tenant-agnostic endpoints; the API resolves the correct tenant DB and the
per-tenant stored procedures internally. **No tenant-specific logic lives in the
app.** If a client gets a customization later, the API picks it up — no app
change, no new release.

- **Base URL:** `https://mfms.mindforgeerp.com/api/ai/lr/app`
- **Auth:** SSO cookie **OR** `X-API-Key` header (same as today's `/api/ai/lr`
  scan endpoints).
- **Tenant key:** every request carries **`aireg`** — the `Aireg.ID` from
  `Main.dbo.Aireg` that identifies tenant + company + year + division. It picks
  which tenant DB the API queries. Send it as a body field on every call (or as
  the header `X-Aireg-Id`).

> In the app, `aireg` is the **`RegID` of the selected company**
> (`storageService.getCurrentRegId()`) — the same value the legacy LR cases sent
> as `RegID`.

---

## Endpoints

All are `POST` with a JSON body. Response shapes are identical per tenant.

| Endpoint            | Body                                | Returns |
|---------------------|-------------------------------------|---------|
| `POST /party`       | `{ aireg }`                         | `[{ PartyId, PartyName, Gstno }, …]` — debtors with at least one unfinished sales bill |
| `POST /inv`         | `{ aireg, partyId }`                | `[{ InvId, UniqueId, InvNo, InvDate, Transport, EwayBillNo }, …]` — invoices for that party awaiting LR |
| `POST /inv-detail`  | `{ aireg, uniqueId }`               | `{ InvId, UniqueId, InvNo, InvDate, Transport, EwayBillNo, LRNo, LRDate }` — one invoice's detail |
| `POST /save`        | `{ aireg, uniqueId, lrNo, lrDate }` | `{ ok:true, data:[{ Result:'OK', up_id, entryno, uniqueid }] }` — persists the LR |

### Examples

```http
POST /api/ai/lr/app/party
Content-Type: application/json

{ "aireg": 71 }
```
```json
[
  { "PartyId": 1024, "PartyName": "ACME TRADERS", "Gstno": "27ABCDE1234F1Z5" }
]
```

```http
POST /api/ai/lr/app/save
{ "aireg": 71, "uniqueId": "INV-88231", "lrNo": "LR/2026/0042", "lrDate": "2026-06-13" }
```
```json
{ "ok": true, "data": [ { "Result": "OK", "up_id": 5567, "entryno": 88231, "uniqueid": "INV-88231" } ] }
```

---

## App wiring

- `src/config/api.js` → `API_CONFIG.LR_APP` (base URL, optional `API_KEY`,
  endpoint paths) and the `USE_NEW_LR_API` feature flag.
- `src/services/lrService.js` → `lrService` exposes the same four methods as
  before (`fetchPartyList`, `fetchInvoiceList`, `fetchInvoiceDetail`, `saveLR`)
  with **identical return shapes**, so `ScanScreen` needs zero changes. The
  transport is chosen by `USE_NEW_LR_API`:
  - `true`  → new `/api/ai/lr/app/*` endpoints (`lrAppApi`).
  - `false` → legacy `general.php` cases 36–39 (`lrLegacyApi`).

Both list endpoints may return a bare array; `save` returns `{ ok, data:[…] }`.
`unwrapRows()` normalizes both so the mappers always see the underlying rows.

---

## Migration

The old `general.php` LR cases (and the `app_lr_*` SPs they call) stay alive in
parallel. Once all users are on a build with `USE_NEW_LR_API = true`, the old SPs
can be dropped. To roll back during migration, flip the flag to `false` — no
other change needed.
