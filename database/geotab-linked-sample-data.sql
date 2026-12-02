USE fieldline;

-- Adds fictional training operations for assets already linked to Geotab.
-- Does not create or modify assets, telemetry, registrations, ownership, or lifecycle events.
START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_sample_assets;

CREATE TEMPORARY TABLE fieldline_geotab_sample_assets ENGINE=InnoDB AS
SELECT
  selected.device_id,
  selected.vehicle_id,
  selected.vehicle_name,
  selected.vehicle_status,
  ROW_NUMBER() OVER (ORDER BY selected.vehicle_id) AS ordinal,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|site|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|site|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|site|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|site|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|site|', selected.vehicle_id), 256), 21, 12)) AS site_id,
  CASE ROW_NUMBER() OVER (ORDER BY selected.vehicle_id)
    WHEN 1 THEN 'Harborstone Logistics'
    WHEN 2 THEN 'Northstar Equipment'
    WHEN 3 THEN 'Pinecrest Distribution'
    WHEN 4 THEN 'Blue Ridge Freight'
    WHEN 5 THEN 'Summit Industrial Transport'
    WHEN 6 THEN 'Cedar Valley Supply'
    WHEN 7 THEN 'Riverbend Fleet Services'
    WHEN 8 THEN 'Westgate Commercial Logistics'
    WHEN 9 THEN 'Ironwood Transport Group'
    WHEN 10 THEN 'Lakeshore Operations'
    ELSE CONCAT('Fieldline Logistics Unit ', selected.vehicle_name)
  END AS customer_name,
  CASE ROW_NUMBER() OVER (ORDER BY selected.vehicle_id)
    WHEN 1 THEN 'Alexis Reed'
    WHEN 2 THEN 'Blake Turner'
    WHEN 3 THEN 'Dakota Price'
    WHEN 4 THEN 'Emerson Ward'
    WHEN 5 THEN 'Finley Hayes'
    WHEN 6 THEN 'Harper Lane'
    WHEN 7 THEN 'Jamie Cole'
    WHEN 8 THEN 'Kendall Ross'
    WHEN 9 THEN 'Logan Perry'
    WHEN 10 THEN 'Parker Shaw'
    ELSE CONCAT('Fleet Operator ', selected.vehicle_name)
  END AS driver_name,
  CASE ROW_NUMBER() OVER (ORDER BY selected.vehicle_id)
    WHEN 1 THEN 'Columbus, OH'
    WHEN 2 THEN 'Indianapolis, IN'
    WHEN 3 THEN 'Cincinnati, OH'
    WHEN 4 THEN 'Louisville, KY'
    WHEN 5 THEN 'Pittsburgh, PA'
    WHEN 6 THEN 'Nashville, TN'
    WHEN 7 THEN 'Cleveland, OH'
    WHEN 8 THEN 'St. Louis, MO'
    WHEN 9 THEN 'Dayton, OH'
    WHEN 10 THEN 'Lexington, KY'
    ELSE CONCAT('Regional depot for ', selected.vehicle_name)
  END AS sample_location,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|customer|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|customer|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|customer|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|customer|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|customer|', selected.vehicle_id), 256), 21, 12)) AS customer_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|contract|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|contract|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|contract|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|contract|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|contract|', selected.vehicle_id), 256), 21, 12)) AS contract_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|driver|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|driver|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|driver|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|driver|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|driver|', selected.vehicle_id), 256), 21, 12)) AS driver_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|assignment|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|assignment|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|assignment|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|assignment|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|assignment|', selected.vehicle_id), 256), 21, 12)) AS assignment_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|account|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|account|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|account|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|account|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|account|', selected.vehicle_id), 256), 21, 12)) AS account_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transponder|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transponder|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transponder|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transponder|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transponder|', selected.vehicle_id), 256), 21, 12)) AS transponder_row_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transaction|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transaction|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transaction|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transaction|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|transaction|', selected.vehicle_id), 256), 21, 12)) AS transaction_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|violation|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|violation|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|violation|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|violation|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|violation|', selected.vehicle_id), 256), 21, 12)) AS violation_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment|', selected.vehicle_id), 256), 21, 12)) AS payment_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment-event|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment-event|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment-event|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment-event|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|payment-event|', selected.vehicle_id), 256), 21, 12)) AS payment_event_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|ledger|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|ledger|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|ledger|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|ledger|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|ledger|', selected.vehicle_id), 256), 21, 12)) AS ledger_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|balance|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|balance|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|balance|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|balance|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|balance|', selected.vehicle_id), 256), 21, 12)) AS balance_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', selected.vehicle_id), 256), 21, 12)) AS work_order_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|incident|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|incident|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|incident|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|incident|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|incident|', selected.vehicle_id), 256), 21, 12)) AS incident_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|maintenance|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|maintenance|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|maintenance|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|maintenance|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|maintenance|', selected.vehicle_id), 256), 21, 12)) AS maintenance_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|trip|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|trip|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|trip|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|trip|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|trip|', selected.vehicle_id), 256), 21, 12)) AS trip_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|task|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|task|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|task|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|task|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|task|', selected.vehicle_id), 256), 21, 12)) AS task_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|approval|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|approval|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|approval|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|approval|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|approval|', selected.vehicle_id), 256), 21, 12)) AS approval_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|document|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|document|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|document|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|document|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|document|', selected.vehicle_id), 256), 21, 12)) AS document_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|profile-assignment|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|profile-assignment|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|profile-assignment|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|profile-assignment|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|profile-assignment|', selected.vehicle_id), 256), 21, 12)) AS profile_assignment_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|activity|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|activity|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|activity|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|activity|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|activity|', selected.vehicle_id), 256), 21, 12)) AS activity_id
FROM (
  SELECT
    ranked.device_id,
    ranked.vehicle_id,
    ranked.vehicle_name,
    ranked.vehicle_status
  FROM (
    SELECT
      d.device_id,
      a.id AS vehicle_id,
      a.name AS vehicle_name,
      a.status AS vehicle_status,
      ROW_NUMBER() OVER (PARTITION BY a.id ORDER BY d.device_id) AS device_rank
    FROM geotab_devices d
    JOIN assets a ON a.id = d.asset_id
    WHERE d.asset_id IS NOT NULL
      AND (a.vehicle_type IN ('Truck', 'Car', 'Trailer', 'Equipment') OR a.category = 'Vehicle')
  ) ranked
  WHERE ranked.device_rank = 1
) selected;

INSERT INTO sites (id, name, site_type, address, status)
SELECT
  site_id,
  CONCAT(customer_name, ' - ', SUBSTRING_INDEX(sample_location, ',', 1), ' Depot'),
  'Depot',
  sample_location,
  'Active'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  site_type = VALUES(site_type),
  address = VALUES(address),
  status = VALUES(status);

INSERT INTO fleet_customers (
  id, account_number, name, operating_location, contact_name, email, phone, status
)
SELECT
  customer_id,
  CONCAT('TRN-C-2026-', LPAD(ordinal + 120, 4, '0')),
  customer_name,
  sample_location,
  driver_name,
  CONCAT('dispatch+', LOWER(REPLACE(customer_name, ' ', '')), '@example.test'),
  CONCAT('+1 202-555-01', LPAD(ordinal + 20, 2, '0')),
  'Active'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  account_number = VALUES(account_number),
  name = VALUES(name),
  operating_location = VALUES(operating_location),
  contact_name = VALUES(contact_name),
  email = VALUES(email),
  phone = VALUES(phone),
  status = VALUES(status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO fleet_contracts (
  id, customer_id, contract_number, start_date, end_date, covered_units,
  toll_payer, violation_payer, maintenance_payer, other_charge_payer, rules_notes, status
)
SELECT
  contract_id,
  customer_id,
  CONCAT('TRN-CTR-2026-', LPAD(ordinal + 1840, 5, '0')),
  DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY),
  DATE_ADD(CURRENT_DATE, INTERVAL 335 DAY),
  vehicle_name,
  'Customer',
  'Customer',
  'Customer',
  'Customer',
  'Training fixture only. Replace with an executed agreement before operational use.',
  'Active'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  customer_id = VALUES(customer_id),
  contract_number = VALUES(contract_number),
  start_date = VALUES(start_date),
  end_date = VALUES(end_date),
  covered_units = VALUES(covered_units),
  rules_notes = VALUES(rules_notes),
  status = VALUES(status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO fleet_drivers (id, driver_id, customer_id, employer, name, email, phone, status)
SELECT
  driver_id,
  CONCAT('TRN-DRV-', LPAD(ordinal + 7200, 5, '0')),
  customer_id,
  customer_name,
  driver_name,
  CONCAT('driver+', LOWER(REPLACE(driver_name, ' ', '.')), '@example.test'),
  CONCAT('+1 202-555-01', LPAD(ordinal + 30, 2, '0')),
  'Active'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  driver_id = VALUES(driver_id),
  customer_id = VALUES(customer_id),
  employer = VALUES(employer),
  name = VALUES(name),
  email = VALUES(email),
  phone = VALUES(phone),
  status = VALUES(status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO fleet_driver_assignments (
  id, vehicle_id, driver_id, customer_id, contract_id, assignment_start, assignment_end, status, handover_notes
)
SELECT
  assignment_id,
  vehicle_id,
  driver_id,
  customer_id,
  contract_id,
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 30 DAY),
  NULL,
  'Assigned',
  'Training record; verify current driver authorization and handover documents before dispatch.'
FROM fieldline_geotab_sample_assets
WHERE LOWER(TRIM(vehicle_status)) NOT IN ('sold', 'stolen', 'retired', 'returned to lessor')
ON DUPLICATE KEY UPDATE
  vehicle_id = VALUES(vehicle_id),
  driver_id = VALUES(driver_id),
  customer_id = VALUES(customer_id),
  contract_id = VALUES(contract_id),
  assignment_start = VALUES(assignment_start),
  assignment_end = VALUES(assignment_end),
  status = VALUES(status),
  handover_notes = VALUES(handover_notes),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO toll_accounts (
  id, provider, authority, account_reference, account_display_name, account_holder_legal_name,
  account_holder_type, account_opened, billing_method, auto_replenishment,
  auto_replenishment_threshold, last_known_balance, balance_as_of, payment_method_status,
  fmc_branch, service_region, portal_reference, last_sync_at, status, notes
)
SELECT
  account_id,
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'E-ZPass Ohio'
    WHEN 1 THEN 'RiverLink'
    WHEN 2 THEN 'Pennsylvania Turnpike E-ZPass'
    ELSE 'Indiana Toll Road E-ZPass'
  END,
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'Ohio Turnpike and Infrastructure Commission'
    WHEN 1 THEN 'RiverLink Customer Service Center'
    WHEN 2 THEN 'Pennsylvania Turnpike Commission'
    ELSE 'Indiana Toll Road Concession Company'
  END,
  CONCAT('TRN-AC-2026-', LPAD(ordinal + 728410, 7, '0')),
  CONCAT(customer_name, ' - Fleet Account'),
  customer_name,
  'Business',
  DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY),
  CASE WHEN MOD(ordinal, 3) = 0 THEN 'Prepaid account' ELSE 'Monthly invoice' END,
  'No',
  NULL,
  184.25 + (ordinal * 37.80),
  CURRENT_TIMESTAMP(3),
  'Card on file',
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Columbus Operations' ELSE 'Regional Fleet Services' END,
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'Ohio'
    WHEN 1 THEN 'Kentucky / Indiana'
    WHEN 2 THEN 'Pennsylvania'
    ELSE 'Indiana'
  END,
  '',
  CURRENT_TIMESTAMP(3),
  'Active',
  'Training fixture; replace with verified account data before use.'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  provider = VALUES(provider),
  authority = VALUES(authority),
  account_reference = VALUES(account_reference),
  account_display_name = VALUES(account_display_name),
  account_holder_legal_name = VALUES(account_holder_legal_name),
  account_holder_type = VALUES(account_holder_type),
  account_opened = VALUES(account_opened),
  billing_method = VALUES(billing_method),
  auto_replenishment = VALUES(auto_replenishment),
  last_known_balance = VALUES(last_known_balance),
  balance_as_of = VALUES(balance_as_of),
  payment_method_status = VALUES(payment_method_status),
  fmc_branch = VALUES(fmc_branch),
  service_region = VALUES(service_region),
  portal_reference = VALUES(portal_reference),
  last_sync_at = VALUES(last_sync_at),
  status = VALUES(status),
  notes = VALUES(notes),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO toll_transponders (
  id, toll_account_id, transponder_id, vehicle_id, plate_number, effective_start, effective_end, status
)
SELECT
  transponder_row_id,
  account_id,
  CONCAT('TRN-T-', LPAD(ordinal + 381920, 7, '0')),
  vehicle_id,
  '',
  DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY),
  NULL,
  'Active'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  toll_account_id = VALUES(toll_account_id),
  transponder_id = VALUES(transponder_id),
  vehicle_id = VALUES(vehicle_id),
  plate_number = VALUES(plate_number),
  effective_start = VALUES(effective_start),
  effective_end = VALUES(effective_end),
  status = VALUES(status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO toll_transactions (
  id, authority, toll_account_id, transponder_id, vehicle_id, plate_number, transaction_reference,
  toll_at, location, amount, posting_status
)
SELECT
  transaction_id,
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'Ohio Valley Toll Commission'
    WHEN 1 THEN 'Kentuckiana Toll Authority'
    WHEN 2 THEN 'Pennsylvania Regional Toll Commission'
    ELSE 'Indiana Regional Toll Authority'
  END,
  account_id,
  CONCAT('T-', LPAD(ordinal + 381920, 7, '0')),
  vehicle_id,
  '',
  CONCAT('TRN-TX-26-', LPAD(ordinal + 40170, 6, '0')),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 1) HOUR),
  CASE ordinal
    WHEN 1 THEN 'I-70 eastbound at Brice Road, Columbus'
    WHEN 2 THEN 'I-65 southbound at River Road, Louisville'
    WHEN 3 THEN 'I-75 northbound at Union Centre Boulevard, Cincinnati'
    WHEN 4 THEN 'I-76 eastbound near Warrendale, Pittsburgh'
    WHEN 5 THEN 'I-65 northbound at Eastern Boulevard, Clarksville'
    WHEN 6 THEN 'I-70 westbound at Post Road, Indianapolis'
    WHEN 7 THEN 'I-80 eastbound near Westgate, Toledo'
    WHEN 8 THEN 'I-71 southbound at Norwood, Cincinnati'
    WHEN 9 THEN 'I-70 eastbound near Hilliard, Columbus'
    ELSE 'I-64 westbound near Lexington'
  END,
  4.25 + MOD(ordinal * 3.17, 16.50),
  'Posted'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  authority = VALUES(authority),
  toll_account_id = VALUES(toll_account_id),
  transponder_id = VALUES(transponder_id),
  vehicle_id = VALUES(vehicle_id),
  plate_number = VALUES(plate_number),
  transaction_reference = VALUES(transaction_reference),
  toll_at = VALUES(toll_at),
  location = VALUES(location),
  amount = VALUES(amount),
  posting_status = VALUES(posting_status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO toll_violations (
  id, managing_fmc, authority, notice_number, vehicle_id, transaction_id, plate_shown,
  event_at, event_details, amount, deadline, verification_status, evidence_link,
  recommendation, approval_status, authority_outcome, case_status, case_owner, next_action,
  source_case_id, exception_code, case_opened_at, resolution_at, source_authority_decision,
  source_payment_status, payment_event_id, prior_related_case_id, closure_reason,
  evidence_reference, internal_notes, synthetic_flag, source_data
)
SELECT
  violation_id,
  'Fieldline Fleet Services',
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'Ohio Valley Toll Commission'
    WHEN 1 THEN 'Kentuckiana Toll Authority'
    WHEN 2 THEN 'Pennsylvania Regional Toll Commission'
    ELSE 'Indiana Regional Toll Authority'
  END,
  CONCAT('TRN-NTC-2026-', LPAD(ordinal + 82140, 6, '0')),
  vehicle_id,
  transaction_id,
  '',
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 1) HOUR),
  'Training fixture only; not issued by a toll authority or tied to a real plate or passage.',
  4.25 + MOD(ordinal * 3.17, 16.50),
  DATE_ADD(CURRENT_DATE, INTERVAL 14 DAY),
  'Needs evidence',
  '',
  'Verify the source notice and vehicle identity before taking any action.',
  'Pending',
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE '' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Open' END,
  'Morgan Ellis',
  'Verify notice against source documentation',
  CONCAT('TRN-GEOTAB-CASE-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  'SAMPLE_ONLY',
  CURRENT_TIMESTAMP(3),
  CASE WHEN MOD(ordinal, 2) = 0 THEN CURRENT_TIMESTAMP(3) ELSE NULL END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Training fixture status only' ELSE '' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Pending' END,
  NULL,
  '',
  'Training fixture; no authority notice was issued.',
  CONCAT('SAMPLE-GEOTAB-EVIDENCE-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  'Training fixture only; not evidence of an actual toll notice, payment, or authority decision.',
  'SAMPLE ONLY',
  JSON_OBJECT('synthetic', TRUE, 'source', 'Fieldline Geotab-linked sample seed', 'deviceId', device_id)
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  managing_fmc = VALUES(managing_fmc),
  authority = VALUES(authority),
  notice_number = VALUES(notice_number),
  vehicle_id = VALUES(vehicle_id),
  transaction_id = VALUES(transaction_id),
  plate_shown = VALUES(plate_shown),
  event_at = VALUES(event_at),
  event_details = VALUES(event_details),
  amount = VALUES(amount),
  deadline = VALUES(deadline),
  verification_status = VALUES(verification_status),
  recommendation = VALUES(recommendation),
  approval_status = VALUES(approval_status),
  authority_outcome = VALUES(authority_outcome),
  case_status = VALUES(case_status),
  case_owner = VALUES(case_owner),
  next_action = VALUES(next_action),
  source_case_id = VALUES(source_case_id),
  exception_code = VALUES(exception_code),
  case_opened_at = VALUES(case_opened_at),
  resolution_at = VALUES(resolution_at),
  source_authority_decision = VALUES(source_authority_decision),
  source_payment_status = VALUES(source_payment_status),
  closure_reason = VALUES(closure_reason),
  evidence_reference = VALUES(evidence_reference),
  internal_notes = VALUES(internal_notes),
  synthetic_flag = VALUES(synthetic_flag),
  source_data = VALUES(source_data),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO toll_payment_events (
  id, payment_reference, transaction_id, related_notice_number, vehicle_id, toll_account_id,
  plate_number, passage_at, payment_at, payment_type, payment_status, amount, currency,
  provider_payment_reference, ledger_entry_reference, payment_source, exception_code,
  investigation_notes, source_workbook
)
SELECT
  payment_event_id,
  CONCAT('TRN-PMT-26-', LPAD(ordinal + 91040, 6, '0')),
  transaction_id,
  CONCAT('TRN-NTC-2026-', LPAD(ordinal + 82140, 6, '0')),
  vehicle_id,
  account_id,
  '',
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 1) HOUR),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL ordinal HOUR),
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'ACH' ELSE 'Toll account debit' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Pending' END,
  4.25 + MOD(ordinal * 3.17, 16.50),
  'USD',
  '',
  CASE WHEN MOD(ordinal, 2) = 0 THEN CONCAT('TRN-LED-26-', LPAD(ordinal + 69020, 6, '0')) ELSE '' END,
  'Account activity',
  CASE WHEN MOD(ordinal, 2) = 0 THEN '' ELSE 'SAMPLE_PENDING' END,
  'Training fixture only; no real charge was made or recorded.',
  'Fieldline training fixture'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  transaction_id = VALUES(transaction_id),
  related_notice_number = VALUES(related_notice_number),
  vehicle_id = VALUES(vehicle_id),
  toll_account_id = VALUES(toll_account_id),
  plate_number = VALUES(plate_number),
  passage_at = VALUES(passage_at),
  payment_at = VALUES(payment_at),
  payment_type = VALUES(payment_type),
  payment_status = VALUES(payment_status),
  amount = VALUES(amount),
  currency = VALUES(currency),
  provider_payment_reference = VALUES(provider_payment_reference),
  ledger_entry_reference = VALUES(ledger_entry_reference),
  payment_source = VALUES(payment_source),
  exception_code = VALUES(exception_code),
  investigation_notes = VALUES(investigation_notes),
  source_workbook = VALUES(source_workbook);

UPDATE toll_violations v
JOIN fieldline_geotab_sample_assets d ON d.violation_id = v.id
SET v.payment_event_id = d.payment_event_id;

INSERT INTO fleet_payments (
  id, violation_id, vehicle_id, customer_id, payment_type, paid_party, payment_reference,
  amount, status, paid_at, receipt_link, reconciliation_notes
)
SELECT
  payment_id,
  violation_id,
  vehicle_id,
  customer_id,
  'Authority payment',
  customer_name,
  CONCAT('TRN-PAY-2026-', LPAD(ordinal + 31940, 6, '0')),
  4.25 + MOD(ordinal * 3.17, 16.50),
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Pending' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN CURRENT_TIMESTAMP(3) ELSE NULL END,
  '',
  'Training fixture only; no real charge was made or recorded.'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  violation_id = VALUES(violation_id),
  vehicle_id = VALUES(vehicle_id),
  customer_id = VALUES(customer_id),
  payment_type = VALUES(payment_type),
  paid_party = VALUES(paid_party),
  payment_reference = VALUES(payment_reference),
  amount = VALUES(amount),
  status = VALUES(status),
  paid_at = VALUES(paid_at),
  receipt_link = VALUES(receipt_link),
  reconciliation_notes = VALUES(reconciliation_notes),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO toll_account_ledger (
  id, ledger_reference, toll_account_id, occurred_at, entry_type, transaction_id,
  transaction_reference, payment_event_id, payment_reference, vehicle_id,
  external_reference, signed_amount, running_balance, currency, notes, source_workbook
)
SELECT
  ledger_id,
  CONCAT('TRN-LED-26-', LPAD(ordinal + 69020, 6, '0')),
  account_id,
  CURRENT_TIMESTAMP(3),
  'Toll debit',
  transaction_id,
  CONCAT('TRN-TX-26-', LPAD(ordinal + 40170, 6, '0')),
  payment_event_id,
  CONCAT('TRN-PMT-26-', LPAD(ordinal + 91040, 6, '0')),
  vehicle_id,
  '',
  -(4.25 + MOD(ordinal * 3.17, 16.50)),
  (184.25 + (ordinal * 37.80)) - (4.25 + MOD(ordinal * 3.17, 16.50)),
  'USD',
  'Training fixture only; not a real account debit.',
  'Fieldline training fixture'
FROM fieldline_geotab_sample_assets
WHERE MOD(ordinal, 2) = 0
ON DUPLICATE KEY UPDATE
  ledger_reference = VALUES(ledger_reference),
  toll_account_id = VALUES(toll_account_id),
  occurred_at = VALUES(occurred_at),
  entry_type = VALUES(entry_type),
  transaction_id = VALUES(transaction_id),
  transaction_reference = VALUES(transaction_reference),
  payment_event_id = VALUES(payment_event_id),
  payment_reference = VALUES(payment_reference),
  vehicle_id = VALUES(vehicle_id),
  signed_amount = VALUES(signed_amount),
  running_balance = VALUES(running_balance),
  currency = VALUES(currency),
  notes = VALUES(notes),
  source_workbook = VALUES(source_workbook);

INSERT INTO toll_account_balance_snapshots (
  id, toll_account_id, account_holder, account_status, snapshot_at, opening_balance,
  replenishment_credits, settled_toll_debits, calculated_ending_balance,
  source_ending_balance, balance_difference, reconciliation_result,
  successful_toll_charges, failed_attempts, currency, source_workbook
)
SELECT
  balance_id,
  account_id,
  customer_name,
  'Active',
  TIMESTAMP(CURRENT_DATE, '00:00:00'),
  184.25 + (ordinal * 37.80),
  0.00,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 4.25 + MOD(ordinal * 3.17, 16.50) ELSE 0.00 END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN (184.25 + (ordinal * 37.80)) - (4.25 + MOD(ordinal * 3.17, 16.50)) ELSE 184.25 + (ordinal * 37.80) END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN (184.25 + (ordinal * 37.80)) - (4.25 + MOD(ordinal * 3.17, 16.50)) ELSE 184.25 + (ordinal * 37.80) END,
  0.00,
  'Reconciled',
  CASE WHEN MOD(ordinal, 2) = 0 THEN 1 ELSE 0 END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 0 ELSE 1 END,
  'USD',
  'Fieldline training fixture'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  account_holder = VALUES(account_holder),
  account_status = VALUES(account_status),
  opening_balance = VALUES(opening_balance),
  replenishment_credits = VALUES(replenishment_credits),
  settled_toll_debits = VALUES(settled_toll_debits),
  calculated_ending_balance = VALUES(calculated_ending_balance),
  source_ending_balance = VALUES(source_ending_balance),
  balance_difference = VALUES(balance_difference),
  reconciliation_result = VALUES(reconciliation_result),
  successful_toll_charges = VALUES(successful_toll_charges),
  failed_attempts = VALUES(failed_attempts),
  currency = VALUES(currency),
  source_workbook = VALUES(source_workbook);

INSERT INTO work_orders (id, title, asset_id, priority, assigned_to, due_date, status)
SELECT
  work_order_id,
  CONCAT(
    CASE MOD(ordinal - 1, 4)
      WHEN 0 THEN 'Preventive service - engine oil and filters'
      WHEN 1 THEN 'Brake system inspection'
      WHEN 2 THEN 'Tire rotation and pressure check'
      ELSE 'Annual safety inspection'
    END,
    ' - ',
    vehicle_name
  ),
  vehicle_id,
  CASE WHEN ordinal = 5 THEN 'High' ELSE 'Normal' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Jordan Wells' ELSE 'Casey Brooks' END,
  DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY),
  CASE WHEN MOD(ordinal, 3) = 0 THEN 'In progress' ELSE 'Open' END
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  asset_id = VALUES(asset_id),
  priority = VALUES(priority),
  assigned_to = VALUES(assigned_to),
  due_date = VALUES(due_date),
  status = VALUES(status);

INSERT INTO incidents (id, title, asset_id, severity, description, status)
SELECT
  incident_id,
  CONCAT(
    CASE MOD(ordinal - 1, 5)
      WHEN 0 THEN 'Cooling system warning review'
      WHEN 1 THEN 'Brake wear indicator review'
      WHEN 2 THEN 'Low tire pressure alert review'
      WHEN 3 THEN 'Engine diagnostic code review'
      ELSE 'Annual safety inspection follow-up'
    END,
    ' - ',
    vehicle_name
  ),
  vehicle_id,
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'Low'
    WHEN 1 THEN 'Medium'
    WHEN 2 THEN 'Low'
    ELSE 'High'
  END,
  'Training scenario only; no real incident or vehicle fault is asserted. Check actual diagnostic data before taking action.',
  CASE MOD(ordinal - 1, 3)
    WHEN 0 THEN 'Investigating'
    WHEN 1 THEN 'Open'
    ELSE 'Resolved'
  END
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  asset_id = VALUES(asset_id),
  severity = VALUES(severity),
  description = VALUES(description),
  status = VALUES(status);

INSERT INTO fleet_maintenance (
  id, vehicle_id, work_order_id, service_type, schedule_date, due_date, due_mileage,
  mileage_unit, vendor, repairs, cost, downtime_start, downtime_end, inspection_result, status
)
SELECT
  maintenance_id,
  vehicle_id,
  work_order_id,
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'Oil and filter service'
    WHEN 1 THEN 'Brake system inspection'
    WHEN 2 THEN 'Tire rotation and pressure check'
    ELSE 'Annual safety inspection'
  END,
  CURRENT_DATE,
  DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY),
  NULL,
  'km',
  CASE MOD(ordinal - 1, 4)
    WHEN 0 THEN 'Central Ohio Fleet Care'
    WHEN 1 THEN 'Bluegrass Vehicle Service'
    WHEN 2 THEN 'Three Rivers Truck Center'
    ELSE 'Crossroads Fleet Maintenance'
  END,
  'Training fixture only; no actual service was performed.',
  185.00 + (ordinal * 42.50),
  NULL,
  NULL,
  'Advisory',
  CASE WHEN MOD(ordinal, 3) = 0 THEN 'In progress' ELSE 'Scheduled' END
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  vehicle_id = VALUES(vehicle_id),
  work_order_id = VALUES(work_order_id),
  service_type = VALUES(service_type),
  schedule_date = VALUES(schedule_date),
  due_date = VALUES(due_date),
  due_mileage = VALUES(due_mileage),
  mileage_unit = VALUES(mileage_unit),
  vendor = VALUES(vendor),
  repairs = VALUES(repairs),
  cost = VALUES(cost),
  inspection_result = VALUES(inspection_result),
  status = VALUES(status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO fleet_trips (
  id, vehicle_id, device_id, assignment_start, assignment_end, trip_start, trip_end,
  distance, distance_unit, start_location, end_location, evidence_link
)
SELECT
  trip_id,
  vehicle_id,
  device_id,
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 2 DAY),
  NULL,
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 2) HOUR),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 1) HOUR),
  CASE ordinal
    WHEN 1 THEN 175
    WHEN 2 THEN 175
    WHEN 3 THEN 130
    WHEN 4 THEN 280
    WHEN 5 THEN 210
    WHEN 6 THEN 530
    WHEN 7 THEN 220
    WHEN 8 THEN 390
    WHEN 9 THEN 80
    ELSE 320
  END,
  'km',
  CASE ordinal
    WHEN 1 THEN 'Columbus, OH'
    WHEN 2 THEN 'Indianapolis, IN'
    WHEN 3 THEN 'Cincinnati, OH'
    WHEN 4 THEN 'Louisville, KY'
    WHEN 5 THEN 'Pittsburgh, PA'
    WHEN 6 THEN 'Nashville, TN'
    WHEN 7 THEN 'Cleveland, OH'
    WHEN 8 THEN 'St. Louis, MO'
    WHEN 9 THEN 'Dayton, OH'
    ELSE 'Lexington, KY'
  END,
  CASE ordinal
    WHEN 1 THEN 'Indianapolis, IN'
    WHEN 2 THEN 'Louisville, KY'
    WHEN 3 THEN 'Lexington, KY'
    WHEN 4 THEN 'Nashville, TN'
    WHEN 5 THEN 'Cleveland, OH'
    WHEN 6 THEN 'Columbus, OH'
    WHEN 7 THEN 'Pittsburgh, PA'
    WHEN 8 THEN 'Indianapolis, IN'
    WHEN 9 THEN 'Cincinnati, OH'
    ELSE 'Columbus, OH'
  END,
  'https://example.test/fixture/geotab-trip'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  vehicle_id = VALUES(vehicle_id),
  device_id = VALUES(device_id),
  assignment_start = VALUES(assignment_start),
  assignment_end = VALUES(assignment_end),
  trip_start = VALUES(trip_start),
  trip_end = VALUES(trip_end),
  distance = VALUES(distance),
  distance_unit = VALUES(distance_unit),
  start_location = VALUES(start_location),
  end_location = VALUES(end_location),
  evidence_link = VALUES(evidence_link),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO fleet_tasks (
  id, vehicle_id, violation_id, case_owner, next_action, due_at, evidence_request, status
)
SELECT
  task_id,
  vehicle_id,
  violation_id,
  'Morgan Ellis',
  'Confirm toll notice details with issuing authority',
  DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 7 DAY),
  'Training fixture only; verify source notice and vehicle identity before action.',
  CASE MOD(ordinal, 3)
    WHEN 0 THEN 'In progress'
    WHEN 1 THEN 'Waiting for evidence'
    ELSE 'Open'
  END
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  vehicle_id = VALUES(vehicle_id),
  violation_id = VALUES(violation_id),
  case_owner = VALUES(case_owner),
  next_action = VALUES(next_action),
  due_at = VALUES(due_at),
  evidence_request = VALUES(evidence_request),
  status = VALUES(status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO fleet_approvals (id, task_id, violation_id, approver, decision, decided_at, notes)
SELECT
  approval_id,
  task_id,
  violation_id,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Taylor Bennett' ELSE 'Avery Collins' END,
  CASE MOD(ordinal, 5)
    WHEN 0 THEN 'Rejected'
    WHEN 1 THEN 'Approved'
    WHEN 2 THEN 'Needs changes'
    ELSE 'Pending'
  END,
  CASE WHEN MOD(ordinal, 5) IN (0, 1, 2) THEN CURRENT_TIMESTAMP(3) ELSE NULL END,
  'Training fixture only; this is not an authorization or operational decision.'
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  task_id = VALUES(task_id),
  violation_id = VALUES(violation_id),
  approver = VALUES(approver),
  decision = VALUES(decision),
  decided_at = VALUES(decided_at),
  notes = VALUES(notes),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO vehicle_documents (
  id, asset_id, document_type, reference, issuing_party, issue_date, expiration_date, file_url
)
SELECT
  document_id,
  vehicle_id,
  'Internal reference',
  CONCAT('TRN-DOC-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  'Fieldline training fixture',
  CURRENT_DATE,
  DATE_ADD(CURRENT_DATE, INTERVAL 30 DAY),
  ''
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  asset_id = VALUES(asset_id),
  document_type = VALUES(document_type),
  reference = VALUES(reference),
  issuing_party = VALUES(issuing_party),
  issue_date = VALUES(issue_date),
  expiration_date = VALUES(expiration_date),
  file_url = VALUES(file_url);

INSERT INTO vehicle_assignments (
  id, asset_id, customer, contract, assignment_status, assigned_driver, driver_pool,
  branch, yard, assignment_start, assignment_end, handover_notes
)
SELECT
  profile_assignment_id,
  vehicle_id,
  customer_name,
  CONCAT('TRN-CTR-2026-', LPAD(ordinal + 1840, 5, '0')),
  'Assigned',
  driver_name,
  'Regional Fleet Pool',
  CONCAT(sample_location, ' Branch'),
  CONCAT(sample_location, ' Service Yard'),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 30 DAY),
  NULL,
  'Training record; verify current authorization and handover documents before dispatch.'
FROM fieldline_geotab_sample_assets
WHERE LOWER(TRIM(vehicle_status)) NOT IN ('sold', 'stolen', 'retired', 'returned to lessor')
ON DUPLICATE KEY UPDATE
  asset_id = VALUES(asset_id),
  customer = VALUES(customer),
  contract = VALUES(contract),
  assignment_status = VALUES(assignment_status),
  assigned_driver = VALUES(assigned_driver),
  driver_pool = VALUES(driver_pool),
  branch = VALUES(branch),
  yard = VALUES(yard),
  assignment_start = VALUES(assignment_start),
  assignment_end = VALUES(assignment_end),
  handover_notes = VALUES(handover_notes);

INSERT INTO fleet_activity_log (
  id, vehicle_id, entity_type, entity_id, action, actor_id, actor_name, actor_type, change_data
)
SELECT
  activity_id,
  vehicle_id,
  'sample-data',
  vehicle_id,
  'create',
  NULL,
  'Fieldline Geotab-linked training seed',
  'backend',
  JSON_OBJECT(
    'synthetic', TRUE,
    'deviceId', device_id,
    'assetName', vehicle_name,
    'note', 'Fictional training data; no real operational action occurred.'
  )
FROM fieldline_geotab_sample_assets
ON DUPLICATE KEY UPDATE
  vehicle_id = VALUES(vehicle_id),
  entity_type = VALUES(entity_type),
  entity_id = VALUES(entity_id),
  action = VALUES(action),
  actor_name = VALUES(actor_name),
  actor_type = VALUES(actor_type),
  change_data = VALUES(change_data);

COMMIT;

SELECT 'Geotab-linked assets seeded' AS result, COUNT(*) AS asset_count
FROM fieldline_geotab_sample_assets;

SELECT 'Generated sample records' AS result, 'customers' AS record_type, COUNT(*) AS record_count
FROM fleet_customers
WHERE id IN (SELECT customer_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'sample hubs', COUNT(*) FROM sites WHERE id IN (SELECT site_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'contracts', COUNT(*) FROM fleet_contracts WHERE id IN (SELECT contract_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'drivers', COUNT(*) FROM fleet_drivers WHERE id IN (SELECT driver_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'driver assignments', COUNT(*) FROM fleet_driver_assignments WHERE id IN (SELECT assignment_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'toll accounts', COUNT(*) FROM toll_accounts WHERE id IN (SELECT account_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'transponders', COUNT(*) FROM toll_transponders WHERE id IN (SELECT transponder_row_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'toll transactions', COUNT(*) FROM toll_transactions WHERE id IN (SELECT transaction_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'toll notices', COUNT(*) FROM toll_violations WHERE id IN (SELECT violation_id FROM fieldline_geotab_sample_assets) AND synthetic_flag = 'SAMPLE ONLY'
UNION ALL SELECT 'Generated sample records', 'payment history', COUNT(*) FROM toll_payment_events WHERE id IN (SELECT payment_event_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'account ledger', COUNT(*) FROM toll_account_ledger WHERE id IN (SELECT ledger_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'balance snapshots', COUNT(*) FROM toll_account_balance_snapshots WHERE id IN (SELECT balance_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'work orders', COUNT(*) FROM work_orders WHERE id IN (SELECT work_order_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'incidents', COUNT(*) FROM incidents WHERE id IN (SELECT incident_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'maintenance', COUNT(*) FROM fleet_maintenance WHERE id IN (SELECT maintenance_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'trips', COUNT(*) FROM fleet_trips WHERE id IN (SELECT trip_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'tasks', COUNT(*) FROM fleet_tasks WHERE id IN (SELECT task_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'approvals', COUNT(*) FROM fleet_approvals WHERE id IN (SELECT approval_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'vehicle documents', COUNT(*) FROM vehicle_documents WHERE id IN (SELECT document_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'vehicle assignments', COUNT(*) FROM vehicle_assignments WHERE id IN (SELECT profile_assignment_id FROM fieldline_geotab_sample_assets)
UNION ALL SELECT 'Generated sample records', 'activity entries', COUNT(*) FROM fleet_activity_log WHERE id IN (SELECT activity_id FROM fieldline_geotab_sample_assets)
ORDER BY record_type;

DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_sample_assets;
