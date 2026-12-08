package solutions.maham.feature.sos

import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import solutions.maham.R
import solutions.maham.core.sos.SosNoteError
import solutions.maham.core.sos.SosNoteRule
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.FusedDeviceLocator
import solutions.maham.platform.openAppSettings

private val SosButtonSize = 200.dp

// The word is part of the drawn button and keeps its size at large text settings, so that it
// stays inside the circle; the button reads out its name to a screen reader.
private val SosLabelSize = 56.dp

/**
 * "Emergency": the SOS button, what it does, the note, and the way to the history. Each second of
 * the countdown is felt as a light tap and shown as a number; a sent alert is felt as a success
 * and said on the screen until the screen is left.
 */
@Composable
internal fun SosScreen(viewModel: SosViewModel, onBack: () -> Unit, onOpenHistory: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var pressAfterGrant by remember { mutableStateOf(false) }
    var askedOnOpen by rememberSaveable { mutableStateOf(false) }
    val activity = LocalActivity.current
    DisposableEffect(viewModel) {
        viewModel.onScreenShown(true)
        // A rotation rebuilds the screen without leaving it, so "sent" stays.
        onDispose { if (activity?.isChangingConfigurations != true) viewModel.onScreenShown(false) }
    }
    val haptics by rememberUpdatedState(LocalHapticFeedback.current)
    LaunchedEffect(viewModel) {
        // Changes only: a screen rebuilt over a sent alert does not buzz again.
        viewModel.state.map { it.phase to it.secondsLeft }.distinctUntilChanged().drop(1).collect { (phase, secondsLeft) ->
            when {
                phase == SosPhase.SENT -> haptics.performHapticFeedback(HapticFeedbackType.Confirm)
                secondsLeft != null -> haptics.performHapticFeedback(HapticFeedbackType.SegmentTick)
            }
        }
    }
    val askForLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        viewModel.onLocationAnswered(granted = answers.values.any { it }, pressWhenGranted = pressAfterGrant)
        pressAfterGrant = false
    }
    LaunchedEffect(viewModel) { viewModel.events.collect { onBack() } }
    // The alert cannot go without the position, so the question comes as the screen opens.
    LaunchedEffect(state.entry) {
        if (state.entry == SosEntry.READY && !askedOnOpen && !viewModel.hasLocationPermission()) {
            askedOnOpen = true
            askForLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
        }
    }

    MahamScreen(
        title = stringResource(R.string.emergency),
        onBack = onBack,
        actions = {
            TopBarAction(
                icon = painterResource(R.drawable.ic_clock),
                label = stringResource(R.string.sos_alert_history_title),
                onClick = onOpenHistory,
            )
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when (state.entry) {
            SosEntry.CHECKING -> LoadingState(modifier = area)
            SosEntry.REFUSED -> Box(modifier = area)
            SosEntry.READY -> SosContent(
                state = state,
                viewModel = viewModel,
                onPress = {
                    if (state.canCancel || viewModel.hasLocationPermission()) {
                        viewModel.press()
                    } else {
                        pressAfterGrant = true
                        askForLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
                    }
                },
                modifier = area,
            )
        }
    }

    if (state.showsLocationDenied) {
        val context = LocalContext.current
        ConfirmationDialog(
            title = stringResource(R.string.permission_denied_modal_title),
            message = stringResource(R.string.permission_denied_description, stringResource(R.string.location)),
            confirmLabel = stringResource(R.string.open_settings),
            onConfirm = {
                context.openAppSettings()
                viewModel.dismissLocationDenied()
            },
            onDismiss = viewModel::dismissLocationDenied,
        )
    }
}

@Composable
private fun SosContent(state: SosUiState, viewModel: SosViewModel, onPress: () -> Unit, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.verticalScroll(rememberScrollState()).padding(Spacing.large),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.large),
    ) {
        if (state.phase == SosPhase.SENT) SosSentNote(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth))
        Box(modifier = Modifier.padding(vertical = Spacing.xxLarge), contentAlignment = Alignment.Center) {
            if (state.canCancel) {
                PulsingSosButton(secondsLeft = state.secondsLeft, onCancel = onPress)
            } else {
                SosButton(sending = state.phase == SosPhase.SENDING, onPress = onPress)
            }
        }
        if (state.canCancel) {
            Text(
                text = stringResource(R.string.note_please_tap_on_sos_button_to_cancel_emergency_alert),
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center,
            )
        }
        // What the button does, on the screen rather than behind an info button.
        Text(
            text = stringResource(R.string.sos_instructions),
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        MahamTextField(
            state = viewModel.note,
            label = if (state.isNoteRequired) "${stringResource(R.string.emergency_note)} *" else stringResource(R.string.emergency_note),
            placeholder = stringResource(R.string.please_enter_emergency_note),
            error = state.noteError?.message(),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
        )
    }
}

/** The red SOS circle. While the alert is being sent it waits with a spinner. */
@Composable
private fun SosButton(sending: Boolean, onPress: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val label = stringResource(R.string.sos)
    Box(
        modifier = Modifier
            .size(SosButtonSize)
            .background(colors.error, CircleShape)
            .clickable(enabled = !sending, role = Role.Button, onClickLabel = label, onClick = onPress)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) {
        if (sending) {
            CircularProgressIndicator(color = colors.onError, modifier = Modifier.size(56.dp))
        } else {
            Text(
                text = stringResource(R.string.sos_label),
                color = colors.onError,
                fontSize = with(LocalDensity.current) { SosLabelSize.toSp() },
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

/** "SOS alert sent successfully.", in place of a banner that would go away, until the screen is left. */
@Composable
private fun SosSentNote(modifier: Modifier = Modifier) {
    val success = MahamTheme.status.success
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(success.copy(alpha = 0.12f), MaterialTheme.shapes.medium)
            .border(1.dp, success, MaterialTheme.shapes.medium)
            .padding(Spacing.normal)
            .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            painter = painterResource(R.drawable.ic_tick),
            contentDescription = null,
            modifier = Modifier.size(IconSizes.listLeading),
            tint = success,
        )
        Text(
            text = stringResource(R.string.sos_alert_desc),
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

/** The countdown: a beating circle with the seconds left, that calls the alert off when tapped. */
@Composable
private fun PulsingSosButton(secondsLeft: Int?, onCancel: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val transition = rememberInfiniteTransition(label = "sos")
    val beat by transition.animateFloat(
        initialValue = 0.85f,
        targetValue = 1.15f,
        animationSpec = infiniteRepeatable(tween(durationMillis = 700), RepeatMode.Reverse),
        label = "beat",
    )
    val cancelLabel = stringResource(R.string.note_please_tap_on_sos_button_to_cancel_emergency_alert)
    Box(
        modifier = Modifier
            .size(SosButtonSize * 1.3f)
            .clickable(role = Role.Button, onClickLabel = stringResource(R.string.cancel), onClick = onCancel)
            .semantics {
                contentDescription = cancelLabel
                if (secondsLeft != null) stateDescription = secondsLeft.toString()
            },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .size(SosButtonSize)
                .scale(beat * 1.1f)
                .graphicsLayer { alpha = 0.3f }
                .background(colors.error, CircleShape),
        )
        Box(
            modifier = Modifier.size(SosButtonSize).scale(beat).background(colors.error, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = secondsLeft?.toString() ?: stringResource(R.string.sos_label),
                color = colors.onError,
                fontSize = with(LocalDensity.current) { SosLabelSize.toSp() },
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

@Composable
private fun SosNoteError.message(): String = when (this) {
    SosNoteError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    SosNoteError.TOO_SHORT -> stringResource(R.string.minimum_minlength_characters_required, SosNoteRule.MIN_LENGTH)
    SosNoteError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, SosNoteRule.MAX_LENGTH)
}
