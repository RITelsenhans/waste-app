alter table municipality_customization add column logo_url varchar(240);
create table municipality_feature (
    tenant_id varchar(63) not null references municipality_customization(tenant_id),
    feature_key varchar(64) not null,
    enabled boolean not null,
    primary key (tenant_id, feature_key)
);
alter table content_audit_event drop constraint content_audit_event_type_check;
alter table content_audit_event add constraint content_audit_event_type_check
    check (content_type in ('collections', 'waste-guide', 'sites', 'notices', 'municipality'));
insert into municipality_customization (tenant_id, name, short_name, city, reporting_office, phone, email, primary_color, info_color, logo_url)
values ('lindenstadt', 'Lindenstadt · Demo', 'Lindenstadt', 'Lindenstadt', 'Demo-Abfallservice Lindenstadt', '0000 000000', 'lindenstadt@example.invalid', '#005A9C', '#007C91', '/municipalities/lindenstadt.svg');
insert into municipality_feature (tenant_id, feature_key, enabled) values
    ('demo', 'calendar', true),
    ('demo', 'wasteGuide', true),
    ('demo', 'sites', true),
    ('demo', 'notices', true),
    ('demo', 'defectCases', true),
    ('demo', 'bulkWaste', true),
    ('demo', 'recyclingAccessShowcase', true),
    ('demo', 'sortingShowcase', true),
    ('demo', 'containerShopShowcase', true),
    ('lindenstadt', 'calendar', true),
    ('lindenstadt', 'wasteGuide', true),
    ('lindenstadt', 'sites', true),
    ('lindenstadt', 'notices', true),
    ('lindenstadt', 'defectCases', true),
    ('lindenstadt', 'bulkWaste', false),
    ('lindenstadt', 'recyclingAccessShowcase', false),
    ('lindenstadt', 'sortingShowcase', false),
    ('lindenstadt', 'containerShopShowcase', false);
insert into address (id, tenant_id, street, house_number, postal_code, city, display_label, service_area_id)
values ('lindenstadt-lindenweg-1', 'lindenstadt', 'Lindenweg', '1', '00000', 'Lindenstadt', 'Lindenweg 1, 00000 Lindenstadt (Demo)', 'lindenstadt-area');
insert into collection_event (id, tenant_id, address_id, waste_type_id, waste_type_label, planned_date, effective_date, status)
select 'linden-' || id, 'lindenstadt', 'lindenstadt-lindenweg-1', waste_type_id, waste_type_label, planned_date, effective_date, status
from collection_event where tenant_id = 'demo' and address_id = 'demo-musterstrasse-12' and id like 'collection-demo-future-%';
insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
values ('lindenstadt-papier', 'lindenstadt', 'Altpapier', 'Papier', 'Blaue Tonne in Lindenstadt', 'Nur synthetische Beispieldaten.', 'Zeitung|Karton|Papier');
insert into disposal_site (id, tenant_id, name, site_type, address, opening_hours, accepted_waste_types, open_now, latitude, longitude)
values ('lindenstadt-hof', 'lindenstadt', 'Demo-Wertstoffhof Lindenstadt', 'Recyclinghof', 'Demoallee 2, 00000 Lindenstadt', 'Nur Demo – kein realer Standort', 'paper|electronics', false, 50.8, 6.1);
insert into notice (id, tenant_id, notice_type, title, body, priority, valid_from, valid_until)
values ('lindenstadt-willkommen', 'lindenstadt', 'general', 'Willkommen in Lindenstadt', 'Diese erfundene Kommune zeigt einen eigenen Auftritt und eigene Funktionen.', 'info', '2026-01-01T00:00:00Z', '2028-01-01T00:00:00Z');
insert into bulk_waste_item_rule (id, tenant_id, label, max_quantity)
values ('lindenstadt-chair', 'lindenstadt', 'Stuhl (Demo)', 4);
insert into bulk_waste_slot (id, tenant_id, slot_date, time_window, capacity)
values ('lindenstadt-slot', 'lindenstadt', '2027-06-14', '07:00–15:00 Uhr (Demo)', 20);

-- Darken only the unchanged default teal: white calendar labels require 4.5:1 contrast.
update municipality_customization set info_color = '#007D7A' where tenant_id = 'demo' and upper(info_color) = '#008F8C';
