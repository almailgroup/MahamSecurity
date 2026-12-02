package solutions.maham.core.incident

import java.time.LocalDate
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.IncidentParty
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentResponseEntry
import solutions.maham.core.model.IncidentRoleRef
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiJson
import solutions.maham.core.session.Access

class IncidentRulesTest {

    private fun viewer(type: AccountType, vararg permissions: Permission, userId: String = "me", roleId: String? = null) =
        IncidentViewer(Access(type, permissions.map { it.key }.toSet()), userId, roleId)

    private fun answer(action: String?, response: String? = null, at: String? = null) =
        IncidentResponseEntry(action = action, response = response, createdAt = at?.let(Instant::parse))

    @Test
    fun `the model reads a populated or a bare type and the site alias`() {
        val read = ApiJson.decodeFromString(
            IncidentReport.serializer(),
            """{"_id":"i-1","incidentTypeId":{"_id":"t-1","title":{"en":"Fire","ar":"حريق"}},
               "siteId":{"_id":"s-1","name":"North"},"guardId":"g-1","assignedTo":[{"_id":"u-1"}],
               "location":{"type":"Point","coordinates":[48.0,29.3]},"assignedToRoleData":{"_id":"r-1","roleName":"Ops"},
               "siteResponse":[{"action":"pending","document":[{"fileUrl":"document/a.jpg","size":"12","type":"document"}]}]}""",
        )
        assertEquals("Fire", read.incidentType?.name("en"))
        assertEquals("حريق", read.incidentType?.name("ar"))
        assertEquals("North", read.siteId?.name)
        assertEquals(IncidentParty(id = "g-1"), read.guardId)
        assertEquals(listOf("u-1"), read.assignedTo)
        assertEquals("29.3", read.resolvedLatitude)
        assertEquals("48.0", read.resolvedLongitude)
        val file = read.siteResponse.single().document.single()
        assertEquals(12, file.bytes)
        assertEquals("document", file.mediaType)

        val bare = ApiJson.decodeFromString(IncidentReport.serializer(), """{"_id":"i-2","incidentTypeId":"t-9"}""")
        assertEquals("t-9", bare.incidentType?.id)
        assertEquals("t-9", bare.incidentType?.name("en"))
    }

    @Test
    fun `states read loosely and show the latest answer`() {
        assertEquals(IncidentAction.UNDER_INVESTIGATION, IncidentAction.of("Under_Investigation"))
        assertEquals(IncidentAction.CLOSE, IncidentAction.of("closed"))
        assertNull(IncidentAction.of("rejected"))
        assertEquals(IncidentStatusKind.PENDING, IncidentStatusView.of("").kind)
        assertEquals(IncidentStatusKind.RESOLVED, IncidentStatusView.of("Resolved").kind)
        assertEquals(IncidentStatusView(IncidentStatusKind.OTHER, "Waiting"), IncidentStatusView.of("waiting"))

        val report = IncidentReport(
            siteStatus = "pending",
            siteResponse = listOf(answer("close", at = "2026-12-02T08:00:00Z"), answer("underInvestigation", at = "2026-12-01T08:00:00Z")),
        )
        assertEquals("close", report.resolvedSiteStatus)
        assertEquals("pending", report.resolvedCompanyStatus)
        assertEquals(listOf("close", "underInvestigation"), report.visibleSiteResponses.map { it.action })
    }

    @Test
    fun `the company status shows Site Management's answer while it holds the report`() {
        val report = IncidentReport(assignType = 6, siteResponse = listOf(answer("underInvestigation")))
        assertEquals("underInvestigation", report.resolvedCompanyStatus)
        assertEquals("close", report.copy(companyResponse = listOf(answer("close"))).resolvedCompanyStatus)
        assertEquals("pending", IncidentReport(assignType = 4, siteResponse = listOf(answer("close"))).resolvedCompanyStatus)
    }

    @Test
    fun `the company has acted once it closed or answered beyond investigating`() {
        assertFalse(IncidentReport().hasCompanyTakenAction)
        assertFalse(IncidentReport(companyResponse = listOf(answer("underInvestigation", "looking"))).hasCompanyTakenAction)
        assertTrue(IncidentReport(companyResponse = listOf(answer("pending", "noted"))).hasCompanyTakenAction)
        assertTrue(IncidentReport(status = "close").hasCompanyTakenAction)
        assertTrue(IncidentReport(companyResponse = listOf(answer("close"))).isCompanyResponseClosed)
        assertTrue(IncidentReport(siteStatus = "close").isSiteResponseClosed)
    }

    @Test
    fun `assignment reads the members first and the role when none was picked`() {
        val toRole = IncidentReport(assignedToRoleId = "r-1")
        assertTrue(toRole.isAlreadyAssigned)
        assertTrue(toRole.isAssignedTo("someone", "r-1"))
        assertFalse(IncidentReport(assignedTo = listOf("u-1"), assignedToRoleId = "r-1").isAssignedTo("u-2", "r-1"))
        assertTrue(IncidentReport(assignedTo = listOf("u-1")).isAssignedTo("u-1", null))

        assertEquals(IncidentAssigneeLabel.SiteManagement(""), IncidentAssigneeLabel.of(IncidentReport(assignType = 6)))
        assertEquals(
            IncidentAssigneeLabel.Named("Ops - Sara"),
            IncidentAssigneeLabel.of(IncidentReport(assignedToRoleData = IncidentRoleRef(roleName = "Ops"), assignedToUsers = listOf(IncidentParty(name = "Sara")))),
        )
        assertEquals(IncidentAssigneeLabel.Nobody, IncidentAssigneeLabel.of(IncidentReport()))
    }

    @Test
    fun `the tabs and the add button follow the account type`() {
        assertEquals(IncidentReportTab.entries.toList(), viewer(AccountType.COMPANY).tabs)
        assertEquals(listOf(IncidentReportTab.SITE_SUPERVISOR, IncidentReportTab.EMPLOYEE), viewer(AccountType.SITE_SUPERVISOR).tabs)
        assertTrue(viewer(AccountType.GUARD).tabs.isEmpty())

        assertTrue(IncidentListSpec(viewer(AccountType.GUARD), null).canAdd)
        assertTrue(IncidentListSpec(viewer(AccountType.SITE_SUPERVISOR), null).canAdd)
        assertFalse(IncidentListSpec(viewer(AccountType.SITE_SUPERVISOR), IncidentReportTab.EMPLOYEE).canAdd)
        assertFalse(IncidentListSpec(viewer(AccountType.COMPANY), null).canAdd)
        assertFalse(viewer(AccountType.COMPANY_ROLE).canView)
        assertFalse(viewer(AccountType.COMPANY_ROLE, Permission.INCIDENT_REPORT_LIST).canExport)
        assertTrue(viewer(AccountType.SITE_SUPERVISOR).canExport)
    }

    @Test
    fun `the query sends the site on site tabs and the employee on the employees' tab`() {
        val filter = IncidentFilter(
            status = IncidentAction.CLOSE,
            site = SiteOption(id = "s-1"),
            employee = EmployeeOption(id = "g-1"),
            fromDate = LocalDate.of(2026, 11, 1),
        )
        val company = viewer(AccountType.COMPANY)
        assertEquals(
            IncidentListQuery(reportType = 6, search = "fire", status = "close", siteId = "s-1", fromDate = LocalDate.of(2026, 11, 1)),
            IncidentListSpec(company, IncidentReportTab.SITE_MANAGEMENT).query(" fire ", filter),
        )
        assertEquals(
            IncidentListQuery(reportType = 5, status = "close", guardId = "g-1", fromDate = LocalDate.of(2026, 11, 1)),
            IncidentListSpec(company, IncidentReportTab.EMPLOYEE).query("", filter),
        )
        assertEquals("s-9", IncidentListSpec(company, IncidentReportTab.EMPLOYEE, fixedSiteId = "s-9").query("", filter).siteId)

        // A guard's own list sends nothing but the site it was opened for.
        val guard = IncidentListSpec(viewer(AccountType.GUARD), null)
        assertEquals(IncidentListQuery(), guard.query("fire", filter))
        assertEquals(6, guard.exportQuery("", IncidentFilter()).reportType)
    }

    @Test
    fun `moving tabs drops the filter that does not belong there`() {
        val filter = IncidentFilter(site = SiteOption(id = "s-1"), employee = EmployeeOption(id = "g-1"))
        assertNull(filter.forTab(IncidentReportTab.EMPLOYEE, siteIsFixed = false).site)
        assertEquals("s-1", filter.forTab(IncidentReportTab.EMPLOYEE, siteIsFixed = true).site?.id)
        assertNull(filter.forTab(IncidentReportTab.SITE_SUPERVISOR, siteIsFixed = false).employee)
        assertEquals(
            listOf("e-1"),
            IncidentFilter.employeesOf(listOf(EmployeeOption(id = "e-1", name = "Omar", email = "o@x.com"), EmployeeOption(id = "e-2", name = "No mail"))).map { it.id },
        )
    }

    @Test
    fun `own reports offer edit and delete only`() {
        val report = IncidentReport(id = "i-1")
        val guard = IncidentListSpec(viewer(AccountType.GUARD), null).actionsFor(report)
        assertEquals(IncidentCardActions(canEditOrDelete = true, canRespond = false, responseIsUpdate = false, canAssign = false, canReadHistory = false), guard)
        assertTrue(IncidentListSpec(viewer(AccountType.SITE_SUPERVISOR), IncidentReportTab.SITE_SUPERVISOR).actionsFor(report).canEditOrDelete)
    }

    @Test
    fun `the company answers, assigns and reads the history of an open report`() {
        val company = IncidentListSpec(viewer(AccountType.COMPANY), IncidentReportTab.EMPLOYEE)
        val actions = company.actionsFor(IncidentReport(id = "i-1"))
        assertTrue(actions.canRespond && actions.canAssign && actions.canReadHistory)
        assertFalse(actions.responseIsUpdate)

        val answered = company.actionsFor(IncidentReport(id = "i-1", assignedTo = listOf("u-9"), companyResponse = listOf(answer("underInvestigation", "looking"))))
        assertFalse(answered.canAssign)
        assertFalse(answered.canRespond)
        val closed = company.actionsFor(IncidentReport(id = "i-1", status = "close"))
        assertFalse(closed.canRespond || closed.canAssign)
    }

    @Test
    fun `a role needs its permissions for each action`() {
        val bare = IncidentListSpec(viewer(AccountType.COMPANY_ROLE, Permission.INCIDENT_REPORT_LIST), IncidentReportTab.EMPLOYEE)
        val nothing = bare.actionsFor(IncidentReport(id = "i-1"))
        assertFalse(nothing.canRespond || nothing.canAssign || nothing.canReadHistory)

        val full = IncidentListSpec(
            viewer(
                AccountType.COMPANY_ROLE,
                Permission.INCIDENT_REPORT_LIST,
                Permission.INCIDENT_REPORT_ADD_EDIT_RESPONSE,
                Permission.INCIDENT_REPORT_ASSIGN,
                Permission.INCIDENT_REPORT_HISTORY,
                userId = "u-1",
            ),
            IncidentReportTab.EMPLOYEE,
        )
        val actions = full.actionsFor(IncidentReport(id = "i-1"))
        assertTrue(actions.canRespond && actions.canAssign && actions.canReadHistory)
        // Assigned to someone else: only the assignee answers.
        assertFalse(full.actionsFor(IncidentReport(id = "i-1", assignedTo = listOf("u-2"))).canRespond)
        assertTrue(full.actionsFor(IncidentReport(id = "i-1", assignedTo = listOf("u-1"))).canRespond)
    }

    @Test
    fun `a site supervisor answers employees' reports until the company acts`() {
        val supervisor = IncidentListSpec(viewer(AccountType.SITE_SUPERVISOR), IncidentReportTab.EMPLOYEE)
        val open = supervisor.actionsFor(IncidentReport(id = "i-1"))
        assertTrue(open.canRespond && open.canReadHistory)
        assertFalse(open.canAssign)
        assertTrue(supervisor.actionsFor(IncidentReport(id = "i-1", siteResponse = listOf(answer("underInvestigation")))).responseIsUpdate)
        assertFalse(supervisor.actionsFor(IncidentReport(id = "i-1", companyResponse = listOf(answer("pending", "done")))).canRespond)
        assertFalse(supervisor.actionsFor(IncidentReport(id = "i-1", siteStatus = "close")).canRespond)
    }

    @Test
    fun `the records keep the latest reports and count changes`() {
        val records = IncidentReportRecords()
        records.remember(IncidentReport(id = "i-1", subject = "old"))
        records.remember(IncidentReport(id = "i-1", subject = "new"))
        assertEquals("new", records.report("i-1")?.subject)
        records.markChanged()
        assertEquals(1, records.version.value)
    }
}
