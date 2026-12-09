-- Add integrity checks and indexes after the initial schema exists.
-- This migration is safe to run again.

do $$
begin
    if not exists (select 1 from pg_constraint where conname = 'users_role_allowed') then
        alter table users add constraint users_role_allowed
            check (role in ('customer', 'admin'));
    end if;

    if not exists (select 1 from pg_constraint where conname = 'users_addresses_array') then
        alter table users add constraint users_addresses_array
            check (jsonb_typeof(addresses) = 'array');
    end if;

    if not exists (select 1 from pg_constraint where conname = 'products_stock_nonnegative') then
        alter table products add constraint products_stock_nonnegative
            check (stock >= 0);
    end if;

    if not exists (select 1 from pg_constraint where conname = 'products_low_stock_threshold_nonnegative') then
        alter table products add constraint products_low_stock_threshold_nonnegative
            check (low_stock_threshold >= 0);
    end if;

    if not exists (select 1 from pg_constraint where conname = 'products_variants_array') then
        alter table products add constraint products_variants_array
            check (jsonb_typeof(variants) = 'array');
    end if;

    if not exists (select 1 from pg_constraint where conname = 'coupons_discount_percentage_range') then
        alter table coupons add constraint coupons_discount_percentage_range
            check (discount_percentage between 1 and 100);
    end if;

    if not exists (select 1 from pg_constraint where conname = 'orders_products_array') then
        alter table orders add constraint orders_products_array
            check (jsonb_typeof(products) = 'array');
    end if;

    if not exists (select 1 from pg_constraint where conname = 'orders_status_allowed') then
        alter table orders add constraint orders_status_allowed
            check (status in ('processing', 'shipped', 'delivered', 'cancelled', 'refunded'));
    end if;

    if not exists (select 1 from pg_constraint where conname = 'checkout_sessions_products_array') then
        alter table checkout_sessions add constraint checkout_sessions_products_array
            check (jsonb_typeof(products) = 'array');
    end if;

    if not exists (select 1 from pg_constraint where conname = 'contacts_status_allowed') then
        alter table contacts add constraint contacts_status_allowed
            check (status in ('new', 'in_progress', 'resolved'));
    end if;

    if not exists (select 1 from pg_constraint where conname = 'subscribers_status_allowed') then
        alter table subscribers add constraint subscribers_status_allowed
            check (status in ('subscribed', 'unsubscribed'));
    end if;

    if not exists (select 1 from pg_constraint where conname = 'reviews_status_allowed') then
        alter table reviews add constraint reviews_status_allowed
            check (status in ('pending', 'approved', 'rejected'));
    end if;
end;
$$;

create index if not exists products_category_price_idx
    on products(category, price);

create index if not exists products_featured_created_idx
    on products(is_featured, created_at desc);

create index if not exists orders_user_created_idx
    on orders(user_id, created_at desc);

create index if not exists coupons_user_active_expiration_idx
    on coupons(user_id, is_active, expiration_date);

create index if not exists reviews_product_status_created_idx
    on reviews(product_id, status, created_at desc);

create index if not exists questions_product_created_idx
    on questions(product_id, created_at desc);

create index if not exists contacts_status_created_idx
    on contacts(status, created_at desc);

create index if not exists subscribers_status_created_idx
    on subscribers(status, created_at desc);
