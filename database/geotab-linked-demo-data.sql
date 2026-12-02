USE fieldline;

-- Adds clearly labeled sample operations for assets already linked to Geotab.
-- Does not create or modify assets, telemetry, registrations, ownership, or lifecycle events.
START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_demo_assets;

CREATE TEMPORARY TABLE fieldline_geotab_demo_assets ENGINE=InnoDB AS
SELECT
  selected.device_id,
  selected.vehicle_id,
  selected.vehicle_name,
  selected.vehicle_status,
  ROW_NUMBER() OVER (ORDER BY selected.vehicle_id) AS ordinal,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|customer|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|customer|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|customer|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|customer|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|customer|', selected.vehicle_id), 256), 21, 12)) AS customer_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|contract|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|contract|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|contract|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|contract|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|contract|', selected.vehicle_id), 256), 21, 12)) AS contract_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|driver|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|driver|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|driver|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|driver|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|driver|', selected.vehicle_id), 256), 21, 12)) AS driver_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|assignment|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|assignment|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|assignment|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|assignment|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|assignment|', selected.vehicle_id), 256), 21, 12)) AS assignment_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|account|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|account|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|account|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|account|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|account|', selected.vehicle_id), 256), 21, 12)) AS account_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transponder|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transponder|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transponder|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transponder|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transponder|', selected.vehicle_id), 256), 21, 12)) AS transponder_row_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transaction|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transaction|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transaction|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transaction|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|transaction|', selected.vehicle_id), 256), 21, 12)) AS transaction_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|violation|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|violation|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|violation|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|violation|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|violation|', selected.vehicle_id), 256), 21, 12)) AS violation_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment|', selected.vehicle_id), 256), 21, 12)) AS payment_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment-event|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment-event|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment-event|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment-event|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|payment-event|', selected.vehicle_id), 256), 21, 12)) AS payment_event_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|ledger|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|ledger|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|ledger|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|ledger|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|ledger|', selected.vehicle_id), 256), 21, 12)) AS ledger_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|balance|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|balance|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|balance|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|balance|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|balance|', selected.vehicle_id), 256), 21, 12)) AS balance_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|work-order|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|work-order|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|work-order|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|work-order|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|work-order|', selected.vehicle_id), 256), 21, 12)) AS work_order_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|incident|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|incident|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|incident|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|incident|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|incident|', selected.vehicle_id), 256), 21, 12)) AS incident_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|maintenance|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|maintenance|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|maintenance|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|maintenance|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|maintenance|', selected.vehicle_id), 256), 21, 12)) AS maintenance_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|trip|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|trip|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|trip|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|trip|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|trip|', selected.vehicle_id), 256), 21, 12)) AS trip_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|task|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|task|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|task|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|task|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|task|', selected.vehicle_id), 256), 21, 12)) AS task_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|approval|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|approval|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|approval|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|approval|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|approval|', selected.vehicle_id), 256), 21, 12)) AS approval_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|document|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|document|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|document|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|document|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|document|', selected.vehicle_id), 256), 21, 12)) AS document_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|profile-assignment|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|profile-assignment|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|profile-assignment|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|profile-assignment|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|profile-assignment|', selected.vehicle_id), 256), 21, 12)) AS profile_assignment_id,
  CONCAT(SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|activity|', selected.vehicle_id), 256), 1, 8), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|activity|', selected.vehicle_id), 256), 9, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|activity|', selected.vehicle_id), 256), 13, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|activity|', selected.vehicle_id), 256), 17, 4), '-', SUBSTRING(SHA2(CONCAT('fieldline-geotab-demo|activity|', selected.vehicle_id), 256), 21, 12)) AS activity_id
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

INSERT INTO fleet_customers (
  id, account_number, name, operating_location, contact_name, email, phone, status
)
SELECT
  customer_id,
  CONCAT('DEMO-GEOTAB-CUST-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  CONCAT('Geotab Demo Customer ', LEFT(REPLACE(vehicle_id, '-', ''), 8)),
  'Demo location only',
  'Demo contact',
  CONCAT('customer-', LEFT(REPLACE(vehicle_id, '-', ''), 10), '@example.test'),
  '',
  'Active'
FROM fieldline_geotab_demo_assets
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
  CONCAT('DEMO-GEOTAB-CONT-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY),
  DATE_ADD(CURRENT_DATE, INTERVAL 335 DAY),
  vehicle_name,
  'Customer',
  'Customer',
  'Customer',
  'Customer',
  'Synthetic demo contract only; this is not a real customer agreement.',
  'Active'
FROM fieldline_geotab_demo_assets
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
  CONCAT('DEMO-GEOTAB-DRV-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  customer_id,
  'Geotab Demo Customer',
  CONCAT('Demo Driver ', LEFT(REPLACE(vehicle_id, '-', ''), 8)),
  CONCAT('driver-', LEFT(REPLACE(vehicle_id, '-', ''), 10), '@example.test'),
  '',
  'Active'
FROM fieldline_geotab_demo_assets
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
  'Synthetic demo assignment only; not evidence of an actual driver or vehicle handover.'
FROM fieldline_geotab_demo_assets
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
  'Fieldline Demo Toll Provider',
  'Demo Toll Authority',
  CONCAT('DEMO-GEOTAB-ACCT-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  CONCAT('Demo toll account ', LEFT(REPLACE(vehicle_id, '-', ''), 8)),
  '',
  'Demo',
  DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY),
  'Demo only',
  'No',
  NULL,
  100.00,
  CURRENT_TIMESTAMP(3),
  'Demo only',
  'Demo branch',
  'Demo region',
  '',
  CURRENT_TIMESTAMP(3),
  'Active',
  'Synthetic demo account only; not a real toll account or balance.'
FROM fieldline_geotab_demo_assets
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
  CONCAT('DEMO-GEOTAB-TRANSPONDER-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  vehicle_id,
  '',
  DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY),
  NULL,
  'Active'
FROM fieldline_geotab_demo_assets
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
  'Demo Toll Authority',
  account_id,
  CONCAT('DEMO-GEOTAB-TRANSPONDER-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  vehicle_id,
  '',
  CONCAT('DEMO-GEOTAB-TXN-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 1) HOUR),
  'Demo toll location only; not a real passage or Geotab coordinate.',
  6.50 + MOD(ordinal, 10),
  'Posted'
FROM fieldline_geotab_demo_assets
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
  'Fieldline Geotab Demo (not a real fleet manager)',
  'Demo Toll Authority',
  CONCAT('DEMO-GEOTAB-NOTICE-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  vehicle_id,
  transaction_id,
  '',
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 1) HOUR),
  'Synthetic demo notice only; not issued by a toll authority and not tied to a real plate or passage.',
  6.50 + MOD(ordinal, 10),
  DATE_ADD(CURRENT_DATE, INTERVAL 14 DAY),
  'Needs evidence',
  '',
  'Demo record only; verify real source records before taking action.',
  'Pending',
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE '' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Open' END,
  'Demo Case Reviewer',
  'Demo only - do not submit or pay',
  CONCAT('DEMO-GEOTAB-CASE-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  'DEMO_ONLY',
  CURRENT_TIMESTAMP(3),
  CASE WHEN MOD(ordinal, 2) = 0 THEN CURRENT_TIMESTAMP(3) ELSE NULL END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Demo paid status only' ELSE '' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Pending' END,
  NULL,
  '',
  'Synthetic demo record',
  CONCAT('DEMO-GEOTAB-EVIDENCE-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  'Synthetic demo case; not evidence of an actual toll notice, payment, or authority decision.',
  'DEMO ONLY',
  JSON_OBJECT('synthetic', TRUE, 'source', 'Fieldline Geotab-linked demo seed', 'deviceId', device_id)
FROM fieldline_geotab_demo_assets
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
  CONCAT('DEMO-GEOTAB-PAYMENT-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  transaction_id,
  CONCAT('DEMO-GEOTAB-NOTICE-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  vehicle_id,
  account_id,
  '',
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (ordinal + 1) HOUR),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL ordinal HOUR),
  'Demo payment',
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Pending' END,
  6.50 + MOD(ordinal, 10),
  'USD',
  '',
  CASE WHEN MOD(ordinal, 2) = 0 THEN CONCAT('DEMO-GEOTAB-LEDGER-', LEFT(REPLACE(vehicle_id, '-', ''), 10)) ELSE '' END,
  'Fieldline demo data only',
  CASE WHEN MOD(ordinal, 2) = 0 THEN '' ELSE 'DEMO_PENDING' END,
  'Synthetic demo payment status; no real charge was made or recorded.',
  'Fieldline Geotab-linked demo seed'
FROM fieldline_geotab_demo_assets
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
JOIN fieldline_geotab_demo_assets d ON d.violation_id = v.id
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
  'Fieldline demo data only',
  CONCAT('DEMO-GEOTAB-FLEET-PAY-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  6.50 + MOD(ordinal, 10),
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Paid' ELSE 'Pending' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN CURRENT_TIMESTAMP(3) ELSE NULL END,
  '',
  'Synthetic demo payment only; no real charge was made or recorded.'
FROM fieldline_geotab_demo_assets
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
  CONCAT('DEMO-GEOTAB-LEDGER-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  account_id,
  CURRENT_TIMESTAMP(3),
  'Toll debit',
  transaction_id,
  CONCAT('DEMO-GEOTAB-TXN-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  payment_event_id,
  CONCAT('DEMO-GEOTAB-PAYMENT-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  vehicle_id,
  '',
  -(6.50 + MOD(ordinal, 10)),
  100.00 - (6.50 + MOD(ordinal, 10)),
  'USD',
  'Synthetic demo ledger entry; not a real account debit.',
  'Fieldline Geotab-linked demo seed'
FROM fieldline_geotab_demo_assets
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
  'Demo account holder only',
  'Active',
  TIMESTAMP(CURRENT_DATE, '00:00:00'),
  100.00,
  0.00,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 6.50 + MOD(ordinal, 10) ELSE 0.00 END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 100.00 - (6.50 + MOD(ordinal, 10)) ELSE 100.00 END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 100.00 - (6.50 + MOD(ordinal, 10)) ELSE 100.00 END,
  0.00,
  'Demo sample only',
  CASE WHEN MOD(ordinal, 2) = 0 THEN 1 ELSE 0 END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN 0 ELSE 1 END,
  'USD',
  'Fieldline Geotab-linked demo seed'
FROM fieldline_geotab_demo_assets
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
  CONCAT('Demo inspection for ', vehicle_name, ' (Demo)'),
  vehicle_id,
  'Normal',
  'Demo Maintenance Queue',
  DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY),
  'Open'
FROM fieldline_geotab_demo_assets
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
  CONCAT('Demo inspection note for ', vehicle_name, ' (Demo)'),
  vehicle_id,
  'Low',
  'Synthetic demo record only; this is not an actual vehicle incident.',
  'Resolved'
FROM fieldline_geotab_demo_assets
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
  'Demo inspection',
  CURRENT_DATE,
  DATE_ADD(CURRENT_DATE, INTERVAL 7 DAY),
  NULL,
  'km',
  'Demo Service Provider',
  'Synthetic demo maintenance record; not an actual repair or inspection.',
  0.00,
  NULL,
  NULL,
  'Advisory',
  'Scheduled'
FROM fieldline_geotab_demo_assets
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
  12.5 + MOD(ordinal, 20),
  'km',
  'Demo route origin (not GPS evidence)',
  'Demo route destination (not GPS evidence)',
  ''
FROM fieldline_geotab_demo_assets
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
  'Demo Case Reviewer',
  'Review synthetic demo case only',
  DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 7 DAY),
  'No real evidence requested; sample task only.',
  'Open'
FROM fieldline_geotab_demo_assets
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
  'Demo Operations Approver',
  CASE WHEN MOD(ordinal, 2) = 0 THEN 'Approved' ELSE 'Pending' END,
  CASE WHEN MOD(ordinal, 2) = 0 THEN CURRENT_TIMESTAMP(3) ELSE NULL END,
  'Synthetic demo approval only; not an authorization or real operational decision.'
FROM fieldline_geotab_demo_assets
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
  'Demo',
  CONCAT('DEMO-GEOTAB-DOC-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  'Fieldline demo data only',
  CURRENT_DATE,
  DATE_ADD(CURRENT_DATE, INTERVAL 30 DAY),
  ''
FROM fieldline_geotab_demo_assets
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
  CONCAT('Geotab Demo Customer ', LEFT(REPLACE(vehicle_id, '-', ''), 8)),
  CONCAT('DEMO-GEOTAB-CONT-', LEFT(REPLACE(vehicle_id, '-', ''), 10)),
  'Assigned',
  CONCAT('Demo Driver ', LEFT(REPLACE(vehicle_id, '-', ''), 8)),
  'Demo Driver Pool',
  'Demo Branch',
  'Demo Yard',
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 30 DAY),
  NULL,
  'Synthetic demo assignment only; not an actual handover.'
FROM fieldline_geotab_demo_assets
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
  'demo-data',
  vehicle_id,
  'create',
  NULL,
  'Fieldline Geotab-linked demo seed',
  'backend',
  JSON_OBJECT(
    'synthetic', TRUE,
    'deviceId', device_id,
    'assetName', vehicle_name,
    'note', 'Synthetic sample data; no real operational action occurred.'
  )
FROM fieldline_geotab_demo_assets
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
FROM fieldline_geotab_demo_assets;

SELECT 'Generated demo records' AS result, 'customers' AS record_type, COUNT(*) AS record_count
FROM fleet_customers
WHERE account_number LIKE 'DEMO-GEOTAB-CUST-%'
UNION ALL SELECT 'Generated demo records', 'driver assignments', COUNT(*) FROM fleet_driver_assignments WHERE handover_notes LIKE 'Synthetic demo assignment only%'
UNION ALL SELECT 'Generated demo records', 'toll accounts', COUNT(*) FROM toll_accounts WHERE account_reference LIKE 'DEMO-GEOTAB-ACCT-%'
UNION ALL SELECT 'Generated demo records', 'toll transactions', COUNT(*) FROM toll_transactions WHERE transaction_reference LIKE 'DEMO-GEOTAB-TXN-%'
UNION ALL SELECT 'Generated demo records', 'toll notices', COUNT(*) FROM toll_violations WHERE synthetic_flag = 'DEMO ONLY' AND source_case_id LIKE 'DEMO-GEOTAB-CASE-%'
UNION ALL SELECT 'Generated demo records', 'payment history', COUNT(*) FROM toll_payment_events WHERE payment_reference LIKE 'DEMO-GEOTAB-PAYMENT-%'
UNION ALL SELECT 'Generated demo records', 'account ledger', COUNT(*) FROM toll_account_ledger WHERE ledger_reference LIKE 'DEMO-GEOTAB-LEDGER-%'
UNION ALL SELECT 'Generated demo records', 'balance snapshots', COUNT(*) FROM toll_account_balance_snapshots WHERE source_workbook = 'Fieldline Geotab-linked demo seed'
UNION ALL SELECT 'Generated demo records', 'work orders', COUNT(*) FROM work_orders WHERE title LIKE 'Demo inspection for %'
UNION ALL SELECT 'Generated demo records', 'incidents', COUNT(*) FROM incidents WHERE title LIKE 'Demo inspection note for %'
UNION ALL SELECT 'Generated demo records', 'maintenance', COUNT(*) FROM fleet_maintenance WHERE repairs LIKE 'Synthetic demo maintenance record%'
UNION ALL SELECT 'Generated demo records', 'trips', COUNT(*) FROM fleet_trips WHERE start_location = 'Demo route origin (not GPS evidence)'
UNION ALL SELECT 'Generated demo records', 'tasks', COUNT(*) FROM fleet_tasks WHERE next_action = 'Review synthetic demo case only'
UNION ALL SELECT 'Generated demo records', 'approvals', COUNT(*) FROM fleet_approvals WHERE notes LIKE 'Synthetic demo approval only%'
UNION ALL SELECT 'Generated demo records', 'vehicle documents', COUNT(*) FROM vehicle_documents WHERE reference LIKE 'DEMO-GEOTAB-DOC-%'
UNION ALL SELECT 'Generated demo records', 'vehicle assignments', COUNT(*) FROM vehicle_assignments WHERE handover_notes = 'Synthetic demo assignment only; not an actual handover.'
UNION ALL SELECT 'Generated demo records', 'activity entries', COUNT(*) FROM fleet_activity_log WHERE actor_name = 'Fieldline Geotab-linked demo seed'
ORDER BY record_type;

DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_demo_assets;
