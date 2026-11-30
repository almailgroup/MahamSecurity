package solutions.maham.navigation

import androidx.annotation.DrawableRes
import solutions.maham.R
import solutions.maham.core.navigation.MainDestination

/** The bottom bar icon of a destination: the outline, or the filled form for the selected tab. */
@DrawableRes
fun MainDestination.iconRes(selected: Boolean): Int = when (this) {
    MainDestination.HOME -> if (selected) R.drawable.ic_home_fill else R.drawable.ic_home
    MainDestination.TASKS -> if (selected) R.drawable.ic_task_fill else R.drawable.ic_task
    // Shift and Shifting are never in the same bar and share the clock, as in the Flutter app.
    MainDestination.SHIFT, MainDestination.SHIFTING -> if (selected) R.drawable.ic_shift_fill else R.drawable.ic_shift
    MainDestination.INSTRUCTION -> if (selected) R.drawable.ic_instruction_fill else R.drawable.ic_instruction
    MainDestination.SETTING -> if (selected) R.drawable.ic_setting_fill else R.drawable.ic_setting
}
