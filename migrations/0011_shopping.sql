-- The shopping list lives in the todos table too, marked by which list each row is on.
ALTER TABLE todos ADD COLUMN list TEXT NOT NULL DEFAULT 'todo' CHECK (list IN ('todo', 'shopping'));
