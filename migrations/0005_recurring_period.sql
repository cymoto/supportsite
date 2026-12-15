-- Recurring to-dos are daily (uncheck at midnight) or weekly (uncheck at midnight going into Monday).
-- checked_on holds the day for daily items and that week's Monday for weekly items, both in Los Angeles time.
ALTER TABLE recurring ADD COLUMN period TEXT NOT NULL DEFAULT 'daily' CHECK (period IN ('daily', 'weekly'));
