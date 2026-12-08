package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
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
import solutions.maham.core.instruction.InstructionDraft
import solutions.maham.core.instruction.InstructionQuery
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.scheduling.CompanyScheduleQuery
import solutions.maham.core.scheduling.PeriodChangeDraft
import solutions.maham.core.scheduling.ScheduleDraft
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.shifting.ShiftingDraft
import solutions.maham.core.shifting.ShiftingQuery

/** The requests of shifts, instructions, schedules and availability, against a scripted server. */
class PlanningRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var shiftings: ShiftingRepository
    private lateinit var instructions: InstructionRepository
    private lateinit var schedules: CompanyScheduleRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        shiftings = DefaultShiftingRepository(client)
        instructions = DefaultInstructionRepository(client)
        schedules = DefaultCompanyScheduleRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null, message: String = "ok") = encryptedResponse(
        """{"message":"$message","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    // Shifts

    @Test
    fun theShiftList_sendsThePageAndFilters_andReadsTheSite() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"sh-1","shiftName":"Morning","startTime":"08:00","endTime":"16:30","isActive":1,
                |"site":{"_id":"s-1","name":"Gate","isActive":1,"isDeleted":0}},{"shiftName":"No id"}]""".trimMargin(),
                total = 3,
            ),
        )

        val page = shiftings.shiftings(2, 10, ShiftingQuery(search = "morning", isActive = 1, siteId = "s-1"))

        server.takeRequest().run {
            assertEquals("/api/shifting/shift-list", url.encodedPath)
            assertEquals(
                mapOf("isPermission" to "true", "page" to "2", "limit" to "10", "search" to "morning", "isActive" to "1", "siteId" to "s-1"),
                url.parameters(),
            )
        }
        val shift = page.items.single()
        assertEquals("sh-1", shift.id)
        assertEquals("s-1", shift.siteId)
        assertTrue(shift.isActiveShift)
        assertEquals(3, page.total)
    }

    @Test
    fun aSitesActiveShifts_areReadWhole() = runBlocking {
        server.enqueue(ok("""[{"_id":"sh-1","shiftName":"Evening"}]"""))

        val shifts = shiftings.activeShiftings("s-1")

        server.takeRequest().run {
            assertEquals("/api/shifting/shift-list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "isActive" to "1", "siteId" to "s-1"), url.parameters())
        }
        assertEquals(listOf("sh-1"), shifts.map { it.id })
    }

    @Test
    fun aShift_isAddedChangedSwitchedAndDeleted() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }
        val draft = ShiftingDraft(siteId = "s-1", shiftName = "Morning", startTime = "08:00", endTime = "16:00")

        shiftings.create(draft)
        shiftings.update("sh-1", draft)
        shiftings.toggleStatus("sh-1")
        shiftings.delete("sh-1")

        server.takeRequest().run {
            assertCall("POST", "/api/shifting/add-shifting")
            assertBody("""{"siteManagementId":"s-1","shiftName":"Morning","startTime":"08:00","endTime":"16:00"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/shifting/update-shifting")
            assertBody("""{"siteManagementId":"s-1","shiftName":"Morning","startTime":"08:00","endTime":"16:00","shiftingId":"sh-1"}""")
        }
        server.takeRequest().assertCall("PATCH", "/api/shifting/shifting-status?shiftingId=sh-1")
        server.takeRequest().assertCall("DELETE", "/api/shifting/delete-shifting?shiftingId=sh-1")
    }

    // Instructions

    @Test
    fun theInstructionList_sendsThePageAndSite_andASitesInstructionsAreReadWhole() = runBlocking {
        server.enqueue(ok("""[{"_id":"i-1","title":"Keys","description":"<p>Lock up</p>","site":{"_id":"s-1","name":"Gate"}}]""", total = 1))
        server.enqueue(ok("""[{"_id":"i-2","title":"Radio"}]"""))

        val page = instructions.instructions(1, 10, InstructionQuery(search = "keys", siteId = "s-1"))
        val all = instructions.siteInstructions("s-1")

        server.takeRequest().run {
            assertEquals("/api/instruction/get-instruction", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "page" to "1", "limit" to "10", "search" to "keys", "siteId" to "s-1"), url.parameters())
        }
        server.takeRequest().run {
            assertEquals("/api/instruction/get-instruction", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "siteId" to "s-1"), url.parameters())
        }
        assertEquals("Keys", page.items.single().title)
        assertEquals(listOf("i-2"), all.map { it.id })
    }

    @Test
    fun anInstruction_isAddedChangedAndDeleted() = runBlocking {
        repeat(3) { server.enqueue(ok("{}")) }
        val draft = InstructionDraft(siteId = "s-1", title = "Keys", description = "<p>Lock up</p>")

        instructions.create(draft)
        instructions.update("i-1", draft)
        instructions.delete("i-1")

        server.takeRequest().run {
            assertCall("POST", "/api/instruction/create-instruction")
            assertBody("""{"site":"s-1","title":"Keys","description":"<p>Lock up</p>"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/instruction/update-instruction")
            assertBody("""{"_id":"i-1","site":"s-1","title":"Keys","description":"<p>Lock up</p>"}""")
        }
        server.takeRequest().assertCall("DELETE", "/api/instruction/delete-instruction?instructionId=i-1")
    }

    // Schedules

    @Test
    fun theScheduleList_sendsEveryFilter_andReadsTheScheduleWhole() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"sc-1","shiftId":"sh-1","assigneeId":"g-1","assigneeUserType":8,"siteManagementId":"s-1",
                |"fromDate":"2026-12-01T00:00:00.000Z","toDate":"2026-12-31T00:00:00.000Z","isCancel":1,
                |"instructions":[{"_id":"i-1","title":"Keys","description":"<p>Lock</p>"}],
                |"guard":{"name":"Sara","mobile":"555","isActive":1,"isDeleted":0},"site":{"name":"Gate","isDeleted":0},
                |"shift":{"shiftName":"Morning","startTime":"08:00","endTime":"16:00"}},{"guard":{"name":"No id"}}]""".trimMargin(),
                total = 4,
            ),
        )

        val page = schedules.schedules(
            1,
            10,
            CompanyScheduleQuery(
                search = "sara",
                isCancel = 2,
                siteId = "s-1",
                assigneeId = "g-1",
                fromDate = "2026-12-01",
                toDate = "2026-12-31",
                workforce = Workforce.SITE_SUPERVISORS,
            ),
        )

        server.takeRequest().run {
            assertEquals("/api/scheduling/scheduling-list", url.encodedPath)
            assertEquals(
                mapOf(
                    "isPermission" to "true", "page" to "1", "limit" to "10", "search" to "sara", "assigneeId" to "g-1",
                    "fromDate" to "2026-12-01", "toDate" to "2026-12-31", "assigneeUserType" to "8", "isCancel" to "2", "siteId" to "s-1",
                ),
                url.parameters(),
            )
        }
        val schedule = page.items.single()
        assertEquals("s-1", schedule.siteId)
        assertEquals(Workforce.SITE_SUPERVISORS, schedule.workforce)
        assertTrue(schedule.isActiveSchedule)
        assertEquals(Instant.parse("2026-12-01T00:00:00Z"), schedule.fromDate)
        assertEquals(listOf("i-1"), schedule.instructionIds)
        assertEquals("Morning", schedule.shift?.shiftName)
        assertEquals(4, page.total)
    }

    @Test
    fun aSupervisorsList_usesTheAssignedSchedules_withoutStatusOrSite() = runBlocking {
        server.enqueue(ok("""[{"_id":"sc-1","siteId":"s-2"}]"""))

        val page = schedules.supervisedSchedules(
            1,
            10,
            CompanyScheduleQuery(search = "x", isCancel = 1, siteId = "s-1", assigneeId = "g-1", workforce = Workforce.EMPLOYEES),
        )

        server.takeRequest().run {
            assertEquals("/api/scheduling/assigned-schedules", url.encodedPath)
            assertEquals(
                mapOf("page" to "1", "limit" to "10", "search" to "x", "assigneeId" to "g-1", "assigneeUserType" to "5"),
                url.parameters(),
            )
        }
        // An older schedule names its site under `siteId` and has no type: an employee's.
        assertEquals("s-2", page.items.single().siteId)
        assertEquals(Workforce.EMPLOYEES, page.items.single().workforce)
    }

    @Test
    fun aSchedule_isAddedChangedCancelledAndDeleted() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }
        val draft = ScheduleDraft(
            siteId = "s-1",
            shiftId = "sh-1",
            assigneeId = "g-1",
            workforce = Workforce.EMPLOYEES,
            fromDate = LocalDate.of(2026, 12, 10),
            toDate = LocalDate.of(2026, 12, 20),
            instructionIds = listOf("i-1", "i-2"),
        )

        schedules.create(draft)
        schedules.update("sc-1", draft)
        schedules.cancel("sc-1")
        schedules.delete("sc-1")

        val body = """"siteId":"s-1","shiftId":"sh-1","assigneeId":"g-1","assigneeUserType":5,"fromDate":"2026-12-10",
            |"toDate":"2026-12-20","instructions":["i-1","i-2"]""".trimMargin()
        server.takeRequest().run {
            assertCall("POST", "/api/scheduling/add-scheduling")
            assertBody("{$body}")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/scheduling/update-scheduling")
            assertBody("""{$body,"schedulingId":"sc-1"}""")
        }
        server.takeRequest().assertCall("PATCH", "/api/scheduling/cancel-scheduling?schedulingId=sc-1")
        server.takeRequest().assertCall("DELETE", "/api/scheduling/delete-scheduling?schedulingId=sc-1")
    }

    @Test
    fun aChangeOfPeriod_sendsWhatIsChosen_andKeepsTheServersSentence() = runBlocking {
        server.enqueue(ok("""{"successCount":1,"total":2}""", message = "1 of 2 schedules changed"))
        server.enqueue(ok("""{"successCount":1,"total":1}"""))

        val partial = schedules.changePeriod(
            PeriodChangeDraft(
                assigneeIds = listOf("g-1", "g-2"),
                scheduleId = null,
                siteId = "s-1",
                workforce = Workforce.EMPLOYEES,
                fromDate = LocalDate.of(2026, 12, 10),
                toDate = LocalDate.of(2026, 12, 12),
                startTime = "09:00",
                endTime = "17:00",
                shiftName = "Morning",
            ),
        )
        val whole = schedules.changePeriod(
            PeriodChangeDraft(
                assigneeIds = listOf("g-1"),
                scheduleId = "sc-1",
                siteId = "",
                workforce = Workforce.SITE_SUPERVISORS,
                fromDate = LocalDate.of(2026, 12, 10),
                toDate = LocalDate.of(2026, 12, 10),
                startTime = "22:00",
                endTime = "06:00",
                shiftName = null,
            ),
        )

        server.takeRequest().run {
            assertCall("POST", "/api/scheduling/change-period")
            assertBody(
                """{"assigneeIds":["g-1","g-2"],"assigneeUserType":5,"fromDate":"2026-12-10","toDate":"2026-12-12",
                |"startTime":"09:00","endTime":"17:00","siteId":"s-1","shiftName":"Morning"}""".trimMargin(),
            )
        }
        server.takeRequest().assertBody(
            """{"assigneeIds":["g-1"],"assigneeUserType":8,"fromDate":"2026-12-10","toDate":"2026-12-10",
            |"startTime":"22:00","endTime":"06:00","schedulingId":"sc-1"}""".trimMargin(),
        )
        assertTrue(partial.isPartial)
        assertEquals("1 of 2 schedules changed", partial.message)
        assertFalse(whole.isPartial)
    }

    @Test
    fun availability_asksForAnExactMatchOfOneKind() = runBlocking {
        server.enqueue(
            ok(
                """[{"guardId":"g-1","guardName":"Sara","daysLeft":3,"status":"busy","gapFreeDays":2,"siteName":"Gate",
                |"scheduleFrom":"2026-12-01T00:00:00.000Z","scheduleTo":"2026-12-11T00:00:00.000Z"}]""".trimMargin(),
                total = 1,
            ),
        )
        server.enqueue(ok("[]"))

        val page = schedules.availability(1, 10, "sara", "3", Workforce.EMPLOYEES)
        schedules.availability(2, 10, null, null, Workforce.SITE_SUPERVISORS)

        server.takeRequest().run {
            assertEquals("/api/scheduling/employee-availability", url.encodedPath)
            assertEquals(
                mapOf("page" to "1", "limit" to "10", "search" to "sara", "daysLeft" to "3", "exactMatch" to "true", "assigneeUserType" to "5"),
                url.parameters(),
            )
        }
        assertEquals(
            mapOf("page" to "2", "limit" to "10", "exactMatch" to "true", "assigneeUserType" to "8"),
            server.takeRequest().url.parameters(),
        )
        val person = page.items.single()
        assertEquals(3, person.daysLeft)
        assertEquals("Gate", person.siteName)
        assertEquals(Instant.parse("2026-12-11T00:00:00Z"), person.scheduleTo)
    }

    @Test
    fun sitesWithoutPeople_arePagedAndSearchedByTheServer() = runBlocking {
        server.enqueue(ok("""[{"siteManagementId":"s-1","siteName":"Gate","email":"g@x.io"},{"siteName":"No id"}]""", total = 5))
        server.enqueue(ok("[]"))

        val withoutEmployee = schedules.sitesWithoutEmployee(1, 10, "gate")
        schedules.sitesWithoutSupervisor(3, 10, " ")

        server.takeRequest().run {
            assertEquals("/api/dashboard/sites-without-assigned-guard", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "10", "search" to "gate"), url.parameters())
        }
        server.takeRequest().run {
            assertEquals("/api/dashboard/unassigned-site-managements", url.encodedPath)
            assertEquals(mapOf("page" to "3", "limit" to "10"), url.parameters())
        }
        assertEquals(listOf("s-1"), withoutEmployee.items.map { it.siteManagementId })
        assertEquals(5, withoutEmployee.total)
    }

    @Test
    fun theActiveSupervisors_areReadAsAPicker() = runBlocking {
        server.enqueue(ok("""[{"_id":"u-1","name":"Ali","email":"a@x.io","isActive":1,"sites":[{"_id":"s-1","name":"Gate"}]},{"name":"No id"}]"""))

        val supervisors = schedules.activeSupervisors()

        server.takeRequest().run {
            assertEquals("/api/site-supervisor/list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "isActive" to "1"), url.parameters())
        }
        assertEquals(listOf("u-1"), supervisors.map { it.id })
        assertNull(supervisors.single().mobile)
    }
}
