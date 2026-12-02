package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.task.AssignedTaskFilter
import solutions.maham.core.task.TaskActiveStatus
import solutions.maham.core.task.TaskApprovalFilter
import solutions.maham.core.task.TaskDayFilter
import solutions.maham.core.task.TaskDayStatusFilter
import solutions.maham.core.task.TaskDayUpdateRequest
import solutions.maham.core.task.TaskListFilter
import solutions.maham.core.task.TaskListQuery
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskPenaltyFilter
import solutions.maham.core.task.TaskPenaltyQuery
import solutions.maham.core.task.TaskPenaltyRequest
import solutions.maham.core.task.TaskRequest
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.task.UploadedDocument
import solutions.maham.core.task.isSiteAssignee

/** The requests of the task screens, against a scripted server. */
class TaskRepositoryTest {

    private val server = MockWebServer()
    private lateinit var tasks: TaskRepository

    @Before
    fun setUp() {
        server.start()
        tasks = DefaultTaskRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    @Test
    fun tasks_sendTheFilterAsTheServerReadsIt() = runBlocking {
        server.enqueue(ok("[]", total = 0))

        tasks.tasks(
            2,
            10,
            TaskListQuery(
                workforce = TaskWorkforce.SITE_SUPERVISORS,
                search = "gate",
                filter = TaskListFilter(
                    type = TaskType.WEEKLY,
                    site = SiteOption(id = "site-1"),
                    employee = EmployeeOption(id = "g-1"),
                    active = TaskActiveStatus.INACTIVE,
                    awaitingApproval = true,
                    fromDate = LocalDate.of(2026, 12, 1),
                    toDate = LocalDate.of(2026, 12, 31),
                ),
            ),
        )

        val request = server.takeRequest()
        assertEquals("/api/task/get-task", request.url.encodedPath)
        assertEquals(
            mapOf(
                "page" to "2", "limit" to "10", "search" to "gate", "guardId" to "g-1", "siteId" to "site-1",
                "startDate" to "2026-12-01", "endDate" to "2026-12-31", "type" to "2", "userType" to "8", "status" to "2",
                "pendingApproval" to "0",
            ),
            request.url.parameters(),
        )
    }

    @Test
    fun tasks_aListOpenedForOneSiteKeepsIt_andTheExportNamesTheSiteAsTheServerDoes() = runBlocking {
        server.enqueue(ok("[]"))
        server.enqueue(MockResponse.Builder().code(200).body(Buffer().write(byteArrayOf(1, 2, 3))).build())

        val query = TaskListQuery(workforce = TaskWorkforce.EMPLOYEES, fixedSiteId = "site-9")
        tasks.tasks(1, 10, query)
        val bytes = tasks.exportTasks(query, ExportFormat.PDF)

        assertEquals(mapOf("page" to "1", "limit" to "10", "siteId" to "site-9", "userType" to "5"), server.takeRequest().url.parameters())
        val export = server.takeRequest()
        assertEquals("/api/task/export-task-summary", export.url.encodedPath)
        assertEquals(mapOf("siteManagementId" to "site-9", "userType" to "5", "exportType" to "2"), export.url.parameters())
        assertArrayEquals(byteArrayOf(1, 2, 3), bytes)
    }

    @Test
    fun tasks_readTheAssigneeTheCreatorAndTheFiles() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"t-1","title":"Patrol","type":2,"status":1,"priority":"4","userType":8,"siteSupervisorId":"ss-1",
                     "daysOfWeek":[0,"3",9],"hasStartedScheduledTasks":true,"pendingApprovalCount":"2",
                     "siteSupervisor":{"_id":"ss-1","name":"Sara","isActive":1},
                     "createdBy":"u-1",
                     "scheduleObj":{"_id":"s-1","isDeleted":1,"fromDate":"2026-12-01T00:00:00.000Z","siteInfo":{"name":"North"}},
                     "taskDocument":[{"_id":"doc-1","name":"brief.pdf","fileUrl":"document/brief.pdf","fileSize":"10"}]},
                    {"_id":"t-2","guard":{"_id":"g-1","name":"Omar"},"createdBy":{"_id":"u-2","name":"Aisha"}}]""",
                total = 2,
            ),
        )

        val page = tasks.tasks(1, 10, TaskListQuery())
        val (supervisorTask, employeeTask) = page.items

        assertEquals(2, page.total)
        assertTrue(supervisorTask.isSiteAssignee)
        assertEquals("Sara", supervisorTask.assignee?.name)
        assertEquals("u-1", supervisorTask.createdBy?.id)
        assertEquals(listOf(0, 3, 9), supervisorTask.daysOfWeek)
        assertEquals(4, supervisorTask.priority)
        assertEquals(2, supervisorTask.pendingApprovalCount)
        assertEquals("North", supervisorTask.scheduleObj?.siteInfo?.name)
        assertEquals(10, supervisorTask.documents.single().fileSize)
        assertEquals("Aisha", employeeTask.createdBy?.name)
        assertEquals("Omar", employeeTask.assignee?.name)
    }

    @Test
    fun taskDays_sendTheStatusAndApprovalFilter_includingIncomplete() = runBlocking {
        server.enqueue(ok("[]"))
        server.enqueue(ok("[]"))

        tasks.taskDays("t-1", 1, 10, TaskDayFilter(status = TaskDayStatusFilter.INCOMPLETE, approval = TaskApprovalFilter.APPROVED))
        tasks.taskDays("t-1", 1, 10, TaskDayFilter(status = TaskDayStatusFilter.COMPLETED, fromDate = LocalDate.of(2026, 12, 1)))

        val first = server.takeRequest()
        assertEquals("/api/task/get-task-details", first.url.encodedPath)
        assertEquals(mapOf("taskId" to "t-1", "page" to "1", "limit" to "10", "status" to "incomplete", "isApproved" to "1"), first.url.parameters())
        assertEquals(mapOf("taskId" to "t-1", "page" to "1", "limit" to "10", "status" to "3", "startDate" to "2026-12-01"), server.takeRequest().url.parameters())
    }

    @Test
    fun taskDays_readTheAttemptsTheHistoryAndThePenalty() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"d-1","status":5,"isApproved":0,"skipReason":null,"halfDayLeave":true,"deadlineAt":"2026-12-02T18:00:00.000Z",
                     "incompletePenaltyDecision":1,"incompletePenaltyAmount":"7.5","isSalaryReleasedForTaskMonth":false,
                     "attempts":[{"attemptNumber":1,"status":3,"rescheduleReason":"Wrong gate",
                                  "statusHistory":[{"status":3,"note":"Done","documents":["day/a.jpg"],"changedAt":"2026-12-01T09:00:00.000Z"}]},
                                 {"attemptNumber":2,"status":1,"statusHistory":[]}],
                     "task":{"_id":"t-1","title":"Patrol","userType":5,"createdBy":{"_id":"u-1","name":"Aisha"}},
                     "guard":{"_id":"g-1","name":"Omar"},
                     "schedule":{"_id":"s-1","toDate":"2026-12-31T00:00:00.000Z"},
                     "taskDocuments":[{"fileUrl":"document/brief.pdf"}]}]""",
            ),
        )

        val day = tasks.taskDays("t-1", 1, 10, TaskDayFilter()).items.single()

        assertEquals(TaskStatus.RESCHEDULED.value, day.status)
        assertEquals(Instant.parse("2026-12-02T18:00:00Z"), day.deadlineAt)
        assertEquals(7.5, day.incompletePenaltyAmount)
        assertEquals(listOf("day/a.jpg"), day.attempts.first().statusHistory.single().documents)
        assertEquals("Wrong gate", day.attempts.first().rescheduleReason)
        assertEquals("u-1", day.task?.createdBy?.id)
        assertEquals("Omar", day.guard?.name)
        assertNull(day.skipReason)
    }

    @Test
    fun assignedDays_andOneDay() = runBlocking {
        server.enqueue(ok("[]"))
        server.enqueue(ok("""{"_id":"d-1","status":2,"visibleToAssignee":true}"""))

        tasks.assignedDays(1, 10, "gate", AssignedTaskFilter(type = TaskType.DAILY, status = TaskStatus.IN_PROGRESS, awaitingApproval = true))
        val day = tasks.assignedDay("d-1")

        val list = server.takeRequest()
        assertEquals("/api/task/get-scheduled-task", list.url.encodedPath)
        assertEquals(
            mapOf("page" to "1", "limit" to "10", "search" to "gate", "type" to "1", "status" to "2", "isApproved" to "0"),
            list.url.parameters(),
        )
        val one = server.takeRequest()
        assertEquals("/api/task/schedule-task-details?scheduledTaskId=d-1", one.target)
        assertEquals(2, day.status)
        assertEquals(true, day.visibleToAssignee)
    }

    @Test
    fun save_postsTheTaskWithoutEmptyMembers() = runBlocking {
        server.enqueue(ok("{}"))

        tasks.save(
            TaskRequest(
                title = "Patrol",
                userType = 5,
                guardId = "g-1",
                scheduleId = "s-1",
                description = "Walk the fence",
                startDate = "2026-12-05",
                type = 3,
                priority = 2,
                taskDocument = listOf(UploadedDocument("document/a.jpg", "a.jpg", 10, "document")),
            ),
        )

        val request = server.takeRequest()
        request.assertCall("POST", "/api/task/task-add-update")
        request.assertBody(
            """{"title":"Patrol","userType":5,"guardId":"g-1","scheduleId":"s-1","description":"Walk the fence",
                "startDate":"2026-12-05","type":3,"priority":2,
                "taskDocument":[{"path":"document/a.jpg","name":"a.jpg","size":10,"type":"document"}],"removeTaskDocument":[]}""",
        )
    }

    @Test
    fun theDecisionsOnADay_putTheirOwnBodies() = runBlocking {
        repeat(3) { server.enqueue(ok("{}")) }

        tasks.approveDay("d-1")
        tasks.rescheduleDay("d-1", "The gate was locked", "2026-12-09")
        tasks.cancelSkippedDay("d-1")

        server.takeRequest().run {
            assertCall("PUT", "/api/task/approve-scheduled-task")
            assertBody("""{"scheduledTaskId":"d-1","isApproved":1}""")
        }
        server.takeRequest().assertBody(
            """{"scheduledTaskId":"d-1","isApproved":0,"rescheduleReason":"The gate was locked","rescheduleDate":"2026-12-09"}""",
        )
        server.takeRequest().assertBody("""{"scheduledTaskId":"d-1","cancelSkipped":true}""")
    }

    @Test
    fun deletes_nameTheRecordInTheQuery() = runBlocking {
        server.enqueue(ok("{}"))
        server.enqueue(ok("{}"))

        tasks.deleteTask("t-1")
        tasks.deleteDay("d-1")

        server.takeRequest().assertCall("DELETE", "/api/task/delete-task?_id=t-1")
        server.takeRequest().assertCall("DELETE", "/api/task/delete-scheduled-task?_id=d-1")
    }

    @Test
    fun updateDay_andThePenaltyOfADay() = runBlocking {
        server.enqueue(ok("{}"))
        server.enqueue(ok("{}"))

        tasks.updateDay(TaskDayUpdateRequest(taskId = "d-1", type = 1, status = 2))
        tasks.applyPenalty(TaskPenaltyRequest("d-1", "g-1", 7.5, "Not done", "opt-1", latitude = 29.3, longitude = 47.9))

        server.takeRequest().run {
            assertCall("PUT", "/api/task/guard/update-task")
            assertBody("""{"taskId":"d-1","type":1,"status":2}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/penalties")
            assertBody(
                """{"scheduledTaskId":"d-1","guardId":"g-1","penaltyAmount":7.5,"comments":"Not done","penaltyOptionId":"opt-1",
                    "latitude":29.3,"longitude":47.9}""",
            )
        }
    }

    @Test
    fun taskPenalties_andTheirRevoke() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"d-1","incompletePenaltyDecision":1,"incompletePenaltyAmount":5,"guard":{"_id":"g-1","name":"Omar"},
                     "task":{"_id":"t-1","title":"Patrol"},"decidedBy":{"_id":"u-1","name":"Aisha"}}]""",
            ),
        )
        server.enqueue(ok("{}"))

        val row = tasks.taskPenalties(
            1,
            10,
            TaskPenaltyQuery(
                workforce = TaskWorkforce.SITE_SUPERVISORS,
                search = "omar",
                filter = TaskPenaltyFilter(decision = TaskPenaltyDecision.REVOKED, fromDate = LocalDate.of(2026, 1, 1)),
            ),
        ).items.single()
        tasks.revokeTaskPenalty("d-1", "Wrong person")

        assertEquals(
            mapOf("page" to "1", "limit" to "10", "decision" to "3", "startDate" to "2026-01-01", "search" to "omar", "assigneeUserType" to "8"),
            server.takeRequest().url.parameters(),
        )
        assertEquals("Patrol", row.task?.title)
        assertEquals("Aisha", row.decidedBy?.name)
        server.takeRequest().run {
            assertCall("POST", "/api/task/incomplete-task-penalties/revoke")
            assertBody("""{"scheduledTaskId":"d-1","revokeReason":"Wrong person"}""")
        }
    }

    @Test
    fun theLists_ofSchedulesSupervisorsAndOptions() = runBlocking {
        server.enqueue(ok("""[{"scheduleId":"s-1","label":"North | 01-Dec-2026 → 31-Dec-2026","fromDate":"2026-12-01T00:00:00.000Z"}]"""))
        server.enqueue(ok("""[{"_id":"ss-1","name":"Sara","email":"sara@example.com","isActive":1}]"""))
        server.enqueue(ok("""[{"_id":"opt-1","title":{"en":"Late","ar":"تأخير"},"amount":"5"}]"""))

        assertEquals("s-1", tasks.activeSchedules("g-1").single().scheduleId)
        assertEquals("Sara", tasks.siteSupervisors().single().name)
        val option = tasks.activePenaltyOptions().single()

        server.takeRequest().assertCall("GET", "/api/task/active-schedules?guardId=g-1")
        server.takeRequest().assertCall("GET", "/api/site-supervisor/list?isActive=1")
        server.takeRequest().assertCall("GET", "/api/penalty-options/active?isPermission=true")
        assertEquals("تأخير", option.displayName("ar"))
        assertEquals(5.0, option.amount)
    }
}
