package solutions.maham.feature.grace

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.Employee
import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfig
import solutions.maham.core.grace.GraceConfigDraft
import solutions.maham.core.grace.GraceGroup
import solutions.maham.core.grace.GraceGroupAssignment
import solutions.maham.core.grace.GraceGroupDetail
import solutions.maham.core.grace.GraceGroupMember
import solutions.maham.core.grace.GraceOption
import solutions.maham.core.grace.GracePreview
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceSection
import solutions.maham.core.grace.GraceTextError
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.site.Site
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAttendanceGraceRepository
import solutions.maham.testing.ScriptedAttendanceGraceRepository.GroupSave
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedSiteRepository
import solutions.maham.testing.ScriptedSiteSupervisorRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class AttendanceGraceViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val grace = ScriptedAttendanceGraceRepository()
    private val sites = ScriptedSiteRepository()
    private val employees = ScriptedEmployeeRepository()
    private val supervisors = ScriptedSiteSupervisorRepository()
    private val messenger = AppMessenger()

    private val company = testUser(AccountType.COMPANY)
    private val role = testUser(AccountType.COMPANY_ROLE)

    private val gate = Site(id = "s-1", name = "Gate", email = "gate@example.com")
    private val tower = Site(id = "s-2", name = " ", email = "tower@example.com")
    private val omar = Employee(id = "p-1", name = "Omar", email = "omar@example.com", details = GuardDetails(guardNumber = "G-7"))
    private val lina = Employee(id = "p-2", name = "Lina")
    private val zaid = Employee(id = "p-3", name = "Zaid")
    private val sara = SiteSupervisor(id = "sv-1", name = "Sara", email = "sara@example.com", supervisorNumber = "SV-1")
    private val gateRule = GraceConfig("r-1", GraceScope.SITE, 7, 3, siteId = "s-1")
    private val night = GraceGroup("g-1", "Night", graceConfig = GraceConfig("r-3", GraceScope.GROUP, 5, 6, groupId = "g-1"))

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        AttendanceGraceViewModel(signedInSession(user, *permissions), grace, sites, employees, supervisors, messenger)

    private val AttendanceGraceViewModel.minutesForm: GraceMinutesForm
        get() = (state.value.sheet as GraceSheet.Minutes).form

    private val AttendanceGraceViewModel.groupForm: GraceGroupForm
        get() = (state.value.sheet as GraceSheet.Group).form

    private val AttendanceGraceViewModel.membersForm: GraceMembersForm
        get() = (state.value.sheet as GraceSheet.Members).form

    private fun success(id: Int, vararg args: Any) = AppMessage(uiText(id, *args), MessageKind.SUCCESS)

    private fun TestScope.settleSearch() {
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
    }

    private val changeCalls: List<String>
        get() = grace.calls.filter { call -> listOf("create", "update", "delete").any { call.startsWith(it) } }

    @Test
    fun `a company role without grace_setting_view gets no screen and nothing is read`() = runTest {
        val viewModel = viewModel(role, Permission.GRACE_SETTING_UPDATE)

        viewModel.select(GraceSection.SITES)

        assertFalse(viewModel.state.value.canView)
        assertEquals(emptyList<String>(), grace.calls)
        assertEquals(emptyList<String>(), sites.calls)
    }

    @Test
    fun `the company sees the employees' default first and saves its first company rule`() = runTest {
        grace.baselines = { CompanyGraceBaseline(null, 15, 15, "DEFAULT") }
        val shown = record(messenger)
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertTrue(state.canView && state.canUpdate)
        assertEquals(GraceWorkforce.EMPLOYEES, state.workforce)
        assertEquals(GraceSection.COMPANY, state.section)
        assertTrue(state.usesFallback)
        assertEquals(GraceMainAction.SET_DEFAULT, state.mainAction)
        assertEquals(listOf("baseline(5)"), grace.calls)

        viewModel.mainAction()
        val form = viewModel.minutesForm
        assertEquals(GraceMinutesRequest(GraceScope.COMPANY, lateMinutes = 15, earlyMinutes = 15), form.request)
        assertFalse(form.request.asksTarget)
        form.late.type("10")
        form.save()

        assertEquals(listOf(GraceConfigDraft(GraceScope.COMPANY, 10, 15, GraceWorkforce.EMPLOYEES)), grace.drafts)
        assertNull("the form closes once saved", viewModel.state.value.sheet)
        assertEquals(listOf(success(R.string.grace_grace_created)), shown)
        assertEquals("the default is read again", 2, grace.calls.count { it == "baseline(5)" })
    }

    @Test
    fun `the saved company rule is changed in place`() = runTest {
        grace.baselines = { CompanyGraceBaseline("c-1", 10, 5, "COMPANY") }
        val shown = record(messenger)
        val viewModel = viewModel()

        assertFalse(viewModel.state.value.usesFallback)
        assertEquals(GraceMainAction.EDIT_DEFAULT, viewModel.state.value.mainAction)
        viewModel.mainAction()
        viewModel.minutesForm.early.type("0")
        viewModel.minutesForm.save()

        assertEquals(listOf(Triple("c-1", 10, 0)), grace.updates)
        assertEquals(listOf(success(R.string.grace_grace_updated)), shown)
    }

    @Test
    fun `a reader sees every part, but no change opens or is sent`() = runTest {
        grace.baselines = { CompanyGraceBaseline("c-1", 10, 5, "COMPANY") }
        grace.configs = listOf(gateRule)
        grace.groupRows = { _, _ -> listOf(night) }
        sites.rows = { listOf(gate) }
        val viewModel = viewModel(role, Permission.GRACE_SETTING_VIEW)

        assertTrue(viewModel.state.value.canView)
        assertFalse(viewModel.state.value.canUpdate)
        assertEquals("the button shows, disabled", GraceMainAction.EDIT_DEFAULT, viewModel.state.value.mainAction)
        viewModel.mainAction()
        assertNull(viewModel.state.value.sheet)

        viewModel.select(GraceSection.SITES)
        val row = viewModel.state.value.sites.items.single()
        viewModel.siteAction(row, GraceCardAction.EDIT)
        viewModel.siteAction(row, GraceCardAction.REMOVE)
        viewModel.select(GraceSection.GROUPS)
        viewModel.groupAction(night, GraceCardAction.MEMBERS)
        viewModel.groupAction(night, GraceCardAction.DELETE_GROUP)
        viewModel.confirmQuestion()

        assertNull(viewModel.state.value.sheet)
        assertNull(viewModel.state.value.question)
        assertEquals(emptyList<String>(), changeCalls)
    }

    @Test
    fun `the sites part shows each site with its own rule, for the workforce on screen`() = runTest {
        sites.rows = { listOf(gate, tower) }
        grace.configs = listOf(gateRule)
        val viewModel = viewModel()

        viewModel.select(GraceSection.SITES)

        assertEquals(
            listOf(
                SiteGraceRow("s-1", "Gate", "gate@example.com", gateRule),
                SiteGraceRow("s-2", "tower@example.com", "tower@example.com"),
            ),
            viewModel.state.value.sites.items,
        )
        assertTrue("siteConfigs(s-1, s-2;5)" in grace.calls)
        assertEquals(GraceMainAction.ADD_SITE_OVERRIDE, viewModel.state.value.mainAction)
        assertEquals(listOf(GraceCardAction.EDIT, GraceCardAction.REMOVE), AttendanceGraceUiState.overrideActions(gateRule))
        assertEquals(listOf(GraceCardAction.OVERRIDE), AttendanceGraceUiState.overrideActions(null))
    }

    @Test
    fun `site supervisors have their own default and lists, read without the supervisor list permission`() = runTest {
        employees.rows = { listOf(omar) }
        supervisors.rows = { listOf(sara) }
        val saraRule = GraceConfig("r-9", GraceScope.PERSON, 30, 0, personId = "sv-1")
        grace.configs = listOf(saraRule)
        val viewModel = viewModel()
        viewModel.select(GraceSection.PEOPLE)
        assertEquals(listOf(PersonGraceRow("p-1", "Omar", "omar@example.com", "G-7")), viewModel.state.value.people.items)

        viewModel.selectWorkforce(GraceWorkforce.SITE_SUPERVISORS)

        val state = viewModel.state.value
        assertTrue(state.isSiteSupervisors)
        assertEquals(GraceSection.PEOPLE, state.section)
        assertTrue("baseline(8)" in grace.calls)
        assertEquals(SiteSupervisorQuery(isActive = 1, skipsPermissionCheck = true), supervisors.queries.last())
        assertTrue("personConfigs(sv-1;8)" in grace.calls)
        assertEquals(listOf(PersonGraceRow("sv-1", "Sara", "sara@example.com", "SV-1", saraRule)), state.people.items)
    }

    @Test
    fun `a new site override chooses its site on the form, and the form checks it before the minutes`() = runTest {
        grace.baselines = { CompanyGraceBaseline("c-1", 10, 5, "COMPANY") }
        sites.rows = { listOf(gate, tower) }
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.select(GraceSection.SITES)
        val sitesRead = sites.calls.size

        viewModel.mainAction()
        val form = viewModel.minutesForm
        assertTrue(form.request.asksTarget)
        assertEquals("10", form.late.text.toString())
        assertEquals("5", form.early.text.toString())
        val targets = form.state.value.targets
        assertEquals(listOf(GraceOption("s-1", "Gate", "gate@example.com"), GraceOption("s-2", "tower@example.com", "tower@example.com")), targets)

        form.save()
        assertEquals(listOf(AppMessage(uiText(R.string.grace_target_required), MessageKind.ERROR)), shown)

        form.openTargets()
        assertTrue(form.state.value.choosingTarget)
        form.chooseTarget(targets.last())
        assertFalse(form.state.value.choosingTarget)
        assertEquals(targets.last(), form.state.value.target)

        form.late.type("300")
        assertTrue(form.state.value.lateError)
        form.save()
        assertEquals(emptyList<GraceConfigDraft>(), grace.drafts)

        form.late.type("12")
        form.save()

        assertEquals(listOf(GraceConfigDraft(GraceScope.SITE, 12, 5, GraceWorkforce.EMPLOYEES, "s-2")), grace.drafts)
        assertNull(viewModel.state.value.sheet)
        assertEquals(success(R.string.grace_grace_created), shown.last())
        assertTrue("the open list is read again", sites.calls.size > sitesRead + 1)
    }

    @Test
    fun `a tap on Save before the site and the minutes are fine marks the site and the minutes, and sends nothing`() = runTest {
        grace.baselines = { CompanyGraceBaseline("c-1", 10, 5, "COMPANY") }
        sites.rows = { listOf(gate, tower) }
        val viewModel = viewModel()
        viewModel.select(GraceSection.SITES)
        viewModel.mainAction()
        val form = viewModel.minutesForm
        form.late.type("300")
        assertFalse(form.state.value.isComplete)
        assertFalse(form.state.value.targetMissing)
        assertFalse(form.state.value.earlyError)

        form.showAllErrors()

        val state = form.state.value
        assertTrue(state.targetMissing && state.lateError)
        assertFalse("the early minutes are fine", state.earlyError)
        assertEquals(emptyList<GraceConfigDraft>(), grace.drafts)
        form.chooseTarget(state.targets.first())
        form.late.type("12")
        assertTrue(form.state.value.isComplete)
        assertFalse(form.state.value.targetMissing)
    }

    @Test
    fun `a tap on Save of a group without a name asks for it`() = runTest {
        val viewModel = viewModel()
        viewModel.select(GraceSection.GROUPS)
        viewModel.mainAction()
        val form = viewModel.groupForm
        assertFalse(form.state.value.isComplete)

        form.showAllErrors()

        assertEquals(GraceTextError.REQUIRED, form.state.value.nameError)
        assertTrue(grace.groupSaves.isEmpty())
    }

    @Test
    fun `a refused save keeps the form open with the server's reason`() = runTest {
        sites.rows = { listOf(gate) }
        grace.changeFailure = httpFailure(409, "A grace config already exists for this target")
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.select(GraceSection.SITES)

        viewModel.siteAction(viewModel.state.value.sites.items.single(), GraceCardAction.OVERRIDE)
        val form = viewModel.minutesForm
        assertFalse("the site is known", form.request.asksTarget)
        form.save()

        assertSame(form, viewModel.minutesForm)
        assertFalse(form.state.value.isSaving)
        assertEquals(AppMessage(uiText("A grace config already exists for this target"), MessageKind.ERROR), shown.last())
    }

    @Test
    fun `removing an override asks first, then the site inherits`() = runTest {
        sites.rows = { listOf(gate) }
        grace.configs = listOf(gateRule)
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.select(GraceSection.SITES)
        val row = viewModel.state.value.sites.items.single()

        viewModel.siteAction(row, GraceCardAction.REMOVE)
        assertEquals(GraceQuestion.RemoveRule("Gate", "r-1"), viewModel.state.value.question)
        viewModel.dismissQuestion()
        assertNull(viewModel.state.value.question)
        assertEquals(emptyList<String>(), changeCalls)

        viewModel.siteAction(row, GraceCardAction.REMOVE)
        grace.configs = emptyList()
        viewModel.confirmQuestion()

        assertEquals(listOf("deleteConfig(r-1)"), changeCalls)
        assertNull(viewModel.state.value.question)
        assertFalse(viewModel.state.value.isWorking)
        assertEquals(listOf(success(R.string.grace_override_removed)), shown)
        assertNull("the list is read again", viewModel.state.value.sites.items.single().grace)
    }

    @Test
    fun `a group needs a name within the limit, and is saved trimmed for the workforce`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.select(GraceSection.GROUPS)
        assertEquals(GraceMainAction.CREATE_GROUP, viewModel.state.value.mainAction)

        viewModel.mainAction()
        val form = viewModel.groupForm
        assertNull("nothing is marked before a change", form.state.value.nameError)
        form.save()
        assertEquals(GraceTextError.REQUIRED, form.state.value.nameError)

        form.name.type("n".repeat(101))
        assertEquals(GraceTextError.TOO_LONG, form.state.value.nameError)
        form.description.type("d".repeat(501))
        assertEquals(GraceTextError.TOO_LONG, form.state.value.descriptionError)
        form.save()
        assertEquals(emptyList<GroupSave>(), grace.groupSaves)

        form.name.type("  Night Team ")
        form.description.type(" Patrol ")
        form.save()

        assertEquals(listOf(GroupSave(null, "Night Team", "Patrol", GraceWorkforce.EMPLOYEES)), grace.groupSaves)
        assertNull(viewModel.state.value.sheet)
        assertEquals(listOf(success(R.string.grace_group_created)), shown)
        assertEquals("the groups are read again", 2, grace.calls.count { it == "groups(1;;5)" })
    }

    @Test
    fun `a group's rule, name and deletion are reached from its card`() = runTest {
        grace.groupRows = { _, _ -> listOf(night) }
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.select(GraceSection.GROUPS)
        assertEquals(listOf(night), viewModel.state.value.groups.items)
        assertEquals(
            listOf(
                GraceCardAction.MEMBERS,
                GraceCardAction.EDIT_GROUP_GRACE,
                GraceCardAction.RESET_GROUP_GRACE,
                GraceCardAction.EDIT_GROUP,
                GraceCardAction.DELETE_GROUP,
            ),
            AttendanceGraceUiState.groupActions(night),
        )
        assertEquals(
            listOf(GraceCardAction.MEMBERS, GraceCardAction.SET_GROUP_GRACE, GraceCardAction.EDIT_GROUP, GraceCardAction.DELETE_GROUP),
            AttendanceGraceUiState.groupActions(night.copy(graceConfig = null)),
        )

        viewModel.groupAction(night, GraceCardAction.EDIT_GROUP_GRACE)
        assertEquals(GraceMinutesRequest(GraceScope.GROUP, GraceOption("g-1", "Night"), "r-3", 5, 6), viewModel.minutesForm.request)
        viewModel.dismissSheet()

        viewModel.groupAction(night, GraceCardAction.EDIT_GROUP)
        viewModel.groupForm.name.type("Night Patrol")
        viewModel.groupForm.save()
        assertEquals(listOf(GroupSave("g-1", "Night Patrol", "", null)), grace.groupSaves)

        viewModel.groupAction(night, GraceCardAction.RESET_GROUP_GRACE)
        assertEquals(GraceQuestion.RemoveRule("Night", "r-3"), viewModel.state.value.question)
        viewModel.dismissQuestion()

        viewModel.groupAction(night, GraceCardAction.DELETE_GROUP)
        assertEquals(GraceQuestion.DeleteGroup(night), viewModel.state.value.question)
        viewModel.confirmQuestion()

        assertEquals(listOf("updateGroup(g-1)", "deleteGroup(g-1)"), changeCalls)
        assertEquals(listOf(success(R.string.grace_group_updated), success(R.string.grace_group_deleted)), shown)
    }

    @Test
    fun `the members of a group are ticked, those in another group cannot be, and saving replaces them`() = runTest {
        grace.groupRows = { _, _ -> listOf(night) }
        employees.rows = { query ->
            listOf(omar, lina, zaid).filter { query.search == null || it.name.orEmpty().contains(query.search.orEmpty(), ignoreCase = true) }
        }
        // A member sent as a bare id stays a member, unseen.
        grace.details = { GraceGroupDetail(night, listOf(GraceGroupMember("p-2", "Lina"), GraceGroupMember("p-9"))) }
        grace.assignmentRows = { listOf(GraceGroupAssignment("p-2", "g-1", "Night"), GraceGroupAssignment("p-3", "g-2", "Day")) }
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.select(GraceSection.GROUPS)

        viewModel.groupAction(night, GraceCardAction.MEMBERS)
        val form = viewModel.membersForm
        assertEquals(
            listOf(
                GraceMemberRow("p-2", "Lina", isSelected = true),
                GraceMemberRow("p-1", "Omar", "#G-7 · omar@example.com"),
                GraceMemberRow("p-3", "Zaid", assignedTo = "Day"),
            ),
            form.state.value.rows,
        )
        assertEquals(2, form.state.value.selectedCount)
        assertTrue("group(g-1)" in grace.calls && "assignments" in grace.calls)

        form.toggle("p-3")
        form.toggle("p-1")
        assertEquals(3, form.state.value.selectedCount)

        form.search.type("zai")
        settleSearch()
        assertEquals("zai", employees.queries.last().search)
        assertEquals(listOf("p-3"), form.state.value.rows.map { it.id })

        form.save()

        assertEquals(listOf("g-1" to listOf("p-1", "p-2", "p-9")), grace.memberSaves)
        assertNull(viewModel.state.value.sheet)
        assertEquals(listOf(success(R.string.grace_members_saved, "3")), shown)
    }

    @Test
    fun `the members sheet closes when the group cannot be read`() = runTest {
        grace.groupRows = { _, _ -> listOf(night) }
        grace.details = { throw httpFailure(404, "Group not found") }
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.select(GraceSection.GROUPS)

        viewModel.groupAction(night, GraceCardAction.MEMBERS)

        assertNull(viewModel.state.value.sheet)
        assertEquals(listOf(AppMessage(uiText("Group not found"), MessageKind.ERROR)), shown)
    }

    @Test
    fun `a group search that finds nothing says so, instead of inviting a first group`() = runTest {
        grace.groupRows = { _, search -> if (search == null) listOf(night) else emptyList() }
        val viewModel = viewModel()
        viewModel.select(GraceSection.GROUPS)

        viewModel.groupSearch.type(" zzz ")
        settleSearch()

        assertTrue("groups(1;zzz;5)" in grace.calls)
        assertTrue(viewModel.state.value.groupSearchApplied)
        assertTrue(viewModel.state.value.groups.isEmpty)

        viewModel.groupSearch.type("")
        settleSearch()
        assertFalse(viewModel.state.value.groupSearchApplied)
        assertEquals(listOf(night), viewModel.state.value.groups.items)
    }

    @Test
    fun `Calculate before a person is chosen asks for one and reads nothing`() = runTest {
        employees.rows = { listOf(omar, lina) }
        val viewModel = viewModel()
        viewModel.select(GraceSection.PREVIEW)
        assertFalse(viewModel.state.value.preview.personMissing)

        viewModel.showPreviewMissing()

        assertTrue(viewModel.state.value.preview.personMissing)
        viewModel.calculatePreview()
        assertTrue(grace.calls.none { it.startsWith("preview(") })
        viewModel.choosePreviewPerson(viewModel.state.value.preview.options.first())
        assertFalse(viewModel.state.value.preview.personMissing)
    }

    @Test
    fun `the preview offers everyone of the workforce and explains the rule of the one chosen`() = runTest {
        employees.rows = { listOf(omar, lina) }
        supervisors.rows = { listOf(sara) }
        grace.previews = { GracePreview(5, 6, "GROUP", inherited = true, sourceName = "Night", groupName = "Night", siteSource = "SCHEDULE") }
        val viewModel = viewModel()

        viewModel.select(GraceSection.PREVIEW)
        val options = viewModel.state.value.preview.options
        assertEquals(listOf(GraceOption("p-1", "Omar", "#G-7 · omar@example.com"), GraceOption("p-2", "Lina")), options)
        assertNull(viewModel.state.value.mainAction)
        assertFalse(viewModel.state.value.preview.canCalculate)

        viewModel.choosePreviewPerson(GraceOption("p-404", "Nobody"))
        assertNull("only a listed person can be chosen", viewModel.state.value.preview.person)
        viewModel.choosePreviewPerson(options.first())
        viewModel.calculatePreview()

        val result = viewModel.state.value.preview.result
        assertTrue("preview(p-1)" in grace.calls)
        assertEquals(5, result?.lateCheckInTime)
        assertEquals(
            listOf(
                GraceSentence(R.string.grace_explain_group, listOf(uiText("Night"), uiText(R.string.unknown_site))),
                GraceSentence(R.string.grace_site_from_schedule, listOf(uiText(R.string.unknown_site))),
                GraceSentence(R.string.grace_group_used, listOf(uiText("Night"))),
            ),
            result?.explanation(siteSupervisors = false),
        )

        viewModel.selectWorkforce(GraceWorkforce.SITE_SUPERVISORS)

        val preview = viewModel.state.value.preview
        assertNull("the preview starts over", preview.person)
        assertNull(preview.result)
        assertEquals(listOf(GraceOption("sv-1", "Sara", "#SV-1 · sara@example.com")), preview.options)
    }

    @Test
    fun `the explanation names the person's own rule, the company default and the missing site`() {
        val own = GracePreview(1, 2, "GUARD", siteSource = "NONE")
        assertEquals(
            listOf(
                GraceSentence(R.string.grace_explain_guard_site_supervisor),
                GraceSentence(R.string.grace_site_from_none),
                GraceSentence(R.string.grace_no_group_site_supervisor),
            ),
            own.explanation(siteSupervisors = true),
        )
        val company = GracePreview(15, 15, "COMPANY", siteName = "Gate", siteSource = "PROFILE")
        assertEquals(
            listOf(
                GraceSentence(R.string.grace_explain_company),
                GraceSentence(R.string.grace_site_from_profile, listOf(uiText("Gate"))),
                GraceSentence(R.string.grace_no_group),
            ),
            company.explanation(siteSupervisors = false),
        )
        assertEquals(GraceSentence(R.string.grace_explain_legacy), GracePreview(0, 0, "LEGACY_SETTING").explanation(false).first())
        assertEquals(GraceSentence(R.string.grace_explain_site, listOf(uiText("Gate"))), GracePreview(0, 0, "SITE", siteName = "Gate").explanation(false).first())
        assertEquals("COMPANY", company.sourceLabel)
        assertEquals("Night", GracePreview(0, 0, "GROUP", sourceName = " Night ").sourceLabel)
    }
}
