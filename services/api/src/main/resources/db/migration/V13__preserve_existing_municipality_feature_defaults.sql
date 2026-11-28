-- V12 already ran in the Railway preview. Keep its checksum unchanged.
-- Untouched Aachen profiles inherit the existing file/environment restrictions.
-- A recorded municipality save means its explicit choices must be retained.
delete from municipality_feature
where tenant_id = 'demo'
    and not exists (
        select 1 from content_audit_event
        where tenant_id = 'demo' and content_type = 'municipality'
    );
