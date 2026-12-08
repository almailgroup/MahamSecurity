package solutions.maham.feature.policy

import androidx.compose.runtime.snapshots.Snapshot
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.encodeToString
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Permission
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyDocument
import solutions.maham.core.model.PolicyTemplate
import solutions.maham.core.model.PolicyTemplateRef
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.network.ApiJson
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyListQuery
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.core.richtext.InlineStyle
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.StyleSpan
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedPolicyRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private fun policy(id: String, status: Int = Policy.STATUS_ACTIVE) = Policy(
    id = id,
    title = LocalizedText(mapOf("en" to "Uniform $id")),
    description = LocalizedText(mapOf("en" to "<p>Wear it</p>")),
    targetType = 5,
    status = status,
)

@OptIn(ExperimentalCoroutinesApi::class)
class MyPoliciesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPolicyRepository()

    @Test
    fun `it lists the policies addressed to the user and searches them`() = runTest {
        server.stored = { listOf(policy("p-1")) }
        val viewModel = MyPoliciesViewModel(server, signedInSession(testUser(AccountType.GUARD)), testMediaUrls)

        assertEquals(listOf(PolicyListQuery(PolicyListType.ASSIGNED)), server.queries)
        assertEquals(listOf(policy("p-1")), viewModel.state.value.list.items)

        viewModel.search.type("  Uniform ")
        advanceTimeBy(501)
        runCurrent()

        assertEquals(PolicyListQuery(PolicyListType.ASSIGNED, search = "Uniform"), server.queries.last())
    }

    @Test
    fun `an attached file opens from the bucket unless its address is whole`() = runTest {
        val viewModel = MyPoliciesViewModel(server, signedInSession(testUser(AccountType.GUARD)), testMediaUrls)

        assertEquals(
            "https://example-bucket.s3.me-south-1.amazonaws.com/policy/rules.pdf",
            viewModel.documentUrl(PolicyDocument(fileUrl = "policy/rules.pdf")),
        )
        assertEquals("https://cdn.example.com/a.pdf", viewModel.documentUrl(PolicyDocument(fileUrl = "https://cdn.example.com/a.pdf")))
        assertNull(viewModel.documentUrl(PolicyDocument()))
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class CompanyPoliciesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPolicyRepository()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, vararg permissions: Permission) =
        CompanyPoliciesViewModel(server, signedInSession(testUser(type), *permissions), messenger, testMediaUrls)

    @Test
    fun `a company sees its own policies with every action`() = runTest {
        server.stored = { listOf(policy("p-1"), policy("p-2")) }

        val state = viewModel().state.value

        assertEquals(listOf(PolicyListQuery(PolicyListType.CREATED)), server.queries)
        assertEquals(2, state.list.items.size)
        assertTrue(state.rights.canAdd && state.rights.canEdit && state.rights.canDelete && state.rights.canChangeStatus)
    }

    @Test
    fun `a role without a list permission is refused and nothing is asked`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.ADD_POLICY)

        assertFalse(viewModel.state.value.rights.canView)
        viewModel.refresh()
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `a role sees only the buttons its permissions allow`() = runTest {
        val rights = viewModel(AccountType.COMPANY_ROLE, Permission.POLICY_LIST_ALT, Permission.EDIT_POLICY).state.value.rights

        assertTrue(rights.canView)
        assertTrue(rights.canEdit)
        assertFalse(rights.canAdd)
        assertFalse(rights.canDelete)
        assertFalse(rights.canChangeStatus)
    }

    @Test
    fun `the filter narrows the list by audience and status`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseAudience(PolicyAudience.SITE_SUPERVISOR)
        viewModel.chooseStatus(PolicyStatusFilter.INACTIVE)
        assertEquals(1, server.queries.size)

        viewModel.applyFilter()

        assertEquals(PolicyFilter(PolicyAudience.SITE_SUPERVISOR, PolicyStatusFilter.INACTIVE), server.queries.last().filter)
        assertTrue(viewModel.state.value.filter.isApplied)

        viewModel.clearFilter()
        assertEquals(PolicyFilter(), server.queries.last().filter)
    }

    @Test
    fun `a confirmed status change is sent and shown in the list`() = runTest {
        server.stored = { listOf(policy("p-1"), policy("p-2")) }
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.askToChangeStatus(policy("p-1"))
        assertEquals(PolicyConfirmation.ChangeStatus(policy("p-1")), viewModel.state.value.confirmation)
        viewModel.confirm()

        assertTrue("toggleStatus(p-1)" in server.calls)
        assertEquals(listOf(Policy.STATUS_INACTIVE, Policy.STATUS_ACTIVE), viewModel.state.value.list.items.map { it.status })
        assertNull(viewModel.state.value.confirmation)
        assertEquals(listOf(AppMessage(uiText(R.string.status_changed), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a confirmed delete removes the policy`() = runTest {
        server.stored = { listOf(policy("p-1"), policy("p-2")) }
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.askToDelete(policy("p-2"))
        viewModel.confirm()

        assertTrue("delete(p-2)" in server.calls)
        assertEquals(listOf("p-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText(R.string.deleted_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a refused change keeps the list and shows the server's text`() = runTest {
        server.stored = { listOf(policy("p-1")) }
        server.changeAnswer = { throw httpFailure(404, "Policy not found") }
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.askToDelete(policy("p-1"))
        viewModel.confirm()

        assertEquals(listOf("p-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText("Policy not found"), MessageKind.ERROR)), shown)
        assertNull(viewModel.state.value.confirmation)
    }

    @Test
    fun `a role without the delete permission cannot ask for it`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.POLICY_LIST)

        viewModel.askToDelete(policy("p-1"))

        assertNull(viewModel.state.value.confirmation)
    }

    @Test
    fun `editing hands the policy to the form, adding hands nothing`() = runTest {
        val viewModel = viewModel()
        val edited = policy("p-1").copy(policyTemplate = PolicyTemplateRef(id = "tpl-1"), createdAt = Instant.parse("2026-11-10T09:30:00Z"))

        viewModel.edit(edited)
        val event = viewModel.events.first() as CompanyPoliciesEvent.OpenForm
        assertEquals(edited, ApiJson.decodeFromString(Policy.serializer(), checkNotNull(event.policyJson)))

        viewModel.add()
        assertEquals(CompanyPoliciesEvent.OpenForm(null), viewModel.events.first())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PolicyFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPolicyRepository()
    private val messenger = AppMessenger()

    private val roles = listOf(
        RoleTemplate(id = "r-1", defaultName = "Human Resources", roleCode = "HR"),
        RoleTemplate(id = "r-2", roleName = "Finance", roleCode = "FINANCE"),
    )

    private fun viewModel(policy: Policy? = null) =
        PolicyFormViewModel(PolicyFormRoute(policy?.let { ApiJson.encodeToString(it) }), server, messenger)

    private fun PolicyFormViewModel.fill(language: AppLanguage, title: String, description: String) {
        titles.getValue(language).type(title)
        descriptions.getValue(language).setDocument(RichText.of(description))
        Snapshot.sendApplyNotifications()
    }

    private fun PolicyFormViewModel.fillAll() = AppLanguage.entries.forEach { fill(it, "Uniform rules", "Wear the uniform on every shift.") }

    @Test
    fun `a new form is for the company, loads templates and roles, and has nothing touched`() = runTest {
        server.rolesAnswer = { roles }
        server.templatesAnswer = { listOf(PolicyTemplate(id = "tpl-1", title = LocalizedText(mapOf("en" to "Dress code")))) }

        val state = viewModel().state.value

        assertFalse(state.isEditing)
        assertEquals(PolicyAudience.COMPANY, state.draft.audience)
        assertEquals(listOf("templates", "roles"), server.calls)
        assertEquals(1, state.templates.size)
        assertEquals(roles, state.roles)
        assertFalse(state.showsTitleError(AppLanguage.ENGLISH))
    }

    @Test
    fun `saving an incomplete form shows the errors and the first language that is missing`() = runTest {
        val viewModel = viewModel()
        viewModel.fill(AppLanguage.ENGLISH, "Uniform rules", "Wear the uniform on every shift.")
        viewModel.selectLanguage(AppLanguage.URDU)

        viewModel.save()

        val state = viewModel.state.value
        assertTrue(state.showsErrors)
        assertEquals(AppLanguage.ARABIC, state.language)
        assertTrue(state.showsTitleError(AppLanguage.ARABIC))
        assertFalse(state.showsTitleError(AppLanguage.ENGLISH))
        assertTrue(state.showsRolesError)
        assertTrue(server.saved.isEmpty())
    }

    @Test
    fun `a tap on the unfinished form shows the errors and the first language missing, and a full one can be saved`() = runTest {
        server.rolesAnswer = { roles }
        val viewModel = viewModel()
        viewModel.fill(AppLanguage.ENGLISH, "Uniform rules", "Wear the uniform on every shift.")
        assertFalse(viewModel.state.value.canSave)

        viewModel.showAllErrors()

        assertTrue(viewModel.state.value.showsErrors)
        assertEquals(AppLanguage.ARABIC, viewModel.state.value.language)
        assertTrue(server.saved.isEmpty())
        viewModel.fillAll()
        viewModel.toggleRole("r-2")
        Snapshot.sendApplyNotifications()
        assertTrue(viewModel.state.value.canSave)
    }

    @Test
    fun `a title shows its error once it is typed in`() = runTest {
        val viewModel = viewModel()

        viewModel.titles.getValue(AppLanguage.HINDI).type("abc")

        assertTrue(viewModel.state.value.showsTitleError(AppLanguage.HINDI))
        assertFalse(viewModel.state.value.showsDescriptionError(AppLanguage.HINDI))
    }

    @Test
    fun `a complete form sends every language, the roles' codes and the template, then reports saved`() = runTest {
        server.rolesAnswer = { roles }
        server.templatesAnswer = { listOf(PolicyTemplate(id = "tpl-1", title = LocalizedText(mapOf("en" to "Dress code")))) }
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.fillAll()
        viewModel.descriptions.getValue(AppLanguage.ENGLISH)
            .setDocument(RichText.of("Wear the uniform on every shift.", listOf(StyleSpan(0, 4, InlineStyle.BOLD))))
        viewModel.chooseTemplate(PolicyTemplate(id = "tpl-1"))
        viewModel.toggleRole("r-2")
        Snapshot.sendApplyNotifications()

        viewModel.save()

        val request = server.saved.single()
        assertEquals("", request.id)
        assertEquals("Uniform rules", request.title["ur"])
        assertEquals("<p><strong>Wear</strong> the uniform on every shift.</p>", request.description["en"])
        assertEquals(3, request.targetType)
        assertEquals(listOf("FINANCE"), request.roleCodes)
        assertEquals("tpl-1", request.policyTemplate)
        assertEquals(PolicyFormEvent.Saved, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.created_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `an employee policy needs no roles and drops the chosen ones`() = runTest {
        server.rolesAnswer = { roles }
        val viewModel = viewModel()
        viewModel.toggleRole(PolicyRoles.ALL)
        viewModel.fillAll()

        viewModel.chooseAudience(PolicyAudience.EMPLOYEE)
        viewModel.save()

        val request = server.saved.single()
        assertEquals(5, request.targetType)
        assertTrue(request.roleCodes.isEmpty())
    }

    @Test
    fun `editing starts from the policy, finds its roles by name and keeps its template`() = runTest {
        server.rolesAnswer = { roles }
        val stored = Policy(
            id = "p-1",
            title = LocalizedText(mapOf("en" to "Uniform", "ar" to "الزي", "hi" to "वर्दी", "ur" to "یونیفارم")),
            description = LocalizedText(mapOf("en" to "<p>Rule</p>", "ar" to "<p>قاعدة</p>", "hi" to "<p>नियम</p>", "ur" to "<p>قاعدہ</p>")),
            targetType = 3,
            roleCodes = listOf("Human Resources"),
            policyTemplate = PolicyTemplateRef(id = "tpl-9", title = LocalizedText(mapOf("en" to "Dress code"))),
        )
        val shown = record(messenger)

        val viewModel = viewModel(stored)

        val state = viewModel.state.value
        assertTrue(state.isEditing)
        assertEquals("الزي", viewModel.titles.getValue(AppLanguage.ARABIC).text.toString())
        assertEquals("قاعدہ", viewModel.descriptions.getValue(AppLanguage.URDU).document.text)
        assertEquals(listOf("r-1"), state.draft.roleIds)
        assertEquals("Dress code", state.templateTitle?.resolve("en"))

        // The stored titles are shorter than a typed one may be, and still pass untouched.
        viewModel.save()

        val request = server.saved.single()
        assertEquals("p-1", request.id)
        assertEquals(listOf("HR"), request.roleCodes)
        assertEquals("tpl-9", request.policyTemplate)
        assertEquals(listOf(AppMessage(uiText(R.string.updated_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a refused save keeps the form and shows the server's text`() = runTest {
        server.saveAnswer = { throw httpFailure(400, "This policy is already assigned.") }
        val shown = record(messenger)
        val viewModel = viewModel()
        viewModel.fillAll()
        viewModel.chooseAudience(PolicyAudience.SITE_MANAGEMENT)

        viewModel.save()

        assertEquals(listOf(AppMessage(uiText("This policy is already assigned."), MessageKind.ERROR)), shown)
        assertFalse(viewModel.state.value.isSaving)
    }
}
