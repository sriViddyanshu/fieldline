USE fieldline;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_violation_old_ids;
DROP TEMPORARY TABLE IF EXISTS fieldline_geotab_violation_seed;

CREATE TEMPORARY TABLE fieldline_geotab_violation_old_ids ENGINE=InnoDB AS
SELECT id
FROM toll_violations
WHERE source_case_id LIKE 'TRN-GEOTAB-CASE-%'
   OR notice_number LIKE 'TRN-NTC-2026-%'
   OR source_case_id LIKE 'TRN-CASE-26-%'
   OR source_data->>'$.source' = 'Fieldline Geotab-linked sample seed'
   OR source_data->>'$.source' = 'Fieldline toll violation refresh';

CREATE TEMPORARY TABLE fieldline_geotab_violation_seed ENGINE=InnoDB AS
SELECT source.transaction_id, source.transaction_reference, source.vehicle_id,
       source.vehicle_name, source.account_reference, source.authority, source.toll_at,
       source.transaction_amount, source.posting_status,
       source.sample_number,
       CONCAT(
         SUBSTRING(SHA2(CONCAT('fieldline-geotab-violation|', source.transaction_id), 256), 1, 8), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-geotab-violation|', source.transaction_id), 256), 9, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-geotab-violation|', source.transaction_id), 256), 13, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-geotab-violation|', source.transaction_id), 256), 17, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-geotab-violation|', source.transaction_id), 256), 21, 12)
       ) AS violation_id,
       CONCAT('TRN-CASE-26-', LPAD(source.sample_number, 4, '0')) AS source_case_id,
       CONCAT('TRN-NOTICE-26-', LPAD(source.sample_number, 4, '0')) AS notice_number,
       CONCAT('SAMPLE-GEOTAB-EVIDENCE-', LPAD(source.sample_number, 4, '0')) AS evidence_reference
FROM (
  SELECT tx.id AS transaction_id,
         tx.transaction_reference,
         tx.vehicle_id,
         vehicle.name AS vehicle_name,
         account.account_reference,
         tx.authority,
         tx.toll_at,
         tx.amount AS transaction_amount,
         tx.posting_status,
         ROW_NUMBER() OVER (ORDER BY tx.toll_at DESC, tx.transaction_reference) AS sample_number
  FROM toll_transactions tx
  JOIN assets vehicle ON vehicle.id = tx.vehicle_id
  JOIN geotab_devices device ON device.asset_id = vehicle.id
  JOIN toll_accounts account ON account.id = tx.toll_account_id
  WHERE tx.transaction_reference BETWEEN 'TRN-TX-26-050001' AND 'TRN-TX-26-050060'
) source;

SET @fieldline_geotab_violation_count = (
  SELECT COUNT(*) FROM fieldline_geotab_violation_seed
);
SET @fieldline_geotab_violation_ready = @fieldline_geotab_violation_count >= 50;

SELECT @fieldline_geotab_violation_ready AS ready_to_refresh,
       @fieldline_geotab_violation_count AS linked_transaction_scenarios,
       (SELECT COUNT(*) FROM fieldline_geotab_violation_old_ids) AS existing_sample_cases_to_replace;

DELETE FROM toll_violations
WHERE id >= '00000000-0000-0000-0000-000000000000'
  AND id IN (SELECT id FROM fieldline_geotab_violation_old_ids)
  AND @fieldline_geotab_violation_ready = 1;

INSERT INTO toll_violations (
  id, managing_fmc, authority, notice_number, vehicle_id, transaction_id, plate_shown,
  event_at, event_details, amount, deadline, verification_status, evidence_link,
  recommendation, approval_status, authority_outcome, case_status, case_owner, next_action,
  source_case_id, exception_code, case_opened_at, dispute_submitted_at, resolution_at,
  source_authority_decision, source_payment_status, payment_event_id, prior_related_case_id,
  closure_reason, evidence_reference, internal_notes, synthetic_flag, source_data
)
SELECT seed.violation_id,
       'Fieldline Fleet Services',
       seed.authority,
       seed.notice_number,
       seed.vehicle_id,
       seed.transaction_id,
       '',
       seed.toll_at,
       CONCAT(
         'Synthetic training dispute scenario linked to toll transaction ',
         seed.transaction_reference,
         ' for vehicle ',
         seed.vehicle_name,
         '. This is not a real notice or authority action.'
       ),
       ROUND(seed.transaction_amount + 12.50 + MOD(seed.sample_number * 83, 1800) / 100, 2),
       DATE_ADD(DATE(seed.toll_at), INTERVAL 30 DAY),
       CASE
         WHEN MOD(seed.sample_number, 4) = 0 THEN 'Verified'
         WHEN MOD(seed.sample_number, 4) = 1 THEN 'Needs evidence'
         WHEN MOD(seed.sample_number, 4) = 2 THEN 'Mismatch'
         ELSE 'Pending'
       END,
       '',
       CASE
         WHEN MOD(seed.sample_number, 4) = 0 THEN 'Compare the notice amount and passage details with the linked transaction before responding.'
         WHEN MOD(seed.sample_number, 4) = 1 THEN 'Request source notice and vehicle evidence before taking action.'
         WHEN MOD(seed.sample_number, 4) = 2 THEN 'Investigate the vehicle or transponder mismatch; do not assign liability until verified.'
         ELSE 'Verify the notice against the linked toll transaction and obtain supporting evidence.'
       END,
       CASE WHEN MOD(seed.sample_number, 4) = 0 THEN 'Approved' ELSE 'Pending' END,
       '',
       CASE
         WHEN MOD(seed.sample_number, 4) = 2 THEN 'Disputed'
         WHEN MOD(seed.sample_number, 4) = 0 THEN 'In review'
         ELSE 'Open'
       END,
       'Morgan Ellis',
       CASE
         WHEN MOD(seed.sample_number, 4) = 2 THEN 'Prepare a sample dispute packet and verify the source notice.'
         WHEN MOD(seed.sample_number, 4) = 0 THEN 'Complete review against the linked toll transaction.'
         WHEN MOD(seed.sample_number, 4) = 1 THEN 'Request source notice and vehicle evidence.'
         ELSE 'Verify notice and confirm vehicle identity.'
       END,
       seed.source_case_id,
       CASE
         WHEN MOD(seed.sample_number, 4) = 2 THEN 'SAMPLE_TRANSPONDER_REVIEW'
         WHEN seed.posting_status IN ('Pending', 'Rejected') THEN 'SAMPLE_POSTING_REVIEW'
         ELSE 'SAMPLE_NOTICE_REVIEW'
       END,
       DATE_ADD(seed.toll_at, INTERVAL 1 HOUR),
       CASE WHEN MOD(seed.sample_number, 4) = 2 THEN DATE_ADD(seed.toll_at, INTERVAL 2 HOUR) ELSE NULL END,
       NULL,
       '',
       seed.posting_status,
       NULL,
       '',
       '',
       seed.evidence_reference,
       'Synthetic training fixture only. No real toll notice, violation, payment, plate, or authority decision is asserted.',
       'SAMPLE ONLY',
       JSON_OBJECT(
         'synthetic', TRUE,
         'source', 'Fieldline toll violation refresh',
         'transactionReference', seed.transaction_reference,
         'accountReference', seed.account_reference,
         'vehicleName', seed.vehicle_name,
         'trainingOnly', TRUE
       )
FROM fieldline_geotab_violation_seed seed
WHERE @fieldline_geotab_violation_ready = 1
ON DUPLICATE KEY UPDATE
  managing_fmc = VALUES(managing_fmc),
  authority = VALUES(authority),
  notice_number = VALUES(notice_number),
  vehicle_id = VALUES(vehicle_id),
  transaction_id = VALUES(transaction_id),
  event_at = VALUES(event_at),
  event_details = VALUES(event_details),
  amount = VALUES(amount),
  deadline = VALUES(deadline),
  verification_status = VALUES(verification_status),
  recommendation = VALUES(recommendation),
  approval_status = VALUES(approval_status),
  case_status = VALUES(case_status),
  case_owner = VALUES(case_owner),
  next_action = VALUES(next_action),
  source_case_id = VALUES(source_case_id),
  exception_code = VALUES(exception_code),
  case_opened_at = VALUES(case_opened_at),
  dispute_submitted_at = VALUES(dispute_submitted_at),
  source_payment_status = VALUES(source_payment_status),
  evidence_reference = VALUES(evidence_reference),
  internal_notes = VALUES(internal_notes),
  synthetic_flag = VALUES(synthetic_flag),
  source_data = VALUES(source_data),
  updated_at = CURRENT_TIMESTAMP(3);

SELECT violation.source_case_id, violation.notice_number, violation.authority,
       vehicle.name AS vehicle, tx.transaction_reference,
       account.account_reference, violation.amount, violation.verification_status,
       violation.case_status, violation.synthetic_flag
FROM toll_violations violation
JOIN fieldline_geotab_violation_seed seed ON seed.violation_id = violation.id
JOIN assets vehicle ON vehicle.id = violation.vehicle_id
JOIN toll_transactions tx ON tx.id = violation.transaction_id
JOIN toll_accounts account ON account.id = tx.toll_account_id
WHERE @fieldline_geotab_violation_ready = 1
ORDER BY violation.source_case_id;

COMMIT;

DROP TEMPORARY TABLE fieldline_geotab_violation_seed;
DROP TEMPORARY TABLE fieldline_geotab_violation_old_ids;
