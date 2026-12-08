package solutions.maham.designsystem.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.ui.unit.dp

/** The spacing steps of the Flutter app. Use them for every padding and gap. */
object Spacing {
    val xSmall = 4.dp
    val small = 8.dp
    val xMedium = 10.dp
    val medium = 12.dp
    val normal = 16.dp
    val large = 20.dp
    val xLarge = 24.dp
    val xxLarge = 32.dp
    val xxxLarge = 40.dp

    /** The least room between two neighbouring buttons, so that a finger does not hit the wrong one. */
    val betweenButtons = 12.dp
}

/**
 * The sizes of the owner's "large, clear controls" rule. Most users are guards with little
 * experience of smartphones, so every control is bigger than Material's defaults. The
 * components apply these sizes themselves; a screen only needs them for a control it draws on
 * its own.
 */
object Sizes {
    /** The smallest area anything tappable may have, in both directions. */
    val touchTarget = 56.dp

    /** The least height of every button. */
    val buttonHeight = 56.dp

    /** The least height of a key guard action: check-in and out, SOS, a task, submitting a form. */
    val keyActionHeight = 64.dp

    /** The least height of a list row; the whole row is the tap area. */
    val listRowMinHeight = 64.dp

    /** The least height of a chip or a segmented choice. */
    val chipMinHeight = 48.dp

    val avatar = 40.dp

    /**
     * The height of a screen's top bar, below the status bar. Messages are shown just under
     * it, clear of the buttons at the foot of a screen.
     */
    val topBarHeight = 64.dp

    /** Forms and empty views stop growing here on tablets and in landscape. */
    val contentMaxWidth = 600.dp
}

/** Corner radii: buttons and fields 8, cards 12, dialogs and sheets 16. */
internal val MahamShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(24.dp),
)
