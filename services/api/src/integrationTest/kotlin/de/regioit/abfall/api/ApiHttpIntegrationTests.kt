package de.regioit.abfall.api

import org.hamcrest.Matchers.matchesPattern
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.http.MediaType
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.patch
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import tools.jackson.databind.ObjectMapper
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@SpringBootTest(classes = [ApiApplication::class])
@AutoConfigureMockMvc
@ActiveProfiles("integration")
class ApiHttpIntegrationTests {
    private val adminToken = "integration-admin-token-0000000000000000000000000000000000"

    @Autowired
    lateinit var mockMvc: MockMvc

    @Autowired
    lateinit var objectMapper: ObjectMapper

    @Autowired
    lateinit var jdbc: JdbcClient

    @Test
    fun `readiness endpoint reports ready in UTC`() {
        mockMvc
            .get("/v1/health/ready")
            .andExpect {
                status { isOk() }
                content { contentTypeCompatibleWith(MediaType.APPLICATION_JSON) }
                jsonPath("$.status") { value("ready") }
                jsonPath("$.checkedAt") {
                    value(matchesPattern("^\\d{4}-\\d{2}-\\d{2}T.*Z$"))
                }
            }
    }

    @Test
    fun `mobile pilot origin can read the public API`() {
        val response =
            mockMvc
                .get("/v1/addresses/search") {
                    header("Origin", "capacitor://localhost")
                    param("tenantId", "demo")
                    param("q", "Musterstraße 12")
                }.andExpect {
                    status { isOk() }
                    jsonPath("$[0].id") { value("demo-musterstrasse-12") }
                }.andReturn()
                .response

        assertEquals("capacitor://localhost", response.getHeader("Access-Control-Allow-Origin"))
    }

    @Test
    fun `monitoring is protected and removes only expired technical records`() {
        mockMvc
            .get("/v1/monitoring/summary")
            .andExpect { status { isForbidden() } }

        jdbc
            .sql(
                """
                insert into outbox_event
                    (id, aggregate_type, aggregate_id, event_type, payload, created_at,
                     published_at, attempt_count, next_attempt_at)
                values
                    ('integration-expired-outbox', 'case', 'integration', 'test', '{}',
                     '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z', 0,
                     '2026-01-01T00:00:00Z')
                """.trimIndent(),
            ).update()

        mockMvc
            .post("/v1/monitoring/maintenance") {
                header(
                    "X-Monitoring-Token",
                    "integration-monitor-token-00000000000000000000000000000000",
                )
            }.andExpect {
                status { isOk() }
                jsonPath("$.status") { value("completed") }
                jsonPath("$.deletedOutboxEvents") { value(1) }
                jsonPath("$.deletedTotal") { value(1) }
            }

        mockMvc
            .get("/v1/monitoring/summary") {
                header(
                    "X-Monitoring-Token",
                    "integration-monitor-token-00000000000000000000000000000000",
                )
            }.andExpect {
                status { isOk() }
                jsonPath("$.status") { value("ready") }
                jsonPath("$.release.provider") { value("local") }
                jsonPath("$.release.javaVersion") { exists() }
                jsonPath("$.release.springBootVersion") { value("4.1.0") }
                jsonPath("$.release.kotlinVersion") { value("2.4.10") }
                jsonPath("$.statistics.upcomingCollectionEvents") { exists() }
                jsonPath("$.lastMaintenance.status") { value("completed") }
            }
    }

    @Test
    fun `demo tenant configuration is exposed`() {
        mockMvc
            .get("/v1/tenants/demo/config")
            .andExpect {
                status { isOk() }
                content { contentTypeCompatibleWith(MediaType.APPLICATION_JSON) }
                jsonPath("$.tenantId") { value("demo") }
                jsonPath("$.branding.primaryColor") { value("#C8102E") }
                jsonPath("$.enabledFeatures.home") { value(true) }
                jsonPath("$.enabledFeatures.calendar") { value(true) }
                jsonPath("$.enabledFeatures.defectCases") { value(true) }
            }
    }

    @Test
    fun `unknown tenant returns problem details`() {
        mockMvc
            .get("/v1/tenants/unknown/config")
            .andExpect {
                status { isNotFound() }
                content { contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON) }
                jsonPath("$.type") { value("/problems/tenant-not-found") }
                jsonPath("$.title") { value("Mandant nicht gefunden") }
            }
    }

    @Test
    fun `phase one content can be searched and stays consistent`() {
        mockMvc
            .get("/v1/addresses/search") {
                param("tenantId", "demo")
                param("q", "Muster")
            }.andExpect {
                status { isOk() }
                jsonPath("$[0].id") { value("demo-musterstrasse-12") }
            }

        val collections =
            mockMvc
                .get("/v1/addresses/demo-musterstrasse-12/collections") {
                    param("tenantId", "demo")
                }.andExpect {
                    status { isOk() }
                    jsonPath("$[0].wasteTypeLabel") { exists() }
                    jsonPath("$[0].status") { exists() }
                }.andReturn()
        val today = LocalDate.now(ZoneId.of("Europe/Berlin"))
        val collectionTree = objectMapper.readTree(collections.response.contentAsString)
        val collectionDates =
            (0 until collectionTree.size()).map { index ->
                LocalDate.parse(collectionTree[index]["effectiveDate"].asText())
            }
        assertTrue(collectionDates.isNotEmpty())
        assertTrue(collectionDates.all { !it.isBefore(today) })
        assertEquals(collectionDates.sorted(), collectionDates)

        mockMvc
            .get("/v1/waste-guide/search") {
                param("tenantId", "demo")
                param("q", "Akku")
            }.andExpect {
                status { isOk() }
                jsonPath("$[0].name") { value("Batterien") }
            }

        mockMvc
            .get("/v1/sites") {
                param("tenantId", "demo")
            }.andExpect {
                status { isOk() }
                jsonPath("$[0].latitude") { exists() }
                jsonPath("$[0].longitude") { exists() }
            }
    }

    @Test
    fun `admin endpoints reject missing and invalid service tokens`() {
        mockMvc
            .get("/v1/admin/notices") { param("tenantId", "demo") }
            .andExpect {
                status { isUnauthorized() }
                content { contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON) }
                jsonPath("$.type") { value("/problems/admin-authentication-required") }
            }

        mockMvc
            .get("/v1/admin/notices") {
                param("tenantId", "demo")
                header("X-Pilot-Admin-Token", "invalid-admin-token-00000000000000")
            }.andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `admin can correct list and delete a notice`() {
        val created =
            mockMvc
                .post("/v1/admin/notices") {
                    header("X-Pilot-Admin-Token", adminToken)
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {
                          "tenantId":"demo",
                          "addressId":null,
                          "noticeType":"service",
                          "title":"Falscher Titel",
                          "body":"Dieser Text wird korrigiert.",
                          "priority":"info",
                          "validFrom":"2026-08-01T00:00:00Z",
                          "validUntil":"2026-09-01T00:00:00Z"
                        }
                        """.trimIndent()
                }.andExpect { status { isCreated() } }
                .andReturn()
        val id = objectMapper.readTree(created.response.contentAsString)["id"].asText()

        mockMvc
            .put("/v1/admin/notices/$id") {
                header("X-Pilot-Admin-Token", adminToken)
                contentType = MediaType.APPLICATION_JSON
                content =
                    """
                    {
                      "tenantId":"demo",
                      "addressId":null,
                      "noticeType":"service",
                      "title":"Korrigierter Titel",
                      "body":"Der Hinweis ist nun richtig.",
                      "priority":"warning",
                      "validFrom":"2026-08-01T00:00:00Z",
                      "validUntil":"2026-09-01T00:00:00Z"
                    }
                    """.trimIndent()
            }.andExpect {
                status { isOk() }
                jsonPath("$.title") { value("Korrigierter Titel") }
            }

        mockMvc
            .get("/v1/admin/notices") {
                header("X-Pilot-Admin-Token", adminToken)
                param("tenantId", "demo")
            }.andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '$id')].title") { value("Korrigierter Titel") }
            }

        mockMvc
            .delete("/v1/admin/notices/$id") {
                header("X-Pilot-Admin-Token", adminToken)
                param("tenantId", "demo")
            }.andExpect { status { isNoContent() } }
    }

    @Test
    fun `draft content stays private until publication and changes are audited`() {
        val created =
            mockMvc
                .post("/v1/admin/notices") {
                    header("X-Pilot-Admin-Token", adminToken)
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {
                          "tenantId":"demo",
                          "addressId":null,
                          "noticeType":"service",
                          "title":"Noch nicht freigegeben",
                          "body":"Dieser Hinweis beginnt als Entwurf.",
                          "priority":"info",
                          "validFrom":"2020-01-01T00:00:00Z",
                          "validUntil":"2099-12-31T23:59:59Z",
                          "publicationStatus":"draft"
                        }
                        """.trimIndent()
                }.andExpect {
                    status { isCreated() }
                    jsonPath("$.publicationStatus") { value("draft") }
                }.andReturn()
        val id = objectMapper.readTree(created.response.contentAsString)["id"].asText()

        mockMvc
            .get("/v1/notices") { param("tenantId", "demo") }
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '$id')]") { isEmpty() }
            }

        mockMvc
            .get("/v1/admin/notices") {
                header("X-Pilot-Admin-Token", adminToken)
                param("tenantId", "demo")
            }.andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '$id')].publicationStatus") { value("draft") }
            }

        mockMvc
            .put("/v1/admin/notices/$id") {
                header("X-Pilot-Admin-Token", adminToken)
                contentType = MediaType.APPLICATION_JSON
                content =
                    """
                    {
                      "tenantId":"demo",
                      "addressId":null,
                      "noticeType":"service",
                      "title":"Jetzt freigegeben",
                      "body":"Dieser Hinweis ist veröffentlicht.",
                      "priority":"info",
                      "validFrom":"2020-01-01T00:00:00Z",
                      "validUntil":"2099-12-31T23:59:59Z",
                      "publicationStatus":"published"
                    }
                    """.trimIndent()
            }.andExpect {
                status { isOk() }
                jsonPath("$.publicationStatus") { value("published") }
            }

        mockMvc
            .get("/v1/notices") { param("tenantId", "demo") }
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '$id')].title") { value("Jetzt freigegeben") }
            }

        mockMvc
            .get("/v1/admin/content-audit") {
                header("X-Pilot-Admin-Token", adminToken)
                param("tenantId", "demo")
            }.andExpect {
                status { isOk() }
                jsonPath("$[?(@.contentId == '$id')].action") {
                    value(org.hamcrest.Matchers.hasItems("created", "published"))
                }
            }

        mockMvc
            .delete("/v1/admin/notices/$id") {
                header("X-Pilot-Admin-Token", adminToken)
                param("tenantId", "demo")
            }.andExpect { status { isNoContent() } }
    }

    @Test
    fun `defect submission is idempotent and status can be updated`() {
        val body =
            """
            {
              "tenantId": "demo",
              "category": "illegal-dumping",
              "address": "Musterstraße 12, 52062 Demo-Stadt",
              "description": "Neben dem Depotcontainer liegen mehrere Säcke.",
              "occurredAt": "2026-07-31T12:00:00Z",
              "contactEmail": "pilot@example.invalid",
              "consent": true,
              "attachmentNames": ["fundstelle.jpg"]
            }
            """.trimIndent()

        val first =
            mockMvc
                .post("/v1/cases/defects") {
                    header("Idempotency-Key", "integration-defect-0001")
                    contentType = MediaType.APPLICATION_JSON
                    content = body
                }.andExpect {
                    status { isCreated() }
                    jsonPath("$.reference") { value(matchesPattern("^DEMO-[A-F0-9]{20}$")) }
                    jsonPath("$.status") { value("received") }
                }.andReturn()
                .response.contentAsString

        val repeated =
            mockMvc
                .post("/v1/cases/defects") {
                    header("Idempotency-Key", "integration-defect-0001")
                    contentType = MediaType.APPLICATION_JSON
                    content = body
                }.andExpect { status { isOk() } }
                .andReturn()
                .response.contentAsString
        assertEquals(first, repeated)

        val created = objectMapper.readTree(first)
        val reference = created["reference"].asText()
        val accessToken = created["accessToken"].asText()

        mockMvc
            .get("/v1/cases/$reference") {
                param("accessToken", accessToken)
            }.andExpect {
                status { isOk() }
                jsonPath("$.events[0].status") { value("received") }
            }

        mockMvc
            .patch("/v1/admin/cases/$reference/status") {
                header("X-Pilot-Admin-Token", adminToken)
                contentType = MediaType.APPLICATION_JSON
                content = """{"status":"in-review","publicLabel":"Die Meldung wird geprüft."}"""
            }.andExpect {
                status { isOk() }
                jsonPath("$.status") { value("in-review") }
                jsonPath("$.events[1].publicLabel") { value("Die Meldung wird geprüft.") }
            }
    }

    @Test
    fun `bulk waste order reserves a slot`() {
        mockMvc
            .get("/v1/bulk-waste/slots") {
                param("tenantId", "demo")
                param("addressId", "demo-musterstrasse-12")
            }.andExpect {
                status { isOk() }
                jsonPath("$[0].remainingCapacity") { value(7) }
            }

        val created =
            mockMvc
                .post("/v1/bulk-waste/orders") {
                    header("Idempotency-Key", "integration-bulk-0001")
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {
                          "tenantId": "demo",
                          "addressId": "demo-musterstrasse-12",
                          "slotId": "slot-2026-08-18-am",
                          "pickupAddress": "  Beispielweg 42, 52062 Aachen  ",
                          "items": [{"itemTypeId":"furniture","quantity":2}],
                          "contactEmail": null,
                          "consent": true
                        }
                        """.trimIndent()
                }.andExpect {
                    status { isCreated() }
                    jsonPath("$.status") { value("received") }
                }.andReturn()
                .response.contentAsString
        val reference = objectMapper.readTree(created).get("reference").asText()
        val accessToken = objectMapper.readTree(created).get("accessToken").asText()
        assertEquals(
            "Beispielweg 42, 52062 Aachen",
            jdbc
                .sql(
                    "select b.pickup_address from bulk_waste_order b join case_record c on c.id = b.case_id where c.public_reference = :reference",
                ).param("reference", reference)
                .query(String::class.java)
                .single(),
        )
        mockMvc.get("/v1/cases/$reference") { param("accessToken", accessToken) }.andExpect {
            status { isOk() }
            jsonPath("$.summary") { value(org.hamcrest.Matchers.containsString("Beispielweg 42, 52062 Aachen")) }
        }
    }

    @Test
    fun `recycling access showcase runs through entry and exit`() {
        val plannedArrival = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS)
        val created =
            mockMvc
                .post("/v1/recycling-access/requests") {
                    header("Idempotency-Key", "integration-access-0001")
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {
                          "tenantId":"demo",
                          "siteId":"site-north",
                          "plannedArrivalAt":"$plannedArrival",
                          "wasteType":"electronics",
                          "itemDescription":"Fernseher",
                          "identificationMethod":"license-plate",
                          "syntheticLicensePlate":"DEMO-TV-22",
                          "syntheticDataConfirmed":true
                        }
                        """.trimIndent()
                }.andExpect {
                    status { isCreated() }
                    jsonPath("$.reference") { value(matchesPattern("^DEMO-Z-[A-F0-9]{12}$")) }
                    jsonPath("$.credential") { value("DEMO-TV-22") }
                    jsonPath("$.status") { value("authorized") }
                    jsonPath("$.gateState") { value("closed") }
                    jsonPath("$.nextSimulationEvent") { value("arrival-scan") }
                }.andReturn()
                .response.contentAsString

        val access = objectMapper.readTree(created)
        val reference = access["reference"].asText()
        val accessToken = access["accessToken"].asText()
        val sequence =
            listOf(
                Triple("arrival-scan", "entry-granted", "open-entry"),
                Triple("entry-confirmed", "on-site", "closed"),
                Triple("exit-scan", "exit-granted", "open-exit"),
                Triple("exit-confirmed", "completed", "closed"),
            )
        sequence.forEachIndexed { index, (eventType, statusValue, gateState) ->
            mockMvc
                .post("/v1/recycling-access/requests/$reference/simulation-events") {
                    header("Idempotency-Key", "integration-access-event-${index + 1}")
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {
                          "accessToken":"$accessToken",
                          "eventType":"$eventType",
                          "credential":"DEMO-TV-22"
                        }
                        """.trimIndent()
                }.andExpect {
                    status { isOk() }
                    jsonPath("$.status") { value(statusValue) }
                    jsonPath("$.gateState") { value(gateState) }
                    jsonPath("$.events.length()") { value(index + 2) }
                }
        }
    }

    @Test
    fun `recycling access rejects a real-looking license plate`() {
        val plannedArrival = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS)
        mockMvc
            .post("/v1/recycling-access/requests") {
                header("Idempotency-Key", "integration-access-invalid-0001")
                contentType = MediaType.APPLICATION_JSON
                content =
                    """
                    {
                      "tenantId":"demo",
                      "siteId":"site-north",
                      "plannedArrivalAt":"$plannedArrival",
                      "wasteType":"electronics",
                      "itemDescription":"Fernseher",
                      "identificationMethod":"license-plate",
                      "syntheticLicensePlate":"AC-AB-123",
                      "syntheticDataConfirmed":true
                    }
                    """.trimIndent()
            }.andExpect {
                status { isBadRequest() }
                jsonPath("$.detail") { value("Das synthetische Kennzeichen muss mit 'DEMO-' beginnen.") }
            }
    }

    @Test
    fun `monitoring removes only its recent marked recycling access`() {
        val plannedArrival = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS)
        val created =
            mockMvc
                .post("/v1/recycling-access/requests") {
                    header("Idempotency-Key", "integration-quality-access-0001")
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {
                          "tenantId":"demo",
                          "siteId":"site-north",
                          "plannedArrivalAt":"$plannedArrival",
                          "wasteType":"electronics",
                          "itemDescription":"Fernseher",
                          "identificationMethod":"license-plate",
                          "syntheticLicensePlate":"DEMO-QA-INTEGRATION",
                          "syntheticDataConfirmed":true
                        }
                        """.trimIndent()
                }.andExpect {
                    status { isCreated() }
                }.andReturn()
                .response.contentAsString
        val reference = objectMapper.readTree(created)["reference"].asText()

        mockMvc
            .post("/v1/monitoring/quality-agent/recycling-access-cleanup") {
                header(
                    "X-Monitoring-Token",
                    "integration-monitor-token-00000000000000000000000000000000",
                )
                contentType = MediaType.APPLICATION_JSON
                content =
                    """
                    {
                      "reference":"$reference",
                      "syntheticCredential":"DEMO-QA-INTEGRATION"
                    }
                    """.trimIndent()
            }.andExpect {
                status { isOk() }
                jsonPath("$.status") { value("completed") }
                jsonPath("$.reference") { value(reference) }
                jsonPath("$.deletedEvents") { value(1) }
                jsonPath("$.deletedIdempotencyRecords") { value(1) }
                jsonPath("$.deletedRequests") { value(1) }
                jsonPath("$.deletedTotal") { value(3) }
            }

        val remaining =
            jdbc
                .sql("select count(*) from recycling_access_request where public_reference = :reference")
                .param("reference", reference)
                .query(Int::class.java)
                .single()
        assertEquals(0, remaining)

        mockMvc
            .post("/v1/monitoring/quality-agent/recycling-access-cleanup") {
                header(
                    "X-Monitoring-Token",
                    "integration-monitor-token-00000000000000000000000000000000",
                )
                contentType = MediaType.APPLICATION_JSON
                content =
                    """
                    {
                      "reference":"DEMO-Z-ABCDEF123456",
                      "syntheticCredential":"DEMO-TV-22"
                    }
                    """.trimIndent()
            }.andExpect {
                status { isOk() }
                jsonPath("$.status") { value("blocked") }
                jsonPath("$.deletedTotal") { value(0) }
            }
    }
}
