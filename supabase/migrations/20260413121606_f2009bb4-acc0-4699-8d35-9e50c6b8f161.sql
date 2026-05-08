UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(raw_user_meta_data, '{role}', '"balie"')
WHERE id = 'e0614d34-454d-4976-a1ee-3705ced7ace3' 
AND raw_user_meta_data->>'role' = 'driver';