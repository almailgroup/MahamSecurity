package solutions.maham.navigation

import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.navigation.MainDestination

class DestinationLabelsTest {

    @Test
    fun `every destination has the label of the Flutter bar`() {
        assertEquals(
            mapOf(
                MainDestination.HOME to R.string.home,
                MainDestination.TASKS to R.string.taskslogs,
                MainDestination.SHIFT to R.string.shift,
                MainDestination.SHIFTING to R.string.shifting,
                MainDestination.INSTRUCTION to R.string.instruction,
                MainDestination.SETTING to R.string.setting,
            ),
            MainDestination.entries.associateWith { it.labelRes },
        )
    }
}
