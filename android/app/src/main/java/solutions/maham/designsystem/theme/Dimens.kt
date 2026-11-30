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
}

object Sizes {
    /** The smallest area a finger can hit reliably. */
    val touchTarget = 48.dp
    val avatar = 40.dp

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
