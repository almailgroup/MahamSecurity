package solutions.maham.core.bulletin

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.session.Access
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile

class BulletinsTest {

    private fun role(vararg permissions: Permission) = Access(AccountType.COMPANY_ROLE, permissions.map { it.key }.toSet())

    @Test
    fun aCompanyMayDoEverythingWithBothLists() {
        BulletinKind.entries.forEach { kind ->
            val rights = BulletinRights.of(kind, Access(AccountType.COMPANY, emptySet()))
            assertTrue(rights.canView && rights.canAdd && rights.canEdit && rights.canDelete && rights.canChangeStatus)
        }
    }

    @Test
    fun aRoleNeedsTheListKeyOfItsOwnListBeforeAddingOrSwitching() {
        val newsWithoutList = BulletinRights.of(BulletinKind.NEWS, role(Permission.ADD_NEWS, Permission.NEWS_STATUS, Permission.EDIT_NEWS))
        assertFalse(newsWithoutList.canView)
        assertFalse(newsWithoutList.canAdd)
        assertFalse(newsWithoutList.canChangeStatus)
        assertTrue(newsWithoutList.canEdit)

        val announcements = BulletinRights.of(BulletinKind.ANNOUNCEMENT, role(Permission.ANNOUNCEMENT_CREATE_LIST, Permission.DELETE_ANNOUNCEMENT))
        assertTrue(announcements.canView)
        assertFalse(announcements.canAdd)
        assertTrue(announcements.canDelete)
        // The news keys open nothing in the announcements.
        assertFalse(BulletinRights.of(BulletinKind.ANNOUNCEMENT, role(Permission.NEWS_CREATE_LIST)).canView)
    }

    @Test
    fun anItemWithoutAStatusIsActiveAndTogglesBetweenOneAndTwo() {
        assertTrue(Bulletin().isActive)
        assertEquals(Bulletin.STATUS_INACTIVE, Bulletin(status = 1).toggled().status)
        assertEquals(Bulletin.STATUS_ACTIVE, Bulletin(status = 2).toggled().status)
    }

    private fun filled(titleTouched: Boolean = true, descriptionTouched: Boolean = true) = BulletinDraft(
        contents = AppLanguage.entries.associateWith {
            BulletinContent(
                title = "Title ${it.code}",
                description = RichText.of("A long enough text"),
                titleTouched = titleTouched,
                descriptionTouched = descriptionTouched,
            )
        },
        audience = PolicyAudience.EMPLOYEE,
    )

    @Test
    fun everyLanguageNeedsATitleOfFiveAndADescriptionOfTenWithALetter() {
        assertTrue(filled().isValid)
        assertEquals(PolicyTextError.TOO_SHORT, BulletinContent(title = "Gate", titleTouched = true).titleError)
        assertEquals(PolicyTextError.NO_LETTER, BulletinContent(title = "12345", titleTouched = true).titleError)
        assertEquals(PolicyTextError.TOO_SHORT, BulletinContent(description = RichText.of("Short one"), descriptionTouched = true).descriptionError)
        assertEquals(PolicyTextError.REQUIRED, BulletinContent().titleError)

        val missingUrdu = filled().let { it.copy(contents = it.contents + (AppLanguage.URDU to BulletinContent())) }
        assertFalse(missingUrdu.isValid)
        assertEquals(AppLanguage.URDU, missingUrdu.firstInvalidLanguage)
    }

    @Test
    fun aStoredValueTheUserHasNotTouchedIsCheckedLoosely() {
        // "Gate" is too short once typed, but a stored title of two letters or more passes.
        assertNull(BulletinContent(title = "Gate").titleError)
        assertNull(BulletinContent(description = RichText.of("Short")).descriptionError)
    }

    @Test
    fun aCompanyItemNeedsRoles() {
        val company = filled().copy(audience = PolicyAudience.COMPANY)
        assertFalse(company.isValid)
        assertTrue(company.copy(roleIds = listOf(PolicyRoles.ALL)).isValid)
        assertTrue(filled().isValid)
    }

    @Test
    fun theRequestSendsEveryLanguageTheRoleCodesAndTheFiles() {
        val roles = listOf(RoleTemplate(id = "r-1", roleName = "Supervisor", roleCode = "SUPERVISOR"), RoleTemplate(id = "r-2", roleName = "HR"))
        val stored = AttachedFile(id = "d-1", name = "old.pdf", fileUrl = "news/old.pdf", type = "application/pdf", size = 20, thumbnail = "thumb")
        val draft = filled().copy(
            id = "n-1",
            audience = PolicyAudience.COMPANY,
            roleIds = listOf("r-1", "r-2"),
            storedFiles = listOf(stored),
            newFiles = listOf(LocalFile("/cache/new.png", "new.png", "image/png", 99)),
        )

        val request = draft.request(roles, listOf(BulletinFileBody.uploaded("news/new.png", draft.newFiles.single())))

        assertEquals("n-1", request.id)
        assertEquals(3, request.targetType)
        assertEquals(listOf("SUPERVISOR", "r-2"), request.roleCodes)
        assertEquals(setOf("en", "ar", "hi", "ur"), request.title.keys)
        assertEquals("Title ar", request.title["ar"])
        assertEquals(
            listOf(
                // A kept file keeps its stored type; a new one is sent with its MIME type.
                BulletinFileBody("news/old.pdf", "old.pdf", "application/pdf", 20, "thumb"),
                BulletinFileBody("news/new.png", "new.png", "image/png", 99),
            ),
            request.documents,
        )
        assertEquals(listOf("all"), draft.copy(roleIds = listOf(PolicyRoles.ALL)).request(roles, emptyList()).roleCodes)
        assertNull(filled().request(roles, emptyList()).roleCodes)
        assertNull(filled().request(roles, emptyList()).id)
    }

    @Test
    fun anItemBeingEditedStartsFromWhatTheListShowedAndKeepsItsUntouchedHtml() {
        val html = "<p><span style=\"color:#ff0000\">Red</span> text</p>"
        val bulletin = Bulletin(
            id = "n-1",
            title = LocalizedText(mapOf("en" to "Eid holiday", "ar" to "عطلة العيد")),
            description = LocalizedText(mapOf("en" to html)),
            targetType = 1,
            roleCodes = listOf("all"),
            documents = listOf(AttachedFile(fileUrl = "news/a.pdf"), AttachedFile(name = "no path")),
        )

        val draft = BulletinDraft.of(bulletin)

        assertTrue(draft.isEditing)
        assertEquals(PolicyAudience.COMPANY, draft.audience)
        assertEquals(listOf(PolicyRoles.ALL), draft.roleIds)
        assertEquals(1, draft.storedFiles.size)
        assertEquals("عطلة العيد", draft.content(AppLanguage.ARABIC).title)
        val request = draft.request(emptyList(), emptyList())
        assertEquals(html, request.description["en"])
        // A description the user changed is written from the editor.
        val edited = draft.copy(contents = draft.contents + (AppLanguage.ENGLISH to draft.content(AppLanguage.ENGLISH).copy(descriptionTouched = true)))
        assertEquals(RichTextHtml.write(RichTextHtml.parse(html)), edited.request(emptyList(), emptyList()).description["en"])
    }
}
