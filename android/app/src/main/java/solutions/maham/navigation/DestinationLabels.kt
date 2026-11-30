package solutions.maham.navigation

import androidx.annotation.StringRes
import solutions.maham.R
import solutions.maham.core.navigation.MainDestination

/** The label under a selected bottom bar item. */
@get:StringRes
val MainDestination.labelRes: Int
    get() = when (this) {
        MainDestination.HOME -> R.string.home
        MainDestination.TASKS -> R.string.taskslogs
        MainDestination.SHIFT -> R.string.shift
        MainDestination.SHIFTING -> R.string.shifting
        MainDestination.INSTRUCTION -> R.string.instruction
        MainDestination.SETTING -> R.string.setting
    }
