package solutions.maham.designsystem

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MESSAGE_BANNER_TAG
import solutions.maham.designsystem.message.MessageBannerHost
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.ProvideMessageHosts
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.testing.ScreenTest

/** Messages are shown at the top, under the top bar, so they never cover a screen's buttons. */
class MessageBannerTest : ScreenTest() {

    private val messenger = AppMessenger()
    private var submits by mutableIntStateOf(0)
    private var sheetOpen by mutableStateOf(true)
    private val felt = mutableListOf<HapticFeedbackType>()

    private val haptics = object : HapticFeedback {
        override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
            felt += hapticFeedbackType
        }
    }

    private fun showScreen() {
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides haptics) { Screen() }
        }
    }

    @Composable
    private fun Screen() {
        MahamTheme {
            val messages = remember { SnackbarHostState() }
            MessageEffect(messenger.messages, messages)
            Box(modifier = Modifier.fillMaxSize()) {
                MahamScreen(
                    title = "Selfie",
                    bottomBar = { BottomActionBar { PrimaryButton(text = "Submit", onClick = { submits++ }) } },
                ) { padding -> Text("Take a selfie", modifier = Modifier.padding(padding)) }
                MessageBannerHost(messages)
            }
        }
    }

    @Test
    fun `a success is felt as a confirmation, an error as a rejection, and plain information not at all`() {
        showScreen()

        messenger.showSuccess(uiText("Checked in"))
        compose.onNodeWithText("Checked in").assertIsDisplayed()
        compose.onNodeWithTag(MESSAGE_BANNER_TAG).performClick()
        compose.waitForIdle()
        messenger.show(uiText("You are not within the site location."), MessageKind.ERROR)
        compose.onNodeWithText("You are not within the site location.").assertIsDisplayed()
        compose.onNodeWithTag(MESSAGE_BANNER_TAG).performClick()
        compose.waitForIdle()
        messenger.show(uiText("Loading the list"), MessageKind.INFO)
        compose.onNodeWithText("Loading the list").assertIsDisplayed()

        assertEquals(listOf(HapticFeedbackType.Confirm, HapticFeedbackType.Reject), felt)
    }

    @Test
    fun `the button at the foot of a screen can be tapped while an error is shown`() {
        showScreen()
        messenger.show(uiText("You are not within the site location."), MessageKind.ERROR)

        compose.onNodeWithText("You are not within the site location.").assertIsDisplayed()
        compose.onNode(hasText("Submit") and hasClickAction()).performClick()
        compose.onNode(hasText("Submit") and hasClickAction()).performClick()

        assertEquals(2, submits)
        compose.onNodeWithText("You are not within the site location.").assertIsDisplayed()
    }

    @Test
    fun `a message sits under the top bar and goes with a tap`() {
        showScreen()
        messenger.showSuccess(uiText("Saved"))

        val banner = compose.onNodeWithTag(MESSAGE_BANNER_TAG).assertIsDisplayed().getUnclippedBoundsInRoot()
        val title = compose.onNodeWithText("Selfie").getUnclippedBoundsInRoot()
        val button = compose.onNode(hasText("Submit") and hasClickAction()).getUnclippedBoundsInRoot()
        assertTrue("The banner starts below the top bar", banner.top >= title.bottom)
        assertTrue("The banner ends above the button", banner.bottom <= button.top)
        assertTrue("The banner is big enough to tap", banner.bottom - banner.top >= Sizes.touchTarget)

        compose.onNodeWithTag(MESSAGE_BANNER_TAG).performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Saved").assertDoesNotExist()
    }

    @Test
    fun `a message raised while a sheet is open is shown once, over the sheet`() {
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                ProvideMessageHosts(messages) {
                    Box(modifier = Modifier.fillMaxSize()) {
                        Text("Sites")
                        MessageBannerHost(messages)
                    }
                    if (sheetOpen) {
                        MahamBottomSheet(onDismiss = { sheetOpen = false }, title = "Choose a site") { Text("North gate") }
                    }
                }
            }
        }
        compose.onNodeWithText("North gate").assertIsDisplayed()

        messenger.show(uiText("The sites could not be loaded."), MessageKind.ERROR)

        compose.onNodeWithText("The sites could not be loaded.").assertIsDisplayed()
        compose.onAllNodesWithTag(MESSAGE_BANNER_TAG).assertCountEquals(1)
        compose.onNodeWithText("North gate").assertIsDisplayed()

        // Once the sheet goes, the message still on show moves back over the screen.
        sheetOpen = false
        compose.waitForIdle()
        compose.onNodeWithText("North gate").assertDoesNotExist()
        compose.onNodeWithText("The sites could not be loaded.").assertIsDisplayed()
        compose.onAllNodesWithTag(MESSAGE_BANNER_TAG).assertCountEquals(1)
    }
}
