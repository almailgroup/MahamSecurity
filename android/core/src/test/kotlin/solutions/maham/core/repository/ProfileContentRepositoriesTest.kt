package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.bulletin.BulletinFileBody
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.bulletin.BulletinListQuery
import solutions.maham.core.bulletin.BulletinRequest
import solutions.maham.core.feedback.FeedbackRequest
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.PersonRef
import solutions.maham.core.model.ProfileChange
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.note.NoteFileBody
import solutions.maham.core.note.NoteQuery
import solutions.maham.core.note.NoteRequest
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.core.profile.AccountProfileBody
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.ProfileChangeRequestBody
import solutions.maham.core.profileupdate.ProfileUpdateFilter
import solutions.maham.core.profileupdate.ProfileUpdateQuery
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/**
 * The requests behind the own profile, profile update requests, account delete requests, notes,
 * news, announcements and feedback, against a scripted server.
 */
class ProfileContentRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var bulletins: BulletinRepository
    private lateinit var feedback: FeedbackRepository
    private lateinit var deletions: AccountDeleteRequestRepository
    private lateinit var updates: ProfileUpdateRequestRepository
    private lateinit var notes: NoteRepository
    private lateinit var profiles: ProfileRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        bulletins = DefaultBulletinRepository(client)
        feedback = DefaultFeedbackRepository(client)
        deletions = DefaultAccountDeleteRequestRepository(client)
        updates = DefaultProfileUpdateRequestRepository(client)
        notes = DefaultNoteRepository(client)
        profiles = DefaultProfileRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String = "{}", total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    // News and announcements

    @Test
    fun bulletins_askForTheCompanysNewsWithTheAudienceUnderBothNamesAndTheInactiveStatus() = runBlocking {
        server.enqueue(ok("[]", total = 0))

        bulletins.bulletins(
            BulletinKind.NEWS,
            2,
            10,
            BulletinListQuery(PolicyListType.CREATED, search = "gate", filter = PolicyFilter(PolicyAudience.EMPLOYEE, PolicyStatusFilter.INACTIVE)),
        )

        val request = server.takeRequest()
        assertEquals("GET", request.method)
        assertEquals("/api/news/get-news", request.url.encodedPath)
        assertEquals(
            mapOf("page" to "2", "limit" to "10", "type" to "created", "status" to "2", "userType" to "5", "visibleTo" to "5", "search" to "gate"),
            request.url.parameters(),
        )
    }

    @Test
    fun bulletins_readTheAnnouncementsAddressedToTheCallerWithTheirFilesAndSender() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"a-1","title":{"en":"Eid","ar":"عيد"},"description":{"en":"<p>Closed</p>"},"targetType":3,
                   "roleCodes":["all"],"status":2,"createdAt":"2026-11-20T08:00:00.000Z",
                   "createdBy":{"_id":"u-1","name":"Maham Co","userType":3},
                   "document":[{"_id":"d-1","name":"rota.pdf","fileUrl":"announcement/rota.pdf","fileType":"document","fileSize":2048}]}]""",
                total = 1,
            ),
        )

        val item = bulletins.bulletins(BulletinKind.ANNOUNCEMENT, 1, 10, BulletinListQuery(PolicyListType.ASSIGNED)).items.single()

        val request = server.takeRequest()
        assertEquals("/api/announcements/get-announcements", request.url.encodedPath)
        assertEquals(mapOf("page" to "1", "limit" to "10", "type" to "assigned", "status" to "all"), request.url.parameters())
        assertEquals("عيد", item.title.resolve("ar"))
        assertEquals(listOf("all"), item.roleCodes)
        assertEquals(false, item.isActive)
        assertEquals("Maham Co", item.createdBy?.name)
        assertEquals(Instant.parse("2026-11-20T08:00:00Z"), item.createdAt)
        assertEquals(AttachedFile(id = "d-1", name = "rota.pdf", fileUrl = "announcement/rota.pdf", fileType = "document", fileSize = 2048), item.documents.single())
    }

    @Test
    fun bulletins_saveSendsTheFlutterBodyToEachList() = runBlocking {
        server.enqueue(ok())
        server.enqueue(ok())
        val request = BulletinRequest(
            id = "n-1",
            title = mapOf("en" to "Title"),
            description = mapOf("en" to "<p>Text</p>"),
            targetType = 3,
            roleCodes = listOf("all"),
            documents = listOf(BulletinFileBody(fileUrl = "news/a.pdf", name = "a.pdf", fileType = "document", fileSize = 10)),
        )

        bulletins.save(BulletinKind.NEWS, request)
        bulletins.save(BulletinKind.ANNOUNCEMENT, request.copy(id = null, roleCodes = null, targetType = 5, documents = emptyList()))

        server.takeRequest().run {
            assertCall("POST", "/api/news/add-update-news")
            assertBody(
                """{"_id":"n-1","title":{"en":"Title"},"description":{"en":"<p>Text</p>"},"targetType":3,"roleCodes":["all"],
                   "document":[{"fileUrl":"news/a.pdf","name":"a.pdf","fileType":"document","fileSize":10}]}""",
            )
        }
        server.takeRequest().run {
            assertCall("POST", "/api/announcements/add-update-announcement")
            assertBody("""{"title":{"en":"Title"},"description":{"en":"<p>Text</p>"},"targetType":5,"document":[]}""")
        }
    }

    @Test
    fun bulletins_statusAndDeleteNameTheItemAsEachListDoes() = runBlocking {
        repeat(4) { server.enqueue(ok()) }

        bulletins.toggleStatus(BulletinKind.NEWS, "n-1")
        bulletins.delete(BulletinKind.NEWS, "n-1")
        bulletins.toggleStatus(BulletinKind.ANNOUNCEMENT, "a-1")
        bulletins.delete(BulletinKind.ANNOUNCEMENT, "a-1")

        server.takeRequest().assertCall("PATCH", "/api/news/news-status?newsId=n-1")
        server.takeRequest().assertCall("DELETE", "/api/news/delete-news?newsId=n-1")
        server.takeRequest().assertCall("PATCH", "/api/announcements/announcement-status?announcementId=a-1")
        server.takeRequest().assertCall("DELETE", "/api/announcements/delete-announcement?announcementId=a-1")
    }

    // Feedback

    @Test
    fun feedback_isSentEncryptedWithItsNumbers() = runBlocking {
        server.enqueue(ok())

        feedback.send(FeedbackRequest(rating = 4, topic = 3, description = "Crash on start", date = "2026-12-02"))

        server.takeRequest().run {
            assertCall("POST", "/api/feedback/add-feedback")
            assertNull(headers["env"])
            assertBody("""{"rating":4,"topic":3,"description":"Crash on start","date":"2026-12-02"}""")
        }
    }

    // Account delete requests

    @Test
    fun accountDeletions_listOneTypeAndReadTheSteps() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"r-1","userId":"g-1","name":"Omar","requesterUserType":5,"siteName":"North Gate","status":1,
                   "companyStatus":1,"siteStatus":2,"accountDeleteReason":"Leaving","createdAt":"2026-11-01T10:00:00.000Z"}]""",
                total = 1,
            ),
        )

        val row = deletions.requests(1, 10, "omar", 5).items.single()

        assertEquals(mapOf("page" to "1", "limit" to "10", "search" to "omar", "requesterUserType" to "5"), server.takeRequest().url.parameters())
        assertEquals("Omar", row.name)
        assertEquals(2, row.siteStatus)
        assertEquals("Leaving", row.accountDeleteReason)
    }

    @Test
    fun accountDeletions_approveAndRejectSendTheirStatus() = runBlocking {
        server.enqueue(ok())
        server.enqueue(ok())

        deletions.approve("r-1")
        deletions.reject("r-1", "Still employed")

        server.takeRequest().run {
            assertCall("POST", "/api/user/account-delete-request-approval-reject")
            assertBody("""{"requestId":"r-1","status":2}""")
        }
        server.takeRequest().assertBody("""{"requestId":"r-1","status":3,"rejectReason":"Still employed"}""")
    }

    // Profile update requests

    @Test
    fun profileUpdates_sendTheFilterAndTheDaysUnderBothNames() = runBlocking {
        server.enqueue(ok("[]", total = 0))

        updates.requests(
            1,
            10,
            ProfileUpdateQuery(
                search = "omar",
                filter = ProfileUpdateFilter(
                    companyStatus = ProfileUpdateStatus.PENDING,
                    siteStatus = ProfileUpdateStatus.ESCALATED,
                    site = SiteOption(id = "s-1", name = "North Gate"),
                    fromDate = LocalDate.of(2026, 11, 1),
                    toDate = LocalDate.of(2026, 11, 30),
                ),
            ),
        )

        assertEquals(
            mapOf(
                "page" to "1", "limit" to "10", "companyStatus" to "0", "siteStatus" to "3", "siteId" to "s-1", "search" to "omar",
                "fromDate" to "2026-11-01", "toDate" to "2026-11-30", "startDate" to "2026-11-01", "endDate" to "2026-11-30",
            ),
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun profileUpdates_readTheChangesInTheOrderOfTheServersModel() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"p-1","guardId":{"_id":"g-1","name":"Omar"},"siteManagementId":{"_id":"s-1","name":"North Gate"},
                   "siteActionBy":{"_id":"u-9","name":"Sara","userType":8},
                   "experience":{"currentValue":2,"requestedValue":5},
                   "presentAddress":{"currentValue":null,"requestedValue":{"fullAddress":"Block 4, Salmiya","country":"Kuwait"}},
                   "name":{"currentValue":"Omar","requestedValue":"Omar Hassan"},
                   "nationalityId":{"currentValue":"c-1","requestedValue":"c-2"},
                   "siteStatus":1,"companyStatus":0,"status":0,"createdAt":"2026-11-02T09:00:00.000Z"}]""",
            ),
        )

        val request = updates.requests(1, 10, ProfileUpdateQuery()).items.single()

        assertEquals(PersonRef(id = "g-1", name = "Omar"), request.employee)
        assertEquals("North Gate", request.site?.name)
        assertEquals(
            listOf(
                ProfileChange("name", "Omar", "Omar Hassan"),
                ProfileChange("presentAddress", null, "Block 4, Salmiya"),
                ProfileChange("experience", "2", "5"),
            ),
            request.changes,
        )
        assertEquals(ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ofSite(request.siteStatus))
        assertEquals(ProfileUpdateStatus.PENDING, ProfileUpdateStatus.ofCompany(request.companyStatus))
    }

    @Test
    fun profileUpdates_oneRequestIsReadWithoutTheUsualWrapper() = runBlocking {
        server.enqueue(jsonResponse(200, """{"_id":"p-1","guardId":{"_id":"g-1","name":"Omar"},"gender":{"currentValue":"male","requestedValue":"female"},"companyStatus":2,"rejectionReason":"Wrong"}"""))

        val request = updates.request("p-1")

        assertEquals("/api/profile-update-requests/p-1", server.takeRequest().url.encodedPath)
        assertEquals(listOf(ProfileChange("gender", "male", "female")), request.changes)
        assertEquals("Wrong", request.rejectionReason)
    }

    @Test
    fun profileUpdates_approveAndRejectSendTheAction() = runBlocking {
        server.enqueue(ok())
        server.enqueue(ok())

        updates.approve("p-1")
        updates.reject("p-1", "The photo is not clear")

        server.takeRequest().run {
            assertCall("PUT", "/api/profile-update-requests/p-1/action")
            assertBody("""{"action":1}""")
        }
        server.takeRequest().assertBody("""{"action":2,"rejectionReason":"The photo is not clear"}""")
    }

    // Notes

    @Test
    fun notes_askForOneTabOfOneSite() = runBlocking {
        server.enqueue(ok("""[{"_id":"n-1","title":"Gate","createdBy":{"_id":"u-1","name":"Sara","userType":8},"createdByType":8,"siteName":"North Gate"}]"""))

        val note = notes.notes(1, 10, NoteQuery(userType = 8, siteId = "s-1", search = "gate")).items.single()

        assertEquals(mapOf("page" to "1", "limit" to "10", "search" to "gate", "userType" to "8", "siteId" to "s-1"), server.takeRequest().url.parameters())
        assertEquals("u-1", note.creatorId)
        assertEquals("North Gate", note.siteName)
    }

    @Test
    fun notes_saveSendsTheFilesUnderBothNamesAndDeleteNamesTheNote() = runBlocking {
        server.enqueue(ok())
        server.enqueue(ok())

        notes.save(
            NoteRequest(
                noteId = "n-1",
                title = "Gate",
                description = "Locked",
                date = "2026-12-01T21:00:00Z",
                documents = listOf(NoteFileBody("document/a.pdf", "document/a.pdf", "a.pdf", 12, "document")),
            ),
        )
        notes.delete("n-1")

        server.takeRequest().run {
            assertCall("POST", "/api/note/note-add-update")
            assertBody(
                """{"noteId":"n-1","title":"Gate","description":"Locked","date":"2026-12-01T21:00:00Z",
                   "document":[{"path":"document/a.pdf","fileUrl":"document/a.pdf","name":"a.pdf","size":12,"type":"document"}]}""",
            )
        }
        server.takeRequest().assertCall("DELETE", "/api/note/delete-note?noteId=n-1")
    }

    // Own profile

    @Test
    fun profile_savesTheAccountAndAsksForAnEmployeesChanges() = runBlocking {
        server.enqueue(ok())
        server.enqueue(ok())

        profiles.updateProfile(AccountProfileBody(name = "Sara", email = "new@example.com", emailToken = "t-3"))
        profiles.requestChanges(ProfileChangeRequestBody(name = "Omar Hassan", experience = 5))

        server.takeRequest().run {
            assertCall("PUT", "/api/user/update-personal-profile")
            assertBody("""{"name":"Sara","email":"new@example.com","emailToken":"t-3"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/profile-update-requests")
            assertBody("""{"name":"Omar Hassan","experience":5}""")
        }
    }

    @Test
    fun profile_credentialCodesGoToTheCurrentThenTheNewValue() = runBlocking {
        server.enqueue(ok("""{"token":"t-1","verifyType":2}"""))
        server.enqueue(ok("""{"token":"t-3","verifyType":3}"""))

        assertEquals("t-1", profiles.sendCodeToCurrent(CredentialKind.MOBILE))
        assertEquals("t-3", profiles.sendCodeToNew(CredentialKind.MOBILE, "t-2", "+965 51234567"))

        server.takeRequest().run {
            assertCall("POST", "/api/user/send-otp-old-cred")
            assertBody("""{"type":1}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/user/change-credential")
            assertBody("""{"type":1,"token":"t-2","mobile":"+965 51234567"}""")
        }
    }

    @Test
    fun profile_anAnswerWithoutATokenIsRefused() {
        server.enqueue(ok("""{"verifyType":2}"""))

        failureOf<ApiException.InvalidResponse> { profiles.sendCodeToCurrent(CredentialKind.EMAIL) }
    }

    @Test
    fun profile_readsTheNationalities() = runBlocking {
        server.enqueue(ok("""[{"_id":"c-1","name":"Kuwait","nationality":"Kuwaiti"},{"_id":"c-2","name":"India","nationality":"Indian"}]"""))

        val list = profiles.nationalities()

        assertEquals("/api/countries/list-countries", server.takeRequest().url.encodedPath)
        assertEquals(listOf("Kuwaiti", "Indian"), list.map { it.nationality })
        assertTrue(list.all { it.id != null })
    }
}
