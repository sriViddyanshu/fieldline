USE fieldline;

-- Remove only records created by the Fieldline demo and sample seed scripts.
-- Preserve Geotab devices, telemetry, sync history, and any asset linked to a Geotab device.
-- Some narrowly scoped demo markers are not indexed; temporarily disable this session's safe-update guard.
SET @fieldline_previous_sql_safe_updates = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_cleanup_work_orders;
CREATE TEMPORARY TABLE fieldline_geotab_cleanup_work_orders ENGINE=InnoDB
SELECT DISTINCT CONCAT(
  SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', a.id), 256), 1, 8), '-',
  SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', a.id), 256), 9, 4), '-',
  SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', a.id), 256), 13, 4), '-',
  SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', a.id), 256), 17, 4), '-',
  SUBSTRING(SHA2(CONCAT('fieldline-geotab-sample|work-order|', a.id), 256), 21, 12)
) AS id
FROM assets a
JOIN geotab_devices d ON d.asset_id = a.id
WHERE a.vehicle_type IN ('Truck', 'Car', 'Trailer', 'Equipment') OR a.category = 'Vehicle';

START TRANSACTION;

DELETE FROM fleet_activity_log
WHERE id LIKE '63200000-0000-4000-8000-%'
   OR actor_name IN ('Fieldline Geotab-linked demo seed', 'Fieldline Geotab-linked sample seed', 'Fieldline Geotab-linked training seed');

DELETE FROM fleet_approvals
WHERE id LIKE '62500000-0000-4000-8000-%'
   OR notes LIKE 'Synthetic demo approval only%'
   OR notes LIKE 'Synthetic sample approval only%'
   OR notes LIKE 'Training fixture only; not an authorization or operational decision.';

DELETE FROM fleet_tasks
WHERE id LIKE '62400000-0000-4000-8000-%'
   OR next_action IN ('Review synthetic demo case only', 'Review synthetic sample case only')
   OR evidence_request LIKE 'Training fixture only;%';

DELETE FROM fleet_payments
WHERE id LIKE '61900000-0000-4000-8000-%'
   OR payment_reference LIKE 'DEMO-AUTH-PAY-%'
   OR payment_reference LIKE 'DEMO-CUST-CHARGEBACK-%'
   OR payment_reference LIKE 'DEMO-GEOTAB-FLEET-PAY-%'
   OR payment_reference LIKE 'SAMPLE-GEOTAB-FLEET-PAY-%'
   OR payment_reference LIKE 'TRN-PAY-2026-%';

DELETE FROM fleet_maintenance
WHERE id LIKE '62200000-0000-4000-8000-%'
   OR repairs LIKE 'Synthetic demo maintenance record%'
   OR repairs LIKE 'Synthetic sample maintenance record%'
   OR repairs = 'Training fixture only; no actual service was performed.';

DELETE FROM fleet_trips
WHERE id LIKE '62300000-0000-4000-8000-%'
   OR start_location IN ('Demo route origin (not GPS evidence)', 'Sample route origin (not GPS evidence)')
   OR evidence_link = 'https://example.test/fixture/geotab-trip';

DELETE FROM fleet_driver_assignments
WHERE id LIKE '61400000-0000-4000-8000-%'
   OR handover_notes LIKE 'Synthetic demo assignment only%'
   OR handover_notes LIKE 'Synthetic sample assignment only%'
   OR handover_notes LIKE 'Training record; verify current driver authorization%';

DELETE FROM toll_account_ledger
WHERE ledger_reference LIKE 'DEMO-GEOTAB-LEDGER-%'
   OR ledger_reference LIKE 'SAMPLE-GEOTAB-LEDGER-%'
   OR ledger_reference LIKE 'TRN-LED-26-%';

DELETE FROM toll_account_balance_snapshots
WHERE source_workbook IN ('Fieldline Geotab-linked demo seed', 'Fieldline Geotab-linked sample seed', 'Fieldline training fixture');

DELETE FROM toll_violations
WHERE id LIKE '61800000-0000-4000-8000-%'
   OR source_case_id LIKE 'DEMO-GEOTAB-CASE-%'
   OR notice_number LIKE 'DEMO-GEOTAB-NOTICE-%'
   OR source_case_id LIKE 'SAMPLE-GEOTAB-CASE-%'
   OR notice_number LIKE 'SAMPLE-GEOTAB-NOTICE-%'
   OR source_case_id LIKE 'TRN-GEOTAB-CASE-%'
   OR notice_number LIKE 'TRN-NTC-2026-%';

DELETE FROM toll_payment_events
WHERE payment_reference LIKE 'DEMO-GEOTAB-PAYMENT-%'
   OR source_workbook IN ('Fieldline Geotab-linked demo seed', 'Fieldline Geotab-linked sample seed')
   OR payment_reference LIKE 'SAMPLE-GEOTAB-PAYMENT-%'
   OR payment_reference LIKE 'TRN-PMT-26-%';

DELETE FROM toll_transactions
WHERE id LIKE '61700000-0000-4000-8000-%'
   OR transaction_reference LIKE 'DEMO-GEOTAB-TXN-%'
   OR transaction_reference LIKE 'SAMPLE-GEOTAB-TXN-%'
   OR transaction_reference LIKE 'TRN-TX-26-%';

DELETE FROM toll_transponders
WHERE id LIKE '61600000-0000-4000-8000-%'
   OR transponder_id LIKE 'DEMO-GEOTAB-TRANSPONDER-%'
   OR transponder_id LIKE 'SAMPLE-GEOTAB-TRANSPONDER-%'
   OR transponder_id LIKE 'TRN-T-%';

DELETE FROM toll_accounts
WHERE id LIKE '61500000-0000-4000-8000-%'
   OR account_reference LIKE 'DEMO-GEOTAB-ACCT-%'
   OR account_reference LIKE 'SAMPLE-GEOTAB-ACCT-%'
   OR account_reference LIKE 'TRN-AC-2026-%';

DELETE FROM fleet_contracts
WHERE id LIKE '61200000-0000-4000-8000-%'
   OR contract_number LIKE 'DEMO-GEOTAB-CONT-%'
   OR contract_number LIKE 'SAMPLE-GEOTAB-CONT-%'
   OR contract_number LIKE 'TRN-CTR-2026-%';

DELETE FROM fleet_drivers
WHERE id LIKE '61300000-0000-4000-8000-%'
   OR driver_id LIKE 'DEMO-GEOTAB-DRV-%'
   OR driver_id LIKE 'SAMPLE-GEOTAB-DRV-%'
   OR driver_id LIKE 'TRN-DRV-%';

DELETE FROM fleet_customers
WHERE id LIKE '61100000-0000-4000-8000-%'
   OR account_number LIKE 'DEMO-GEOTAB-CUST-%'
   OR account_number LIKE 'SAMPLE-GEOTAB-CUST-%'
   OR account_number LIKE 'TRN-C-2026-%';

DELETE FROM work_orders
WHERE id LIKE '30000000-0000-4000-8000-%'
   OR id LIKE '62010000-0000-4000-8000-%'
   OR title LIKE 'Demo inspection for %'
   OR title LIKE 'Sample inspection for %'
   OR id IN (SELECT id FROM fieldline_geotab_cleanup_work_orders);

DELETE FROM incidents
WHERE id LIKE '40000000-0000-4000-8000-%'
   OR id LIKE '62100000-0000-4000-8000-%'
   OR title LIKE 'Demo inspection note for %'
   OR title LIKE 'Sample inspection note for %'
   OR description LIKE 'Training scenario only; no real incident or vehicle fault is asserted.%';

DELETE FROM vehicle_assignments
WHERE id LIKE '53000000-0000-4000-8000-%'
   OR id LIKE '62900000-0000-4000-8000-%'
   OR handover_notes IN (
     'Synthetic demo assignment only; not an actual handover.',
     'Synthetic sample assignment only; not an actual handover.',
     'Training record; verify current authorization and handover documents before dispatch.'
   );

DELETE FROM vehicle_events
WHERE id LIKE '54000000-0000-4000-8000-%'
   OR id LIKE '63000000-0000-4000-8000-%';

DELETE FROM vehicle_mileage
WHERE id LIKE '55000000-0000-4000-8000-%'
   OR id LIKE '63100000-0000-4000-8000-%';

DELETE FROM vehicle_ownership
WHERE id LIKE '51000000-0000-4000-8000-%'
   OR id LIKE '62700000-0000-4000-8000-%';

DELETE FROM vehicle_registrations
WHERE id LIKE '52000000-0000-4000-8000-%'
   OR id LIKE '62800000-0000-4000-8000-%';

DELETE FROM vehicle_documents
WHERE id LIKE '50000000-0000-4000-8000-%'
   OR id LIKE '62600000-0000-4000-8000-%'
   OR reference LIKE 'DEMO-GEOTAB-DOC-%'
   OR reference LIKE 'SAMPLE-GEOTAB-DOC-%'
   OR reference LIKE 'TRN-DOC-%';

DELETE FROM assets
WHERE (
    id LIKE '20000000-0000-4000-8000-%'
    OR id LIKE '62000000-0000-4000-8000-%'
    OR external_ref LIKE 'DEMO-%'
    OR internal_asset_id LIKE 'FLEET-DEMO-ASSET-%'
  )
  AND NOT EXISTS (
    SELECT 1 FROM geotab_devices d WHERE d.asset_id = assets.id
  );

DELETE FROM sites
WHERE id IN (
  '10000000-0000-4000-8000-000000000001',
  '61000000-0000-4000-8000-000000000001'
)
AND NOT EXISTS (
  SELECT 1 FROM assets a WHERE a.site_id = sites.id
);

DELETE FROM sites
  WHERE name IN (
    'Harborstone Logistics - Columbus Depot',
    'Northstar Equipment - Indianapolis Depot',
    'Pinecrest Distribution - Cincinnati Depot',
    'Blue Ridge Freight - Louisville Depot',
    'Summit Industrial Transport - Pittsburgh Depot',
    'Cedar Valley Supply - Nashville Depot',
    'Riverbend Fleet Services - Cleveland Depot',
    'Westgate Commercial Logistics - St. Louis Depot',
    'Ironwood Transport Group - Dayton Depot',
    'Lakeshore Operations - Lexington Depot'
  )
  AND NOT EXISTS (
    SELECT 1 FROM assets a WHERE a.site_id = sites.id
  );

COMMIT;

SET SQL_SAFE_UPDATES = @fieldline_previous_sql_safe_updates;
DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_cleanup_work_orders;

SELECT 'Geotab devices preserved' AS check_name, COUNT(*) AS remaining_rows
FROM geotab_devices
UNION ALL
SELECT 'Geotab telemetry preserved', COUNT(*) FROM geotab_telemetry
UNION ALL
SELECT 'Geotab sync history preserved', COUNT(*) FROM geotab_sync_runs
UNION ALL
SELECT 'Geotab-linked assets preserved', COUNT(*)
FROM assets a
WHERE EXISTS (SELECT 1 FROM geotab_devices d WHERE d.asset_id = a.id)
UNION ALL
SELECT 'Known demo assets remaining', COUNT(*)
FROM assets
WHERE (
    id LIKE '20000000-0000-4000-8000-%'
    OR id LIKE '62000000-0000-4000-8000-%'
    OR external_ref LIKE 'DEMO-%'
    OR internal_asset_id LIKE 'FLEET-DEMO-ASSET-%'
  )
  AND NOT EXISTS (
    SELECT 1 FROM geotab_devices d WHERE d.asset_id = assets.id
  );
