-- Existing, isolated demo database only. Run each ALTER only if its named index
-- is absent (check SHOW INDEX FROM the corresponding table first).
-- Fresh database initialization already includes both indexes.
ALTER TABLE demo_medicine_details ADD INDEX idx_demo_details_photo (photo_id);
ALTER TABLE demo_photos ADD INDEX idx_demo_photos_created (created_at, photo_id);
