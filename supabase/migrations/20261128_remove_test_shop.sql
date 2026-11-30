-- CampusGo – remove the "Always Open Test Shop"
--
-- The test shop (store "test-shop", products test-snack / test-drink / test-pen), its
-- store-team account testshop@ua.edu.lb and its orders are deleted.
-- To test ordering outside campus hours, set any store to "Always open" in
-- Admin → Stores → Edit → Open mode.
--
-- Already applied to the shared database. Safe to run again.

delete from public.orders where store_id = 'test-shop';
delete from public.products where store_id = 'test-shop';
delete from public.stores where id = 'test-shop';
delete from auth.users where email = 'testshop@ua.edu.lb';   -- profile and role are deleted with it
