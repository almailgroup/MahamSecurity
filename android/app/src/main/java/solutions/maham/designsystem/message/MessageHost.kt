package solutions.maham.designsystem.message

import android.graphics.Rect
import android.view.View
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarData
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.SnackbarVisuals
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.flow.Flow
import solutions.maham.R
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.text.resolve
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.designsystem.theme.contrast

private class MessageVisuals(
    override val message: String,
    val kind: MessageKind,
    override val actionLabel: String?,
) : SnackbarVisuals {
    override val withDismissAction: Boolean = false

    // A success goes after 4 seconds. An error stays 10 seconds, or until it is tapped, so that
    // an older reader can finish it; so does a message with a button, to leave time to reach it.
    override val duration: SnackbarDuration =
        if (kind == MessageKind.ERROR || actionLabel != null) SnackbarDuration.Long else SnackbarDuration.Short
}

/**
 * What a message is felt as when it appears: a success as a confirmation, an error as a
 * rejection, so that a guard who cannot read the banner still knows how it went. Passing
 * information is not felt.
 */
internal val MessageKind.haptic: HapticFeedbackType?
    get() = when (this) {
        MessageKind.SUCCESS -> HapticFeedbackType.Confirm
        MessageKind.ERROR -> HapticFeedbackType.Reject
        MessageKind.INFO -> null
    }

/**
 * Feeds [messages] into [hostState] while the app is in front, one at a time. Each message is
 * felt ([haptic]) as it appears, through the view's haptic feedback, which the phone's
 * touch-feedback setting turns off.
 */
@Composable
fun MessageEffect(messages: Flow<AppMessage>, hostState: SnackbarHostState) {
    val lifecycleOwner = LocalLifecycleOwner.current
    val resources by rememberUpdatedState(LocalResources.current)
    val haptics by rememberUpdatedState(LocalHapticFeedback.current)
    LaunchedEffect(messages, hostState, lifecycleOwner) {
        lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            messages.collect { message ->
                val visuals = MessageVisuals(
                    message = message.text.resolve(resources),
                    kind = message.kind,
                    actionLabel = message.action?.label?.resolve(resources),
                )
                message.kind.haptic?.let(haptics::performHapticFeedback)
                if (hostState.showSnackbar(visuals) == SnackbarResult.ActionPerformed) message.action?.perform?.invoke()
            }
        }
    }
}

/** The tag of the banner a message is shown in, for tests. */
const val MESSAGE_BANNER_TAG = "message-banner"

/**
 * The app's message queue and the windows that can show it. A modal bottom sheet or a dialog
 * opens a window of its own over the screens, and the screens' banner would be drawn under its
 * scrim, dimmed and partly hidden. While one is open, the top-most of them draws the banner
 * instead ([MessageLayer]), so that each message is shown once, above everything.
 */
@Stable
class MessageHosts internal constructor(val hostState: SnackbarHostState) {

    // The open sheets and dialogs, the top-most last.
    private val layers = mutableStateListOf<Any>()

    internal val coversScreens: Boolean
        get() = layers.isNotEmpty()

    internal fun isTop(layer: Any): Boolean = layers.lastOrNull() === layer

    internal fun open(layer: Any) {
        layers.add(layer)
    }

    internal fun close(layer: Any) {
        layers.remove(layer)
    }
}

/** The message windows of the screens being shown; null outside [ProvideMessageHosts]. */
val LocalMessageHosts = staticCompositionLocalOf<MessageHosts?> { null }

/**
 * Lets the sheets and dialogs of [content] show the messages of [hostState] over themselves.
 * Wrap the screens and their [MessageBannerHost] in it.
 */
@Composable
fun ProvideMessageHosts(hostState: SnackbarHostState, content: @Composable () -> Unit) {
    val hosts = remember(hostState) { MessageHosts(hostState) }
    CompositionLocalProvider(LocalMessageHosts provides hosts, content = content)
}

/**
 * Shows the messages of [hostState] at the top of the screen, just under the top bar, as the
 * iOS app does. A message at the foot would lie over the screen's main button, such as Submit
 * on the attendance selfie, and a guard could not tap it until the message went. While a
 * sheet or a dialog is open it shows them instead (see [MessageHosts]).
 *
 * Call it as the last child of the [androidx.compose.foundation.layout.Box] that holds the
 * screens, so that it is drawn over them. The banner announces itself to TalkBack and is
 * dismissed with a tap, or with the screen reader's dismiss action.
 */
@Composable
fun BoxScope.MessageBannerHost(hostState: SnackbarHostState) {
    val hosts = LocalMessageHosts.current
    if (hosts != null && hosts.hostState === hostState && hosts.coversScreens) return
    SnackbarHost(
        hostState = hostState,
        modifier = Modifier
            .align(Alignment.TopCenter)
            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
            .padding(top = Sizes.topBarHeight)
            .padding(horizontal = Spacing.normal, vertical = Spacing.small)
            .widthIn(max = Sizes.contentMaxWidth)
            .fillMaxWidth(),
    ) { data -> MessageBanner(data) }
}

/**
 * Call inside the window of a sheet or a dialog. While it is the top-most one open, the app's
 * messages are drawn over it, in a window of their own at the top of the sheet's or dialog's
 * window, so that they are neither dimmed nor hidden by it.
 */
@Composable
fun MessageLayer() {
    val hosts = LocalMessageHosts.current ?: return
    val layer = remember { Any() }
    DisposableEffect(hosts, layer) {
        hosts.open(layer)
        onDispose { hosts.close(layer) }
    }
    if (!hosts.isTop(layer) || hosts.hostState.currentSnackbarData == null) return
    val view = LocalView.current
    val gap = with(LocalDensity.current) { Spacing.small.roundToPx() }
    Popup(
        popupPositionProvider = remember(view, gap) { TopBannerPosition(view, gap) },
        // Taps outside the banner still reach the sheet or dialog under it.
        properties = PopupProperties(focusable = false),
    ) {
        SnackbarHost(
            hostState = hosts.hostState,
            modifier = Modifier
                .padding(horizontal = Spacing.normal)
                .widthIn(max = Sizes.contentMaxWidth)
                .fillMaxWidth(),
        ) { data -> MessageBanner(data) }
    }
}

/**
 * The banner's window: centred across the screen, [gap] pixels under the status bar. A popup is
 * placed relative to the window it opens over, and a dialog's window may sit anywhere on the
 * screen, so the place on the screen is turned into one in that window.
 */
private class TopBannerPosition(private val view: View, private val gap: Int) : PopupPositionProvider {
    override fun calculatePosition(
        anchorBounds: IntRect,
        windowSize: IntSize,
        layoutDirection: LayoutDirection,
        popupContentSize: IntSize,
    ): IntOffset {
        val visible = Rect().also(view::getWindowVisibleDisplayFrame)
        val window = IntArray(2).also(view.rootView::getLocationOnScreen)
        val x = visible.left + ((visible.width() - popupContentSize.width) / 2).coerceAtLeast(0)
        return IntOffset(x - window[0], visible.top + gap - window[1])
    }
}

/** One message on a solid card, so that it stays readable over any screen, with the icon of its kind. */
@Composable
private fun MessageBanner(data: SnackbarData) {
    val kind = (data.visuals as? MessageVisuals)?.kind ?: MessageKind.INFO
    val colors = MaterialTheme.colorScheme
    val status = MahamTheme.status
    val (icon, kindColor) = when (kind) {
        MessageKind.INFO -> R.drawable.ic_info to status.info
        MessageKind.SUCCESS -> R.drawable.ic_tick to status.success
        MessageKind.ERROR -> R.drawable.ic_close_circle to status.danger
    }
    val background = colors.surfaceContainerLowest
    Surface(
        onClick = data::dismiss,
        modifier = Modifier.fillMaxWidth().heightIn(min = Sizes.touchTarget).testTag(MESSAGE_BANNER_TAG),
        shape = MaterialTheme.shapes.medium,
        color = background,
        contentColor = colors.onSurface,
        border = BorderStroke(1.dp, kindColor.copy(alpha = 0.5f)),
        shadowElevation = 6.dp,
    ) {
        Column(
            modifier = Modifier.padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.Top) {
                Icon(
                    painter = painterResource(icon),
                    contentDescription = null,
                    modifier = Modifier.size(IconSizes.listLeading),
                    // The state colour where it can be told from the card, else the text colour.
                    tint = if (contrast(kindColor, background) >= 3f) kindColor else colors.onSurface,
                )
                Text(data.visuals.message, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
            }
            data.visuals.actionLabel?.let { label ->
                MahamTextButton(text = label, onClick = data::performAction, modifier = Modifier.fillMaxWidth())
            }
        }
    }
}
