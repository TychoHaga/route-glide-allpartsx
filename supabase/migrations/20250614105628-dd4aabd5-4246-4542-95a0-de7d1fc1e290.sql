
-- Demo bedrijf aanmaken (als het nog niet bestaat)
INSERT INTO companies (
  id,
  name,
  address,
  contact_email,
  contact_phone,
  phone_number,
  is_active
) VALUES (
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'AllParts Haga Demo',
  'Demostraat 123, 1234 AB Amsterdam',
  'info@allpartshaga.nl',
  '+31 20 123 4567',
  '+31 20 123 4567',
  true
)
ON CONFLICT (id) DO NOTHING;

-- Demo klanten aanmaken
INSERT INTO customers (
  id,
  company_id,
  name,
  address,
  customer_number,
  barcode,
  importance_score,
  is_active
) VALUES 
(
  'd0000000-0000-0000-0000-000000000001'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'Demo Klant 1',
  'Klantstraat 1, 1111 AA Amsterdam',
  'KLANT001',
  '1234567890123',
  75,
  true
),
(
  'd0000000-0000-0000-0000-000000000002'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'Demo Klant 2',
  'Klantlaan 25, 2222 BB Rotterdam',
  'KLANT002',
  '2345678901234',
  50,
  true
),
(
  'd0000000-0000-0000-0000-000000000003'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'Demo Klant 3',
  'Demoplein 8, 3333 CC Utrecht',
  'KLANT003',
  '3456789012345',
  90,
  true
),
(
  'd0000000-0000-0000-0000-000000000004'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'Bakkerij de Hoek',
  'Hoekstraat 15, 4444 DD Den Haag',
  'KLANT004',
  '4567890123456',
  85,
  true
),
(
  'd0000000-0000-0000-0000-000000000005'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'Supermarkt Centrum',
  'Centrumplein 2, 5555 EE Eindhoven',
  'KLANT005',
  '5678901234567',
  95,
  true
)
ON CONFLICT (id) DO NOTHING;

-- Demo routes aanmaken
INSERT INTO routes (
  id,
  company_id,
  name,
  description,
  is_active
) VALUES (
  '10000000-0000-0000-0000-000000000001'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'Demo Route Noord',
  'Standaard route voor demo doeleinden - Amsterdam, Rotterdam, Utrecht',
  true
),
(
  '20000000-0000-0000-0000-000000000002'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'Demo Route Zuid',
  'Route voor Den Haag en Eindhoven',
  true
)
ON CONFLICT (id) DO NOTHING;

-- Klanten aan routes koppelen
INSERT INTO route_customers (
  route_id,
  customer_id,
  sort_order
) VALUES 
-- Route Noord
(
  '10000000-0000-0000-0000-000000000001'::uuid,
  'd0000000-0000-0000-0000-000000000001'::uuid,
  1
),
(
  '10000000-0000-0000-0000-000000000001'::uuid,
  'd0000000-0000-0000-0000-000000000002'::uuid,
  2
),
(
  '10000000-0000-0000-0000-000000000001'::uuid,
  'd0000000-0000-0000-0000-000000000003'::uuid,
  3
),
-- Route Zuid
(
  '20000000-0000-0000-0000-000000000002'::uuid,
  'd0000000-0000-0000-0000-000000000004'::uuid,
  1
),
(
  '20000000-0000-0000-0000-000000000002'::uuid,
  'd0000000-0000-0000-0000-000000000005'::uuid,
  2
)
ON CONFLICT (route_id, customer_id) DO NOTHING;

-- Demo retouren aanmaken
INSERT INTO returns (
  id,
  company_id,
  customer_id,
  route_id,
  product_code,
  quantity,
  reason,
  notes,
  status,
  is_reported_by_driver
) VALUES 
(
  '30000000-0000-0000-0000-000000000001'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'd0000000-0000-0000-0000-000000000001'::uuid,
  '10000000-0000-0000-0000-000000000001'::uuid,
  'PART001',
  2,
  'Beschadigd',
  'Verpakking was beschadigd bij aankomst',
  'pending',
  false
),
(
  '40000000-0000-0000-0000-000000000002'::uuid,
  'c0000000-0000-0000-0000-000000000001'::uuid,
  'd0000000-0000-0000-0000-000000000002'::uuid,
  '10000000-0000-0000-0000-000000000001'::uuid,
  'PART002',
  1,
  'Verkeerd artikel',
  'Klant heeft ander artikel besteld',
  'pending',
  true
)
ON CONFLICT (id) DO NOTHING;
