-- Un partage sans commission reste un partage ; les frais et les droits ne changent pas.
BEGIN;
ALTER TABLE app.shares DROP CONSTRAINT shares_commission_bp_check;
ALTER TABLE app.shares ADD CONSTRAINT shares_commission_bp_check
  CHECK (commission_bp = 0 OR commission_bp BETWEEN 500 AND 2000);
COMMIT;
