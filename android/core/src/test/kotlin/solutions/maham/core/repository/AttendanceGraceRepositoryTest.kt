package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfig
import solutions.maham.core.grace.GraceConfigDraft
import solutions.maham.core.grace.GraceGroupAssignment
import solutions.maham.core.grace.GraceGroupMember
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery

class AttendanceGraceRepositoryTest {

    private val server = MockWebServer()
    private lateinit var grace: AttendanceGraceRepository
    private lateinit var supervisors: SiteSupervisorRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        grace = DefaultAttendanceGraceRepository(client)
        supervisors = DefaultSiteSupervisorRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String = "{}", total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    @Test
    fun theBaseline_isReadForTheWorkforce() = runBlocking {
        server.enqueue(ok("""{"configId":"cfg-1","lateCheckInTime":"10","earlyCheckOutTime":5,"sourceType":"COMPANY"}"""))

        val baseline = grace.baseline(GraceWorkforce.SITE_SUPERVISORS)

        server.takeRequest().run {
            assertEquals("GET", method)
            assertEquals("/api/grace-config/baseline", url.encodedPath)
            assertEquals(mapOf("assigneeUserType" to "8"), url.parameters())
        }
        assertEquals(CompanyGraceBaseline("cfg-1", 10, 5, "COMPANY"), baseline)
    }

    @Test
    fun aBaselineWithoutASavedRule_fallsBackToFifteenMinutes() = runBlocking {
        server.enqueue(ok("""{"configId":null,"sourceType":"DEFAULT"}"""))

        val baseline = grace.baseline(GraceWorkforce.EMPLOYEES)

        assertEquals(CompanyGraceBaseline(null, 15, 15, "DEFAULT"), baseline)
    }

    @Test
    fun theSiteRules_askForTheShownSitesOnly_andReadPopulatedIds() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"r-1","scopeType":"SITE","lateCheckInTime":7,"earlyCheckOutTime":3,"siteManagmentId":{"_id":"s-1","name":"Gate"}},
                   {"scopeType":"SITE","siteManagmentId":"s-2"}]""",
            ),
        )

        val rules = grace.siteConfigs(listOf("s-1", "s-2"), GraceWorkforce.EMPLOYEES)

        server.takeRequest().run {
            assertEquals("/api/grace-config", url.encodedPath)
            assertEquals(mapOf("siteManagmentIds" to "s-1,s-2", "limit" to "2", "assigneeUserType" to "5"), url.parameters())
        }
        assertEquals("a rule without an id is skipped", listOf(GraceConfig("r-1", GraceScope.SITE, 7, 3, siteId = "s-1")), rules)
    }

    @Test
    fun thePersonalRules_askByGuardIds() = runBlocking {
        server.enqueue(ok("""[{"_id":"r-2","scopeType":"GUARD","lateCheckInTime":20,"earlyCheckOutTime":0,"guardId":"p-1"}]"""))

        val rules = grace.personConfigs(listOf("p-1"), GraceWorkforce.SITE_SUPERVISORS)

        server.takeRequest().run {
            assertEquals(mapOf("guardIds" to "p-1", "limit" to "1", "assigneeUserType" to "8"), url.parameters())
        }
        assertEquals(GraceScope.PERSON, rules.single().scope)
        assertEquals("p-1", rules.single().personId)
    }

    @Test
    fun aNewRule_sendsOnlyTheTargetOfItsScope() = runBlocking {
        repeat(4) { server.enqueue(ok()) }

        grace.createConfig(GraceConfigDraft(GraceScope.COMPANY, 10, 5, GraceWorkforce.EMPLOYEES))
        grace.createConfig(GraceConfigDraft(GraceScope.SITE, 1, 2, GraceWorkforce.EMPLOYEES, targetId = "s-1"))
        grace.createConfig(GraceConfigDraft(GraceScope.GROUP, 3, 4, GraceWorkforce.SITE_SUPERVISORS, targetId = "g-1"))
        grace.createConfig(GraceConfigDraft(GraceScope.PERSON, 0, 240, GraceWorkforce.SITE_SUPERVISORS, targetId = "p-1"))

        server.takeRequest().run {
            assertCall("POST", "/api/grace-config")
            assertBody("""{"scopeType":"COMPANY","lateCheckInTime":10,"earlyCheckOutTime":5,"assigneeUserType":5}""")
        }
        server.takeRequest().assertBody(
            """{"scopeType":"SITE","lateCheckInTime":1,"earlyCheckOutTime":2,"assigneeUserType":5,"siteManagmentId":"s-1"}""",
        )
        server.takeRequest().assertBody(
            """{"scopeType":"GROUP","lateCheckInTime":3,"earlyCheckOutTime":4,"assigneeUserType":8,"guardGroupId":"g-1"}""",
        )
        server.takeRequest().assertBody(
            """{"scopeType":"GUARD","lateCheckInTime":0,"earlyCheckOutTime":240,"assigneeUserType":8,"guardId":"p-1"}""",
        )
    }

    @Test
    fun aRule_isChangedAndDeletedByItsId() = runBlocking {
        repeat(2) { server.enqueue(ok()) }

        grace.updateConfig("r-1", 12, 8)
        grace.deleteConfig("r-1")

        server.takeRequest().run {
            assertCall("PUT", "/api/grace-config/r-1")
            assertBody("""{"lateCheckInTime":12,"earlyCheckOutTime":8}""")
        }
        server.takeRequest().assertCall("DELETE", "/api/grace-config/r-1")
    }

    @Test
    fun aRuleTheTargetAlreadyHas_isRefusedWithTheServersText() {
        server.enqueue(jsonResponse(409, """{"message":"A grace config already exists for this target"}"""))

        val refused = failureOf<ApiException.Http> {
            grace.createConfig(GraceConfigDraft(GraceScope.SITE, 1, 2, GraceWorkforce.EMPLOYEES, targetId = "s-1"))
        }

        assertEquals(409, refused.status)
        assertEquals("A grace config already exists for this target", refused.serverMessage)
    }

    @Test
    fun thePreview_readsWhereTheRuleComesFrom() = runBlocking {
        server.enqueue(
            ok(
                """{"lateCheckInTime":9,"earlyCheckOutTime":4,"sourceType":"GROUP","sourceId":"g-1","inherited":true,
                   "sourceName":"Night Team","guardName":"Omar","siteName":"Gate","groupName":"Night Team","siteSource":"SCHEDULE"}""",
            ),
        )

        val preview = grace.preview("p-1")

        server.takeRequest().assertCall("GET", "/api/grace-config/resolve/p-1")
        assertEquals(9, preview.lateCheckInTime)
        assertEquals("GROUP", preview.sourceType)
        assertTrue(preview.inherited)
        assertEquals("Omar", preview.personName)
        assertEquals("Gate", preview.siteName)
        assertEquals("SCHEDULE", preview.siteSource)
    }

    @Test
    fun theGroups_sendThePageSearchAndWorkforce_andReadTheirRule() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"g-1","name":"Night","description":"Patrol","memberCount":2,"guardIds":["p-1",{"_id":"p-2"}],
                     "graceConfig":{"_id":"r-3","scopeType":"GROUP","lateCheckInTime":5,"earlyCheckOutTime":6,"guardGroupId":"g-1"}},
                   {"_id":"g-2","name":"Day","graceConfig":null}]""",
                total = 12,
            ),
        )

        val page = grace.groups(2, 10, " night ", GraceWorkforce.SITE_SUPERVISORS)

        server.takeRequest().run {
            assertEquals("/api/guard-groups", url.encodedPath)
            assertEquals(mapOf("page" to "2", "limit" to "10", "assigneeUserType" to "8", "search" to "night"), url.parameters())
        }
        assertEquals(12, page.total)
        val night = page.groups.first()
        assertEquals(listOf("p-1", "p-2"), night.memberIds)
        assertEquals(GraceConfig("r-3", GraceScope.GROUP, 5, 6, groupId = "g-1"), night.graceConfig)
        assertNull(page.groups.last().graceConfig)
    }

    @Test
    fun oneGroup_isReadWithItsMembers_andTheAssignmentsOfEveryone() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"g-1","name":"Night","members":[{"_id":"p-1","name":"Omar","email":"omar@example.com","guardNumber":"G-7"},"p-2"]}""",
            ),
        )
        server.enqueue(ok("""[{"guardId":"p-1","groupId":"g-1","groupName":"Night"},{"guardId":"p-3","groupId":"g-2","groupName":"Day"}]"""))

        val detail = grace.group("g-1")
        val assignments = grace.assignments()

        server.takeRequest().assertCall("GET", "/api/guard-groups/g-1")
        server.takeRequest().assertCall("GET", "/api/guard-groups/assignments")
        assertEquals(listOf(GraceGroupMember("p-1", "Omar", "omar@example.com", "G-7"), GraceGroupMember("p-2")), detail.members)
        assertEquals(GraceGroupAssignment("p-3", "g-2", "Day"), assignments.last())
    }

    @Test
    fun aGroupThatCannotBeRead_isAnInvalidAnswer() {
        server.enqueue(ok("""{"name":"No id"}"""))

        failureOf<ApiException.InvalidResponse> { grace.group("g-1") }
    }

    @Test
    fun aGroup_isCreatedForTheWorkforce_renamedAndGivenItsMembers() = runBlocking {
        repeat(4) { server.enqueue(ok()) }

        grace.createGroup("Night", "Patrol", GraceWorkforce.SITE_SUPERVISORS)
        grace.updateGroup("g-1", "Night Team", "")
        grace.updateMembers("g-1", listOf("p-1", "p-2"))
        grace.deleteGroup("g-1")

        server.takeRequest().run {
            assertCall("POST", "/api/guard-groups")
            assertBody("""{"name":"Night","description":"Patrol","assigneeUserType":8}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/guard-groups/g-1")
            assertBody("""{"name":"Night Team","description":""}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/guard-groups/g-1/members")
            assertBody("""{"guardIds":["p-1","p-2"]}""")
        }
        server.takeRequest().assertCall("DELETE", "/api/guard-groups/g-1")
    }

    @Test
    fun theSupervisorPicker_skipsThePermissionCheckOfTheSupervisorList() = runBlocking {
        server.enqueue(ok("[]", total = 0))

        supervisors.supervisors(1, 10, SiteSupervisorQuery(isActive = 1, skipsPermissionCheck = true))

        server.takeRequest().run {
            assertEquals(mapOf("page" to "1", "limit" to "10", "isActive" to "1", "isPermission" to "true"), url.parameters())
        }
        assertFalse("off unless asked for", SiteSupervisorQuery().skipsPermissionCheck)
    }
}
