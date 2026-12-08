package solutions.maham.feature.leavepolicies

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.auth.type
import solutions.maham.testing.ScreenTest

class LeaveTypeEditorScreenTest : ScreenTest() {

    private val felt = mutableListOf<HapticFeedbackType>()
    private val haptics = object : HapticFeedback {
        override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
            felt += hapticFeedbackType
        }
    }

    @Test
    fun `Add Type on the unfinished form buzzes, scrolls back to the name and hands nothing back`() {
        val editor = LeaveTypeEditor()
        var submitted = 0
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme { LeaveTypeEditorPage(editor = editor, isSaving = false, onBack = {}, onSubmit = { submitted++ }) }
            }
        }
        compose.onNodeWithText(string(R.string.advance_notice_required)).performScrollTo()
        compose.onNodeWithText(string(R.string.leave_name)).assertIsNotDisplayed()

        compose.onNode(hasText(string(R.string.add_type)) and hasClickAction()).assertIsEnabled().performClick()
        compose.waitForIdle()

        compose.onNodeWithText(string(R.string.leave_name)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.enter_valid_days)).performScrollTo().assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
        assertEquals(0, submitted)

        compose.runOnIdle {
            editor.name.type("Sick")
            editor.daysPerYear.type("12")
        }
        compose.onNode(hasText(string(R.string.add_type)) and hasClickAction()).performClick()
        assertEquals(1, submitted)
        assertEquals("a finished form gives no warning", 1, felt.size)
    }
}
