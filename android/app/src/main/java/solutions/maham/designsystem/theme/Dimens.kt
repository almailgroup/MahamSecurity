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
 * The sizes of the owner's "clear controls" rule. Most users are guards with little experience
 * of smartphones, so every control is easy to find and to hit, but not oversized. The
 * components apply these sizes themselves; a screen only needs them for a control it draws on
 * its own.
 */
object Sizes {
    /**
     * The tap area of a stand-alone icon button in a header or a toolbar, such as back, and of a
     * top-bar action.
     */
    val touchTarget = 56.dp

    /** The smallest area anything tappable may have, in both directions. */
    val minTouchTarget = 48.dp

    /** The least height of the main action of a screen, a dialog or a sheet. */
    val buttonHeight = 56.dp

    /** The least height of a key guard action: check-in and out, SOS, a task, submitting a form. */
    val keyActionHeight = 64.dp

    /**
     * The least height of a secondary action inside a card, a row or next to content: Read more,
     * Delete, Edit, View, Call, Retry and the like.
     */
    val compactButtonHeight = 48.dp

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

/**
 * The sizes of icons that are not part of a labelled control. An icon inside a button, a chip
 * or a menu entry takes its size from its words instead (see `controlIconSize`), so that it is
 * always a little smaller than the label next to it.
 */
object IconSizes {
    /** The symbol of a stand-alone icon button, inside its 48 or 56dp tap area. */
    val standalone = 20.dp

    /** The icons of a top bar, its back arrow and the bottom navigation bar. */
    val toolbar = 22.dp

    /** The icon in front of a list or menu row, inside its tile if it has one. */
    val listLeading = 22.dp

    /** The arrow or chevron at the end of a row. */
    val rowTrailing = 20.dp

    /** A status or detail icon in front of a line of small text, such as an address. */
    val inline = 16.dp
}

/** Corner radii: buttons and fields 8, cards 12, dialogs and sheets 16. */
internal val MahamShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(24.dp),
)
