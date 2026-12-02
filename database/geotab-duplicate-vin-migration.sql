USE fieldline;

ALTER TABLE assets
  DROP INDEX assets_vin_unique,
  ADD KEY assets_vin_idx (vin);
