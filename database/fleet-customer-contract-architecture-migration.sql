USE fieldline;

ALTER TABLE fleet_customers
  ADD COLUMN operating_site_id CHAR(36) NULL AFTER name,
  ADD KEY fleet_customers_operating_site_idx (operating_site_id),
  ADD CONSTRAINT fleet_customers_operating_site_fk
    FOREIGN KEY (operating_site_id) REFERENCES sites(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS fleet_contract_vehicles (
  contract_id CHAR(36) NOT NULL,
  vehicle_id CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (contract_id, vehicle_id),
  KEY fleet_contract_vehicles_vehicle_idx (vehicle_id, contract_id),
  CONSTRAINT fleet_contract_vehicles_contract_fk
    FOREIGN KEY (contract_id) REFERENCES fleet_contracts(id) ON DELETE CASCADE,
  CONSTRAINT fleet_contract_vehicles_vehicle_fk
    FOREIGN KEY (vehicle_id) REFERENCES assets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
