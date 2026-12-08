package solutions.maham.core.repository

import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import solutions.maham.core.broadcast.BroadcastRecipients
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.EmailAttachmentDraft
import solutions.maham.core.broadcast.EmailDraft
import solutions.maham.core.broadcast.NotificationDraft
import solutions.maham.core.broadcast.SentEmailQuery
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.settings.AppLanguage

/** The requests of the notifications and emails sent from Settings, against a scripted server. */
class BroadcastRepositoryTest {

    private val server = MockWebServer()
    private lateinit var repository: BroadcastRepository

    @Before
    fun setUp() {
        server.start()
        repository = DefaultBroadcastRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    @Test
    fun theChoices_comeFromTheirLists_withoutPaging() = runBlocking {
        server.enqueue(ok("""[{"_id":"guard","roleName":"Guard","roleCode":"guard"},{"roleName":"No id"}]"""))
        server.enqueue(ok("""[{"_id":"s-1","name":"Gate","email":"gate@example.com"}]"""))
        server.enqueue(ok("""[{"_id":"sv-1","name":"Sara"}]"""))
        server.enqueue(ok("""[{"_id":"g-1","name":"Ali","email":"ali@example.com"},{"name":"Lost"}]"""))
        server.enqueue(ok("""[{"_id":"g-2","name":"Omar"}]"""))

        assertEquals(listOf("guard"), repository.roles().map { it.roleCode })
        assertEquals("gate@example.com", repository.sites().single().email)
        assertEquals("Sara", repository.supervisors().single().name)
        assertEquals(listOf("g-1"), repository.employees(activeOnly = true).map { it.id })
        assertEquals(listOf("g-2"), repository.employees(activeOnly = false).map { it.id })

        server.takeRequest().assertCall("GET", "/api/send-notification/roles")
        server.takeRequest().assertCall("GET", "/api/site/site-list?isPermission=true&isActive=1")
        server.takeRequest().assertCall("GET", "/api/site-supervisor/list?page=0&limit=10")
        server.takeRequest().assertCall("GET", "/api/gaurd/guard-list?isPermission=true&isActive=1")
        server.takeRequest().assertCall("GET", "/api/gaurd/guard-list?isPermission=true")
    }

    @Test
    fun theNotificationList_readsEachLanguage_andOldSiteRecordsAsSupervisors() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"n-1","targetType":"site","title":"Drill","description":"Old text",
                |"contents":{"ar":{"title":"تمرين","description":"نص"},"hi":"broken"},
                |"selectedTargets":[{"id":"sv-1","name":"Sara"},"odd"],"recipients":[{"_id":"u-1","name":"Sara"}],
                |"recipientCount":"2","createdAt":"2026-12-07T08:00:00.000Z"},{"title":"No id"}]
                """.trimMargin(),
                total = 1,
            ),
        )

        val page = repository.notifications(1, 20, " drill ")

        server.takeRequest().assertCall("GET", "/api/send-notification/list?page=1&limit=20&search=drill")
        val notification = page.items.single()
        assertEquals(BroadcastTarget.SITE_SUPERVISOR, notification.target)
        assertEquals("تمرين", notification.title("ar"))
        assertEquals("Drill", notification.title("hi"))
        assertEquals("Old text", notification.description("en"))
        assertEquals(listOf("Sara"), notification.selectedTargets.map { it.name })
        assertEquals(2, notification.recipientCount)
        assertEquals(Instant.parse("2026-12-07T08:00:00Z"), notification.createdAt)
    }

    @Test
    fun sendingAndResending_sendOnlyTheListOfTheAudience() = runBlocking {
        repeat(3) { server.enqueue(ok("{}")) }
        val titles = AppLanguage.entries.associateWith { "Fire drill ${it.code}" }
        val texts = AppLanguage.entries.associateWith { "Meet at the gate ${it.code}" }

        repository.sendNotification(NotificationDraft(BroadcastRecipients(BroadcastTarget.COMPANY, roleCodes = listOf("guard")), titles, texts))
        repository.sendNotification(NotificationDraft(BroadcastRecipients(BroadcastTarget.SITE_SUPERVISOR, siteIds = listOf("sv-1")), titles, texts))
        repository.resendNotification("n-1")

        val contents = AppLanguage.entries.joinToString(",") {
            """"${it.code}":{"title":"Fire drill ${it.code}","description":"Meet at the gate ${it.code}"}"""
        }
        server.takeRequest().run {
            assertCall("POST", "/api/send-notification/send")
            assertBody("""{"targetType":"company","roleIds":["guard"],"contents":{$contents}}""")
        }
        server.takeRequest().assertBody("""{"targetType":"site_supervisor","siteIds":["sv-1"],"contents":{$contents}}""")
        server.takeRequest().run {
            assertCall("POST", "/api/send-notification/resend")
            assertBody("""{"notificationId":"n-1"}""")
        }
    }

    @Test
    fun theEmailList_isFiltered_andAnEmailCarriesItsFiles() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"e-1","targetType":"employee","subject":"Pay","contents":{"en":{"subject":"Pay day","description":"<p>Hi</p>"}},
                |"attachments":[{"fileUrl":"send-email/a.pdf","name":"a.pdf","fileSize":"12"}]}]
                """.trimMargin(),
            ),
        )
        server.enqueue(ok("{}"))

        val email = repository.emails(1, 10, SentEmailQuery(search = "pay", target = BroadcastTarget.EMPLOYEE, fromDate = "2026-12-01", toDate = "2026-12-07")).items.single()
        repository.sendEmail(
            EmailDraft(
                BroadcastRecipients(BroadcastTarget.EMPLOYEE, employeeIds = listOf("g-1")),
                subjects = AppLanguage.entries.associateWith { "Pay day" },
                descriptions = AppLanguage.entries.associateWith { "<p>Hi</p>" },
                attachments = listOf(EmailAttachmentDraft("send-email/a.pdf", "a.pdf", "application/pdf", 12)),
            ),
        )

        server.takeRequest().assertCall(
            "GET",
            "/api/send-email/list?page=1&limit=10&search=pay&targetType=guard&fromDate=2026-12-01&toDate=2026-12-07",
        )
        assertEquals(BroadcastTarget.EMPLOYEE, email.target)
        assertEquals("Pay day", email.subject("en"))
        assertEquals("Pay", email.subject("ar"))
        assertEquals("send-email/a.pdf", email.attachments.single().storedPath)
        assertEquals("a.pdf", email.attachments.single().displayName)
        val contents = AppLanguage.entries.joinToString(",") { """"${it.code}":{"subject":"Pay day","description":"<p>Hi</p>"}""" }
        server.takeRequest().run {
            assertCall("POST", "/api/send-email/send")
            assertBody(
                """{"targetType":"guard","guardIds":["g-1"],"contents":{$contents},
                |"attachments":[{"path":"send-email/a.pdf","fileName":"a.pdf","mimeType":"application/pdf","size":12}]}
                """.trimMargin(),
            )
        }
    }
}
