package solutions.maham.core.validation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.payroll.PayrollBankField
import solutions.maham.core.payroll.PayrollBankFieldError
import solutions.maham.core.payroll.PayrollSettingField
import solutions.maham.core.payroll.PayrollSettingForm
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.profile.ProfileRules
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.visitor.VisitorDraft
import solutions.maham.core.visitor.VisitorFormMode
import solutions.maham.core.visitor.VisitorTextError

/**
 * Every form that names a person checks the name with the server's `PERSON_NAME_PATTERN`: the
 * profile (the company owner's and a change a guard asks for), the guard and site supervisor
 * forms, staff and visitors, and the bank account holder of the wage form and the bank editor.
 */
class PersonNameFormsTest {

    private val accepted = listOf("Abdullah Al-Sabah", "Anne-Marie")
    private val refused = listOf("-Ali", " -Ali", "---", "Ali2", "O'Brien")

    @Test
    fun `staff and visitor names follow the rule`() {
        for (name in accepted) {
            assertNull(name, Validators.personName(name))
            assertNull(name, VisitorDraft(mode = VisitorFormMode.ADD, name = name).nameError)
        }
        for (name in refused) {
            assertEquals(name, NameError.INVALID_FORMAT, Validators.personName(name))
            assertEquals(name, VisitorTextError.INVALID_NAME, VisitorDraft(mode = VisitorFormMode.ADD, name = name).nameError)
        }
    }

    @Test
    fun `profile, guard and site supervisor names follow the rule`() {
        for (name in accepted) {
            assertNull(name, ProfileRules.nameError(name))
            assertNull(name, EmployeeRules.nameError(name))
        }
        for (name in refused) {
            assertEquals(name, ProfileFieldError.NAME_LETTERS_ONLY, ProfileRules.nameError(name))
            assertEquals(name, EmployeeFieldError.Profile(ProfileFieldError.NAME_LETTERS_ONLY), EmployeeRules.nameError(name))
        }
    }

    @Test
    fun `bank account holder names follow the rule, typed or as stored`() {
        val holder = PayrollSettingField.ACCOUNT_HOLDER_NAME
        for (name in accepted) {
            assertNull(name, PayrollSettingForm.error(holder, name, touched = true))
            assertNull(name, PayrollSettingForm.currentError(holder, name, touched = false))
            assertNull(name, PayrollBankField.ACCOUNT_HOLDER_NAME.error(name))
            assertEquals(name, PayrollBankField.ACCOUNT_HOLDER_NAME.filter(name))
        }
        for (name in refused) {
            assertEquals(name, TaskTextError.NOT_A_NAME, PayrollSettingForm.error(holder, name, touched = true))
            assertEquals(name, TaskTextError.NOT_A_NAME, PayrollSettingForm.currentError(holder, name, touched = false))
            assertEquals(name, PayrollBankFieldError.NOT_A_NAME, PayrollBankField.ACCOUNT_HOLDER_NAME.error(name))
        }
        // The bank name is not a person's name.
        assertNull(PayrollSettingForm.error(PayrollSettingField.BANK_NAME, "Bank 2", touched = true))
    }
}
