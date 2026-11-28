alter table bulk_waste_order add column pickup_address varchar(240);
create table municipality_container_price (
    tenant_id varchar(63) not null references municipality_customization(tenant_id),
    offer_key varchar(32) not null,
    price_cents integer not null check (price_cents between 0 and 1000000),
    primary key (tenant_id, offer_key)
);
insert into municipality_container_price (tenant_id, offer_key, price_cents)
select tenant_id, 'bag', 12900 from municipality_customization where tenant_id in ('demo', 'lindenstadt');
insert into municipality_container_price (tenant_id, offer_key, price_cents)
select tenant_id, 'compact', 24900 from municipality_customization where tenant_id in ('demo', 'lindenstadt');
insert into municipality_container_price (tenant_id, offer_key, price_cents)
select tenant_id, 'project', 32900 from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select tenant_id || '-guide-styropor', tenant_id, 'Styropor – Verpackung', 'Leichtverpackungen', 'Sauberes Verpackungsstyropor in den Gelben Sack oder die Gelbe Tonne.', 'Synthetisches Beispiel: Dämmplatten aus Bauarbeiten gehören nicht dazu. Dafür den Recyclinghof bzw. einen Fachbetrieb fragen.', 'EPS|Polystyrol|Verpackungsstyropor|Styropor'
from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select tenant_id || '-guide-insulation', tenant_id, 'Styropor – Dämmplatten', 'Bauabfälle', 'Dämmstoffe getrennt über einen geeigneten Fachbetrieb entsorgen.', 'Synthetisches Beispiel: Herkunft und Zusammensetzung klären; nicht als Verpackung oder Bauschutt einwerfen.', 'Dämmstyropor|Dämmung|Dämmplatte'
from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select tenant_id || '-guide-packaging', tenant_id, 'Gelber Sack und Gelbe Tonne', 'Leichtverpackungen', 'Leere Verpackungen aus Kunststoff, Metall und Verbundmaterial sammeln.', 'Synthetisches Beispiel: Joghurtbecher, Konservendosen, Getränkekartons und sauberes Verpackungsstyropor. Kein Papier, Glas, Elektrogerät oder Restabfall. Ausgabestellen und Behälterservice bitte bei der Kommune erfragen.', 'Gelber Sack|Gelbe Säcke|Gelbe Tonne|Verpackung|Joghurtbecher|Konservendose|Getränkekarton|Plastikflasche'
from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select tenant_id || '-guide-cardboard', tenant_id, 'Papier und Karton', 'Altpapier', 'Sauberes Papier und Karton in die Altpapiersammlung geben.', 'Synthetisches Beispiel: Kartons flach zusammenlegen. Beschichtetes oder stark verschmutztes Material gesondert prüfen.', 'Pappe|Karton|Zeitung|Papier'
from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select tenant_id || '-guide-textile', tenant_id, 'Textilien', 'Altkleider', 'Saubere und trockene tragfähige Kleidung zur Textilsammlung geben.', 'Synthetisches Beispiel: Stark verschmutzte oder nasse Textilien gesondert prüfen.', 'T-Shirt|Kleidung|Hose|Schuhe|Textilien'
from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select tenant_id || '-guide-ceramics', tenant_id, 'Keramik und Porzellan', 'Restabfall', 'Kleine haushaltsübliche Mengen in den Restabfall geben.', 'Synthetisches Beispiel: Größere Mengen beim Recyclinghof erfragen. Nicht in den Glascontainer.', 'Tasse|Teller|Keramik|Porzellan'
from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select tenant_id || '-guide-paint', tenant_id, 'Lacke und Lösungsmittel', 'Schadstoffe', 'Beim Schadstoffmobil oder einer geeigneten Annahmestelle abgeben.', 'Synthetisches Beispiel: Geschlossen im Originalbehälter transportieren; Stoffe nicht mischen. Termine und Annahmebedingungen der Kommune beachten.', 'Lack|Lösungsmittel|Schadstoff|Farbdose'
from municipality_customization where tenant_id in ('demo', 'lindenstadt');

insert into waste_guide_entry (id, tenant_id, name, category, disposal_route, notes, synonyms)
select 'linden-' || id, 'lindenstadt', name, category, disposal_route, notes, synonyms
from waste_guide_entry where tenant_id = 'demo' and id in ('guide-batteries', 'guide-electronics', 'guide-glass', 'guide-green');
