package solutions.maham.designsystem.component

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.TopAppBarScrollBehavior
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import kotlin.math.max
import solutions.maham.R
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.designsystem.theme.TINT_ALPHA

/** The arrow that leads back. It points the reading way: left in English, right in Arabic. */
@Composable
fun BackButton(onClick: () -> Unit, modifier: Modifier = Modifier) {
    MahamIconButton(
        icon = painterResource(R.drawable.ic_arrow_left),
        contentDescription = stringResource(R.string.go_back),
        onClick = onClick,
        modifier = modifier,
        iconSize = IconSizes.toolbar,
    )
}

/**
 * An action of a screen's top bar: its [IconSizes.toolbar] icon on a tinted shape, with its word
 * next to the icon where the bar has room ("Filter", "Add"). When the actions of a bar would
 * take more than half of it, every action shows only its icon and keeps [label] as its
 * accessibility label. Either way the action is at least [Sizes.touchTarget] in both
 * directions. The word is shown whole on one line or not at all.
 *
 * @param marked draws a dot on the icon, as the filter button does while a filter is applied.
 *   Describe the mark for a screen reader with a `stateDescription` on [modifier].
 * @param tint the colour of the icon and the word.
 */
@Composable
fun TopBarAction(
    icon: Painter,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    marked: Boolean = false,
    tint: Color = LocalContentColor.current,
) {
    val interaction = remember { MutableInteractionSource() }
    val color = if (enabled) tint else tint.copy(alpha = 0.38f)
    Layout(
        content = {
            BadgedBox(badge = { if (marked) Badge() }) {
                Icon(icon, contentDescription = null, modifier = Modifier.size(IconSizes.toolbar), tint = color)
            }
            ControlLabel(text = label, style = MahamTheme.controlType.compact, color = color, singleLine = true)
        },
        // The whole 56dp square answers a tap; the tinted shape inside it is a little shorter,
        // so that it sits inside the 64dp bar with room around it.
        modifier = modifier
            .heightIn(min = Sizes.touchTarget)
            .widthIn(min = Sizes.touchTarget)
            .clickable(interactionSource = interaction, indication = null, enabled = enabled, role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label }
            .padding(vertical = Spacing.xSmall)
            .clip(CircleShape)
            .background(MaterialTheme.colorScheme.primary.copy(alpha = TINT_ALPHA))
            .indication(interaction, ripple())
            .padding(horizontal = Spacing.medium),
        measurePolicy = TopBarActionPolicy,
    )
}

/** Lays out the icon alone, or the icon and the word when the width allows both. */
private object TopBarActionPolicy : MeasurePolicy {
    private val Gap = Spacing.small

    override fun MeasureScope.measure(measurables: List<Measurable>, constraints: Constraints): MeasureResult {
        val loose = constraints.copy(minWidth = 0, minHeight = 0)
        val icon = measurables[0].measure(loose)
        val gap = Gap.roundToPx()
        val wordWidth = measurables[1].maxIntrinsicWidth(loose.maxHeight)
        val word = if (icon.width + gap + wordWidth <= constraints.maxWidth) {
            measurables[1].measure(loose.copy(maxWidth = constraints.maxWidth - icon.width - gap))
        } else {
            null
        }
        val contentWidth = if (word != null) icon.width + gap + word.width else icon.width
        val width = max(constraints.minWidth, contentWidth)
        val height = max(constraints.minHeight, max(icon.height, word?.height ?: 0))
        return layout(width, height) {
            val start = (width - contentWidth) / 2
            icon.placeRelative(start, (height - icon.height) / 2)
            word?.placeRelative(start + icon.width + gap, (height - word.height) / 2)
        }
    }

    // At its narrowest the action is its icon; at its widest, the icon and the word.
    override fun IntrinsicMeasureScope.minIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int =
        measurables[0].minIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int =
        measurables[0].maxIntrinsicWidth(height) + Gap.roundToPx() + measurables[1].maxIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.minIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int =
        measurables.maxOf { it.minIntrinsicHeight(width) }

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int =
        measurables.maxOf { it.maxIntrinsicHeight(width) }
}

// The share of the bar the actions may take with their words; the title keeps the rest.
private const val LABELLED_ACTIONS_SHARE = 0.5f

/**
 * The actions of a top bar, [Spacing.betweenButtons] apart. Each gets the width it needs with
 * its word while all of them fit in half the bar; otherwise each gets its narrowest width, which
 * for a [TopBarAction] is its icon. [MahamTopBar] applies it; a screen with a bar of its own puts
 * its actions in it.
 */
@Composable
fun TopBarActions(content: @Composable () -> Unit) {
    Layout(content = content) { measurables, constraints ->
        val gap = Spacing.betweenButtons.roundToPx()
        val gaps = gap * (measurables.size - 1).coerceAtLeast(0)
        val height = constraints.maxHeight
        val wide = measurables.sumOf { it.maxIntrinsicWidth(height) } + gaps
        val labelled = wide <= constraints.maxWidth * LABELLED_ACTIONS_SHARE
        val placeables = measurables.map { measurable ->
            val width = if (labelled) measurable.maxIntrinsicWidth(height) else measurable.minIntrinsicWidth(height)
            measurable.measure(Constraints(maxWidth = max(width, 0), maxHeight = constraints.maxHeight))
        }
        val width = placeables.sumOf { it.width } + gaps
        val rowHeight = placeables.maxOfOrNull { it.height } ?: 0
        layout(width.coerceAtMost(constraints.maxWidth), rowHeight) {
            var x = 0
            placeables.forEach { placeable ->
                placeable.placeRelative(x, (rowHeight - placeable.height) / 2)
                x += placeable.width + gap
            }
        }
    }
}

/**
 * The bar at the top of a screen.
 *
 * @param onBack shows the back arrow; null on a tab and on any screen that is a root.
 * @param actions usually [TopBarAction]s, which show their words where the bar has room.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MahamTopBar(
    title: String,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
    scrollBehavior: TopAppBarScrollBehavior? = null,
) {
    val colors = MaterialTheme.colorScheme
    TopAppBar(
        title = { Text(title, maxLines = 2, overflow = TextOverflow.Ellipsis) },
        modifier = modifier,
        navigationIcon = { if (onBack != null) BackButton(onBack) },
        actions = {
            val row = this
            TopBarActions { row.actions() }
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = colors.surface,
            scrolledContainerColor = colors.surfaceContainerLowest,
            navigationIconContentColor = colors.onSurface,
            titleContentColor = colors.onSurface,
            actionIconContentColor = colors.onSurface,
        ),
        expandedHeight = Sizes.topBarHeight,
        scrollBehavior = scrollBehavior,
    )
}

/**
 * The frame of a feature screen: the top bar, the screen colour and the system bar insets.
 * [content] receives the padding it must apply (or pass on as the content padding of a list).
 *
 * @param bottomBar for a screen's main action, use [BottomActionBar].
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MahamScreen(
    title: String,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
    bottomBar: @Composable () -> Unit = {},
    floatingActionButton: @Composable () -> Unit = {},
    content: @Composable (PaddingValues) -> Unit,
) {
    val scrollBehavior = TopAppBarDefaults.pinnedScrollBehavior()
    val errorFields = remember { FormErrorFields() }
    CompositionLocalProvider(LocalFormErrorFields provides errorFields) {
        Scaffold(
            modifier = modifier.nestedScroll(scrollBehavior.nestedScrollConnection),
            topBar = { MahamTopBar(title = title, onBack = onBack, actions = actions, scrollBehavior = scrollBehavior) },
            bottomBar = bottomBar,
            floatingActionButton = floatingActionButton,
            containerColor = MaterialTheme.colorScheme.background,
            contentColor = MaterialTheme.colorScheme.onBackground,
            content = content,
        )
    }
}

/**
 * The foot of a screen that holds its main action, such as "Add Visitor Entry": a full-width
 * button on the card colour, above the system navigation bar, that stays put while the list
 * above it scrolls. Pass it as the `bottomBar` of [MahamScreen]. Put one key button in it, or
 * several in the order of [StackedButtons].
 */
@Composable
fun BottomActionBar(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surfaceContainerLowest,
        contentColor = MaterialTheme.colorScheme.onSurface,
    ) {
        Column {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .windowInsetsPadding(
                        WindowInsets.systemBars.union(WindowInsets.displayCutout)
                            .only(WindowInsetsSides.Bottom + WindowInsetsSides.Horizontal),
                    )
                    .padding(horizontal = Spacing.normal, vertical = Spacing.medium),
                contentAlignment = Alignment.TopCenter,
            ) {
                // On a tablet the buttons stop growing with the forms above them.
                StackedButtons(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(), content = content)
            }
        }
    }
}

/**
 * The add button of a list, in place of a floating "+": pinned in a [BottomActionBar] across the
 * width, with the plus icon and the word, so nobody has to guess what a lone "+" does.
 *
 * @param description what a screen reader says for the button, when it differs from [text].
 * @param size [ButtonSize.KEY] for the add buttons of a guard's forms, such as visitors and incidents.
 */
@Composable
fun AddButtonBar(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    description: String = text,
    loading: Boolean = false,
    size: ButtonSize = ButtonSize.REGULAR,
) {
    BottomActionBar(modifier = modifier) {
        PrimaryButton(
            text = text,
            onClick = onClick,
            modifier = Modifier.semantics { contentDescription = description },
            loading = loading,
            leadingIcon = painterResource(R.drawable.ic_add),
            size = size,
        )
    }
}
