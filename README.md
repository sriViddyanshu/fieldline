# Fieldline

Fieldline is a new, standalone asset-operations application. It has its own
Angular UI, Node.js API, and MySQL schema. It does not import Yard's code,
database, or records.

## Requirements

- Node.js 22.13 or newer (current LTS recommended)
- npm installed with Node.js
- MySQL 8.0 or newer (manage the database with MySQL Workbench)

## Set up the database in MySQL Workbench

1. Connect to the intended MySQL server and select the `fieldline` schema.
2. To add sign-in to an existing Fieldline database, open and run
   `database/auth-migration.sql`. It creates only the authentication tables,
   preserves existing records, and reports the selected database and server.
3. Then run `database/role-based-access-migration.sql` on existing databases.
   It adds the required-password-change flag without changing existing
   accounts. Fresh databases receive it from `database/schema.sql`.
4. For an existing Fieldline database, open and run
   `database/vehicle-fleet-migration.sql` once. It adds vehicle fields and
   effective-dated history tables without deleting or changing existing asset
   IDs. Existing Device and Other rows remain in MySQL but are excluded from
   the vehicle interface. Existing rows categorized as `Vehicle` stay visible
   until they are assigned a supported vehicle type.
5. Open and run `database/fleet-operations-migration.sql` after the core schema
   and vehicle fleet schema are present. It creates separate customer,
   contract, driver and driver-assignment, toll, violation, payment,
   maintenance, trip, task, approval, and activity-log tables. It uses
   `CREATE TABLE IF NOT EXISTS` so it can safely be re-run.
   For an existing installation, also run
   `database/fleet-customer-contract-architecture-migration.sql` once. It
   relates customer operating locations to Sites and stores contract vehicle
   coverage in a normalized many-to-many table.
6. If the vehicle schema was installed before unknown plate-history start dates
   were supported, run `database/vehicle-master-import-migration.sql`. It allows
   the start date of a current plate to remain unknown rather than inventing a
   date.
7. To store toll payment events, account ledger entries, and balance snapshots,
   run `database/toll-payment-history-migration.sql` after the fleet operations
   migration.
8. For an existing installation with toll accounts, run
   `database/toll-account-master-migration.sql` once to add structured account
   holder, billing, replenishment, balance, and sync fields before importing
   the account master workbook. Fresh databases receive these fields from the
   fleet operations migration. Then run
   `database/toll-account-customer-migration.sql` once to link toll accounts to
   customer records; fresh databases receive this relationship from the fleet
   operations migration.
9. For an existing installation with toll transactions, run
   `database/historical-violations-migration.sql` once before importing
   violation history. Fresh databases receive these fields from the fleet
   operations migration.
10. For a fresh database, run `database/schema.sql` first, then
   `database/fleet-operations-migration.sql`,
   `database/toll-payment-history-migration.sql`, and
   `database/historical-violations-migration.sql`.
11. If the Workbench account cannot create tables, ask a DBA to run the
   appropriate script against the `fieldline` database.
12. Ask the DBA to create a dedicated `fieldline_app` user scoped to the machine
   running Fieldline and grant it only `SELECT`, `INSERT`, `UPDATE`, and
   `DELETE` on `fieldline.*`. The app does not need schema-creation privileges.
   Never run the app with the MySQL root account.
13. For the larger fleet-management demo, open and run
   `database/fleet-test-data.sql` after applying the fleet operations migration.
   It creates ten clearly labeled fictional vehicles and linked records for
   customer, contract, driver, toll, case, payment, maintenance, trip, approval,
   and activity workflows. Names and routes are demo-only, contact emails use
   the reserved `example.test` domain, and contact numbers use fictional
   202-555-01xx values. Re-running it refreshes only its stable demo fixture
   records; it does not delete or overwrite operational records.
14. To add clearly identified sample operational records for existing
   Geotab-linked vehicles, open and run
   `database/geotab-linked-sample-data.sql` after applying the vehicle, fleet
   operations, historical violations, Geotab ingestion, toll account master,
   and toll payment history migrations. It selects assets already linked
   through `geotab_devices.asset_id`, gives related fictional customers and
   drivers distinct names, and adds depot records without assigning those hubs
   to real assets. It is safe to re-run and does not create or modify assets,
   Geotab telemetry, plates, ownership, mileage, or lifecycle events. Local
   fleet unit labels are aliases; the original device-to-asset links and
   Geotab device names remain unchanged. Toll passages, notices, payments,
   assignments, routes, and balances are fictional training fixtures, not
   evidence of real activity. Emails use the reserved
   `example.test` domain, phone numbers use the fictional `202-555-01xx` range,
   and generated references use `TRN-` identifiers or carry training notes.
   The older `database/geotab-linked-demo-data.sql` remains available for
   compatibility but has repetitive generic demo names.
15. To remove records from the Fieldline demo and Geotab-linked sample seed
   scripts while keeping
   Geotab devices, telemetry, sync history, and Geotab-linked assets, open and
   run `database/remove-demo-data-except-geotab.sql`. It removes only records
   identifiable as generated by the repository's demo/training seeds.
16. To clear all fleet and Geotab records before starting over, open and run
   `database/clear-fleet-data-for-geotab-resync.sql`. This deletes all assets,
   fleet/vehicle/toll records, and Geotab device, telemetry, and sync-history
   rows. It preserves the schema and Fieldline login/admin accounts. Run a
   fresh Geotab sync afterward to repopulate Geotab vehicles and telemetry.
   The smaller `database/demo-data.sql` remains available for a basic workspace
   demo.

To replace only the customer setup, first apply the customer/contract
architecture migration on existing databases. Ensure the Geotab Site rows have
readable addresses and coordinates; existing databases may need
`database/geotab-site-coordinates-migration.sql` first. If Geotab Sites have
not yet been populated, sync Geotab and run
`database/reset-geotab-sites-from-locations.sql` first. Then run
the entire `database/reset-geotab-customers.sql` file in one run as a one-time
reset. It replaces
customers, their contracts, and customer-linked drivers, while retaining
driver-assignment history with old customer, contract, and driver references
cleared. Payment records, toll transactions, violations, vehicles, and Sites
are preserved. The script creates three fictional customers, links each to an
existing Geotab-backed Site, and distributes Geotab-linked vehicles across
their contracts through the normalized coverage table. If it cannot find at
least three distinct Geotab-backed Sites and three linked vehicles, it makes
no customer-data changes. The sample contacts use the reserved `.example`
domain; contract terms are explicitly marked as samples.

After the customer reset has created the three sample customers and contracts,
run `database/seed-geotab-drivers.sql` to create one distinct fictional driver
for every available Geotab-linked vehicle covered by those contracts, plus five
unassigned drivers. The script leaves vehicles with other current assignments
untouched, is safe to re-run, and makes no changes unless all three sample
customers exist and at least one eligible vehicle is available. It reports the
number of eligible vehicles and resulting assignments before inserting.
Driver-to-vehicle links use `fleet_driver_assignments`; the Drivers page shows
the current assigned vehicle or “Unassigned.” The API prevents a vehicle or
driver from having multiple current assignments; end the existing assignment
before reassigning either. Sample driver contact details use reserved example
addresses and fictional phone numbers.

After the three Geotab customers and their contracts are in place, run
`database/refresh-geotab-toll-accounts.sql` to replace the old `TRN-AC-2026-*`
sample account details with records aligned to those customers. It keeps the
existing account IDs and their linked transponders, transactions, payments,
and ledger entries, and does not change non-sample accounts. It links each
account to its customer with a foreign key. It reports whether every sample
account could be matched to a current customer contract before updating; if
the mapping is incomplete, it makes no account changes. It replaces the old
sample account details rather than deleting the account rows, preserving their
history. Balances and payment statuses remain fictional training values.

After those toll accounts and their transponder/transaction records exist, run
`database/refresh-geotab-toll-account-balances.sql` to replace only the sample
balance snapshots for accounts with active Geotab-linked vehicles. It totals
posted sample toll charges and sample ledger credits, uses the account's
recorded ending balance, and calculates a matching opening balance and
reconciliation. It reports the matching account and vehicle counts, preserves
non-sample snapshots, and is safe to rerun. The balances are training values,
not live provider balances.

To add 60 more transaction examples tied to active Geotab-linked vehicles,
transponders, and sample toll accounts, run
`database/seed-geotab-toll-transactions.sql`. It cycles through the available
vehicle/account links when fewer than 60 vehicles are available, uses stable
sample references so reruns update the same records, and leaves all other toll
transactions unchanged. The amounts, times, locations, and posting statuses
are synthetic training data, not provider or Geotab records. Rerun
`database/refresh-geotab-toll-account-balances.sql` afterward to include these
posted transactions in account balance snapshots.

To replace the old sample violation/dispute scenarios with up to 60 new cases
linked to those toll transactions, run `database/refresh-geotab-violations.sql`.
It removes only previously marked Fieldline sample cases, then creates new
training-only cases linked to their matching Geotab vehicle and toll account.
The script requires at least 50 matching seeded transactions before replacing
anything; real or unrelated violation records are preserved. The case details,
amounts, and review states are synthetic and do not represent actual authority
notices or decisions.

## Run in development

Install the JavaScript dependencies once:

```powershell
cd fieldline
npm install
```

Set the connection settings in the API terminal before starting it:

```powershell
$env:DB_HOST = '10.31.10.2'
$env:DB_PORT = '3306'
$env:DB_NAME = 'fieldline'
$env:DB_USER = 'fieldline_app'
$secret = Read-Host 'Fieldline database password' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  npm run dev:api
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Item Env:DB_PASSWORD -ErrorAction SilentlyContinue
}
```

The prompt keeps the password out of shell history and project files. Use the
same approach with a secure service secret store for a persistent deployment.

In a second terminal, start the Angular development server:

```powershell
cd fieldline
npm run dev:web
```

Open `http://localhost:4200`. On first use, go to `/setup` to create the
workspace's first administrator account. Once setup is complete, sign in at
`/login`. The Angular development server proxies API calls to the Node server
on `127.0.0.1:3001`.

Administrators can create accounts from **Administration → User management**.
The app generates a one-time temporary password for each new account, emails it
to the new user's address, and requires the user to replace it at first sign-in.
Passwords must be at least 8 characters. Configure SMTP for account invitations
by setting `SMTP_HOST`, `SMTP_PORT` (587 for STARTTLS or 465 for implicit TLS),
and `SMTP_FROM`. If the server requires authentication, also set `SMTP_USER`
and `SMTP_PASSWORD`; set `SMTP_SECURE=true` for implicit TLS. The account is
created even if email delivery is unavailable. The generated temporary
password remains visible once in the user-management screen so an administrator
can share it through a secure channel. Keep SMTP credentials in the environment
or a secret store, never in source control.

Asset Managers can manage operational records. Toll Agents can manage Toll
Accounts, Toll Account Balances, Toll Transactions, and Violations & Disputes,
plus Overview, vehicles, sites, customers, contracts, drivers, and Geotab.
Toll Agents can create and edit dated balance snapshots, but cannot delete
them. Administrators can manage workspace users and settings only; operational
sections and data are restricted.

## Geotab telematics

Set `GEOTAB_DATABASE`, `GEOTAB_USERNAME`, and `GEOTAB_PASSWORD` in the API
process environment. For local development, the API also loads these settings
from the repository-root `.env` file, which is excluded from Git. Optionally
set `GEOTAB_PATH` for a non-default MyGeotab server; it defaults to
`my.geotab.com`. Do not commit credentials or expose them to the browser.

Ask a DBA to run `database/geotab-ingestion-migration.sql` against `fieldline`
before starting the API. The migration creates dedicated device, telemetry,
device-snapshot, and sync-history tables; the application account needs only its existing
`SELECT`, `INSERT`, `UPDATE`, and `DELETE` permissions.

For an existing installation with Geotab ingestion tables, ask a DBA to run
`database/geotab-location-migration.sql` once to add the reverse-geocoded
location column. For a fresh installation, the column is included in
`database/geotab-ingestion-migration.sql`.

For an existing installation with Geotab ingestion tables, ask a DBA to run
`database/geotab-device-history-migration.sql` once. It preserves device and
history rows, links telemetry observations to their vehicle, and resolves
duplicate device-to-asset links by retaining the device with the newest
recorded location. Other devices remain available in Geotab history but are
unassigned. Each Fieldline vehicle can be linked to only one Geotab device.

To represent every Geotab device as its own vehicle, including devices with
repeated VINs, run `database/geotab-duplicate-vin-migration.sql` once against
existing databases. Fresh databases use a non-unique VIN index from
`database/schema.sql`. During sync, an existing matching vehicle is reused only
when it is not already linked to a Geotab device; otherwise, sync creates a
separate vehicle for that device.
Geotab-managed internal asset IDs use the literal device ID (for example,
`GEOTAB-b1A`), and vehicle names use the device's displayed unit number (for
example, `Vehicle Unit 018`) rather than Geotab's generic `Demo` name. The
vehicle's actual type remains stored separately.

After signing in, open **Geotab** and select **Sync now** for an immediate
import. The API also syncs on startup and every 15 minutes while running.
Devices match existing Fieldline vehicles by VIN; subsequent imports use the
stored Geotab device ID. Devices without a VIN match create Fieldline vehicles
using the Geotab device details and a supported type inferred from the source,
falling back to Equipment when no type is available. Existing vehicles matched
to a device are updated instead of duplicated, and subsequent syncs refresh
them by device ID, including VIN changes. Each sync stores a location/status/odometer snapshot,
and a full device row in `geotab_device_snapshots`; the Geotab page shows the
100 most recent per-sync rows alongside the current device mapping and sync
outcomes. Telemetry observations retain the vehicle association active at
capture time, so later verification can find historical locations. GPS
coordinates are sent server-side to the free OpenStreetMap Nominatim service
for reverse geocoding; the readable result is saved with each telemetry
snapshot, and coordinates remain visible when a lookup is unavailable. The
latest reverse-geocoded Geotab locations are grouped into up to 12 shared Sites
and linked to vehicles; the Vehicles column on the Sites page shows current
associations. Sites are created only when a readable place name is available;
coordinates alone are not presented as a street address.
These location Sites use either the `Depot` or `Other` type. Existing databases
need `database/geotab-site-coordinates-migration.sql` once. To replace all
existing Sites with up to 12 shared location Sites based on latest
reverse-geocoded vehicle locations, run
`database/reset-geotab-sites-from-locations.sql` once after applying the
coordinates migration. It keeps existing Sites if fewer than 10 vehicles have
both valid GPS coordinates and a readable place name. Otherwise, it deletes
every existing Site, so review the SQL before running it.
The automation notice endpoint also sends toll road/plaza/direction text to
Nominatim to resolve notice locations. Repeated locations are cached while
the API process is running. Nominatim is limited to one request per second, so
reverse geocoding can extend sync time for fleets with many distinct
locations. For production fleets, use a
geocoding provider suited to your volume and privacy requirements. Optionally
set `GEOCODING_USER_AGENT` to identify your application and provide contact
details as requested by the provider.

The Geotab SDK credentials must be accepted by the MyGeotab API. A browser
session alone does not establish that the API login is valid. Keep the API
username and password in the server-side `.env`; do not commit them.

## Build and run

```powershell
cd fieldline
npm install
npm run build
npm start
```

Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` for the
Node process before `npm start`. Use the DBA-created app account, not `root`.
Open `http://127.0.0.1:3001`; the first visit redirects to `/setup` until the
first administrator account has been created. The initial account can only be
created once; additional-user management is not included yet. Sign-in sessions
expire after 12 hours. Set `COOKIE_SECURE=true`
when serving the app over HTTPS; keep the API on localhost otherwise.

## Vehicle fleet and supporting sections

The vehicle register supports trucks, cars, trailers, and equipment. Each
vehicle retains its existing UUID so work orders and incidents continue to
reference the same record. Vehicle master data covers internal and fleet IDs,
VIN, make/model/year, color, fuel, lifecycle status, owner/lease/FMC, fleet
membership, acquisition, and lease dates.

### Toll violation notices

The Overview includes a Toll Violation Notices section backed by the existing
`Violation_Notice` table. It displays the total notice count and counts by
`Violation_Type`, filters the notice list by type, and expands each notice to
show its stored fields. API requests require an authenticated Fieldline session.

The API binds to `127.0.0.1`. Local `POST /api/violation-notices` requests do
not require authentication to support local Postman and automation testing;
all other API routes still require an authenticated Fieldline session. Do not
expose port 3001 or deploy this configuration to a shared or public server
without reviewing its authentication, authorization, and network setup.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/violation-notices/summary` | Total notice count and counts by violation type |
| `GET` | `/api/violation-notices` | List all notices |
| `GET` | `/api/violation-notices?violationType=Parking` | Filter by exact violation type |
| `GET` | `/api/violation-notices?unclassified=true` | Notices with an empty or missing violation type |
| `POST` | `/api/violation-notices` | Create a notice; the server generates its UUID |
| `PUT` | `/api/violation-notices/{id}` | Update the supplied fields for a notice |
| `GET` | `/api/violation-notices/{id}/attachment` | View the notice's attached PDF or image |

Before using attachments, run `database/violation-notice-attachment-migration.sql`
once against the Fieldline database. Attachments can be sent in a JSON body as
base64 or uploaded directly as `multipart/form-data`. Both methods are limited
to 5 MB per file and support PDF, JPEG, or PNG.
The uploaded content is stored by the API in its private
`data/notice-attachments` directory; do not expose that directory as a static
web folder. Configure `FIELDLINE_NOTICE_ATTACHMENT_DIR` to use persistent
storage when running the API in a deployment where local files are ephemeral.

For a direct file upload (for example, in Postman), choose **Body → form-data**,
add notice fields as text fields, and add an `attachment` field with type
**File**. Select the file from your computer; do not set the multipart
`Content-Type` header manually, because the client must add its boundary.

Alternatively, send a JSON body with a base64 attachment (notice fields are
optional and may be sent as `null`):

```json
{
  "Notice_Number": "N-12345",
  "Owner": "Example Fleet",
  "License_Plate": "ABC-1234",
  "Vehicle": "Unit 17",
  "Notice_date": "2026-11-23",
  "Notice_Reason": "Unpaid toll",
  "Amount": "42.50",
  "Feedback": "Notice details and review notes",
  "Recommendation": "Review payment history",
  "Violation_Type": "Unpaid toll",
  "attachment": {
    "fileName": "notice.pdf",
    "contentType": "application/pdf",
    "dataBase64": "<base64-encoded PDF, up to 5 MB>"
  }
}
```

`PUT` accepts a partial body, so send only the fields to change. To clear a
field, send it as `null` or an empty string. To add or replace an attachment,
include the same `attachment` object; send `"attachment": null` to remove it.
The API validates field names and the column length limits from
`Violation_Notice`. Once attached, the Overview shows a **View notice** action
that opens the document in a popup.

### Vehicle and toll-notice bot lookup API

The authenticated `POST /api/vehicles/lookup` endpoint accepts only the plate
and last four VIN characters. It returns the vehicle and registration data
alongside the stored records relevant to all 25 stages of the toll-notice bot
flow:

```http
POST /api/vehicles/lookup
Content-Type: application/json
Cookie: fieldline_session=<session cookie>
```

```json
{
  "plateNumber": "ABC-1234",
  "vinLast4": "1A23"
}
```

The plate comparison is case-insensitive and ignores spaces and hyphens. The
response includes the complete matched vehicle master record under
`data.vehicle`, registration data under `data.registration` and
`data.registrations`, and one response key for every bot step under
`data.steps`:

Abbreviated response shape (step details omitted):

```json
{
  "success": true,
  "data": {
    "vehicle": {
      "id": "vehicle-uuid",
      "name": "Fleet vehicle",
      "vin": "full-vin",
      "vehicle_type": "Truck",
      "site_name": "Main yard"
    },
    "registration": {
      "id": "registration-uuid",
      "plateNumber": "ABC-1234",
      "issuingState": "CA",
      "plateType": "Commercial",
      "registrationExpiration": null,
      "effectiveStart": null,
      "effectiveEnd": null
    },
    "registrations": [
      {
        "vehicleId": "vehicle-uuid",
        "id": "registration-uuid",
        "plateNumber": "ABC-1234",
        "issuingState": "CA"
      }
    ],
    "steps": {
      "receiveNotice": {},
      "readDocument": {},
      "extractFields": {},
      "validateExtraction": {},
      "checkAmount": {},
      "createOrFindCase": {},
      "findVehicle": {},
      "confirmVehicle": {},
      "findAssignment": {},
      "findTollAccount": {},
      "checkTollAccount": {},
      "findTollPassage": {},
      "comparePassage": {},
      "checkPayment": {},
      "checkLedger": {},
      "checkPriorViolations": {},
      "applyRules": {},
      "handleException": {},
      "prepareSummary": {},
      "chooseOutputRoute": {},
      "requestApproval": {},
      "executePayment": {},
      "confirmPayment": {},
      "notifyFmc": {},
      "followUp": {}
    }
  }
}
```

The response always includes `data.steps` with keys for all 25 bot stages:
`receiveNotice`, `readDocument`, `extractFields`, `validateExtraction`,
`checkAmount`, `createOrFindCase`, `findVehicle`, `confirmVehicle`,
`findAssignment`, `findTollAccount`, `checkTollAccount`, `findTollPassage`,
`comparePassage`, `checkPayment`, `checkLedger`, `checkPriorViolations`,
`applyRules`, `handleException`, `prepareSummary`, `chooseOutputRoute`,
`requestApproval`, `executePayment`, `confirmPayment`, `notifyFmc`, and
`followUp`. Any unavailable scalar or record is returned as the string `"NA"`;
empty record lists are also `"NA"`. The supplied plate and VIN suffix identify
the vehicle; related cases, passages, payments, assignments, and account
enrollments are returned as candidates. Because the request contains neither
a notice number nor a toll date/time, the API does not claim those candidates
match the particular notice or passage. The response flags checks that need
the notice number or timestamp; it does not guess. Multiple vehicle matches
are flagged for review instead of selecting one silently.

This endpoint only reads Fieldline data. It does not monitor mailboxes, save or
OCR PDFs, apply configured business/evidence rules, send email, request
approval, make payments, or mark cases paid. Those results are labeled
`NOT_INTEGRATED`, `NOT_EVALUATED`, or `NOT_EXECUTED_BY_LOOKUP_API` rather than
being inferred. Payment and email actions require separate authorized
integrations and confirmed outcomes. The endpoint returns `400` for invalid
input, `401` without an authenticated session, and `405` for other methods.
Valid requests return `200`; if the vehicle is not found, vehicle and
registration values are `"NA"` while all step keys are still present.
Keep the session cookie in the consuming system's secure credential store.

### Automation notice verification

For the endpoint workflow, fields, response statuses, and testing requirements,
see [docs/automation-notice-verification.md](docs/automation-notice-verification.md).
The endpoint accepts JSON (not PDF uploads), reads existing Fieldline and
Geotab-linked data, and is restricted to local-machine requests.

Each vehicle has separate histories for effective-dated ownership and fleet
membership, license plates and registration, customer/driver/pool/site
assignments and handovers, lifecycle events, dated odometer readings, and
linked title, registration, lease, inspection, insurance, handover, sale, and
theft documents. Document links can be reused as registration, handover, or
event evidence. Assignments explicitly support both Assigned and Unassigned
periods.

Fleet features are separate pages: customer accounts; contracts and charge
responsibility; driver records and dated vehicle assignments; toll accounts,
transponders, and transactions; violation/dispute cases; authority payments and
customer chargebacks; maintenance/inspection schedules; trip evidence; tasks
and approvals; and the activity log. Driver license details are not collected
because the current workflows do not require them. Telematics trips and
documents are manually entered as records or links; no provider, AI agent, or
UiPath integration is connected.

The append-only activity log records create, update, and delete operations for
vehicles, vehicle history, fleet modules, work orders, incidents, and sites.
It stores the signed-in person, action, record type, time, and before/after
values. The actor type supports person, backend, Agentic AI, and UiPath; current
interactive changes are recorded as person actions. Activity records cannot be
edited or deleted through the application.

Vehicles, fleet setup, toll operations, maintenance, trips, tasks, approvals,
activity, Sites, Work orders, Incidents, Overview, and Settings are exposed as
separate pages. Sites, Work orders, and Incidents remain supporting modules;
their vehicle selectors only offer managed vehicles. Legacy Device and Other
rows are retained in the database, not shown as vehicles, and are never
deleted or silently recategorized.

Apply the vehicle and fleet-operations migrations before starting the API
against an existing database. The API checks for these tables and reports a
clear startup error if the migrations are missing.

To populate the UI for testing, run `database/fleet-test-data.sql` in Workbench
after both fleet migrations. Its plausible-looking records are explicitly
marked `(Demo)` and use synthetic VINs, plates, account references, and
document numbers. The script reports the number of records in each test module
at the end.

## Data and sections

The API connects to MySQL using `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and
`DB_PASSWORD`. The schema is also provided as `database/schema.sql` for
inspection and management in MySQL Workbench. No Yard database or credentials
are read or copied.

Angular structure:

```text
src/app/
  app.component.ts                 # Auth-aware workspace shell and navigation
  auth.component.ts                # First-admin setup and sign-in forms
  navigation.ts                    # Section labels and navigation groups
  theme.service.ts                 # Persisted light/dark theme
  pages/
    overview/overview.component.ts  # Summary cards and workspace shortcuts
    vehicles/vehicles-page.component.ts # Vehicle register and history modules
    fleet/fleet-module-page.component.ts # Separate configured operational module pages
    records/records.component.ts    # Reusable CRUD forms for supporting records
    assets/                          # Legacy route wrapper for vehicle management
    sites/                           # Dedicated sites page
    work-orders/                     # Dedicated work orders page
    incidents/                       # Dedicated incidents page
    locations/                       # Dedicated locations page
    map/                             # Dedicated map page
    telemetry/                       # Dedicated telemetry page
    dashboards/                      # Dedicated dashboards page
    field/                           # Dedicated field operations page
    automations/                     # Dedicated automations page
    playbooks/                       # Dedicated playbooks page
    cost/                            # Dedicated cost tracking page
    integrations/                    # Dedicated integrations page
    administration/                  # Dedicated administration page
    diagnostics/                     # Dedicated diagnostics page
    getting-started/                 # Dedicated onboarding page
    settings/settings.component.ts # Appearance and workspace preferences
    workspace/workspace-pages.component.ts # Shared layout for workspace pages
```

The vehicle register and its six history areas have working create, edit, and
filter flows; vehicles are retired through lifecycle status rather than
deleted. Each fleet-operations module has its own route, fields, and records
table while sharing reusable form behavior. Sites, work orders, and incidents
retain their supporting CRUD pages.

The Node API binds to localhost by default. Data API endpoints require a valid
sign-in session. The light/dark appearance preference is saved in the current browser. Configure
a reviewed reverse proxy and HTTPS before making an installation available to
other computers.
