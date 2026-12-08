package solutions.maham.designsystem.component

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.designsystem.theme.TINT_ALPHA

/*
 * The buttons of the app. The owner's rule: every action looks like a button and has its word;
 * the main action of a screen is 56dp tall, a key guard action 64dp, and a secondary action
 * inside a card, a row or next to content a compact 48dp. Labels are 18sp semibold (17sp on
 * compact buttons), grow with the text size up to a cap, and are never split or cut (see
 * [ControlLabel]). The sizes live here and in [Sizes], so a screen never sets them itself.
 */

/** How tall a button is, and the label it takes. */
enum class ButtonSize(val minHeight: Dp) {
    /** The main action of a screen, a dialog or a sheet: [Sizes.buttonHeight]. */
    REGULAR(Sizes.buttonHeight),

    /**
     * A key guard action, [Sizes.keyActionHeight] tall: check-in, check-out and break, SOS,
     * starting and finishing a task, submitting a guard's form, approve and reject. Give it
     * `Modifier.fillMaxWidth()` and an icon.
     */
    KEY(Sizes.keyActionHeight),

    /**
     * A secondary action inside a card, a row or next to content, [Sizes.compactButtonHeight]
     * tall with a 17sp label: Read more, Delete, Edit, View, Call, Copy, Retry, Clear, Assign.
     * [ButtonRow] gives its buttons this size.
     */
    COMPACT(Sizes.compactButtonHeight),
}

/**
 * The size a button takes when it is not given one: [ButtonSize.REGULAR], and
 * [ButtonSize.COMPACT] inside a [ButtonRow] of card actions.
 */
val LocalButtonSize = compositionLocalOf { ButtonSize.REGULAR }

private fun ButtonSize.padding() = when (this) {
    ButtonSize.REGULAR -> PaddingValues(horizontal = Spacing.large, vertical = Spacing.medium)
    ButtonSize.KEY -> PaddingValues(horizontal = Spacing.xLarge, vertical = Spacing.medium)
    ButtonSize.COMPACT -> PaddingValues(horizontal = Spacing.normal, vertical = Spacing.small)
}

/** The label style of a button of this size. */
@Composable
@ReadOnlyComposable
fun ButtonSize.labelStyle(): TextStyle =
    if (this == ButtonSize.COMPACT) MahamTheme.controlType.compact else MahamTheme.controlType.button

/**
 * The main action of a screen or a dialog, filled with the accent colour. Pass
 * `Modifier.fillMaxWidth()` for the full-width button at the foot of a form.
 *
 * @param loading shows a spinner in place of the label and ignores taps; the button keeps its
 *   size and colour, so the layout does not jump while a request runs.
 * @param destructive draws the button in the deep red of [MahamTheme.destructive], for delete,
 *   reject and sign-out. Confirm such an action before it runs.
 * @param leadingIcon stands next to the words; give one to every main action.
 * @param onIncomplete makes the button of a form that is not finished yet stay tappable instead
 *   of grey: a tap while [enabled] is false runs this (have it turn on every missing field's
 *   message), gives a warning buzz and scrolls to the first field with a message. Null keeps a
 *   button that is off greyed out and silent.
 */
@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    destructive: Boolean = false,
    leadingIcon: Painter? = null,
    size: ButtonSize = LocalButtonSize.current,
    onIncomplete: (() -> Unit)? = null,
) {
    val colors = MaterialTheme.colorScheme
    val danger = MahamTheme.destructive
    val haptics = LocalHapticFeedback.current
    val errorFields = LocalFormErrorFields.current
    val scope = rememberCoroutineScope()
    Button(
        onClick = {
            when {
                loading -> Unit
                enabled -> onClick()
                onIncomplete != null -> {
                    haptics.performHapticFeedback(HapticFeedbackType.Reject)
                    onIncomplete()
                    if (errorFields != null) scope.launch { errorFields.revealFirst() }
                }
            }
        },
        modifier = modifier.heightIn(min = size.minHeight).loadingState(loading),
        enabled = enabled || onIncomplete != null,
        shape = MaterialTheme.shapes.small,
        colors = ButtonDefaults.buttonColors(
            containerColor = if (destructive) danger.container else colors.primary,
            contentColor = if (destructive) danger.onContainer else colors.onPrimary,
            disabledContainerColor = colors.onSurface.copy(alpha = 0.12f),
            disabledContentColor = colors.onSurfaceVariant,
        ),
        contentPadding = size.padding(),
    ) {
        ButtonContent(text, loading, leadingIcon, size)
    }
}

/**
 * Any other action next to or below a [PrimaryButton]: outlined, on the card colour.
 *
 * @param destructive draws the label and the border in the red of [MahamTheme.destructive].
 */
@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    destructive: Boolean = false,
    leadingIcon: Painter? = null,
    size: ButtonSize = LocalButtonSize.current,
) {
    val colors = MaterialTheme.colorScheme
    val content = if (destructive) MahamTheme.destructive.content else colors.onSurface
    OutlinedButton(
        onClick = { if (!loading) onClick() },
        modifier = modifier.heightIn(min = size.minHeight).loadingState(loading),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = colors.surfaceContainerLowest,
            contentColor = content,
            disabledContainerColor = colors.surfaceContainerLowest,
            disabledContentColor = colors.onSurfaceVariant,
        ),
        border = BorderStroke(
            width = if (destructive && enabled) 1.5.dp else 1.dp,
            color = when {
                !enabled -> colors.outlineVariant
                destructive -> content
                else -> colors.onSurfaceVariant
            },
        ),
        contentPadding = size.padding(),
    ) {
        ButtonContent(text, loading, leadingIcon, size)
    }
}

/**
 * A low-key action inside content, such as "Read more" under a text or an action at the foot
 * of a card. It is a tinted shape, so it still reads as a button, and compact unless given
 * another [size].
 *
 * @param destructive tints the shape red and draws the label in the red of
 *   [MahamTheme.destructive].
 */
@Composable
fun MahamTextButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    destructive: Boolean = false,
    leadingIcon: Painter? = null,
    size: ButtonSize = ButtonSize.COMPACT,
) {
    val colors = MaterialTheme.colorScheme
    val danger = MahamTheme.destructive
    Button(
        onClick = { if (!loading) onClick() },
        modifier = modifier.heightIn(min = size.minHeight).loadingState(loading),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        // The tint is see-through, so it shows on a card and on the screen alike; the label
        // keeps the text colour of the surface, which every accent tint leaves readable.
        colors = ButtonDefaults.buttonColors(
            containerColor = if (destructive) danger.tint else colors.primary.copy(alpha = TINT_ALPHA),
            contentColor = if (destructive) danger.content else colors.onSurface,
            disabledContainerColor = colors.onSurface.copy(alpha = 0.06f),
            disabledContentColor = colors.onSurfaceVariant,
        ),
        elevation = null,
        contentPadding = size.padding(),
    ) {
        ButtonContent(text, loading, leadingIcon, size)
    }
}

/**
 * An action shown as its icon, a [IconSizes.standalone] symbol in a [Sizes.touchTarget] square
 * to hit: a close button, the clear button of a field. Use it only for universal symbols such as
 * close, back and clear; an action a guard needs gets its word too: pass [showLabel], or use a
 * button with an icon instead. In a top bar use [TopBarAction].
 *
 * @param contentDescription what the action does, read by a screen reader; with [showLabel]
 *   it is also the word on the button.
 * @param showLabel draws [contentDescription] next to the icon on a compact tinted button.
 * @param tint the colour of the icon; ignored with [showLabel].
 * @param iconSize [IconSizes.toolbar] for an icon button in a top bar or a header.
 */
@Composable
fun MahamIconButton(
    icon: Painter,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    showLabel: Boolean = false,
    tint: Color = LocalContentColor.current,
    iconSize: Dp = IconSizes.standalone,
) {
    if (showLabel) {
        MahamTextButton(
            text = contentDescription,
            onClick = onClick,
            modifier = modifier.semantics { this.contentDescription = contentDescription },
            enabled = enabled,
            leadingIcon = icon,
        )
        return
    }
    // The minimum size comes before the button's own 40dp, so the round ripple and the tap
    // area are both the full target, not only the layout slot.
    IconButton(
        onClick = onClick,
        modifier = modifier.sizeIn(minWidth = Sizes.touchTarget, minHeight = Sizes.touchTarget),
        enabled = enabled,
    ) {
        Icon(
            painter = icon,
            contentDescription = contentDescription,
            modifier = Modifier.size(iconSize),
            tint = if (enabled) tint else tint.copy(alpha = 0.38f),
        )
    }
}

/**
 * Buttons on top of each other, each as wide as the column and all as tall as the tallest,
 * [Spacing.betweenButtons] apart: the foot of a dialog, a sheet or a form. Put the main action
 * first and the safe choice last, where the thumb reaches it most easily. Put only buttons in
 * it. They are [ButtonSize.REGULAR] unless given another size.
 */
@Composable
fun StackedButtons(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Layout(
        content = { CompositionLocalProvider(LocalButtonSize provides ButtonSize.REGULAR, content = content) },
        modifier = modifier,
    ) { measurables, constraints ->
        val gap = Spacing.betweenButtons.roundToPx()
        val width = if (constraints.hasBoundedWidth) {
            constraints.maxWidth
        } else {
            measurables.maxOfOrNull { it.maxIntrinsicWidth(Constraints.Infinity) } ?: 0
        }
        // One label can wrap to two lines while the others fit on one; the buttons still match.
        val height = measurables.maxOfOrNull { it.maxIntrinsicHeight(width) } ?: 0
        val placeables = measurables.map { it.measure(Constraints(minWidth = width, maxWidth = width, minHeight = height)) }
        val total = placeables.sumOf { it.height } + gap * (placeables.size - 1).coerceAtLeast(0)
        layout(width, total.coerceIn(constraints.minHeight, constraints.maxHeight)) {
            var y = 0
            placeables.forEach { placeable ->
                placeable.placeRelative(0, y)
                y += placeable.height + gap
            }
        }
    }
}

/** A key-size [PrimaryButton] across the whole width, for one key guard action. */
@Composable
fun KeyActionButton(
    text: String,
    icon: Painter,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    destructive: Boolean = false,
    onIncomplete: (() -> Unit)? = null,
) {
    PrimaryButton(
        text = text,
        onClick = onClick,
        modifier = modifier.fillMaxWidth(),
        enabled = enabled,
        loading = loading,
        destructive = destructive,
        leadingIcon = icon,
        size = ButtonSize.KEY,
        onIncomplete = onIncomplete,
    )
}

/**
 * The answer to a request: approve, and reject in the destructive red, both key actions. Put
 * them in [StackedButtons] or a [BottomActionBar], which lay them across the width, approve
 * first and [Spacing.betweenButtons] apart.
 */
@Composable
fun DecisionButtons(
    onApprove: () -> Unit,
    onReject: () -> Unit,
    approveText: String = stringResource(R.string.approve),
    rejectText: String = stringResource(R.string.reject),
) {
    PrimaryButton(
        text = approveText,
        onClick = onApprove,
        leadingIcon = painterResource(R.drawable.ic_tick),
        size = ButtonSize.KEY,
    )
    SecondaryButton(
        text = rejectText,
        onClick = onReject,
        destructive = true,
        leadingIcon = painterResource(R.drawable.ic_close_circle),
        size = ButtonSize.KEY,
    )
}

@Composable
private fun Modifier.loadingState(loading: Boolean): Modifier {
    if (!loading) return this
    val description = stringResource(R.string.loading)
    return semantics { stateDescription = description }
}

@Composable
private fun ButtonContent(text: String, loading: Boolean, leadingIcon: Painter?, size: ButtonSize) {
    val style = size.labelStyle()
    Box(contentAlignment = Alignment.Center) {
        // The label stays in the layout while loading, so the button keeps its size and a
        // screen reader still names it. It wraps between words and never cuts a word.
        IconAndLabel(
            text = text,
            style = style,
            icon = leadingIcon,
            modifier = Modifier.alpha(if (loading) 0f else 1f),
        )
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(controlIconSize(style)),
                color = LocalContentColor.current,
                strokeWidth = 2.5.dp,
            )
        }
    }
}
