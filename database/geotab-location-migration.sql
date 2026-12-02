USE fieldline;

ALTER TABLE geotab_telemetry
  ADD COLUMN location_name VARCHAR(500) NULL AFTER longitude;
