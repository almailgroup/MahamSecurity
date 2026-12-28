package solutions.maham.feature.incidents

import java.time.LocalDate
import java.time.LocalTime
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.incident.IncidentAction
import solutions.maham.core.incident.IncidentAssignTarget
import solutions.maham.core.incident.IncidentAssignmentBody
import solutions.maham.core.incident.IncidentListQuery
import solutions.maham.core.incident.IncidentMomentError
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.incident.IncidentReportTab
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.IncidentAssignee
import solutions.maham.core.model.IncidentAssignmentRecord
import solutions.maham.core.model.IncidentParty
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentResponseEntry
import solutions.maham.core.model.IncidentType
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedIncidentReportRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private suspend fun session(type: AccountType, vararg permissions: Permission): SessionManager =
    signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait", roleId = "r-own"), *permissions)

private val fire = IncidentType(id = "t-1", title = LocalizedText(mapOf("en" to "Fire")))

private val open = IncidentReport(
    id = "i-1",
    subject = "Fire",
    description = "Smoke in the lobby",
    incidentType = fire,
    createdAt = Instant.parse("2026-12-01T08:00:00Z"),
    siteId = IncidentParty(id = "s-1", name = "North"),
)

@OptIn(ExperimentalCoroutinesApi::class)
class IncidentReportListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedIncidentReportRepository()
    private val lookups = ScriptedLookupRepository()
    private val records = IncidentReportRecords()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()
    private val dashboard = ScriptedDashboardRepository()

    private suspend fun viewModel(
        type: AccountType,
        vararg permissions: Permission,
        siteId: String? = null,
        pending: Boolean = false,
    ): IncidentReportListViewModel {
        val sessionManager = session(type, *permissions)
        return IncidentReportListViewModel(
            IncidentReportsRoute(siteId, pending),
            server,
            lookups,
            records,
            pendingCountsOf(sessionManager, dashboard),
            sessionManager,
            TestTime(NOW),
            messenger,
            files,
        )
    }

    @Test
    fun `a company role needs incident_report_list before anything is loaded`() = runTest {
        assertFalse(viewModel(AccountType.COMPANY_ROLE).state.value.viewer.canView)
        assertTrue(server.queries.isEmpty())
        viewModel(AccountType.COMPANY_ROLE, Permission.INCIDENT_REPORT_LIST)
        assertEquals(IncidentListQuery(reportType = 6), server.queries.single())
    }

    @Test
    fun `a guard lists their own reports, adds, changes and deletes them`() = runTest {
        val shown = record(messenger)
        server.rows = listOf(open)
        val viewModel = viewModel(AccountType.GUARD)
        assertEquals(IncidentListQuery(), server.queries.single())
        assertTrue(viewModel.state.value.spec.canAdd)
        assertFalse(viewModel.state.value.canExport)
        assertTrue(viewModel.state.value.viewer.tabs.isEmpty())

        viewModel.add()
        assertEquals(IncidentReportListEvent.OpenForm(), viewModel.events.first())
        viewModel.edit(open)
        assertEquals(IncidentReportListEvent.OpenForm("i-1"), viewModel.events.first())
        assertEquals(open, records.report("i-1"))

        viewModel.askToDelete(open)
        viewModel.confirmDelete()
        assertTrue("delete(i-1)" in server.calls)
        assertTrue(viewModel.state.value.list.items.isEmpty())
        assertEquals(uiText(R.string.incident_report_deleted_successfully), shown.last().text)
    }

    @Test
    fun `the company switches tabs, filters by employee and exports what it sees`() = runTest {
        dashboard.answer = { DashboardSummary(pendingGuardIncidentReports = 3) }
        lookups.sites = listOf(SiteOption(id = "s-1", name = "North"))
        lookups.employees = listOf(EmployeeOption(id = "g-1", name = "Omar", email = "omar@example.com"), EmployeeOption(id = "g-2", name = "No mail"))
        server.rows = listOf(open)
        val viewModel = viewModel(AccountType.COMPANY)
        assertEquals(3, viewModel.state.value.badgeOf(IncidentReportTab.EMPLOYEE))

        viewModel.openFilter()
        viewModel.chooseSite(lookups.sites.single())
        viewModel.applyFilter()
        assertEquals("s-1", server.queries.last().siteId)

        viewModel.selectTab(IncidentReportTab.EMPLOYEE)
        assertEquals(IncidentListQuery(reportType = 5), server.queries.last())
        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertFalse(sheet.showsSite)
        assertEquals(listOf("g-1"), sheet.employees.map { it.id })
        viewModel.chooseEmployee(sheet.employees.single())
        viewModel.chooseStatus(IncidentAction.CLOSE)
        viewModel.applyFilter()
        assertEquals(IncidentListQuery(reportType = 5, status = "close", guardId = "g-1"), server.queries.last())

        viewModel.export(ExportFormat.PDF)
        assertEquals(IncidentListQuery(reportType = 5, status = "close", guardId = "g-1"), server.queries.last())
        assertEquals(1, files.saved.size)
    }

    @Test
    fun `the card actions lead to the answer, the assignment and the history`() = runTest {
        server.rows = listOf(open)
        val viewModel = viewModel(AccountType.COMPANY)
        val actions = viewModel.state.value.spec.actionsFor(open)
        assertTrue(actions.canRespond && actions.canAssign && actions.canReadHistory)
        viewModel.respond(open)
        assertEquals(IncidentReportListEvent.OpenResponse("i-1"), viewModel.events.first())
        viewModel.assign(open)
        assertEquals(IncidentReportListEvent.OpenAssign("i-1"), viewModel.events.first())
        viewModel.history(open)
        assertEquals(IncidentReportListEvent.OpenHistory("i-1"), viewModel.events.first())
        viewModel.edit(open)
        viewModel.open(open)
        assertEquals(IncidentReportListEvent.OpenDetails("i-1"), viewModel.events.first())
    }

    @Test
    fun `a site supervisor adds on their own tab and exports`() = runTest {
        server.rows = listOf(open)
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)
        assertEquals(IncidentListQuery(reportType = 8), server.queries.single())
        assertTrue(viewModel.state.value.spec.canAdd)
        assertTrue(viewModel.state.value.canExport)
        viewModel.selectTab(IncidentReportTab.EMPLOYEE)
        assertFalse(viewModel.state.value.spec.canAdd)
    }

    @Test
    fun `a list opened for one site keeps it on every tab`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, siteId = "s-9")
        assertEquals("s-9", server.queries.last().siteId)
        viewModel.selectTab(IncidentReportTab.EMPLOYEE)
        assertEquals("s-9", server.queries.last().siteId)
    }

    @Test
    fun `a list opened from a count asks for pending reports, and Clear shows everything`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, pending = true)
        assertEquals("pending", server.queries.last().status)
        assertEquals(IncidentAction.PENDING, viewModel.state.value.filter.status)

        viewModel.clearFilter()
        assertNull(viewModel.state.value.filter.status)
        assertNull(server.queries.last().status)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class IncidentReportDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    @Test
    fun `the report is read as it is now and again after a change`() = runTest {
        val server = ScriptedIncidentReportRepository().apply { rows = listOf(open) }
        val records = IncidentReportRecords()
        val viewModel = IncidentReportDetailsViewModel("i-1", server, records, session(AccountType.COMPANY), testMediaUrls, TestTime(NOW))
        assertEquals("Fire", viewModel.state.value.report?.subject)
        records.markChanged()
        assertEquals(listOf("report(i-1)", "report(i-1)"), server.calls)
    }

    @Test
    fun `a failure with nothing known is shown`() = runTest {
        val server = ScriptedIncidentReportRepository().apply { details = { throw httpFailure(404, "Incident not found") } }
        val viewModel = IncidentReportDetailsViewModel("i-1", server, IncidentReportRecords(), session(AccountType.GUARD), testMediaUrls, TestTime(NOW))
        assertNull(viewModel.state.value.report)
        assertTrue(viewModel.state.value.error != null)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class IncidentReportFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedIncidentReportRepository().apply { types = listOf(fire) }
    private val lookups = ScriptedLookupRepository()
    private val records = IncidentReportRecords()
    private val messenger = AppMessenger()
    private val place = DevicePlace(29.3, 48.0, PlaceAddress("Block 1, Kuwait City", "Block 1", "Kuwait City", "Capital", "Kuwait", ""))

    private suspend fun viewModel(type: AccountType, locator: FakeDeviceLocator, id: String? = null): IncidentReportFormViewModel {
        val sessionManager = session(type)
        return IncidentReportFormViewModel(
            id,
            server,
            lookups,
            ScriptedUploadRepository().apply { answer = { "document/photo.jpg" } },
            records,
            pendingCountsOf(sessionManager),
            locator,
            sessionManager,
            TestTime(NOW),
            testMediaUrls,
            messenger,
        )
    }

    @Test
    fun `a new report asks for the location, then sends the place, the type and the moment`() = runTest {
        val shown = record(messenger)
        val locator = FakeDeviceLocator(permission = false, place = place)
        val viewModel = viewModel(AccountType.GUARD, locator)
        assertEquals(IncidentReportFormEvent.AskLocationPermission, viewModel.events.first())
        locator.permission = true
        viewModel.onLocationPermission(granted = true)
        assertEquals("Block 1, Kuwait City", viewModel.state.value.draft.location?.fullAddress)

        viewModel.chooseType(fire)
        viewModel.subject.type("Fire")
        viewModel.description.type("Smoke in the lobby")
        viewModel.pickDay()
        assertEquals(IncidentDateStep.DAY, viewModel.state.value.dateStep)
        viewModel.chooseDay(LocalDate.of(2026, 12, 1))
        assertNull(viewModel.state.value.dateStep)
        viewModel.pickTime()
        assertEquals(IncidentDateStep.TIME, viewModel.state.value.dateStep)
        viewModel.chooseTime(LocalTime.of(9, 30))
        assertNull(viewModel.state.value.dateStep)
        viewModel.save()

        val body = server.saved.single()
        assertEquals("t-1", body.incidentTypeId)
        assertEquals("2026-12-01T06:30:00.000Z", body.incidentDate)
        assertEquals("29.3", body.latitude)
        assertNull(body.siteId)
        assertNull(body.incidentReportId)
        assertEquals(1, records.version.value)
        assertEquals(uiText(R.string.incident_report_added), shown.last().text)
    }

    @Test
    fun `a new report's Date and Time start at now on the company's clock`() = runTest {
        val state = viewModel(AccountType.GUARD, FakeDeviceLocator()).state.value
        assertEquals(LocalDate.of(2026, 12, 2), state.draft.incidentDay)
        assertEquals(LocalTime.of(13, 0), state.draft.incidentTime)
        assertNull(state.momentError)
    }

    @Test
    fun `a moment after now is refused under the Time field and nothing is sent`() = runTest {
        val viewModel = viewModel(AccountType.GUARD, FakeDeviceLocator())
        viewModel.chooseType(fire)
        viewModel.subject.type("Fire")
        viewModel.description.type("Smoke in the lobby")
        // Now is 13:00 in Kuwait.
        viewModel.chooseTime(LocalTime.of(13, 1))

        assertEquals(IncidentMomentError.FUTURE, viewModel.state.value.shownMomentError)
        assertFalse(viewModel.state.value.canSave)
        viewModel.save()
        assertTrue(server.saved.isEmpty())

        viewModel.chooseTime(LocalTime.of(12, 59))
        assertNull(viewModel.state.value.shownMomentError)
        viewModel.save()
        assertEquals("2026-12-02T09:59:00.000Z", server.saved.single().incidentDate)
    }

    @Test
    fun `a change starts at the stored moment, else at when the report was written`() = runTest {
        records.remember(open.copy(incidentDate = Instant.parse("2026-11-30T21:15:00Z")))
        val stored = viewModel(AccountType.GUARD, FakeDeviceLocator(), id = "i-1").state.value.draft
        assertEquals(LocalDate.of(2026, 12, 1), stored.incidentDay)
        assertEquals(LocalTime.of(0, 15), stored.incidentTime)

        records.remember(open)
        val older = viewModel(AccountType.GUARD, FakeDeviceLocator(), id = "i-1")
        assertEquals(LocalDate.of(2026, 12, 1), older.state.value.draft.incidentDay)
        assertEquals(LocalTime.of(11, 0), older.state.value.draft.incidentTime)
        older.save()
        assertEquals("2026-12-01T08:00:00.000Z", server.saved.single().incidentDate)
    }

    @Test
    fun `a tap on an unfinished report turns on every missing field's message and sends nothing`() = runTest {
        lookups.sites = listOf(SiteOption(id = "s-1", name = "North"), SiteOption(id = "s-2", name = "South"))
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR, FakeDeviceLocator())
        assertFalse(viewModel.state.value.canSave)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.showsAllErrors)
        assertTrue(state.draft.siteTouched && state.draft.siteMissing)
        assertNotNull("the subject says it is needed", state.draft.subjectError)
        assertNotNull("the description says it is needed", state.draft.descriptionError)
        assertTrue(server.saved.isEmpty())
    }

    @Test
    fun `a refused location leaves the warning and the report goes without it`() = runTest {
        val viewModel = viewModel(AccountType.GUARD, FakeDeviceLocator(permission = false))
        viewModel.onLocationPermission(granted = false)
        assertTrue(viewModel.state.value.locationDenied)
        assertNull(viewModel.state.value.draft.location)
    }

    @Test
    fun `a site supervisor's only site is chosen, and a short description is refused on sending`() = runTest {
        lookups.sites = listOf(SiteOption(id = "s-1", name = "North"))
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR, FakeDeviceLocator())
        assertEquals("s-1", viewModel.state.value.draft.siteId)
        viewModel.chooseType(fire)
        viewModel.subject.type("Fire")
        viewModel.description.type("Smoke")
        viewModel.save()
        assertTrue(server.saved.isEmpty())
        assertTrue(viewModel.state.value.draft.descriptionTouched)
        viewModel.description.type("Smoke in the lobby")
        viewModel.save()
        assertEquals("s-1", server.saved.single().siteId)
    }

    @Test
    fun `a change keeps the place and the stored files, and offers an inactive type`() = runTest {
        val stored = open.copy(incidentType = IncidentType(id = "t-old", title = LocalizedText(mapOf("en" to "Old"))))
        records.remember(stored)
        val locator = FakeDeviceLocator()
        val viewModel = viewModel(AccountType.GUARD, locator, id = "i-1")
        assertEquals(0, locator.lookups)
        assertEquals(listOf("t-1", "t-old"), viewModel.state.value.types.map { it.id })
        viewModel.save()
        assertEquals("i-1", server.saved.single().incidentReportId)
        assertEquals("t-old", server.saved.single().incidentTypeId)
        assertTrue("update" in server.calls)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class IncidentResponseViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedIncidentReportRepository()
    private val records = IncidentReportRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType): IncidentResponseViewModel {
        val sessionManager = session(type, Permission.INCIDENT_REPORT_LIST, Permission.INCIDENT_REPORT_ADD_EDIT_RESPONSE)
        return IncidentResponseViewModel("i-1", server, ScriptedUploadRepository(), records, pendingCountsOf(sessionManager), sessionManager, testMediaUrls, messenger)
    }

    @Test
    fun `the company changes its answer from the latest one`() = runTest {
        val shown = record(messenger)
        records.remember(open.copy(companyResponse = listOf(IncidentResponseEntry(action = "underInvestigation", response = "Looking"))))
        val viewModel = viewModel(AccountType.COMPANY)
        val draft = viewModel.state.value.draft
        assertTrue(draft.isEdit)
        assertEquals("Looking", viewModel.response.text.toString())

        viewModel.chooseAction(IncidentAction.CLOSE)
        viewModel.response.type("Resolved by the guard")
        viewModel.save()
        val (body, asSite) = server.responses.single()
        assertFalse(asSite)
        assertEquals("close", body.action)
        assertEquals("Resolved by the guard", body.response)
        assertEquals(uiText(R.string.incident_report_response_updated_successfully), shown.last().text)
        assertEquals(IncidentResponseEvent.Done, viewModel.events.first())
    }

    @Test
    fun `a site supervisor answers for the site and needs words`() = runTest {
        records.remember(open)
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)
        viewModel.save()
        assertTrue(server.responses.isEmpty())
        viewModel.response.type("On my way")
        viewModel.save()
        assertTrue(server.responses.single().second)
        assertEquals("pending", server.responses.single().first.action)
    }

    @Test
    fun `Save on an empty answer shows the answer's message and sends nothing`() = runTest {
        records.remember(open)
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)
        // The screen shows the answer's message only once it is touched.
        assertFalse("an untouched answer says nothing yet", viewModel.state.value.draft.responseTouched)

        viewModel.showAllErrors()

        assertTrue(viewModel.state.value.draft.responseTouched)
        assertNotNull(viewModel.state.value.draft.responseError)
        assertTrue(server.responses.isEmpty())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class IncidentAssignViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedIncidentReportRepository().apply {
        roles = listOf(AssignableRole(id = "r-1", roleName = "Ops", roleCode = "OPS"))
        members = mapOf("r-1" to listOf(RoleMember(id = "u-1", name = "Sara", email = "sara@example.com")))
        activeSites = listOf(SiteOption(id = "s-2", name = "South"))
    }
    private val records = IncidentReportRecords()

    private suspend fun viewModel(): IncidentAssignViewModel {
        val sessionManager = session(AccountType.COMPANY)
        return IncidentAssignViewModel("i-1", server, records, pendingCountsOf(sessionManager), AppMessenger())
    }

    @Test
    fun `members of a role are picked and sent with the role's code`() = runTest {
        records.remember(open)
        val viewModel = viewModel()
        assertFalse(viewModel.state.value.canSubmit)
        viewModel.chooseRole(server.roles.single())
        viewModel.toggleMember("u-1")
        viewModel.notes.type(" Urgent ")
        viewModel.submit()
        assertEquals(
            IncidentAssignmentBody(
                incidentReportId = "i-1",
                assignType = 4,
                roleCode = "OPS",
                assignToRoleId = "r-1",
                assignToUserIds = listOf("u-1"),
                assignmentNotes = "Urgent",
            ),
            server.assignments.single(),
        )
        assertEquals(1, records.version.value)
        assertEquals(IncidentAssignEvent.Done, viewModel.events.first())
    }

    @Test
    fun `a tap on an unfinished assignment names the missing role, then the missing members, then the site`() = runTest {
        records.remember(open.copy(siteId = null))
        val viewModel = viewModel()
        assertFalse("nothing is shown before the tap", viewModel.state.value.roleMissing)

        viewModel.showAllErrors()
        assertTrue(viewModel.state.value.roleMissing)
        viewModel.chooseRole(server.roles.single())
        assertFalse(viewModel.state.value.roleMissing)
        assertTrue(viewModel.state.value.membersMissing)
        viewModel.toggleMember("u-1")
        assertFalse(viewModel.state.value.membersMissing)

        viewModel.chooseTarget(IncidentAssignTarget.SITE_MANAGEMENT)
        assertTrue(viewModel.state.value.siteMissing)
        viewModel.chooseSite(server.activeSites.single())
        assertFalse(viewModel.state.value.siteMissing)
        assertTrue(server.assignments.isEmpty())
    }

    @Test
    fun `Site Management takes the report's own site, else the one picked`() = runTest {
        records.remember(open)
        val known = viewModel()
        known.chooseTarget(IncidentAssignTarget.SITE_MANAGEMENT)
        assertFalse("activeSites" in server.calls)
        known.submit()
        assertEquals("s-1", server.assignments.single().assignToSiteManagementId)

        records.remember(open.copy(siteId = null))
        val unknown = viewModel()
        unknown.chooseTarget(IncidentAssignTarget.SITE_MANAGEMENT)
        assertTrue("activeSites" in server.calls)
        assertFalse(unknown.state.value.canSubmit)
        unknown.chooseSite(server.activeSites.single())
        unknown.submit()
        assertEquals("s-2", server.assignments.last().assignToSiteManagementId)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class IncidentAssignmentHistoryViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    @Test
    fun `the history is read for the report`() = runTest {
        val server = ScriptedIncidentReportRepository().apply {
            history = listOf(IncidentAssignmentRecord(action = "ASSIGNED", assignedBy = IncidentAssignee(name = "Owner")))
        }
        val viewModel = IncidentAssignmentHistoryViewModel("i-1", server, session(AccountType.COMPANY), TestTime(NOW))
        assertEquals(listOf("history(i-1)"), server.calls)
        assertEquals("Owner", viewModel.state.value.entries.single().assignedBy?.name)
        assertFalse(viewModel.state.value.isLoading)
    }
}
