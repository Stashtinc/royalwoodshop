-- Hide a product in a print catalogue without removing it. Applied with: npm run db:migrate -- 0038_print_catalogue_item_hidden.sql
ALTER TABLE print_catalogue_items ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
