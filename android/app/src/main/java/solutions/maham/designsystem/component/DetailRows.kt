package solutions.maham.designsystem.component

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.model.GeoPoint
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.dial
import solutions.maham.platform.dialableNumber
import solutions.maham.platform.openMapAt

/**
 * One fact of a record: its label and its value side by side. At large text sizes both wrap
 * in their own column, and a screen reader reads them as one. A phone number or a place may
 * carry its one-tap [link], "Call" or "View on map", drawn under the line.
 */
@Composable
fun DetailRow(label: String, value: String, modifier: Modifier = Modifier, link: ContactLink? = null) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Row(
            modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            Text(
                text = label,
                modifier = Modifier.weight(LABEL_SHARE),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                text = value,
                modifier = Modifier.weight(1f - LABEL_SHARE),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurface,
            )
        }
        link?.let { ContactLinkButton(it) }
    }
}

private const val LABEL_SHARE = 0.38f

/** What a phone number or a place offers: to dial it, or to see it on the map. */
sealed interface ContactLink {

    data class Call(val number: String) : ContactLink

    data class Map(val latitude: Double, val longitude: Double) : ContactLink

    companion object {
        /** "Call", for a number with enough digits to dial; null otherwise. */
        fun call(number: String?): ContactLink? = dialableNumber(number)?.let(::Call)

        /**
         * "View on map", only for a known position. An address alone is not looked up, so the
         * pin is never in the wrong place; 0,0 is what a record without a position sends.
         */
        fun map(point: GeoPoint?): ContactLink? {
            val latitude = point?.latitude ?: return null
            val longitude = point.longitude ?: return null
            return if (latitude == 0.0 && longitude == 0.0) null else Map(latitude, longitude)
        }
    }
}

/** "Call" or "View on map": a compact secondary button that opens the phone app or the maps app. */
@Composable
fun ContactLinkButton(link: ContactLink, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val isCall = link is ContactLink.Call
    SecondaryButton(
        text = stringResource(if (isCall) R.string.contact_call else R.string.site_location_view_on_map),
        onClick = {
            when (link) {
                is ContactLink.Call -> context.dial(link.number)
                is ContactLink.Map -> context.openMapAt(link.latitude, link.longitude)
            }
        },
        modifier = modifier,
        leadingIcon = painterResource(if (isCall) R.drawable.ic_phone else R.drawable.ic_location),
        size = ButtonSize.COMPACT,
    )
}

/** The round icon in front of the title of a card. */
@Composable
fun CardIcon(@DrawableRes iconRes: Int, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier.size(40.dp).background(MaterialTheme.colorScheme.secondaryContainer, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            painter = painterResource(iconRes),
            contentDescription = null,
            modifier = Modifier.size(IconSizes.listLeading),
            tint = MaterialTheme.colorScheme.onSecondaryContainer,
        )
    }
}

/** A card of a details screen: an icon and a heading, a line, then [content]. */
@Composable
fun DetailCard(
    title: String,
    @DrawableRes iconRes: Int,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
            Icon(
                painter = painterResource(iconRes),
                contentDescription = null,
                modifier = Modifier.size(IconSizes.standalone),
                tint = MaterialTheme.colorScheme.primary,
            )
            Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall)
        }
        HorizontalDivider(
            modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.small),
            color = MaterialTheme.colorScheme.outlineVariant,
        )
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall), content = content)
    }
}
