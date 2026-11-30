package solutions.maham.navigation

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.navigation.MainDestination

class DestinationIconsTest {

    @Test
    fun `every destination has the outline and the filled icon of the Flutter bar`() {
        assertEquals(
            mapOf(
                MainDestination.HOME to (R.drawable.ic_home to R.drawable.ic_home_fill),
                MainDestination.TASKS to (R.drawable.ic_task to R.drawable.ic_task_fill),
                MainDestination.SHIFT to (R.drawable.ic_shift to R.drawable.ic_shift_fill),
                MainDestination.SHIFTING to (R.drawable.ic_shift to R.drawable.ic_shift_fill),
                MainDestination.INSTRUCTION to (R.drawable.ic_instruction to R.drawable.ic_instruction_fill),
                MainDestination.SETTING to (R.drawable.ic_setting to R.drawable.ic_setting_fill),
            ),
            MainDestination.entries.associateWith { it.iconRes(selected = false) to it.iconRes(selected = true) },
        )
    }

    @Test
    fun `no bar shows the same icon twice`() {
        AccountType.entries.forEach { type ->
            val icons = MainDestination.forAccountType(type).map { it.iconRes(selected = false) }
            assertEquals("bar of $type", icons.size, icons.toSet().size)
        }
    }

    @Test
    fun `the selected icon differs from the unselected one`() {
        MainDestination.entries.forEach { assertNotEquals(it.iconRes(selected = false), it.iconRes(selected = true)) }
    }
}
