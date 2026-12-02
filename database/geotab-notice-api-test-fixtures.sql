USE fieldline;

-- Synthetic API test cases tied to six already-linked Geotab demo assets.
-- Run only against a test database after the vehicle/fleet/Geotab migrations.
-- This does not create/change assets, devices, telemetry, assignments, or VINs.
-- It adds API-TEST registrations (except the already-registered Unit 004),
-- notices, one payment, two lifecycle events, and one duplicate-candidate case.
-- Re-running refreshes rows with these fixed API-TEST IDs.
START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_notice_api_tests;
CREATE TEMPORARY TABLE fieldline_geotab_notice_api_tests (
  scenario VARCHAR(24) PRIMARY KEY,
  device_id VARCHAR(128) NOT NULL,
  plate_number VARCHAR(40) NOT NULL,
  registration_id CHAR(36) NULL,
  notice_number VARCHAR(180) NOT NULL,
  notice_id CHAR(36) NOT NULL,
  event_at DATETIME(3) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_id CHAR(36) NULL,
  lifecycle_event_id CHAR(36) NULL,
  lifecycle_event_type VARCHAR(40) NULL
) ENGINE=InnoDB;

INSERT INTO fieldline_geotab_notice_api_tests VALUES
  ('PAYABLE', 'b3', 'TST9042', NULL, 'API-TEST-PAYABLE-1004', 'b2000000-0000-4000-8000-000000000001', '2026-11-27 08:34:28.206', 32.85, NULL, NULL, NULL),
  ('PAID', 'b8', 'API-TEST-1008', 'b2100000-0000-4000-8000-000000000002', 'API-TEST-PAID-1008', 'b2000000-0000-4000-8000-000000000002', '2026-11-27 11:35:45.641', 28.40, 'b3000000-0000-4000-8000-000000000002', NULL, NULL),
  ('SOLD', 'bB', 'API-TEST-1012', 'b2100000-0000-4000-8000-000000000003', 'API-TEST-SOLD-1012', 'b2000000-0000-4000-8000-000000000003', '2026-11-27 10:55:24.842', 19.75, NULL, 'b4000000-0000-4000-8000-000000000003', 'Sold'),
  ('STOLEN', 'b12', 'API-TEST-1016', 'b2100000-0000-4000-8000-000000000004', 'API-TEST-STOLEN-1016', 'b2000000-0000-4000-8000-000000000004', '2026-11-27 11:33:36.882', 41.20, NULL, 'b4000000-0000-4000-8000-000000000004', 'Stolen'),
  ('DUPLICATE', 'b17', 'API-TEST-1022', 'b2100000-0000-4000-8000-000000000005', 'API-TEST-DUPLICATE-1022', 'b2000000-0000-4000-8000-000000000005', '2026-11-27 11:48:18.613', 36.60, NULL, NULL, NULL),
  ('UNASSOCIATED', 'b1E', 'API-TEST-NO-ASSET', NULL, 'API-TEST-NO-ASSET-1029', 'b2000000-0000-4000-8000-000000000006', '2026-11-27 08:56:15.171', 24.00, NULL, NULL, NULL);

INSERT INTO vehicle_registrations (
  id, asset_id, plate_number, issuing_state, plate_type, registration_expiration, effective_start
)
SELECT f.registration_id, d.asset_id, f.plate_number, 'API Test', 'Synthetic test',
       '2027-12-31', '2026-01-01'
FROM fieldline_geotab_notice_api_tests f
JOIN geotab_devices d ON d.device_id = f.device_id AND d.asset_id IS NOT NULL
WHERE f.registration_id IS NOT NULL
ON DUPLICATE KEY UPDATE
  asset_id = VALUES(asset_id), plate_number = VALUES(plate_number),
  issuing_state = VALUES(issuing_state), plate_type = VALUES(plate_type),
  registration_expiration = VALUES(registration_expiration),
  effective_start = VALUES(effective_start), effective_end = NULL;

INSERT INTO toll_violations (
  id, managing_fmc, authority, notice_number, vehicle_id, plate_shown,
  event_at, event_details, amount, verification_status, recommendation,
  authority_outcome, case_status, case_owner, next_action
)
SELECT f.notice_id, 'Fieldline API Test Fixtures', 'Synthetic Test Authority',
       f.notice_number, d.asset_id, f.plate_number, f.event_at,
       CONCAT('Synthetic API test case: ', f.scenario,
         '. This is not an actual toll authority notice or debt.'),
       f.amount, 'Verified', 'Synthetic API fixture only; never submit or pay.',
       '', 'Open', 'API Test Fixture', 'Test API scenario only'
FROM fieldline_geotab_notice_api_tests f
JOIN geotab_devices d ON d.device_id = f.device_id AND d.asset_id IS NOT NULL
WHERE f.scenario <> 'UNASSOCIATED'
ON DUPLICATE KEY UPDATE
  managing_fmc = VALUES(managing_fmc), authority = VALUES(authority),
  notice_number = VALUES(notice_number), vehicle_id = VALUES(vehicle_id),
  plate_shown = VALUES(plate_shown), event_at = VALUES(event_at),
  event_details = VALUES(event_details), amount = VALUES(amount),
  verification_status = VALUES(verification_status), recommendation = VALUES(recommendation),
  authority_outcome = VALUES(authority_outcome), case_status = VALUES(case_status),
  case_owner = VALUES(case_owner), next_action = VALUES(next_action);

INSERT INTO toll_violations (
  id, managing_fmc, authority, notice_number, vehicle_id, plate_shown,
  event_at, event_details, amount, verification_status, recommendation,
  authority_outcome, case_status, case_owner, next_action
)
SELECT 'b2010000-0000-4000-8000-000000000005',
       'Fieldline API Test Fixtures', 'Synthetic Test Authority',
       'API-TEST-DUPLICATE-BASE-1022', d.asset_id, f.plate_number, f.event_at,
       'Synthetic prior notice used only to test duplicate detection; not a real debt.',
       f.amount, 'Verified', 'Synthetic API fixture only; never submit or pay.',
       '', 'Open', 'API Test Fixture', 'Test duplicate detection only'
FROM fieldline_geotab_notice_api_tests f
JOIN geotab_devices d ON d.device_id = f.device_id AND d.asset_id IS NOT NULL
WHERE f.scenario = 'DUPLICATE'
ON DUPLICATE KEY UPDATE
  managing_fmc = VALUES(managing_fmc), authority = VALUES(authority),
  notice_number = VALUES(notice_number), vehicle_id = VALUES(vehicle_id),
  plate_shown = VALUES(plate_shown), event_at = VALUES(event_at),
  event_details = VALUES(event_details), amount = VALUES(amount),
  verification_status = VALUES(verification_status), recommendation = VALUES(recommendation),
  authority_outcome = VALUES(authority_outcome), case_status = VALUES(case_status),
  case_owner = VALUES(case_owner), next_action = VALUES(next_action);

INSERT INTO fleet_payments (
  id, violation_id, vehicle_id, payment_type, paid_party, payment_reference,
  amount, status, paid_at, reconciliation_notes
)
SELECT f.payment_id, f.notice_id, d.asset_id, 'Authority payment',
       'Synthetic API Test Fixture', CONCAT('API-TEST-PAYMENT-', f.scenario),
       f.amount, 'Paid', '2026-11-27 12:00:00.000',
       'Synthetic API test payment only; no real charge was made.'
FROM fieldline_geotab_notice_api_tests f
JOIN geotab_devices d ON d.device_id = f.device_id AND d.asset_id IS NOT NULL
WHERE f.payment_id IS NOT NULL
ON DUPLICATE KEY UPDATE
  violation_id = VALUES(violation_id), vehicle_id = VALUES(vehicle_id),
  payment_type = VALUES(payment_type), paid_party = VALUES(paid_party),
  payment_reference = VALUES(payment_reference), amount = VALUES(amount),
  status = VALUES(status), paid_at = VALUES(paid_at),
  reconciliation_notes = VALUES(reconciliation_notes);

INSERT INTO vehicle_events (
  id, asset_id, event_type, effective_at, reason, report_reference
)
SELECT f.lifecycle_event_id, d.asset_id, f.lifecycle_event_type,
       CASE f.scenario
         WHEN 'SOLD' THEN '2026-11-26 12:00:00.000'
         ELSE '2026-11-27 11:00:00.000'
       END,
       CONCAT('Synthetic API test lifecycle scenario: ', f.scenario,
         '. Not an actual vehicle lifecycle event.'),
       CONCAT('API-TEST-LIFECYCLE-', f.scenario)
FROM fieldline_geotab_notice_api_tests f
JOIN geotab_devices d ON d.device_id = f.device_id AND d.asset_id IS NOT NULL
WHERE f.lifecycle_event_id IS NOT NULL
ON DUPLICATE KEY UPDATE
  asset_id = VALUES(asset_id), event_type = VALUES(event_type),
  effective_at = VALUES(effective_at), reason = VALUES(reason),
  report_reference = VALUES(report_reference);

COMMIT;

SELECT f.scenario, a.name AS geotabAsset, d.device_name AS geotabDevice,
       d.vin, f.plate_number, f.notice_number, f.event_at, f.amount,
       f.lifecycle_event_type, f.payment_id IS NOT NULL AS hasTestPayment,
       f.registration_id IS NOT NULL AS addsSyntheticRegistration,
       f.scenario = 'UNASSOCIATED' AS plateIntentionallyUnregistered
FROM fieldline_geotab_notice_api_tests f
JOIN geotab_devices d ON d.device_id = f.device_id AND d.asset_id IS NOT NULL
JOIN assets a ON a.id = d.asset_id
ORDER BY FIELD(f.scenario, 'PAYABLE', 'PAID', 'SOLD', 'STOLEN', 'DUPLICATE', 'UNASSOCIATED');

DROP TEMPORARY TABLE fieldline_geotab_notice_api_tests;
