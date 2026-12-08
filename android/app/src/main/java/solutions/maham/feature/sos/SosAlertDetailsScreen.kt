package solutions.maham.feature.sos

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import solutions.maham.R
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.model.SosReply
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamDialog
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.openMapAt

/** "Alert details": the alert, who raised it and the replies, with "Reply" for the company. */
@Composable
internal fun SosAlertDetailsScreen(viewModel: SosAlertDetailsViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(
        title = stringResource(R.string.sos_alert_details_title),
        onBack = onBack,
        actions = {
            if (state.canView && state.canReply) {
                TopBarAction(icon = painterResource(R.drawable.ic_reply), label = stringResource(R.string.reply), onClick = viewModel::startReply)
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val alert = state.alert
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoading -> LoadingState(modifier = area)
            alert == null -> EmptyState(
                title = stringResource(R.string.sos_alert_details_load_error_title),
                message = stringResource(R.string.sos_alert_details_load_error_description),
                icon = painterResource(R.drawable.ic_sos),
                modifier = area,
            )
            else -> {
                val context = LocalContext.current
                AlertDetailsContent(
                    alert = alert,
                    zone = state.zone,
                    imageUrl = viewModel::imageUrl,
                    onOpenMap = { latitude, longitude ->
                        if (!context.openMapAt(latitude, longitude)) messenger.show(uiText(R.string.attendance_map_unavailable))
                    },
                    modifier = area,
                )
            }
        }
    }
    if (state.isReplying) ReplyDialog(viewModel, isSending = state.isSending)
}

@Composable
private fun AlertDetailsContent(
    alert: SosHistoryEntry,
    zone: ZoneId,
    imageUrl: (String?) -> String?,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
    modifier: Modifier = Modifier,
) {
    val locale = currentLocale
    Column(
        modifier = modifier.verticalScroll(rememberScrollState()).padding(Spacing.normal),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.small),
    ) {
        val width = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth()
        MahamCard(modifier = width) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                ExpandableText(
                    text = alert.note ?: stringResource(R.string.emergency),
                    lines = 3,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                alert.raisedAt?.let { IconLine(R.drawable.ic_clock, it.alertDateTime(zone, locale), style = MaterialTheme.typography.bodyMedium) }
                alert.placeText()?.let { IconLine(R.drawable.ic_location, it, style = MaterialTheme.typography.bodyMedium) }
                val latitude = alert.latitude
                val longitude = alert.longitude
                if (latitude != null && longitude != null) {
                    SecondaryButton(
                        text = stringResource(R.string.sos_alert_details_open_in_maps),
                        onClick = { onOpenMap(latitude, longitude) },
                        leadingIcon = painterResource(R.drawable.ic_location),
                        size = ButtonSize.COMPACT,
                    )
                }
            }
        }
        SectionTitle(stringResource(R.string.alert_initiator).uppercase(locale), width)
        MahamCard(modifier = width) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = null, imageUrl = imageUrl(alert.sender?.profileImage), size = 56.dp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(personName(alert.sender), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    personRole(alert.sender)?.let {
                        Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
        SectionTitle("${stringResource(R.string.responses).uppercase(locale)} (${alert.responses.size})", width)
        MahamCard(modifier = width) {
            if (alert.responses.isEmpty()) {
                Text(
                    stringResource(R.string.sos_alert_details_no_responses_hint),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    alert.responses.forEach { ReplyTile(it, zone, imageUrl) }
                }
            }
        }
    }
}

@Composable
private fun SectionTitle(text: String, modifier: Modifier) {
    Text(
        text = text,
        modifier = modifier.padding(top = Spacing.small).semantics { heading() },
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.SemiBold,
    )
}

/** One reply: who, when, and what they wrote. */
@Composable
private fun ReplyTile(reply: SosReply, zone: ZoneId, imageUrl: (String?) -> String?) {
    val locale = currentLocale
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.small,
        color = MaterialTheme.colorScheme.surfaceContainer,
    ) {
        Column(modifier = Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = null, imageUrl = imageUrl(reply.user?.profileImage))
                Column(modifier = Modifier.weight(1f)) {
                    Text(personName(reply.user), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    personRole(reply.user)?.let {
                        Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    reply.createdAt?.let {
                        Text(it.alertDateTime(zone, locale), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            Text(reply.message?.trim()?.ifEmpty { null } ?: "—", style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
private fun ReplyDialog(viewModel: SosAlertDetailsViewModel, isSending: Boolean) {
    MahamDialog(
        title = stringResource(R.string.reply),
        onDismissRequest = viewModel::dismissReply,
        // The Flutter dialog closes only with its buttons, so a stray tap does not lose the text.
        properties = DialogProperties(dismissOnClickOutside = false, dismissOnBackPress = !isSending),
        buttons = {
            PrimaryButton(
                text = stringResource(R.string.submit),
                onClick = viewModel::sendReply,
                loading = isSending,
                leadingIcon = painterResource(R.drawable.ic_send),
                size = ButtonSize.KEY,
            )
            SecondaryButton(text = stringResource(R.string.cancel), onClick = viewModel::dismissReply, enabled = !isSending)
        },
    ) {
        MahamTextField(
            state = viewModel.reply,
            label = stringResource(R.string.reply),
            placeholder = stringResource(R.string.sos_alert_details_reply_hint),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
            readOnly = isSending,
        )
    }
}
