# Automation Notice Verification API

## What this API does

`POST /api/automation/notice-verification` checks toll-notice data against
Fieldline records. It can:

1. Match the plate and VIN suffix to one registered fleet vehicle.
2. Compare the notice amount and passage time with an existing notice record.
3. Check for Geotab telemetry for that vehicle near the passage time and
   compare its coordinates with the toll location.
4. Review sale or theft history and the effective driver/customer assignment.
5. Review linked payment records, payment dates, and possible duplicate notices.

The endpoint is read-only. It does not upload or read PDFs, create notices,
change fleet records, pay a toll, or mark a case paid. Extract the fields from
the notice separately and send them as JSON.

## Endpoint and access

```http
POST http://127.0.0.1:3001/api/automation/notice-verification
Content-Type: application/json
```

In local development, the endpoint is limited to requests from the same
machine and does not require a sign-in session. The API listens on loopback.
Do not expose it through a public host, reverse proxy, or network binding.

## Request fields

| Field | Required | Meaning and format |
|---|---|---|
| `plateNumber` | Yes | Plate printed on the notice. Spaces and hyphens are ignored for matching. |
| `vinLast4` | Yes | Last four valid VIN characters. The vehicle must also have this plate in its registration history. |
| `noticeNumber` | Yes | Notice/case number to look up in Fieldline. |
| `noticeDateTime` | Yes | Toll passage time in ISO 8601 with a timezone, e.g. `2026-11-26T15:15:35.932Z`. |
| `noticeIssuedAt` | No | Issue date (`YYYY-MM-DD`) or timezone-qualified ISO 8601 timestamp. Used as the payment comparison date. |
| `noticeAmount` | Yes | Non-negative numeric amount printed on the notice. |
| `tollLocation` | Yes | Object with either both `latitude` and `longitude`, or `road` and `location`; `direction` is optional. Coordinates are preferred when known. |
| `transactionReference` | No | Toll transaction reference printed on the notice. |
| `tollAccountReference` | No | Toll-account reference printed on the notice. |
| `noticeReason` | No | Notice reason/description. |
| `locationTimeToleranceMinutes` | No | Integer from `0` to `30`; defaults to `5`. |

Use the timezone printed on the notice. `Z` means UTC. Do not copy a browser's
local display time into a `Z` timestamp unless it is actually UTC.

Coordinates are not required. The API first geocodes the road, location, and
optional direction through OpenStreetMap Nominatim. If that exact query finds
nothing, it retries with a trailing direction removed and then with only the
location text. The response reports the query used, matched place, and
precision. A fallback may resolve to a street or area rather than a toll
gantry; review `geocoding.precision` and `geocoding.displayName` before treating
it as confirmation of the actual toll point. If no result is found, the
location comparison cannot be made. The API never invents coordinates.

## Example request

Replace the sample values with the values extracted from the notice. Use the
actual toll-plaza coordinates if available; these are not necessarily the same
as the Geotab vehicle coordinates.

```json
{
  "plateNumber": "TST9042",
  "vinLast4": "7848",
  "noticeNumber": "TRN-NTC-2026-082146",
  "noticeDateTime": "2026-11-26T15:15:35.932Z",
  "noticeIssuedAt": "2026-11-27T09:15:35.932Z",
  "noticeAmount": 12.50,
  "tollLocation": {
    "road": "Road printed on notice",
    "location": "Toll plaza printed on notice",
    "direction": "Direction printed on notice",
    "latitude": 34.1234,
    "longitude": -118.1234
  },
  "transactionReference": "TRN-TX-26-040176",
  "tollAccountReference": "Copy from notice if present",
  "noticeReason": "Copy from notice",
  "locationTimeToleranceMinutes": 5
}
```

The notice number, plate, VIN suffix, amount, and passage timestamp above
correspond to an existing Fieldline record in the current test data. That
record's notice and amount matched when verified. The current record does
**not** have Geotab telemetry within five minutes of its passage; this sample
therefore demonstrates record matching, not a location-pass happy path. Replace
the toll-location values with the real values from the notice before testing
location.

### PowerShell test

```powershell
$body = Get-Content '.\notice-request.json' -Raw
Invoke-RestMethod `
  -Uri 'http://127.0.0.1:3001/api/automation/notice-verification' `
  -Method Post `
  -ContentType 'application/json' `
  -Body $body
```

## What the API checks

### Vehicle association

The API looks for a fleet vehicle whose registration history matches the
normalized plate and whose VIN ends in the supplied four characters. A unique
vehicle is required for downstream checks.

Common statuses: `MATCHED`, `NOT_FOUND`, and `MULTIPLE_MATCHES`.

### Notice match

The API searches existing notice records using the exact notice number and
matched vehicle (or the matching plate when the record has no vehicle ID).
`MATCHED` requires the stored amount and passage time to agree within the
requested time tolerance. A PDF does not create this record.

Common statuses: `MATCHED`, `NOT_FOUND`, and `NOTICE_DETAILS_MISMATCH`.
The response includes the stored values and separate amount/time match flags.

### Toll location and Geotab

The API looks for coordinate-bearing telemetry linked to the matched
Geotab device/asset within the passage-time window. It compares the notice
coordinates to the selected Geotab point using geographic distance. A distance
of **20 km or less** is `PASS`; a farther point is `FAIL`.

Common statuses:

- `PASS`: a time-matched Geotab coordinate is within 20 km.
- `FAIL`: a time-matched coordinate exists but is more than 20 km away.
- `NO_TELEMETRY_WITHIN_TIME_WINDOW`: no coordinate-bearing observation was
  recorded within the configured time tolerance.
- `TOLL_LOCATION_NOT_GEOCODED`: no toll coordinates were supplied or found.
- `VEHICLE_NOT_UNIQUELY_MATCHED`: the vehicle could not be uniquely identified.

The response includes the selected observation, distance, time difference,
geocoding details, and an explanation when available. The location check is
about matching the **passage time**, not just finding the vehicle's latest
location.

### Sale/theft and driver assignment

Vehicle lifecycle history is checked at the passage time. Driver/customer
assignment is checked for the effective period containing that time. Missing or
conflicting records can result in an inconclusive/review status.

### Payment date and amount

The API reads payments linked to the notice. A successful payment counts only
if it is dated on or after `noticeIssuedAt`. If `noticeIssuedAt` is omitted,
the passage `noticeDateTime` is used instead. The response includes each
payment's date comparison and the reference date used.

`PAID` means qualifying successful payment records cover the notice amount;
`PARTIALLY_PAID` means they cover only part; `NOT_PAID` means no qualifying
payment was found. Other statuses can indicate pending or date-unconfirmed
evidence. The API does not treat an old payment as payment of a later-issued
notice.

### Duplicate check

The API checks the same vehicle for an existing notice or a candidate with a
similar passage time and amount. Common statuses are `DUPLICATE_CONFIRMED`,
`POSSIBLE_DUPLICATE`, and `NO_DUPLICATE_FOUND`.

## Response

Successful verification requests return HTTP `200` and a JSON object with:

- `verificationId`, `noticeNumber`, and normalized `noticeDateTime`.
- `tollPassage`: the submitted road, location, direction, and references.
- `overallStatus`: the highest-priority result for the combined checks.
- `checks`: `vehicleAssociation`, `noticeMatch`, `tollLocation`,
  `saleOrTheft`, `payment`, `duplicate`, and `driverAssignment`.
- `verifiedAt`: when this API request ran.

The `overallStatus` is a review outcome, not a payment instruction. Examples
include `VERIFIED_UNPAID_NOTICE`, `LOCATION_REVIEW_REQUIRED`,
`TOLL_LOCATION_MISMATCH`, `NOTICE_DETAILS_REVIEW_REQUIRED`,
`NOTICE_ALREADY_PAID`, and `DUPLICATE_NOTICE_FOUND`. Review each individual
check as well as the overall status.

## Testing and limits

- PDFs are test documents only: submit extracted JSON to this endpoint.
- A PDF cannot seed a notice, payment, lifecycle event, Geotab point, or
  assignment into Fieldline.
- A six-scenario synthetic bundle is provided in `test-fixtures/`:
  `geotab-notice-api-test-requests.json` contains the complete request bodies,
  and each PDF includes its matching JSON payload and scenario details.
  - `FMC_API_Test_01_Payable_Unit004.pdf`
  - `FMC_API_Test_02_Already_Paid_Unit008.pdf`
  - `FMC_API_Test_03_Sold_Unit012.pdf`
  - `FMC_API_Test_04_Stolen_Unit016.pdf`
  - `FMC_API_Test_05_Duplicate_Unit022.pdf`
  - `FMC_API_Test_06_Vehicle_Not_Associated_Unit029.pdf`
- The PDFs use actual Geotab-linked asset names, VINs, and observed UTC
  timestamps from the Geotab tab. Their plates, notices, amounts, event
  records, and locations-as-toll-points are synthetic. The PDF location text
  is the vehicle's observed Geotab place, not confirmation of a real toll
  plaza. Coordinates are omitted; the endpoint must geocode the text, and an
  approximate or failed geocode can leave `overallStatus` at
  `LOCATION_REVIEW_REQUIRED`.
- Before testing, run
  `database/geotab-notice-api-test-fixtures.sql` against a **test database**
  that already has the linked Geotab devices and required vehicle/fleet
  migrations. This script writes four synthetic vehicle registrations, five
  matching notice records, one duplicate candidate, one payment, and sale/theft
  lifecycle events. It does not create or modify assets, Geotab devices,
  telemetry, or driver assignments. It has not been run as part of this
  change. Review the script and confirm the target database before running it;
  never run it against production.
- To remove only these fixture rows afterward, run
  `database/cleanup-geotab-notice-api-test-fixtures.sql` against the same test
  database. The Unit 004 `TST9042` registration is existing data and is not
  removed.
- The conditional expected outcomes are `VERIFIED_UNPAID_NOTICE`,
  `NOTICE_ALREADY_PAID`, `VEHICLE_SOLD_BEFORE_EVENT`,
  `POSSIBLE_STOLEN_VEHICLE`, `POSSIBLE_DUPLICATE_NOTICE`, and
  `VEHICLE_REVIEW_REQUIRED`, respectively. They depend on the fixture rows
  being present and, except for the sale/theft and unassociated cases, a
  successful location check. If location geocoding does not pass, inspect the
  individual `checks.payment` and `checks.duplicate` results as well as
  `overallStatus`.
- A full `VERIFIED_UNPAID_NOTICE` happy path requires a uniquely registered
  vehicle, matching notice record, time-matched in-radius Geotab point,
  applicable ownership/assignment records, no qualifying payment, and no
  duplicate. These records must already exist in Fieldline.
- An incorrect timezone or passage timestamp can cause `NO_TELEMETRY_WITHIN_TIME_WINDOW`
  or a notice-time mismatch even if the vehicle is visible on the Geotab page.
- `400` means invalid input; `403` means a non-local request; `405` means the
  method is not `POST`; `503` can mean the external geocoder is unavailable.
