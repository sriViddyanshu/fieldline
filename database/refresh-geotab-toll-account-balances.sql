USE fieldline;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fieldline_balance_account_vehicles;
DROP TEMPORARY TABLE IF EXISTS fieldline_balance_vehicle_totals;
DROP TEMPORARY TABLE IF EXISTS fieldline_balance_transaction_totals;
DROP TEMPORARY TABLE IF EXISTS fieldline_balance_payment_totals;
DROP TEMPORARY TABLE IF EXISTS fieldline_balance_ledger_totals;
DROP TEMPORARY TABLE IF EXISTS fieldline_balance_refresh;

CREATE TEMPORARY TABLE fieldline_balance_account_vehicles ENGINE=InnoDB AS
SELECT DISTINCT ta.id AS toll_account_id, ta.account_holder_legal_name AS account_holder,
       ta.status AS account_status, ta.last_known_balance AS source_balance,
       ta.balance_as_of, vehicle.id AS vehicle_id, vehicle.name AS vehicle_name
FROM toll_accounts ta
JOIN toll_transponders transponder
  ON transponder.toll_account_id = ta.id
 AND transponder.transponder_id LIKE 'TRN-T-%'
 AND transponder.status = 'Active'
 AND transponder.effective_end IS NULL
 AND transponder.vehicle_id IS NOT NULL
JOIN assets vehicle ON vehicle.id = transponder.vehicle_id
JOIN geotab_devices device ON device.asset_id = vehicle.id
WHERE ta.account_reference LIKE 'TRN-AC-2026-%'
   OR ta.account_reference LIKE 'CUST-GTB-%-TOLL-%'
   OR ta.notes LIKE 'Training sample aligned to the active customer and contract records.%';

CREATE TEMPORARY TABLE fieldline_balance_vehicle_totals ENGINE=InnoDB AS
SELECT toll_account_id, COUNT(DISTINCT vehicle_id) AS vehicle_count,
       GROUP_CONCAT(DISTINCT vehicle_name ORDER BY vehicle_name SEPARATOR ', ') AS vehicle_names
FROM fieldline_balance_account_vehicles
GROUP BY toll_account_id;

CREATE TEMPORARY TABLE fieldline_balance_transaction_totals ENGINE=InnoDB AS
SELECT acct.toll_account_id,
       COALESCE(SUM(CASE WHEN txn.posting_status = 'Posted' THEN txn.amount ELSE 0 END), 0) AS settled_toll_debits,
       COALESCE(SUM(CASE WHEN txn.posting_status = 'Posted' THEN 1 ELSE 0 END), 0) AS successful_toll_charges
FROM (SELECT DISTINCT toll_account_id FROM fieldline_balance_account_vehicles) acct
LEFT JOIN toll_transactions txn
  ON txn.toll_account_id = acct.toll_account_id
 AND txn.transaction_reference LIKE 'TRN-TX-26-%'
GROUP BY acct.toll_account_id;

CREATE TEMPORARY TABLE fieldline_balance_payment_totals ENGINE=InnoDB AS
SELECT acct.toll_account_id,
       COALESCE(SUM(CASE WHEN LOWER(payment.payment_status) IN ('failed', 'declined', 'rejected') THEN 1 ELSE 0 END), 0) AS failed_attempts
FROM (SELECT DISTINCT toll_account_id FROM fieldline_balance_account_vehicles) acct
LEFT JOIN toll_payment_events payment
  ON payment.toll_account_id = acct.toll_account_id
 AND payment.payment_reference LIKE 'TRN-PMT-26-%'
GROUP BY acct.toll_account_id;

CREATE TEMPORARY TABLE fieldline_balance_ledger_totals ENGINE=InnoDB AS
SELECT acct.toll_account_id,
       COALESCE(SUM(CASE
         WHEN ledger.signed_amount > 0
          AND ledger.ledger_reference LIKE 'TRN-LED-26-%'
         THEN ledger.signed_amount ELSE 0
       END), 0) AS replenishment_credits
FROM (SELECT DISTINCT toll_account_id FROM fieldline_balance_account_vehicles) acct
LEFT JOIN toll_account_ledger ledger ON ledger.toll_account_id = acct.toll_account_id
GROUP BY acct.toll_account_id;

CREATE TEMPORARY TABLE fieldline_balance_refresh ENGINE=InnoDB AS
SELECT acct.toll_account_id,
       MAX(acct.account_holder) AS account_holder,
       MAX(acct.account_status) AS account_status,
       MAX(COALESCE(acct.balance_as_of, CURRENT_TIMESTAMP(3))) AS snapshot_at,
       MAX(COALESCE(acct.source_balance, 0)) AS source_ending_balance,
       vehicle_totals.vehicle_count,
       vehicle_totals.vehicle_names,
       transaction_totals.settled_toll_debits,
       ledger_totals.replenishment_credits,
       transaction_totals.successful_toll_charges,
       payment_totals.failed_attempts
FROM fieldline_balance_account_vehicles acct
JOIN fieldline_balance_vehicle_totals vehicle_totals
  ON vehicle_totals.toll_account_id = acct.toll_account_id
JOIN fieldline_balance_transaction_totals transaction_totals
  ON transaction_totals.toll_account_id = acct.toll_account_id
JOIN fieldline_balance_payment_totals payment_totals
  ON payment_totals.toll_account_id = acct.toll_account_id
JOIN fieldline_balance_ledger_totals ledger_totals
  ON ledger_totals.toll_account_id = acct.toll_account_id
GROUP BY acct.toll_account_id, vehicle_totals.vehicle_count,
         vehicle_totals.vehicle_names, transaction_totals.settled_toll_debits,
         ledger_totals.replenishment_credits, transaction_totals.successful_toll_charges,
         payment_totals.failed_attempts;

SET @fieldline_balance_account_count = (SELECT COUNT(*) FROM fieldline_balance_refresh);
SET @fieldline_balance_ready = @fieldline_balance_account_count > 0;

SELECT @fieldline_balance_ready AS ready_to_refresh,
       @fieldline_balance_account_count AS accounts_with_geotab_vehicles,
       (SELECT COUNT(DISTINCT vehicle_id) FROM fieldline_balance_account_vehicles) AS associated_geotab_vehicles,
       (SELECT COUNT(*) FROM toll_account_balance_snapshots snapshot
        WHERE snapshot.toll_account_id IN (SELECT toll_account_id FROM fieldline_balance_refresh)
          AND snapshot.source_workbook IN (
            'Fieldline training fixture',
            'Fieldline Geotab-linked sample seed',
            'Fieldline Geotab-linked demo seed',
            'Fieldline toll balance refresh'
          )) AS old_sample_snapshots_to_replace;

DELETE FROM toll_account_balance_snapshots
WHERE id >= '00000000-0000-0000-0000-000000000000'
  AND toll_account_id IN (SELECT toll_account_id FROM fieldline_balance_refresh)
  AND source_workbook IN (
    'Fieldline training fixture',
    'Fieldline Geotab-linked sample seed',
    'Fieldline Geotab-linked demo seed',
    'Fieldline toll balance refresh'
  )
  AND @fieldline_balance_ready = 1;

INSERT INTO toll_account_balance_snapshots (
  id, toll_account_id, account_holder, account_status, snapshot_at, opening_balance,
  replenishment_credits, settled_toll_debits, calculated_ending_balance,
  source_ending_balance, balance_difference, reconciliation_result,
  successful_toll_charges, failed_attempts, currency, source_workbook
)
SELECT CONCAT(
         SUBSTRING(SHA2(CONCAT('fieldline-toll-balance|', refresh.toll_account_id), 256), 1, 8), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-balance|', refresh.toll_account_id), 256), 9, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-balance|', refresh.toll_account_id), 256), 13, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-balance|', refresh.toll_account_id), 256), 17, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-balance|', refresh.toll_account_id), 256), 21, 12)
       ),
       refresh.toll_account_id, refresh.account_holder, refresh.account_status, refresh.snapshot_at,
       ROUND(refresh.source_ending_balance + refresh.settled_toll_debits - refresh.replenishment_credits, 2),
       ROUND(refresh.replenishment_credits, 2),
       ROUND(refresh.settled_toll_debits, 2),
       ROUND(refresh.source_ending_balance, 2),
       ROUND(refresh.source_ending_balance, 2),
       0.00,
       'Reconciled',
       refresh.successful_toll_charges, refresh.failed_attempts, 'USD',
       'Fieldline toll balance refresh'
FROM fieldline_balance_refresh refresh
WHERE @fieldline_balance_ready = 1;

SELECT ta.account_reference, ta.account_holder_legal_name AS account_holder,
       refresh.vehicle_count, refresh.vehicle_names,
       ROUND(refresh.source_ending_balance + refresh.settled_toll_debits - refresh.replenishment_credits, 2) AS opening_balance,
       refresh.replenishment_credits, refresh.settled_toll_debits,
       refresh.source_ending_balance AS ending_balance, refresh.successful_toll_charges,
       refresh.failed_attempts
FROM fieldline_balance_refresh refresh
JOIN toll_accounts ta ON ta.id = refresh.toll_account_id
ORDER BY ta.account_reference;

COMMIT;

DROP TEMPORARY TABLE fieldline_balance_refresh;
DROP TEMPORARY TABLE fieldline_balance_ledger_totals;
DROP TEMPORARY TABLE fieldline_balance_payment_totals;
DROP TEMPORARY TABLE fieldline_balance_transaction_totals;
DROP TEMPORARY TABLE fieldline_balance_vehicle_totals;
DROP TEMPORARY TABLE fieldline_balance_account_vehicles;
