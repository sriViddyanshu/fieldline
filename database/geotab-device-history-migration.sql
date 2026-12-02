USE fieldline;

ALTER TABLE geotab_telemetry
  ADD COLUMN asset_id CHAR(36) NULL AFTER device_id,
  ADD KEY geotab_telemetry_asset_time_idx (asset_id, location_at, captured_at),
  ADD CONSTRAINT geotab_telemetry_asset_fk
    FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS geotab_device_snapshots (
  id CHAR(36) PRIMARY KEY,
  sync_run_id CHAR(36) NOT NULL,
  device_id VARCHAR(128) NOT NULL,
  asset_id CHAR(36) NULL,
  device_name VARCHAR(180) NOT NULL DEFAULT '',
  serial_number VARCHAR(40) NOT NULL DEFAULT '',
  vin VARCHAR(32) NOT NULL DEFAULT '',
  vehicle_type VARCHAR(30) NOT NULL DEFAULT 'Equipment',
  manufacturer VARCHAR(120) NOT NULL DEFAULT '',
  model VARCHAR(120) NOT NULL DEFAULT '',
  year SMALLINT UNSIGNED NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  location_name VARCHAR(500) NULL,
  speed DECIMAL(12, 4) NULL,
  is_driving BOOLEAN NULL,
  location_at DATETIME(3) NULL,
  odometer DECIMAL(18, 3) NULL,
  odometer_at DATETIME(3) NULL,
  captured_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY geotab_device_snapshots_run_device_unique (sync_run_id, device_id),
  KEY geotab_device_snapshots_run_idx (sync_run_id),
  KEY geotab_device_snapshots_device_time_idx (device_id, captured_at),
  KEY geotab_device_snapshots_asset_time_idx (asset_id, captured_at),
  CONSTRAINT geotab_device_snapshots_run_fk FOREIGN KEY (sync_run_id) REFERENCES geotab_sync_runs(id) ON DELETE CASCADE,
  CONSTRAINT geotab_device_snapshots_device_fk FOREIGN KEY (device_id) REFERENCES geotab_devices(device_id) ON DELETE CASCADE,
  CONSTRAINT geotab_device_snapshots_asset_fk FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

UPDATE geotab_telemetry t
JOIN geotab_devices d ON d.device_id = t.device_id
SET t.asset_id = d.asset_id
WHERE t.asset_id IS NULL;

-- Keep the device with the newest recorded location for each asset. Other
-- devices and their history remain, but are left unassigned to prevent a
-- duplicate VIN from being attributed to the same vehicle.
CREATE TEMPORARY TABLE geotab_device_asset_resolution AS
SELECT asset_id, device_id,
       ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY latest_location_at DESC, device_id) AS device_rank
FROM (
  SELECT d.asset_id, d.device_id, MAX(t.location_at) AS latest_location_at
  FROM geotab_devices d
  LEFT JOIN geotab_telemetry t ON t.device_id = d.device_id
  WHERE d.asset_id IS NOT NULL
  GROUP BY d.asset_id, d.device_id
) ranked_devices;

UPDATE geotab_telemetry t
JOIN geotab_device_asset_resolution r ON r.device_id = t.device_id
SET t.asset_id = NULL
WHERE r.device_rank > 1 AND t.asset_id = r.asset_id;

UPDATE geotab_device_snapshots s
JOIN geotab_device_asset_resolution r ON r.device_id = s.device_id
SET s.asset_id = NULL
WHERE r.device_rank > 1 AND s.asset_id = r.asset_id;

UPDATE geotab_devices d
JOIN geotab_device_asset_resolution r ON r.device_id = d.device_id
SET d.asset_id = NULL
WHERE r.device_rank > 1 AND d.asset_id = r.asset_id;

DROP TEMPORARY TABLE geotab_device_asset_resolution;

ALTER TABLE geotab_devices
  ADD UNIQUE KEY geotab_devices_asset_unique (asset_id);
