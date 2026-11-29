package de.regioit.abfall.api

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.http.MediaType
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.transaction.annotation.Transactional

@SpringBootTest(classes = [ApiApplication::class])
@AutoConfigureMockMvc
@ActiveProfiles("integration")
@Transactional
class MunicipalityIntegrationTests {
    @Autowired lateinit var mvc: MockMvc
    private val adminToken = "integration-admin-token-0000000000000000000000000000000000"

    private fun input(extra: String = "") =
        """
        {"name":"Lindenstadt · Demo", "shortName":"Lindenstadt", "city":"Lindenstadt",
         "reportingOffice":"Demo-Abfallservice", "phone":"0000 000000", "email":"lindenstadt@example.invalid",
         "primaryColor":"#005A9C", "infoColor":"#007C91" $extra}
        """.trimIndent()

    private fun save(body: String) =
        mvc.put("/v1/admin/tenants/lindenstadt") {
            header("X-Pilot-Admin-Token", adminToken)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    @Test fun `municipalities have distinct configuration and cannot read foreign addresses`() {
        mvc.get("/v1/tenants").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
        }
        mvc.get("/v1/tenants/lindenstadt/config").andExpect {
            jsonPath("$.branding.logoUrl") { value("/municipalities/lindenstadt.svg") }
            jsonPath("$.enabledFeatures.bulkWaste") { value(false) }
        }
        mvc.get("/v1/addresses/search?tenantId=lindenstadt&q=Lindenweg").andExpect {
            status { isOk() }
            jsonPath("$[0].tenantId") { value("lindenstadt") }
        }
        mvc.get("/v1/addresses/search?tenantId=demo&q=Lindenweg").andExpect { jsonPath("$.length()") { value(0) } }
        mvc.get("/v1/addresses/demo-musterstrasse-12/collections?tenantId=lindenstadt").andExpect { status { isNotFound() } }
        mvc.get("/v1/notices?tenantId=lindenstadt&addressId=demo-musterstrasse-12").andExpect { status { isNotFound() } }
        mvc.get("/v1/bulk-waste/rules?tenantId=lindenstadt").andExpect { status { isNotFound() } }
    }

    @Test fun `saved switches immediately protect endpoints without changing Aachen and old clients preserve switches`() {
        save(
            input(
                """, "logoUrl":"/municipalities/kommune.svg", "enabledFeatures":{"calendar":false,"wasteGuide":false,"sites":false,"notices":false,"defectCases":false,"sortingShowcase":false}""",
            ),
        ).andExpect {
            status { isOk() }
            jsonPath("$.enabledFeatures.calendar") { value(false) }
        }
        save(input()).andExpect {
            status { isOk() }
            jsonPath("$.enabledFeatures.calendar") { value(false) }
            jsonPath("$.logoUrl") { value("/municipalities/kommune.svg") }
        }
        for (path in listOf(
            "/v1/addresses/lindenstadt-lindenweg-1/collections?tenantId=lindenstadt",
            "/v1/waste-guide/search?tenantId=lindenstadt&q=Papier",
            "/v1/sites?tenantId=lindenstadt",
            "/v1/notices?tenantId=lindenstadt",
        )) {
            mvc.get(path).andExpect { status { isNotFound() } }
        }
        mvc
            .post("/v1/cases/defects") {
                header("Idempotency-Key", "municipality-off-test")
                contentType = MediaType.APPLICATION_JSON
                content =
                    """{"tenantId":"lindenstadt","category":"illegal-dumping","address":"Lindenweg 1","description":"Synthetischer Test mit Abfall am Weg.","occurredAt":"2026-11-28T10:00:00Z","consent":true,"attachmentNames":[]}"""
            }.andExpect { status { isNotFound() } }
        mvc.get("/v1/tenants/demo/config").andExpect {
            jsonPath("$.branding.primaryColor") { value("#C8102E") }
            jsonPath("$.enabledFeatures.calendar") { value(true) }
        }
        mvc.get("/v1/sites?tenantId=demo").andExpect { status { isOk() } }
        mvc.get("/v1/admin/sites?tenantId=lindenstadt") { header("X-Pilot-Admin-Token", adminToken) }.andExpect { status { isOk() } }
        mvc
            .get("/v1/admin/content-audit?tenantId=lindenstadt") {
                header("X-Pilot-Admin-Token", adminToken)
            }.andExpect { jsonPath("$[0].contentType") { value("municipality") } }
        save(input(""", "enabledFeatures":{"calendar":true,"bulkWaste":true}""")).andExpect { status { isOk() } }
        mvc.get("/v1/addresses/lindenstadt-lindenweg-1/collections?tenantId=lindenstadt").andExpect { status { isOk() } }
        mvc.get("/v1/bulk-waste/slots?tenantId=lindenstadt&addressId=lindenstadt-lindenweg-1").andExpect {
            status { isOk() }
            jsonPath("$[0].id") { value("lindenstadt-slot") }
        }
        mvc.get("/v1/bulk-waste/slots?tenantId=lindenstadt&addressId=demo-musterstrasse-12").andExpect { status { isNotFound() } }
    }

    @Test fun `untrusted logos unknown switches low contrast and missing credentials are rejected atomically`() {
        save(input(""", "logoUrl":"https://example.invalid/tracker.svg" """)).andExpect { status { isBadRequest() } }
        save(input(""", "enabledFeatures":{"unknownFeature":true}""")).andExpect { status { isBadRequest() } }
        save(input().replace("#005A9C", "#FFFFFF")).andExpect { status { isBadRequest() } }
        save(input().replace("#007C91", "#FFFFFF")).andExpect { status { isBadRequest() } }
        mvc
            .put("/v1/admin/tenants/lindenstadt") {
                contentType = MediaType.APPLICATION_JSON
                content = input()
            }.andExpect { status { isUnauthorized() } }
        mvc.get("/v1/tenants/lindenstadt/config").andExpect {
            jsonPath("$.branding.logoUrl") { value("/municipalities/lindenstadt.svg") }
            jsonPath("$.enabledFeatures.calendar") { value(true) }
        }
    }

    @Test fun `container prices are validated tenant scoped and preserved for old clients`() {
        save(input(""", "containerPrices":{"bag":15900}""")).andExpect {
            status { isOk() }
            jsonPath("$.containerPrices.bag") { value(15900) }
            jsonPath("$.containerPrices.compact") { value(24900) }
        }
        save(input()).andExpect { jsonPath("$.containerPrices.bag") { value(15900) } }
        mvc.get("/v1/tenants/lindenstadt/config").andExpect { jsonPath("$.containerPrices.bag") { value(15900) } }
        mvc.get("/v1/tenants/demo/config").andExpect { jsonPath("$.containerPrices.bag") { value(12900) } }
        for (prices in listOf("{\"unknown\":100}", "{\"bag\":-1}", "{\"bag\":1000001}")) {
            save(input(""", "containerPrices":$prices""")).andExpect { status { isBadRequest() } }
        }
        mvc.get("/v1/tenants/lindenstadt/config").andExpect { jsonPath("$.containerPrices.bag") { value(15900) } }
    }

    @Test fun `surface colors are tenant scoped and retained by old or partial clients`() {
        mvc.get("/v1/tenants/demo/config").andExpect {
            jsonPath("$.branding.surfaceColor") { value("#C8F1ED") }
            jsonPath("$.branding.highlightColor") { value("#FFE36B") }
        }
        save(input(""", "surfaceColor":"#d8e8fc", "highlightColor":"#fff0c2" """)).andExpect {
            status { isOk() }
            jsonPath("$.surfaceColor") { value("#D8E8FC") }
            jsonPath("$.highlightColor") { value("#FFF0C2") }
        }
        save(input()).andExpect {
            status { isOk() }
            jsonPath("$.surfaceColor") { value("#D8E8FC") }
            jsonPath("$.highlightColor") { value("#FFF0C2") }
        }
        save(input(""", "highlightColor":"#f8e6fb" """)).andExpect {
            status { isOk() }
            jsonPath("$.surfaceColor") { value("#D8E8FC") }
            jsonPath("$.highlightColor") { value("#F8E6FB") }
        }
        mvc.get("/v1/tenants/lindenstadt/config").andExpect {
            jsonPath("$.branding.surfaceColor") { value("#D8E8FC") }
            jsonPath("$.branding.highlightColor") { value("#F8E6FB") }
        }
        mvc.get("/v1/tenants/demo/config").andExpect {
            jsonPath("$.branding.surfaceColor") { value("#C8F1ED") }
            jsonPath("$.branding.highlightColor") { value("#FFE36B") }
        }
    }

    @Test fun `invalid or dark surface colors cannot change a municipality profile`() {
        for (field in listOf("surfaceColor", "highlightColor")) {
            for (color in listOf("#000000", "#123456", "#abc", "url(example)", "#GGGGGG")) {
                save(input(""", "$field":"$color" """)).andExpect { status { isBadRequest() } }
            }
        }
        mvc.get("/v1/tenants/lindenstadt/config").andExpect {
            jsonPath("$.branding.surfaceColor") { value("#C8F1ED") }
            jsonPath("$.branding.highlightColor") { value("#FFE36B") }
        }
    }
}
