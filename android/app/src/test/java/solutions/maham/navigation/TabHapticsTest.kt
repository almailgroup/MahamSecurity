package solutions.maham.navigation

import androidx.annotation.StringRes
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isSelectable
import androidx.compose.ui.test.performClick
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

/** The bottom bar ticks lightly when the user moves to another tab, and at no other time. */
class TabHapticsTest : ScreenTest() {

    private var navigation by mutableStateOf(MainNavigationState(MainDestination.forAccountType(AccountType.GUARD)))
    private val ticks = mutableListOf<HapticFeedbackType>()

    private val recorder = object : HapticFeedback {
        override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
            ticks += hapticFeedbackType
        }
    }

    private fun show() {
        compose.setContent {
            CompositionLocalProvider(LocalHapticFeedback provides recorder) {
                MahamTheme {
                    SignedInNavHost(
                        navigation = navigation,
                        features = FeatureRegistry.of(emptyList()),
                        onSelectTab = { destination ->
                            val offered = destination in navigation.destinations
                            if (offered) navigation = navigation.copy(selected = destination)
                            offered
                        },
                        onBackOnShell = {},
                        messages = remember { SnackbarHostState() },
                    )
                }
            }
        }
    }

    private fun tab(@StringRes label: Int): SemanticsNodeInteraction = compose.onNode(hasText(string(label)) and isSelectable())

    @Test
    fun `switching to another tab ticks once with a selection tick`() {
        show()

        tab(R.string.taskslogs).performClick()

        tab(R.string.taskslogs).assertIsSelected()
        assertEquals(listOf(HapticFeedbackType.SegmentTick), ticks)
    }

    @Test
    fun `tapping the tab already shown does not tick`() {
        show()

        tab(R.string.home).performClick()
        compose.waitForIdle()

        assertEquals(emptyList<HapticFeedbackType>(), ticks)
    }

    @Test
    fun `the app changing the tab by itself does not tick`() {
        show()

        // As when a notification opens a screen on another tab.
        navigation = navigation.copy(selected = MainDestination.SETTING)
        compose.waitForIdle()
        tab(R.string.setting).assertIsSelected()

        assertEquals(emptyList<HapticFeedbackType>(), ticks)

        tab(R.string.home).performClick()
        assertEquals(listOf(HapticFeedbackType.SegmentTick), ticks)
    }
}
