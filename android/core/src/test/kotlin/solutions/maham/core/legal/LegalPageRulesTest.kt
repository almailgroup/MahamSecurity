package solutions.maham.core.legal

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class LegalPageRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    @Test
    fun onlyTheCompanyAndACompanyRoleWithUpdateMayEdit() {
        assertTrue(LegalPageRules.mayEdit(access(AccountType.COMPANY)))
        assertTrue(LegalPageRules.mayEdit(access(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_UPDATE)))
        assertFalse(LegalPageRules.mayEdit(access(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_PAGE_VIEW)))
        assertFalse("the server refuses a site supervisor", LegalPageRules.mayEdit(access(AccountType.SITE_SUPERVISOR)))
        assertFalse(LegalPageRules.mayEdit(access(AccountType.GUARD)))
        assertFalse(LegalPageRules.mayEdit(Access.NONE))
    }

    @Test
    fun theEditorAlsoNeedsTheRightToReadThePage() {
        assertTrue(LegalPageRules.mayOpenEditor(access(AccountType.COMPANY)))
        assertFalse(LegalPageRules.mayOpenEditor(access(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_UPDATE)))
        assertTrue(
            LegalPageRules.mayOpenEditor(access(AccountType.COMPANY_ROLE, Permission.COMPANY_CMS_PAGE_VIEW, Permission.COMPANY_CMS_UPDATE)),
        )
    }

    @Test
    fun textIsCountedWithoutTagsWithSpacesForNbspAndTrimmed() {
        assertEquals(11, LegalPageRules.textLength("<p> Hello&nbsp;<b>world</b> </p>"))
        assertEquals(0, LegalPageRules.textLength("<p><br></p>"))
        assertEquals(0, LegalPageRules.textLength("<p>&NBSP;&nbsp;</p>"))
    }

    @Test
    fun aPageNeedsTextOrAPictureWithAnAddress() {
        assertEquals(LegalTextError.REQUIRED, LegalPageRules.error(""))
        assertEquals(LegalTextError.REQUIRED, LegalPageRules.error("<p><br></p>"))
        assertEquals(LegalTextError.REQUIRED, LegalPageRules.error("<p><img src=\"\"></p>"))
        assertNull(LegalPageRules.error("<p><img src=\"https://example.com/seal.png\"></p>"))
        assertNull(LegalPageRules.error("<img alt='seal' src='seal.png'>"))
        assertNull(LegalPageRules.error("<p>Terms</p>"))
    }

    @Test
    fun aPageMayHaveAtMostFiveThousandCharactersOfText() {
        assertNull(LegalPageRules.error("<p>${"a".repeat(5000)}</p>"))
        assertEquals(LegalTextError.TOO_LONG, LegalPageRules.error("<p>${"a".repeat(5001)}</p>"))
        assertNull("tags do not count", LegalPageRules.error("<p><strong>${"a".repeat(4990)}</strong></p>"))
    }
}
