package solutions.maham.designsystem

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.test.assertHasClickAction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

/** Change 7 of the simplicity review: no silent grey button on a form. */
class FormErrorsTest : ScreenTest() {

    private val felt = mutableListOf<HapticFeedbackType>()

    private val haptics = object : HapticFeedback {
        override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
            felt += hapticFeedbackType
        }
    }

    @Test
    fun `an unfinished form's button stays tappable, says what is missing with a warning buzz, and does not save`() {
        var saved = 0
        var revealed = 0
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme {
                    PrimaryButton(text = "Create", onClick = { saved++ }, enabled = false, onIncomplete = { revealed++ })
                }
            }
        }

        compose.onNodeWithText("Create").assertIsEnabled().assertHasClickAction().performClick()

        assertEquals(0, saved)
        assertEquals(1, revealed)
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
    }

    @Test
    fun `a finished form saves with no buzz, and a button without a reveal stays grey`() {
        var saved = 0
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme {
                    Column {
                        PrimaryButton(text = "Create", onClick = { saved++ }, enabled = true, onIncomplete = { error("not unfinished") })
                        PrimaryButton(text = "Delete", onClick = { saved++ }, enabled = false)
                    }
                }
            }
        }

        compose.onNodeWithText("Create").performClick()
        compose.onNodeWithText("Delete").assertIsNotEnabled()

        assertEquals(1, saved)
        assertEquals(emptyList<HapticFeedbackType>(), felt)
    }

    @Test
    fun `the tap scrolls the form to the first field that says what it needs`() {
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) {
                MahamTheme {
                    var shown by remember { mutableStateOf(false) }
                    val name = remember { TextFieldState() }
                    MahamScreen(
                        title = "Form",
                        bottomBar = { KeyActionButton(text = "Create", icon = painterResource(R.drawable.ic_tick), onClick = {}, enabled = false, onIncomplete = { shown = true }) },
                    ) { padding ->
                        Column(modifier = Modifier.padding(padding).verticalScroll(rememberScrollState())) {
                            Spacer(modifier = Modifier.height(2000.dp))
                            PickerField(label = "Site", value = null, onClick = {}, onClear = null, error = "Please select site".takeIf { shown })
                            Spacer(modifier = Modifier.height(400.dp))
                            MahamTextField(state = name, label = "Name", error = "Please enter a name".takeIf { shown })
                        }
                    }
                }
            }
        }
        compose.onNodeWithText("Site").assertIsNotDisplayed()

        compose.onNodeWithText("Create").performClick()
        compose.waitForIdle()

        compose.onNodeWithText("Please select site").assertIsDisplayed()
        assertEquals(listOf(HapticFeedbackType.Reject), felt)
    }
}
