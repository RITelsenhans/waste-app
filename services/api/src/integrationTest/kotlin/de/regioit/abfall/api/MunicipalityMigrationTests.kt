package de.regioit.abfall.api

import org.flywaydb.core.Flyway
import org.junit.jupiter.api.Test
import org.springframework.jdbc.datasource.SingleConnectionDataSource
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.assertEquals

class MunicipalityMigrationTests {
    @Test
    fun `upgrade from deployed V12 preserves inherited defaults and explicit saved choices`() {
        for (hasSavedProfile in listOf(false, true)) {
            val url = "jdbc:h2:mem:migration-${UUID.randomUUID()};MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE"
            DriverManager.getConnection(url, "sa", "").use { connection ->
                val dataSource = SingleConnectionDataSource(connection, true)
                Flyway
                    .configure()
                    .dataSource(dataSource)
                    .target("12")
                    .load()
                    .migrate()
                connection.createStatement().use { statement ->
                    if (hasSavedProfile) {
                        statement.executeUpdate(
                            "update municipality_feature set enabled = false where tenant_id = 'demo' and feature_key = 'calendar'",
                        )
                        statement.executeUpdate(
                            """
                            insert into content_audit_event
                                (id, tenant_id, content_type, content_id, action, actor_label, occurred_at)
                            values ('saved-profile', 'demo', 'municipality', 'demo', 'updated', 'Pilot-Test', current_timestamp)
                            """.trimIndent(),
                        )
                    }
                    Flyway
                        .configure()
                        .dataSource(dataSource)
                        .load()
                        .migrate()
                    statement.executeQuery("select count(*) from municipality_feature where tenant_id = 'demo'").use { result ->
                        result.next()
                        assertEquals(if (hasSavedProfile) 9 else 0, result.getInt(1))
                    }
                    if (hasSavedProfile) {
                        statement
                            .executeQuery(
                                "select enabled from municipality_feature where tenant_id = 'demo' and feature_key = 'calendar'",
                            ).use { result ->
                                result.next()
                                assertEquals(false, result.getBoolean(1))
                            }
                    }
                    statement.executeQuery("select count(*) from municipality_feature where tenant_id = 'lindenstadt'").use { result ->
                        result.next()
                        assertEquals(9, result.getInt(1))
                    }
                }
            }
        }
    }
}
