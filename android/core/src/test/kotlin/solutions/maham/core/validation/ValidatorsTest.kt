package solutions.maham.core.validation

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.repository.SignInIdentifier

class ValidatorsTest {

    // Kuwait in the country picker data: eight digits.
    private val kuwait = PhoneRule(dialCode = "965", minLength = 8, maxLength = 8)
    private val india = PhoneRule(dialCode = "91", minLength = 10, maxLength = 10)
    private val ranged = PhoneRule(dialCode = "49", minLength = 7, maxLength = 11)

    @Test
    fun email_required() {
        assertEquals(EmailError.REQUIRED, Validators.email(""))
    }

    @Test
    fun email_accepted() {
        for (value in listOf(
            "a@b.com", "ops@alnoor.com", "OPS@ALNOOR.COM", "first.last+tag@mail.example.co",
            "user_name%1-x@sub-domain.example.in", "a@b.Co", "a@b.IN", "1@2.com", "a@b.c.com", "a@..com",
            "a@-.co", ".@b.com",
        )) {
            assertNull(value, Validators.email(value))
        }
    }

    @Test
    fun email_refused() {
        for (value in listOf(
            // Only .com, .co and .in end an accepted address.
            "a@b.org", "a@b.net", "a@b.kw", "a@b.com.kw", "a@b.co.uk", "a@b.comm", "a@b.c", "a@b.i",
            // Structure.
            "a", "a@", "@b.com", "a@.com", "a@com", "a.com", "a@b@c.com", "a@@b.com", "a b@c.com",
            "a@b .com", "a@b.com.", "a@b_c.com", "a!b@c.com", "a@b.com ", " a@b.com", "a@b.com\n",
            // Letters outside ASCII do not match the case-insensitive A-Z.
            "\u00E9@b.com", "a@b\u00E9.com", "a@b.\u212Aom", "a@\u017F.com",
        )) {
            assertEquals(value, EmailError.INVALID_FORMAT, Validators.email(value))
        }
    }

    @Test
    fun emailOrMobile_required() {
        assertEquals(EmailOrMobileError.REQUIRED, Validators.emailOrMobile("", kuwait))
        assertEquals(EmailOrMobileError.REQUIRED, Validators.emailOrMobile("   ", kuwait))
        assertEquals(EmailOrMobileError.REQUIRED, Validators.emailOrMobile("\t\n\u00A0\u0085\uFEFF", null))
    }

    @Test
    fun emailOrMobile_digitsAreAMobileNumber_checkedAgainstTheCountry() {
        assertNull(Validators.emailOrMobile("55512345", kuwait))
        assertNull(Validators.emailOrMobile("  55512345  ", kuwait))
        assertEquals(EmailOrMobileError.INVALID_MOBILE_FORMAT, Validators.emailOrMobile("5551234", kuwait))
        assertEquals(EmailOrMobileError.INVALID_MOBILE_FORMAT, Validators.emailOrMobile("555123456", kuwait))

        // One leading zero does not count.
        assertNull(Validators.emailOrMobile("055512345", kuwait))
        assertEquals(EmailOrMobileError.INVALID_MOBILE_FORMAT, Validators.emailOrMobile("05551234", kuwait))
        assertEquals(EmailOrMobileError.INVALID_MOBILE_FORMAT, Validators.emailOrMobile("0055512345", kuwait))
        assertNull(Validators.emailOrMobile("0055512345", PhoneRule("965", 9, 9)))

        // Both ends of a range are inside it.
        assertEquals(EmailOrMobileError.INVALID_MOBILE_FORMAT, Validators.emailOrMobile("123456", ranged))
        assertNull(Validators.emailOrMobile("1234567", ranged))
        assertNull(Validators.emailOrMobile("12345678901", ranged))
        assertEquals(EmailOrMobileError.INVALID_MOBILE_FORMAT, Validators.emailOrMobile("123456789012", ranged))
    }

    @Test
    fun emailOrMobile_theMinusSignQuirkOfTheDigitTest() {
        // "-1234567" counts as digits and as eight characters.
        assertNull(Validators.emailOrMobile("-1234567", kuwait))
        assertEquals(EmailOrMobileError.INVALID_MOBILE_FORMAT, Validators.emailOrMobile("-12345678", kuwait))
    }

    @Test
    fun emailOrMobile_anythingElseIsAnEmailAddress() {
        assertNull(Validators.emailOrMobile("ops@alnoor.com", kuwait))
        assertNull(Validators.emailOrMobile("  ops@alnoor.com  ", kuwait))
        assertEquals(EmailOrMobileError.INVALID_EMAIL_FORMAT, Validators.emailOrMobile("ops@alnoor", kuwait))
        assertEquals(EmailOrMobileError.INVALID_EMAIL_FORMAT, Validators.emailOrMobile("555 12345", kuwait))
        assertEquals(EmailOrMobileError.INVALID_EMAIL_FORMAT, Validators.emailOrMobile("+96555512345", kuwait))
        assertEquals(EmailOrMobileError.INVALID_EMAIL_FORMAT, Validators.emailOrMobile("5551234a", kuwait))
        assertEquals(EmailOrMobileError.INVALID_EMAIL_FORMAT, Validators.emailOrMobile("\u0665\u0665\u0665\u0661\u0662\u0663\u0664\u0665", kuwait))
        // Without a selected country even digits are judged as an email address.
        assertEquals(EmailOrMobileError.INVALID_EMAIL_FORMAT, Validators.emailOrMobile("55512345", null))
    }

    @Test
    fun mobile() {
        assertEquals(MobileError.REQUIRED, Validators.mobile("", kuwait))
        assertEquals(MobileError.REQUIRED, Validators.mobile("  ", kuwait))
        assertNull(Validators.mobile("55512345", kuwait))
        assertNull(Validators.mobile(" 055512345 ", kuwait))
        assertNull(Validators.mobile("9876543210", india))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("987654321", india))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("98765432101", india))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("5551234", kuwait))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("555123456", kuwait))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("555 12345", kuwait))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("5551234a", kuwait))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("ops@alnoor.com", kuwait))
        assertEquals(MobileError.INVALID_FORMAT, Validators.mobile("55512345", null))
    }

    @Test
    fun isOnlyDigits() {
        assertTrue(Validators.isOnlyDigits("0"))
        assertTrue(Validators.isOnlyDigits("0123456789"))
        assertTrue(Validators.isOnlyDigits("-5"))
        assertFalse(Validators.isOnlyDigits(""))
        assertFalse(Validators.isOnlyDigits("-"))
        assertFalse(Validators.isOnlyDigits("--5"))
        assertFalse(Validators.isOnlyDigits("5-"))
        assertFalse(Validators.isOnlyDigits("+5"))
        assertFalse(Validators.isOnlyDigits("5 5"))
        assertFalse(Validators.isOnlyDigits("5.5"))
        assertFalse(Validators.isOnlyDigits("55\n"))
        assertFalse(Validators.isOnlyDigits("\u0665"))
    }

    @Test
    fun signInIdentifier_usesTheSameDigitTestAsTheValidation() {
        assertEquals(SignInIdentifier.Mobile("965", "55512345"), Validators.signInIdentifier(" 55512345 ", "965"))
        assertEquals("+965 55512345", SignInIdentifier.Mobile("965", "55512345").formatted)
        assertEquals("+965 055512345", (Validators.signInIdentifier("055512345", "965") as SignInIdentifier.Mobile).formatted)
        assertEquals(SignInIdentifier.Email("ops@alnoor.com"), Validators.signInIdentifier("  ops@alnoor.com ", "965"))
        assertEquals(1, Validators.signInIdentifier("55512345", "965").loginType.value)
        assertEquals(2, Validators.signInIdentifier("ops@alnoor.com", "965").loginType.value)
    }

    @Test
    fun currentPassword_onlyHasToBePresent() {
        assertEquals(CurrentPasswordError.REQUIRED, Validators.currentPassword(""))
        assertNull(Validators.currentPassword(" "))
        assertNull(Validators.currentPassword("a"))
    }

    @Test
    fun newPassword_required() {
        assertEquals(NewPasswordError.REQUIRED, Validators.newPassword(""))
    }

    @Test
    fun newPassword_length() {
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcde1!"))
        assertNull(Validators.newPassword("Abcdef1!"))
        // The pattern has no upper limit; the field stops at 20 characters and the server refuses more.
        assertNull(Validators.newPassword("Abcdef1!" + "x".repeat(12)))
        assertNull(Validators.newPassword("Abcdef1!" + "x".repeat(300)))
        assertEquals(20, Validators.PASSWORD_FIELD_MAX_LENGTH)
    }

    @Test
    fun newPassword_needsEachCharacterClass() {
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("abcdefg1!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("ABCDEFG1!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcdefgh!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcdefg12"))
        // Letters and digits outside ASCII do not stand in for a-z, A-Z and 0-9.
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("\u00C9\u00E9\u00E9\u00E9\u00E9\u00E9\u00E9\u00E91!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("\u00C9bcdefg1!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("A\u00E9\u00E9\u00E9\u00E9\u00E9\u00E9\u00E91!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcdefg\u0661!"))
    }

    @Test
    fun newPassword_specialCharacters() {
        for (special in "!@#\$%^&*_,.?\u2019:;\"") {
            assertNull("special $special", Validators.newPassword("Abcdefg1$special"))
        }
        // Not in the set, among them the plain apostrophe.
        for (other in "'-+=()[]{}<>/\\|~` ") {
            assertEquals("other $other", NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcdefg1$other"))
        }
        assertNull(Validators.newPassword("Abc defg1!"))
    }

    @Test
    fun newPassword_staysOnOneLine() {
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcdef1!\n"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcd\ref1!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("Abcd\u2028ef1!"))
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.newPassword("\u2029Abcdef1!"))
        assertNull(Validators.newPassword("Abcd\tef1!"))
    }

    @Test
    fun changedPassword_mustDifferFromTheCurrentOne() {
        assertEquals(NewPasswordError.SAME_AS_CURRENT, Validators.changedPassword("Abcdef1!", "Abcdef1!"))
        assertNull(Validators.changedPassword("Abcdef1!", "Abcdef1?"))
        assertNull(Validators.changedPassword("Abcdef1!", ""))
        // The pattern message comes first.
        assertEquals(NewPasswordError.INVALID_PATTERN, Validators.changedPassword("abc", "abc"))
        assertEquals(NewPasswordError.REQUIRED, Validators.changedPassword("", ""))
    }

    @Test
    fun confirmPassword() {
        assertEquals(ConfirmPasswordError.REQUIRED, Validators.confirmPassword("", "Abcdef1!"))
        assertEquals(ConfirmPasswordError.REQUIRED, Validators.confirmPassword("", ""))
        assertEquals(ConfirmPasswordError.NOT_MATCH, Validators.confirmPassword("Abcdef1?", "Abcdef1!"))
        assertEquals(ConfirmPasswordError.NOT_MATCH, Validators.confirmPassword("abcdef1!", "Abcdef1!"))
        assertEquals(ConfirmPasswordError.NOT_MATCH, Validators.confirmPassword("Abcdef1! ", "Abcdef1!"))
        assertNull(Validators.confirmPassword("Abcdef1!", "Abcdef1!"))
    }

    @Test
    fun otpCode() {
        assertEquals(OtpCodeError.REQUIRED, Validators.otpCode(""))
        assertEquals(OtpCodeError.INVALID_LENGTH, Validators.otpCode("1"))
        assertEquals(OtpCodeError.INVALID_LENGTH, Validators.otpCode("123"))
        assertNull(Validators.otpCode("1234"))
        assertNull(Validators.otpCode("12345"))
        assertEquals(4, Validators.OTP_CODE_LENGTH)
    }

    @Test
    fun authenticatorCode() {
        assertEquals(AuthenticatorCodeError.INVALID_LENGTH, Validators.authenticatorCode(""))
        assertEquals(AuthenticatorCodeError.INVALID_LENGTH, Validators.authenticatorCode("12345"))
        assertNull(Validators.authenticatorCode("123456"))
        assertNull(Validators.authenticatorCode(" 123456 "))
        assertEquals(AuthenticatorCodeError.INVALID_LENGTH, Validators.authenticatorCode("1234567"))
        assertEquals(AuthenticatorCodeError.INVALID_LENGTH, Validators.authenticatorCode("123 456"))
        assertEquals("123456", Validators.normalizedAuthenticatorCode(" 123456\n"))
    }

    @Test
    fun personName_required() {
        assertEquals(NameError.REQUIRED, Validators.personName(""))
        // Only the untrimmed value decides "required"; blanks alone are a format failure.
        assertEquals(NameError.INVALID_FORMAT, Validators.personName("   "))
    }

    @Test
    fun personName_accepted() {
        for (value in listOf(
            "A", "Ramesh Kumar", "  Ramesh Kumar  ", "\u0645\u062D\u0645\u062F \u0639\u0644\u064A",
            // Gujarati with a vowel sign, the case the Flutter pattern was written for.
            "\u0AB0\u0AAE\u0AC7\u0AB6", "Jos\u00E9 Mar\u00EDa", "e\u0301", "Anne\u00A0Marie", "Anne\tMarie",
            "Kumar\nRamesh", "\uD835\uDC00",
            // The server's rule takes hyphens after the first letter, since commit dd44195a.
            "Ramesh-Kumar", "Abdullah Al-Sabah", "Anne-Marie", "Ali-", "Ali - Sabah", "\u0639\u0628\u062F-\u0627\u0644\u0644\u0647",
        )) {
            assertNull(value, Validators.personName(value))
        }
    }

    @Test
    fun personName_refused() {
        for (value in listOf(
            "Ramesh1", "R@mesh", "O'Brien", "Ramesh_Kumar", "Ramesh,Kumar", "123", ".", ". .",
            "\u0301", "\uD83D\uDE00", "Ramesh \uD83D\uDE00",
            // The letter has to be on the first line.
            ".\nRamesh", "-\nRamesh",
            // The server's rule takes no dots, and no hyphen before the first character that is not a space.
            "Dr. A. P. J. Abdul Kalam", ". A", "-Ali", " -Ali", "\t-Ali", "---", "Ali2", "O\u2019Brien",
        )) {
            assertEquals(value, NameError.INVALID_FORMAT, Validators.personName(value))
        }
    }

    @Test
    fun personNameCharacters_keepsWhatTheRuleTakes() {
        assertEquals("Abdullah Al-Sabah", Validators.personNameCharacters("Abdullah2 Al-Sabah."))
        assertEquals("OBrien", Validators.personNameCharacters("O'Brien"))
        assertFalse(Validators.isPersonName(""))
        assertTrue(Validators.isPersonName(" Anne-Marie"))
        assertFalse(Validators.isPersonName("\n-Ali"))
    }

    @Test
    fun requiredText() {
        assertEquals(RequiredTextError.REQUIRED, Validators.requiredText(""))
        assertEquals(RequiredTextError.TOO_SHORT, Validators.requiredText("A"))
        assertEquals(RequiredTextError.TOO_SHORT, Validators.requiredText(" "))
        assertNull(Validators.requiredText("HR"))
        assertNull(Validators.requiredText("A1"))
        assertNull(Validators.requiredText("1 \u0645"))
        assertEquals(RequiredTextError.NO_LETTER, Validators.requiredText("12"))
        assertEquals(RequiredTextError.NO_LETTER, Validators.requiredText("  "))
        assertEquals(RequiredTextError.NO_LETTER, Validators.requiredText("#1-2"))
    }

    @Test
    fun everyFailure_namesTheFlutterMessage() {
        val keys = mapOf<ValidationError, String?>(
            EmailError.REQUIRED to "errorEmailAddressRequired",
            EmailError.INVALID_FORMAT to "errorEmailAddressInvalidFormat",
            EmailOrMobileError.REQUIRED to "errorEmailMobileRequired",
            EmailOrMobileError.INVALID_MOBILE_FORMAT to "errorMobileInvalidFormat",
            EmailOrMobileError.INVALID_EMAIL_FORMAT to "errorEmailAddressInvalidFormat",
            MobileError.REQUIRED to "pleaseEnterMobileNumber",
            MobileError.INVALID_FORMAT to "errorMobileInvalidFormat",
            CurrentPasswordError.REQUIRED to "errorPasswordRequired",
            NewPasswordError.REQUIRED to "errorPasswordRequired",
            NewPasswordError.INVALID_PATTERN to "errorPasswordInvalidPattern",
            NewPasswordError.SAME_AS_CURRENT to "errorNewPasswordSameAsCurrent",
            ConfirmPasswordError.REQUIRED to "errorConfirmPasswordRequired",
            ConfirmPasswordError.NOT_MATCH to "errorConfirmPasswordNotMatch",
            OtpCodeError.REQUIRED to null,
            OtpCodeError.INVALID_LENGTH to null,
            AuthenticatorCodeError.INVALID_LENGTH to null,
            NameError.REQUIRED to "errorExtraInputRequired",
            NameError.INVALID_FORMAT to "errorInvalidFullName",
            RequiredTextError.REQUIRED to "errorExtraInputRequired",
            RequiredTextError.TOO_SHORT to "minimum2CharacterRequired",
            RequiredTextError.NO_LETTER to "pleaseEnterAValidInput",
        )

        assertEquals(allErrors.toSet(), keys.keys)
        for ((error, key) in keys) assertEquals(error.toString(), key, error.messageKey)
    }

    @Test
    fun everyMessageKey_existsAsAnAndroidString() {
        // The generated resources name each string after its Flutter key in snake_case.
        val resources = File("../app/src/main/res/values/strings.xml")
        assertTrue("run from the :core project directory; missing ${resources.absolutePath}", resources.isFile)
        val names = Regex("<string name=\"([^\"]+)\"").findAll(resources.readText()).map { it.groupValues[1] }.toSet()

        for (key in allErrors.mapNotNull { it.messageKey }.toSet()) {
            val name = key.replace(Regex("(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])"), "_").lowercase()
            assertTrue("$key should be R.string.$name", name in names)
        }
    }

    private val allErrors: List<ValidationError> =
        EmailError.entries + EmailOrMobileError.entries + MobileError.entries + CurrentPasswordError.entries +
            NewPasswordError.entries + ConfirmPasswordError.entries + OtpCodeError.entries +
            AuthenticatorCodeError.entries + NameError.entries + RequiredTextError.entries
}
