-- Restores the original stores, products, buildings, slots, couriers and prices (from src/data/campus.json).
create or replace function public.seed_catalog()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.stores (id, name, category, description, icon, color, cover, prep_time, open_days, open, close, sort_order) values
    ('cafeteria', 'Cafeteria', 'Food', 'Fresh sandwiches, salads and Lebanese classics.', 'restaurant', '#E07A3F', 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&q=70&auto=format&fit=crop', 15, '{1,2,3,4,5,6}', '07:30', '16:00', 1),
    ('coffee', 'Coffee Corner', 'Drinks', 'Coffee, tea, fresh juices and pastries.', 'cafe', '#8B5E3C', 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&q=70&auto=format&fit=crop', 7, '{1,2,3,4,5,6}', '07:00', '17:30', 2),
    ('bookstore', 'Bookstore & Stationery', 'Stationery', 'Notebooks, pens, calculators and study supplies.', 'book', '#2E7D6B', 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&q=70&auto=format&fit=crop', 10, '{1,2,3,4,5}', '08:00', '16:00', 3),
    ('printing', 'Printing Office', 'Printing', 'Print, scan, laminate and bind your documents.', 'print', '#4A5BC4', 'https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?w=800&q=70&auto=format&fit=crop', 20, '{1,2,3,4,5}', '08:00', '16:30', 4)
  on conflict (id) do update set name = excluded.name, category = excluded.category, description = excluded.description, icon = excluded.icon, color = excluded.color, cover = excluded.cover, prep_time = excluded.prep_time, open_days = excluded.open_days, open = excluded.open, close = excluded.close, sort_order = excluded.sort_order;
  -- one team (one staff account) for the Cafeteria and the Coffee Corner
  update public.stores set team = 'cafeteria' where id in ('cafeteria', 'coffee');

  insert into public.products (id, store_id, category, name, emoji, image, price, stock, description, options) values
    ('p1', 'cafeteria', 'Sandwiches', 'Chicken Sub', '🥖', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=800&q=70&auto=format&fit=crop', 4.5, 5, 'Grilled chicken, garlic sauce, pickles and fries.', '[{"name":"Size","multiple":false,"choices":[{"label":"Regular","price":0},{"label":"Large","price":1.5}]},{"name":"Extras","multiple":true,"choices":[{"label":"Cheese","price":0.5},{"label":"Extra garlic","price":0.25}]}]'::jsonb),
    ('p2', 'cafeteria', 'Sandwiches', 'Halloumi Sandwich', '🧀', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=800&q=70&auto=format&fit=crop', 3.75, 12, 'Grilled halloumi, tomato, mint and olives.', '[{"name":"Bread","multiple":false,"choices":[{"label":"Pita","price":0},{"label":"Baguette","price":0.5}]}]'::jsonb),
    ('p3', 'cafeteria', 'Sandwiches', 'Tuna Sandwich', '🥪', 'https://images.unsplash.com/photo-1553909489-cd47e0907980?w=800&q=70&auto=format&fit=crop', 3.5, 19, 'Tuna, corn, lettuce and light mayo.', '[]'::jsonb),
    ('p4', 'cafeteria', 'Sandwiches', 'Turkey & Cheese', '🥪', '', 3.25, 0, 'Smoked turkey, cheddar and lettuce.', '[]'::jsonb),
    ('p5', 'cafeteria', 'Salads', 'Caesar Salad', '🥗', 'https://images.unsplash.com/photo-1550304943-4f24f54ddde9?w=800&q=70&auto=format&fit=crop', 4, 12, 'Romaine, croutons, parmesan and Caesar dressing.', '[{"name":"Extras","multiple":true,"choices":[{"label":"Grilled chicken","price":1.5}]}]'::jsonb),
    ('p6', 'cafeteria', 'Salads', 'Fattoush', '🥬', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=70&auto=format&fit=crop', 3, 19, 'Mixed greens, crispy bread and pomegranate molasses.', '[]'::jsonb),
    ('p7', 'cafeteria', 'Bakery', 'Manakish Zaatar', '🫓', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&q=70&auto=format&fit=crop', 1.5, 5, 'Freshly baked thyme flatbread.', '[{"name":"Extras","multiple":true,"choices":[{"label":"Vegetables","price":0.25},{"label":"Labneh","price":0.5}]}]'::jsonb),
    ('p8', 'cafeteria', 'Bakery', 'Cheese Croissant', '🥐', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=800&q=70&auto=format&fit=crop', 1.75, 12, 'Buttery croissant filled with akkawi cheese.', '[]'::jsonb),
    ('p9', 'cafeteria', 'Snacks', 'Potato Chips', '🍟', 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=800&q=70&auto=format&fit=crop', 0.75, 0, 'Salted potato chips, 45g.', '[]'::jsonb),
    ('p10', 'coffee', 'Hot Drinks', 'Espresso', '☕', 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=800&q=70&auto=format&fit=crop', 1.25, 5, 'Single shot of our house blend.', '[{"name":"Size","multiple":false,"choices":[{"label":"Single","price":0},{"label":"Double","price":0.75}]}]'::jsonb),
    ('p11', 'coffee', 'Hot Drinks', 'Cappuccino', '☕', 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=800&q=70&auto=format&fit=crop', 2.25, 12, 'Espresso with steamed milk and foam.', '[{"name":"Size","multiple":false,"choices":[{"label":"Small","price":0},{"label":"Medium","price":0.5},{"label":"Large","price":1}]},{"name":"Extras","multiple":true,"choices":[{"label":"Extra shot","price":0.5},{"label":"Vanilla syrup","price":0.25},{"label":"Oat milk","price":0.5}]}]'::jsonb),
    ('p12', 'coffee', 'Hot Drinks', 'Café Latte', '🥛', 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800&q=70&auto=format&fit=crop', 2.5, 19, 'Smooth espresso with lots of steamed milk.', '[{"name":"Size","multiple":false,"choices":[{"label":"Small","price":0},{"label":"Medium","price":0.5},{"label":"Large","price":1}]},{"name":"Extras","multiple":true,"choices":[{"label":"Caramel syrup","price":0.25},{"label":"Oat milk","price":0.5}]}]'::jsonb),
    ('p13', 'coffee', 'Hot Drinks', 'Tea', '🍵', 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=800&q=70&auto=format&fit=crop', 1, 5, 'Black, green or mint tea.', '[{"name":"Type","multiple":false,"choices":[{"label":"Black","price":0},{"label":"Green","price":0},{"label":"Mint","price":0}]}]'::jsonb),
    ('p14', 'coffee', 'Hot Drinks', 'Hot Chocolate', '🍫', 'https://images.unsplash.com/photo-1542990253-0d0f5be5f0ed?w=800&q=70&auto=format&fit=crop', 2, 12, 'Rich cocoa with steamed milk.', '[{"name":"Extras","multiple":true,"choices":[{"label":"Whipped cream","price":0.5}]}]'::jsonb),
    ('p15', 'coffee', 'Cold Drinks', 'Iced Latte', '🧊', 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=800&q=70&auto=format&fit=crop', 2.75, 19, 'Espresso over ice with cold milk.', '[{"name":"Size","multiple":false,"choices":[{"label":"Medium","price":0},{"label":"Large","price":0.75}]}]'::jsonb),
    ('p16', 'coffee', 'Cold Drinks', 'Fresh Orange Juice', '🍊', 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=800&q=70&auto=format&fit=crop', 2.5, 5, 'Freshly squeezed oranges.', '[]'::jsonb),
    ('p17', 'coffee', 'Cold Drinks', 'Water Bottle', '💧', 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=800&q=70&auto=format&fit=crop', 0.5, 12, '500 ml mineral water.', '[]'::jsonb),
    ('p18', 'coffee', 'Pastries', 'Blueberry Muffin', '🧁', 'https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=800&q=70&auto=format&fit=crop', 1.75, 19, 'Soft muffin with blueberries.', '[]'::jsonb),
    ('p19', 'coffee', 'Pastries', 'Chocolate Cookie', '🍪', 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=800&q=70&auto=format&fit=crop', 1, 0, 'Chewy cookie with dark chocolate chunks.', '[]'::jsonb),
    ('p20', 'bookstore', 'Notebooks', 'A4 Notebook (100 pages)', '📓', 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?w=800&q=70&auto=format&fit=crop', 2.5, 12, 'Lined A4 notebook, 100 pages.', '[{"name":"Ruling","multiple":false,"choices":[{"label":"Lined","price":0},{"label":"Squared","price":0}]}]'::jsonb),
    ('p21', 'bookstore', 'Notebooks', 'Spiral Notebook (200 pages)', '📒', 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=800&q=70&auto=format&fit=crop', 4, 19, '5-subject spiral notebook with dividers.', '[]'::jsonb),
    ('p22', 'bookstore', 'Notebooks', 'Sticky Notes', '🗒️', '', 1.25, 5, 'Pack of 100 colored sticky notes.', '[]'::jsonb),
    ('p23', 'bookstore', 'Writing', 'Blue Pens (pack of 5)', '🖊️', 'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?w=800&q=70&auto=format&fit=crop', 1.5, 12, 'Smooth ballpoint pens.', '[{"name":"Color","multiple":false,"choices":[{"label":"Blue","price":0},{"label":"Black","price":0},{"label":"Mixed","price":0.25}]}]'::jsonb),
    ('p24', 'bookstore', 'Writing', 'HB Pencils (pack of 3)', '✏️', '', 0.75, 19, 'Graphite pencils with erasers.', '[]'::jsonb),
    ('p25', 'bookstore', 'Writing', 'Highlighter Set', '🖍️', '', 2, 5, '4 fluorescent highlighters.', '[]'::jsonb),
    ('p26', 'bookstore', 'Accessories', 'Scientific Calculator', '🧮', 'https://images.unsplash.com/photo-1564939558297-fc396f18e5c7?w=800&q=70&auto=format&fit=crop', 18, 0, '240-function scientific calculator, exam approved.', '[]'::jsonb),
    ('p27', 'bookstore', 'Accessories', 'USB Flash Drive 32GB', '💾', '', 6.5, 19, 'USB 3.0 flash drive.', '[]'::jsonb),
    ('p28', 'bookstore', 'Accessories', '30 cm Ruler', '📏', '', 0.75, 5, 'Transparent plastic ruler.', '[]'::jsonb),
    ('p29', 'printing', 'Services', 'Scan to PDF (10 pages)', '📠', 'https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?w=800&q=70&auto=format&fit=crop', 1, 12, 'We scan your papers and email you the PDF.', '[]'::jsonb),
    ('p30', 'printing', 'Services', 'A4 Lamination', '🪪', '', 1, 19, 'Lamination of one A4 sheet.', '[]'::jsonb),
    ('p31', 'printing', 'Supplies', 'Clear Plastic Folder', '📁', '', 0.5, 5, 'A4 plastic sleeve folder.', '[]'::jsonb)
  on conflict (id) do update set store_id = excluded.store_id, category = excluded.category, name = excluded.name, emoji = excluded.emoji, image = excluded.image, price = excluded.price, stock = excluded.stock, description = excluded.description, options = excluded.options;

  insert into public.buildings (id, name, description) values
    ('A', 'Building A', 'Admission building'),
    ('B', 'Building B', 'Nursing building'),
    ('C', 'Building C', 'Engineering building'),
    ('D', 'Building D', 'Engineering building'),
    ('G', 'Building G', 'Business building'),
    ('H', 'Building H', 'Sports Science building'),
    ('K', 'Building K', 'Main building')
  on conflict (id) do update set name = excluded.name, description = excluded.description;

  insert into public.delivery_slots (id, start_time, end_time) values
    ('s1', '08:15', '08:30'),
    ('s2', '09:45', '10:00'),
    ('s3', '11:15', '11:30'),
    ('s4', '12:45', '13:30'),
    ('s5', '14:15', '14:30'),
    ('s6', '15:45', '16:00')
  on conflict (id) do update set start_time = excluded.start_time, end_time = excluded.end_time;

  insert into public.couriers (name) values
    ('Karim H.'),
    ('Maya S.'),
    ('Elie R.'),
    ('Rita K.'),
    ('Joseph A.')
  on conflict (name) do nothing;

  insert into public.settings (key, value) values ('printPrices', '{"bw":0.05,"color":0.25,"binding":{"none":0,"staple":0.1,"spiral":1.5},"maxPages":200}'::jsonb)
  on conflict (key) do update set value = excluded.value;
end;
$$;
revoke all on function public.seed_catalog() from public, anon, authenticated;

-- Admin button "Reset catalog to original data"
create or replace function public.reset_catalog()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  perform public.seed_catalog();
end;
$$;
revoke all on function public.reset_catalog() from public, anon;
grant execute on function public.reset_catalog() to authenticated;

select public.seed_catalog();

-- Demo accounts (test values from src/data/campus.json)
select public._create_account('demo@ua.edu.lb', 'campus123', 'Demo Student', '20231234', 'Engineering', '71123456', 'student');
select public._create_account('admin@ua.edu.lb', 'admin1234', 'Campus Admin', '10000001', 'Staff', '71000001', 'admin');
