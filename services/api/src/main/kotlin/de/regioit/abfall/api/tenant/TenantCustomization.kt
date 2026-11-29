package de.regioit.abfall.api.tenant

import de.regioit.abfall.api.support.PilotAdminGuard
import de.regioit.abfall.api.support.PilotNotFoundException
import de.regioit.abfall.api.support.PilotValidationException
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

data class MunicipalityCustomizationInput(
    @field:NotBlank val name: String,
    @field:NotBlank val shortName: String,
    @field:NotBlank val city: String,
    @field:NotBlank val reportingOffice: String,
    @field:NotBlank val phone: String,
    @field:Email @field:NotBlank val email: String,
    @field:Pattern(regexp = "^#[0-9A-Fa-f]{6}$") val primaryColor: String,
    @field:Pattern(regexp = "^#[0-9A-Fa-f]{6}$") val infoColor: String,
    val logoUrl: String? = null,
    val enabledFeatures: Map<String, Boolean>? = null,
    val containerPrices: Map<String, Int>? = null,
    @field:Pattern(regexp = "^#[0-9A-Fa-f]{6}$") val surfaceColor: String? = null,
    @field:Pattern(regexp = "^#[0-9A-Fa-f]{6}$") val highlightColor: String? = null,
)

data class MunicipalityCustomization(
    val tenantId: String,
    val name: String,
    val shortName: String,
    val city: String,
    val reportingOffice: String,
    val phone: String,
    val email: String,
    val primaryColor: String,
    val infoColor: String,
    val logoUrl: String? = null,
    val enabledFeatures: Map<String, Boolean> = emptyMap(),
    val containerPrices: Map<String, Int> = emptyMap(),
    val surfaceColor: String? = null,
    val highlightColor: String? = null,
)

data class MunicipalitySummary(
    val tenantId: String,
    val name: String,
    val shortName: String,
    val city: String,
    val primaryColor: String,
)

interface TenantCustomizationStore {
    fun find(tenantId: String): MunicipalityCustomization?

    fun update(
        tenantId: String,
        input: MunicipalityCustomizationInput,
    ): MunicipalityCustomization
}

@Repository
class TenantCustomizationRepository(
    private val jdbc: JdbcClient,
) : TenantCustomizationStore {
    override fun find(tenantId: String): MunicipalityCustomization? =
        jdbc
            .sql(
                """
                select tenant_id, name, short_name, city, reporting_office, phone, email,
                       primary_color, info_color, logo_url, surface_color, highlight_color
                from municipality_customization where tenant_id = :tenantId
                """.trimIndent(),
            ).param("tenantId", tenantId)
            .query { row, _ ->
                MunicipalityCustomization(
                    tenantId = row.getString("tenant_id"),
                    name = row.getString("name"),
                    shortName = row.getString("short_name"),
                    city = row.getString("city"),
                    reportingOffice = row.getString("reporting_office"),
                    phone = row.getString("phone"),
                    email = row.getString("email"),
                    primaryColor = row.getString("primary_color"),
                    infoColor = row.getString("info_color"),
                    logoUrl = row.getString("logo_url"),
                    surfaceColor = row.getString("surface_color"),
                    highlightColor = row.getString("highlight_color"),
                )
            }.optional()
            .orElse(null)
            ?.let { it.copy(enabledFeatures = features(tenantId), containerPrices = prices(tenantId)) }

    private fun prices(tenantId: String): Map<String, Int> =
        jdbc
            .sql("select offer_key, price_cents from municipality_container_price where tenant_id = :tenantId")
            .param("tenantId", tenantId)
            .query { row, _ -> row.getString("offer_key") to row.getInt("price_cents") }
            .list()
            .toMap()

    private fun features(tenantId: String): Map<String, Boolean> =
        jdbc
            .sql("select feature_key, enabled from municipality_feature where tenant_id = :tenantId")
            .param("tenantId", tenantId)
            .query { row, _ -> row.getString("feature_key") to row.getBoolean("enabled") }
            .list()
            .toMap()

    override fun update(
        tenantId: String,
        input: MunicipalityCustomizationInput,
    ): MunicipalityCustomization {
        val changed =
            jdbc
                .sql(
                    """
                    update municipality_customization
                    set name = :name, short_name = :shortName, city = :city,
                        reporting_office = :reportingOffice, phone = :phone, email = :email,
                        primary_color = :primaryColor, info_color = :infoColor,
                        logo_url = coalesce(:logoUrl, logo_url),
                        surface_color = coalesce(:surfaceColor, surface_color),
                        highlight_color = coalesce(:highlightColor, highlight_color),
                        updated_at = current_timestamp
                    where tenant_id = :tenantId
                    """.trimIndent(),
                ).param("tenantId", tenantId)
                .param("name", input.name.trim())
                .param("shortName", input.shortName.trim())
                .param("city", input.city.trim())
                .param("reportingOffice", input.reportingOffice.trim())
                .param("phone", input.phone.trim())
                .param("email", input.email.trim())
                .param("primaryColor", input.primaryColor.uppercase())
                .param("infoColor", input.infoColor.uppercase())
                .param("logoUrl", input.logoUrl)
                .param("surfaceColor", input.surfaceColor?.uppercase())
                .param("highlightColor", input.highlightColor?.uppercase())
                .update()
        if (changed == 0) throw PilotNotFoundException("Die Kommune '$tenantId' ist nicht vorhanden.")
        input.enabledFeatures?.forEach { (key, enabled) ->
            val updated =
                jdbc
                    .sql("update municipality_feature set enabled = :enabled where tenant_id = :tenantId and feature_key = :key")
                    .param("enabled", enabled)
                    .param("tenantId", tenantId)
                    .param("key", key)
                    .update()
            if (updated == 0) {
                jdbc
                    .sql("insert into municipality_feature (tenant_id, feature_key, enabled) values (:tenantId, :key, :enabled)")
                    .param("tenantId", tenantId)
                    .param("key", key)
                    .param("enabled", enabled)
                    .update()
            }
        }
        input.containerPrices?.forEach { (key, price) ->
            val changedPrice =
                jdbc
                    .sql("update municipality_container_price set price_cents = :price where tenant_id = :tenantId and offer_key = :key")
                    .param("price", price)
                    .param("tenantId", tenantId)
                    .param("key", key)
                    .update()
            if (changedPrice == 0) {
                jdbc
                    .sql("insert into municipality_container_price (tenant_id, offer_key, price_cents) values (:tenantId, :key, :price)")
                    .param("price", price)
                    .param("tenantId", tenantId)
                    .param("key", key)
                    .update()
            }
        }
        jdbc
            .sql(
                """
                insert into content_audit_event (id, tenant_id, content_type, content_id, action, publication_status, actor_label, occurred_at)
                values (:id, :tenantId, 'municipality', :tenantId, 'updated', 'published', 'Geschützte Pilotpflege', current_timestamp)
                """.trimIndent(),
            ).param("id", "audit-${java.util.UUID.randomUUID()}")
            .param("tenantId", tenantId)
            .update()
        return requireNotNull(find(tenantId))
    }
}

@Service
class TenantConfigService(
    private val properties: WasteProperties,
    private val repository: TenantCustomizationStore,
) {
    fun municipalities(): List<MunicipalitySummary> =
        properties.tenants.keys
            .map(::config)
            .map {
                MunicipalitySummary(
                    tenantId = it.tenantId,
                    name = it.name,
                    shortName = it.shortName,
                    city = it.serviceArea.city,
                    primaryColor = it.branding.primaryColor,
                )
            }.sortedBy(MunicipalitySummary::name)

    fun customization(tenantKey: String): MunicipalityCustomization {
        val config = config(tenantKey)
        val custom = repository.find(tenantKey) ?: throw TenantNotFoundException()
        return custom.copy(
            logoUrl = config.branding.logoUrl,
            surfaceColor = config.branding.surfaceColor,
            highlightColor = config.branding.highlightColor,
            enabledFeatures =
                config.enabledFeatures.filterKeys {
                    it in
                        configurableFeatures
                },
        )
    }

    fun requireFeature(
        tenantKey: String,
        feature: String,
    ) {
        if (config(tenantKey).enabledFeatures[feature] != true) {
            throw PilotNotFoundException("Diese Funktion ist für die gewählte Kommune nicht verfügbar.")
        }
    }

    private val configurableFeatures =
        setOf(
            "calendar",
            "wasteGuide",
            "sites",
            "notices",
            "defectCases",
            "bulkWaste",
            "recyclingAccessShowcase",
            "sortingShowcase",
            "containerShopShowcase",
        )
    private val logos = setOf("/regio-it-logo.png", "/municipalities/lindenstadt.svg", "/municipalities/kommune.svg")

    fun config(tenantKey: String): TenantConfig {
        val base = properties.tenants[tenantKey] ?: throw TenantNotFoundException()
        val custom = repository.find(tenantKey) ?: return base
        return base.copy(
            name = custom.name,
            shortName = custom.shortName,
            enabledFeatures = base.enabledFeatures + custom.enabledFeatures,
            containerPrices = base.containerPrices + custom.containerPrices,
            branding =
                base.branding.copy(
                    logoUrl = custom.logoUrl ?: base.branding.logoUrl,
                    primaryColor = custom.primaryColor,
                    infoColor = custom.infoColor,
                    surfaceColor = custom.surfaceColor ?: base.branding.surfaceColor,
                    highlightColor = custom.highlightColor ?: base.branding.highlightColor,
                ),
            serviceArea =
                ServiceArea(
                    city = custom.city,
                    reportingOffice = custom.reportingOffice,
                    phone = custom.phone,
                    email = custom.email,
                ),
            supportContacts =
                listOf(
                    SupportContact(
                        label = custom.reportingOffice,
                        email = custom.email,
                        phone = custom.phone,
                    ),
                ),
        )
    }

    private fun whiteContrast(color: String): Double {
        if (!Regex("^#[0-9A-Fa-f]{6}$").matches(color)) throw PilotValidationException("Ungültige Farbe.")
        val channels =
            listOf(1, 3, 5).map { offset ->
                val value = color.substring(offset, offset + 2).toInt(16) / 255.0
                if (value <= 0.04045) value / 12.92 else Math.pow((value + 0.055) / 1.055, 2.4)
            }
        return 1.05 / (channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722 + 0.05)
    }

    @Transactional
    fun update(
        tenantKey: String,
        input: MunicipalityCustomizationInput,
    ): MunicipalityCustomization {
        if (tenantKey !in properties.tenants) throw PilotValidationException("Unbekannte Kommune: $tenantKey")
        if (input.containerPrices?.any { (key, price) -> key !in setOf("bag", "compact", "project") || price !in 0..1000000 } == true) {
            throw PilotValidationException("Containerpreise benötigen eine bekannte Größe und einen Betrag zwischen 0 und 10.000 Euro.")
        }
        if (input.logoUrl != null && input.logoUrl !in logos) throw PilotValidationException("Bitte ein freigegebenes Logo auswählen.")
        if (input.enabledFeatures?.keys?.any { it !in configurableFeatures } ==
            true
        ) {
            throw PilotValidationException("Unbekannter Funktionsschalter.")
        }
        if (whiteContrast(input.primaryColor) < 4.5 || whiteContrast(input.infoColor) < 4.5) {
            throw PilotValidationException(
                "Die Primärfarbe benötigt mindestens 4,5:1 Kontrast zu Weiß, die Informationsfarbe ebenfalls mindestens 4,5:1.",
            )
        }
        for (color in listOfNotNull(input.surfaceColor, input.highlightColor)) {
            if (whiteContrast("#536174") / whiteContrast(color) < 4.5) {
                throw PilotValidationException(
                    "Grundfläche und Verlaufsfarbe müssen hell sein: mindestens 4,5:1 Kontrast zum dunklen Text (#536174).",
                )
            }
        }
        val features = config(tenantKey).enabledFeatures + (input.enabledFeatures ?: emptyMap())
        if (features["sortingShowcase"] == true && features["wasteGuide"] != true) {
            throw PilotValidationException("Der SortierKompass benötigt das Abfall-ABC. Bitte beide gemeinsam ausschalten.")
        }
        repository.update(tenantKey, input)
        return customization(tenantKey)
    }
}

@RestController
@RequestMapping("/v1/admin/tenants")
class TenantCustomizationController(
    private val service: TenantConfigService,
    private val guard: PilotAdminGuard,
) {
    @GetMapping("/{tenantKey}")
    fun get(
        @PathVariable tenantKey: String,
    ): MunicipalityCustomization {
        guard.check()
        return service.customization(tenantKey)
    }

    @PutMapping("/{tenantKey}")
    fun update(
        @PathVariable tenantKey: String,
        @Valid @RequestBody input: MunicipalityCustomizationInput,
    ): MunicipalityCustomization {
        guard.check()
        return service.update(tenantKey, input)
    }
}
