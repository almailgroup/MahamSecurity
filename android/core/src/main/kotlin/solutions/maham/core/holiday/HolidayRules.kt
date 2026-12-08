package solutions.maham.core.holiday

import java.time.LocalDate
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.AccessRule
import solutions.maham.core.shifting.ChangeLog
import solutions.maham.core.task.TaskTextRule

/**
 * Who may see and change the company's holidays. The keys are the Flutter app's
 * (`holiday_list_view.dart`); the server (`holidaySettingRouter.ts`) asks a company role for
 * both keys before a change.
 */
object HolidayRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    val VIEW = AccessRule(COMPANY_SIDE, listOf(Permission.HOLIDAY_SETTING_VIEW))

    /** Adding and removing a holiday. */
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.HOLIDAY_SETTING_VIEW, Permission.HOLIDAY_SETTING_UPDATE))

    /** The Flutter field takes at most fifty characters. */
    const val TITLE_LIMIT = 50

    /** The title as the Flutter form checks it once typed (`ExtraInput.dirty(atleastOneLetter: true)`). */
    val TITLE = TaskTextRule(minLength = 2, maxLength = 10000, needsLetter = true)

    /** The calendar ends on the first day of 2100, as the Flutter one does. */
    val LAST_DAY: LocalDate = LocalDate.of(2100, 1, 1)

    /**
     * Letters with their marks and the plain space, at most [TITLE_LIMIT] characters. The
     * Flutter field also lets other white space through, which the server refuses.
     */
    fun titleCharacters(text: String): String {
        val kept = StringBuilder()
        var count = 0
        var index = 0
        while (index < text.length && count < TITLE_LIMIT) {
            val point = text.codePointAt(index)
            if (point == ' '.code || isLetterOrMark(point)) {
                kept.appendCodePoint(point)
                count++
            }
            index += Character.charCount(point)
        }
        return kept.toString()
    }

    private fun isLetterOrMark(point: Int): Boolean = when (Character.getType(point).toByte()) {
        Character.UPPERCASE_LETTER, Character.LOWERCASE_LETTER, Character.TITLECASE_LETTER,
        Character.MODIFIER_LETTER, Character.OTHER_LETTER,
        Character.NON_SPACING_MARK, Character.COMBINING_SPACING_MARK, Character.ENCLOSING_MARK,
        -> true
        else -> false
    }

    /** The first day a holiday may be added on: tomorrow on the company's calendar. */
    fun firstDay(today: LocalDate): LocalDate = today.plusDays(1)
}

/** Tells the holiday list that a holiday was added on the form above it. */
class HolidayChanges : ChangeLog()
