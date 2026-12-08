package solutions.maham.designsystem.component

import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.menu.MenuEntry
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Spacing

private val MenuIconSize = IconSizes.listLeading

/** The icon in front of a menu row. */
@Composable
fun MenuIcon(@DrawableRes icon: Int, modifier: Modifier = Modifier) {
    Icon(painterResource(icon), contentDescription = null, modifier = modifier.size(MenuIconSize))
}

/** Stands in front of a row inside a group, where the rows have no icons of their own. */
@Composable
fun MenuBullet(modifier: Modifier = Modifier) {
    Box(modifier = modifier.size(MenuIconSize), contentAlignment = Alignment.Center) {
        Box(Modifier.size(6.dp).background(LocalContentColor.current, CircleShape))
    }
}

/** The line between two rows of a menu card. */
@Composable
fun MenuDivider(modifier: Modifier = Modifier) {
    HorizontalDivider(
        modifier = modifier.padding(horizontal = Spacing.normal),
        color = MaterialTheme.colorScheme.outlineVariant,
    )
}

/**
 * A row that opens in place to show the rows of [content] below it, and closes again.
 *
 * @param badgeCount the number of waiting items in the whole group.
 */
@Composable
fun ExpandableListRow(
    title: String,
    expanded: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    leading: (@Composable () -> Unit)? = null,
    badgeCount: Int = 0,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(modifier = modifier) {
        ListRow(
            title = title,
            // A screen reader announces the row as expanded or collapsed from these actions.
            modifier = Modifier.semantics {
                if (expanded) {
                    collapse { onToggle(); true }
                } else {
                    expand { onToggle(); true }
                }
            },
            leading = leading,
            trailing = {
                Icon(
                    painter = painterResource(R.drawable.ic_arrow_down),
                    contentDescription = null,
                    modifier = Modifier.size(IconSizes.rowTrailing).rotate(if (expanded) 180f else 0f),
                )
            },
            badgeCount = badgeCount,
            onClick = onToggle,
        )
        AnimatedVisibility(visible = expanded) {
            Column(content = content)
        }
    }
}

/**
 * One entry of a menu: a row that leads somewhere, or a group that opens in place to show its
 * rows. Whether a group is open is kept across rotation and while the user is on another screen.
 *
 * @param label the text of an item.
 * @param icon the icon of a top-level item; null draws none. Rows inside a group get a bullet.
 * @param onOpen called with the item of the row that was tapped; never with a group.
 */
@Composable
fun <T> MenuEntryRow(
    entry: MenuEntry<T>,
    label: @Composable (T) -> String,
    icon: (T) -> Int?,
    onOpen: (T) -> Unit,
    modifier: Modifier = Modifier,
) {
    val leading: (@Composable () -> Unit)? = icon(entry.item)?.let { resource -> { MenuIcon(resource) } }
    val children = entry.children
    if (children == null) {
        ListRow(
            title = label(entry.item),
            modifier = modifier,
            leading = leading,
            badgeCount = entry.badge,
            onClick = { onOpen(entry.item) },
        )
    } else {
        var expanded by rememberSaveable { mutableStateOf(false) }
        ExpandableListRow(
            title = label(entry.item),
            expanded = expanded,
            onToggle = { expanded = !expanded },
            modifier = modifier,
            leading = leading,
            badgeCount = entry.badge,
        ) {
            children.forEach { child ->
                ListRow(
                    title = label(child.item),
                    leading = { MenuBullet() },
                    badgeCount = child.badge,
                    onClick = { onOpen(child.item) },
                )
            }
        }
    }
}
