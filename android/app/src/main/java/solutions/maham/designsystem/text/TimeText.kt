package solutions.maham.designsystem.text

import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.State
import androidx.compose.runtime.produceState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Duration
import kotlin.time.Instant
import kotlinx.coroutines.delay
import solutions.maham.R
import solutions.maham.core.time.TimeAgo
import solutions.maham.core.time.TimeSource

/** Where the screens read the time from. A test puts a fixed moment here. */
val LocalTimeSource = staticCompositionLocalOf { TimeSource.SYSTEM }

/** The current moment, read again every [every]: for a clock, a running total, "5m ago". */
@Composable
fun rememberNow(every: Duration): State<Instant> {
    val time = LocalTimeSource.current
    return produceState(initialValue = time.now(), time, every) {
        while (true) {
            delay(every)
            value = time.now()
        }
    }
}

/** The language the app is shown in, for dates and times. */
val currentLocale: Locale
    @Composable
    @ReadOnlyComposable
    get() = LocalConfiguration.current.locales[0]

@Composable
@ReadOnlyComposable
fun TimeAgo.asString(): String = when (this) {
    TimeAgo.JustNow -> stringResource(R.string.time_just_now)
    is TimeAgo.Minutes -> stringResource(R.string.time_minutes_short, count)
    is TimeAgo.Hours -> stringResource(R.string.time_hours_short, count)
    is TimeAgo.Days -> stringResource(R.string.time_days_short, count)
    is TimeAgo.OnDate -> date.format(DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale))
}
