package solutions.maham.core.policy

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Permission
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyTemplateRef
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.richtext.InlineStyle
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.StyleSpan
import solutions.maham.core.session.Access
import solutions.maham.core.settings.AppLanguage

class PoliciesTest {

    private fun role(vararg permissions: Permission) =
        Access(AccountType.COMPANY_ROLE, permissions.mapTo(mutableSetOf()) { it.key })

    @Test
    fun `older audience numbers read like the current ones`() {
        assertEquals(PolicyAudience.COMPANY, PolicyAudience.of(1))
        assertEquals(PolicyAudience.COMPANY, PolicyAudience.of(3))
        assertEquals(PolicyAudience.SITE_MANAGEMENT, PolicyAudience.of(6))
        assertEquals(PolicyAudience.SITE_SUPERVISOR, PolicyAudience.of(2))
        assertEquals(PolicyAudience.EMPLOYEE, PolicyAudience.of(7))
        assertNull(PolicyAudience.of(4))
        assertEquals(listOf(3, 6, 8, 5), PolicyAudience.entries.map { it.targetType })
    }

    @Test
    fun `the status filter sends the server's numbers`() {
        assertEquals(listOf("all", "1", "2"), PolicyStatusFilter.entries.map { it.query })
        assertFalse(PolicyFilter().isApplied)
        assertTrue(PolicyFilter(status = PolicyStatusFilter.INACTIVE).isApplied)
        assertTrue(PolicyFilter(audience = PolicyAudience.EMPLOYEE).isApplied)
    }

    @Test
    fun `a company may do everything`() {
        assertEquals(PolicyRights(true, true, true, true, true), PolicyRights.of(Access(AccountType.COMPANY, emptySet())))
    }

    @Test
    fun `a company role needs a list key to see the list, and further keys for each action`() {
        assertEquals(PolicyRights(false, false, false, false, false), PolicyRights.of(role()))
        assertEquals(PolicyRights(true, false, false, false, false), PolicyRights.of(role(Permission.POLICY_LIST_ALT)))
        // Adding and changing the status also need the list; editing and deleting do not.
        assertEquals(
            PolicyRights(false, false, true, true, false),
            PolicyRights.of(role(Permission.ADD_POLICY, Permission.EDIT_POLICY, Permission.DELETE_POLICY, Permission.POLICY_STATUS)),
        )
        assertEquals(
            PolicyRights(true, true, false, false, true),
            PolicyRights.of(role(Permission.POLICY_CREATE_LIST, Permission.ADD_POLICY, Permission.POLICY_STATUS_ALT)),
        )
    }

    @Test
    fun `a company role changes a policy's status with either status key`() {
        assertTrue(PolicyRights.of(role(Permission.POLICY_LIST, Permission.POLICY_STATUS)).canChangeStatus)
        assertTrue(PolicyRights.of(role(Permission.POLICY_LIST, Permission.POLICY_STATUS_ALT)).canChangeStatus)
        assertFalse(PolicyRights.of(role(Permission.POLICY_LIST)).canChangeStatus)
    }

    private val roles = listOf(
        RoleTemplate(id = "r-1", defaultName = "Human Resources", roleCode = "HR"),
        RoleTemplate(id = "r-2", roleName = "Finance", roleCode = "FINANCE"),
        RoleTemplate(id = "r-3", roleName = "Others"),
    )

    @Test
    fun `stored roles are found by code or by the name the list answers`() {
        assertEquals(listOf("r-1", "r-2"), PolicyRoles.idsFor(listOf("human resources", "FINANCE"), roles))
        assertEquals(listOf("all"), PolicyRoles.idsFor(listOf("HR", "All"), roles))
        assertEquals(listOf("HR", "Others"), PolicyRoles.codesFor(listOf("r-1", "r-3"), roles))
        assertEquals(listOf("all"), PolicyRoles.codesFor(listOf("all", "r-1"), roles))
    }

    @Test
    fun `all is the only choice while it is ticked`() {
        assertEquals(listOf("r-1", "r-2"), PolicyRoles.toggled(listOf("r-1"), "r-2"))
        assertEquals(listOf("all"), PolicyRoles.toggled(listOf("r-1"), "all"))
        assertEquals(listOf("all"), PolicyRoles.toggled(listOf("all"), "r-1"))
        assertEquals(emptyList<String>(), PolicyRoles.toggled(listOf("all"), "all"))
    }

    @Test
    fun `texts are checked with the typed rules once touched, and the stored ones until then`() {
        assertEquals(PolicyTextError.REQUIRED, PolicyTextRule.TITLE.check(""))
        assertEquals(PolicyTextError.TOO_SHORT, PolicyTextRule.TITLE.check(" Ab  "))
        assertEquals(PolicyTextError.NO_LETTER, PolicyTextRule.TITLE.check("12345"))
        assertEquals(PolicyTextError.TOO_LONG, PolicyTextRule.TITLE.check("a".repeat(151)))
        assertNull(PolicyTextRule.TITLE.check("قواعد الزي"))
        assertNull(PolicyTextRule.UNTOUCHED.check("ab"))
        assertNull(PolicyTextRule.UNTOUCHED.check("12"))

        val stored = PolicyContent(title = "No", description = RichText.of("ok"))
        assertTrue(stored.isValid)
        val touched = stored.copy(titleTouched = true, descriptionTouched = true)
        assertEquals(PolicyTextError.TOO_SHORT, touched.titleError)
        assertEquals(PolicyTextError.TOO_SHORT, touched.descriptionError)
    }

    private fun filled(title: String, description: String) = PolicyContent(title = title, description = RichText.of(description))

    @Test
    fun `a new form points at the first language that is missing, then at the roles`() {
        val draft = PolicyDraft()
        assertEquals(AppLanguage.ENGLISH, draft.firstInvalidLanguage)

        val english = draft.withContent(AppLanguage.ENGLISH) { filled("Uniform rules", "Wear the uniform on duty.") }
        assertEquals(AppLanguage.ARABIC, english.firstInvalidLanguage)

        val all = AppLanguage.entries.fold(draft) { form, language -> form.withContent(language) { filled("Uniform rules", "Wear the uniform on duty.") } }
        assertNull(all.firstInvalidLanguage)
        assertFalse("a company policy needs roles", all.isValid)
        assertTrue(all.copy(roleIds = listOf("r-1")).isValid)
        assertTrue(all.withAudience(PolicyAudience.EMPLOYEE).isValid)
    }

    @Test
    fun `saving sends every language, the html, the audience, the role codes and the template`() {
        val draft = AppLanguage.entries.fold(PolicyDraft(templateId = "tpl-1")) { form, language ->
            form.withContent(language) {
                PolicyContent(
                    title = " Title ${language.code} ",
                    description = RichText.of("Body ${language.code}", listOf(StyleSpan(0, 4, InlineStyle.BOLD))),
                )
            }
        }.copy(roleIds = listOf("r-1", "r-2"))

        val request = draft.request(roles)

        assertEquals("", request.id)
        assertEquals(mapOf("en" to "Title en", "ar" to "Title ar", "hi" to "Title hi", "ur" to "Title ur"), request.title)
        assertEquals("<p><strong>Body</strong> hi</p>", request.description["hi"])
        assertEquals(3, request.targetType)
        assertEquals(listOf("HR", "FINANCE"), request.roleCodes)
        assertEquals("tpl-1", request.policyTemplate)
        assertEquals(emptyList<String>(), draft.withAudience(PolicyAudience.SITE_SUPERVISOR).request(roles).roleCodes)
    }

    @Test
    fun `editing starts from the stored texts of each language and keeps the template's id`() {
        val policy = Policy(
            id = "p-1",
            title = LocalizedText(mapOf("en" to "Uniform", "ar" to "الزي", "hi" to "", "ur" to "یونیفارم")),
            description = LocalizedText(mapOf("en" to "<p><u>Always</u></p>", "ar" to "<p>دائما</p>")),
            targetType = 3,
            roleCodes = listOf("Human Resources"),
            policyTemplate = PolicyTemplateRef(id = "tpl-9", title = LocalizedText(mapOf("en" to "Dress code"))),
        )

        val draft = PolicyDraft.of(policy)

        assertTrue(draft.isEditing)
        assertEquals("الزي", draft.content(AppLanguage.ARABIC).title)
        assertEquals("", draft.content(AppLanguage.HINDI).title)
        assertEquals(RichText.of("Always", listOf(StyleSpan(0, 6, InlineStyle.UNDERLINE))), draft.content(AppLanguage.ENGLISH).description)
        assertEquals(PolicyAudience.COMPANY, draft.audience)
        assertEquals("tpl-9", draft.templateId)
        // Until the roles are loaded the stored names are sent back as they are.
        assertEquals(listOf("Human Resources"), draft.request(emptyList()).roleCodes)
        assertEquals(listOf("all"), PolicyDraft.of(policy.copy(roleCodes = listOf("all"))).roleIds)
    }

    @Test
    fun `a localized text falls back to english, then to any language`() {
        val text = LocalizedText(mapOf("en" to " English ", "ar" to "", "hi" to "Hindi"))

        assertEquals("English", text.resolve("ar"))
        assertEquals("Hindi", text.resolve("hi"))
        assertEquals("Hindi", LocalizedText(mapOf("en" to "", "hi" to "Hindi")).resolve("ur"))
        assertEquals("Single", LocalizedText(single = "Single").resolve("ar"))
        assertEquals("Single", LocalizedText(single = "Single").exact("en"))
        assertEquals("", LocalizedText(single = "Single").exact("ar"))
    }
}
