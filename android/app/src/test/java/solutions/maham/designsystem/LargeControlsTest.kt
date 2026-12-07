package solutions.maham.designsystem

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertWidthIsAtLeast
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.testing.ScreenTest

/** The owner's rule for guards: every control big enough to hit with a thumb, and apart. */
class LargeControlsTest : ScreenTest() {

    private fun show(content: @Composable () -> Unit) {
        compose.setContent { MahamTheme(content = content) }
    }

    @Test
    fun `a button is 56dp tall and a key action 64dp across the width`() {
        show {
            Column(modifier = Modifier.width(320.dp)) {
                PrimaryButton(text = "Save", onClick = {})
                KeyActionButton(text = "Check-in", icon = painterResource(R.drawable.ic_clock), onClick = {})
            }
        }

        compose.onNodeWithText("Save").assertHeightIsAtLeast(Sizes.buttonHeight)
        compose.onNodeWithText("Check-in").assertHeightIsAtLeast(Sizes.keyActionHeight).assertWidthIsAtLeast(320.dp)
    }

    @Test
    fun `an icon button and a top bar action can be hit in a 56dp square`() {
        show {
            Row {
                MahamIconButton(icon = painterResource(R.drawable.ic_edit), contentDescription = "Edit", onClick = {})
                TopBarAction(icon = painterResource(R.drawable.ic_filter), label = "Filter", onClick = {})
            }
        }

        listOf("Edit", "Filter").forEach { label ->
            compose.onNodeWithContentDescription(label)
                .assertHeightIsAtLeast(Sizes.touchTarget)
                .assertWidthIsAtLeast(Sizes.touchTarget)
        }
    }

    @Test
    fun `stacked buttons share the width and keep 12dp apart`() {
        show {
            StackedButtons(modifier = Modifier.width(320.dp)) {
                PrimaryButton(text = "Approve", onClick = {})
                PrimaryButton(text = "Reject", onClick = {})
            }
        }

        val first = compose.onNodeWithText("Approve").getUnclippedBoundsInRoot()
        val second = compose.onNodeWithText("Reject").getUnclippedBoundsInRoot()
        assertEquals(320f, (first.right - first.left).value, 0.5f)
        assertEquals((first.right - first.left).value, (second.right - second.left).value, 0.5f)
        assertEquals((first.bottom - first.top).value, (second.bottom - second.top).value, 0.5f)
        assertTrue(second.top - first.bottom >= Spacing.betweenButtons)
    }

    @Test
    fun `a chip and a segment are at least 48dp tall`() {
        show {
            Column(modifier = Modifier.fillMaxWidth()) {
                ChoiceChip(label = "Monday", selected = true, onClick = {})
                SegmentedChoice(options = listOf("Employees", "Site Supervisors"), selected = "Employees", label = { it }, onSelect = {})
            }
        }

        listOf("Monday", "Employees", "Site Supervisors").forEach { label ->
            compose.onNodeWithText(label).assertHeightIsAtLeast(Sizes.chipMinHeight)
        }
    }

    @Test
    fun `a checkbox row is 64dp tall and its words tick it`() {
        var checked by mutableStateOf(false)
        show { CheckboxRow(label = "Select All", checked = checked, onCheckedChange = { checked = it }) }

        compose.onNodeWithText("Select All").assertHeightIsAtLeast(Sizes.listRowMinHeight).assertIsOff()
        compose.onNodeWithText("Select All").performClick()

        compose.onNodeWithText("Select All").assertIsOn()
        assertTrue(checked)
    }
}
