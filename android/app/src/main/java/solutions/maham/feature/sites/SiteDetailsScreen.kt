package solutions.maham.feature.sites

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteModule
import solutions.maham.core.site.SiteRules
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ContactLink
import solutions.maham.designsystem.component.ContactLinkButton
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.QrCodeImage
import solutions.maham.designsystem.component.QrCodes
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.employees.ActiveStatusChip
import solutions.maham.feature.employees.IconLine
import solutions.maham.feature.employees.filled
import solutions.maham.feature.home.ShortcutTile
import solutions.maham.feature.home.TileRows
import solutions.maham.feature.home.shortcutColumns

/** "Site Details", titled with the site's name. */
@Composable
internal fun SiteDetailsScreen(viewModel: SiteDetailsViewModel, onBack: () -> Unit, onOpenModule: (SiteModule, String, String?) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openModule by rememberUpdatedState(onOpenModule)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is SiteDetailsEvent.OpenModule -> openModule(event.module, event.siteId, event.siteName)
            }
        }
    }
    MahamScreen(title = state.title ?: stringResource(R.string.site_details), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val site = state.site
        val error = state.error
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            site != null -> RefreshBox(isRefreshing = state.loading, onRefresh = viewModel::load, modifier = area) {
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    Column(
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                    ) {
                        SiteHeaderCard(site)
                        if (state.showsQrCode) SiteQrCard(state, viewModel)
                        ModuleGrid(onOpen = viewModel::open)
                    }
                }
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    if (state.isConfirmingRegenerate) {
        ConfirmationDialog(
            title = stringResource(R.string.regenerate_qr_confirm_title),
            message = stringResource(R.string.regenerate_qr_warning),
            confirmLabel = stringResource(R.string.regenerate_qr),
            onConfirm = viewModel::regenerate,
            onDismiss = viewModel::dismissRegenerate,
            destructive = true,
            confirmLoading = state.isRegenerating,
        )
    }
}

/** The site's name and status, and its phone, email, address and allowed radius. */
@Composable
private fun SiteHeaderCard(site: Site) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            CardIcon(R.drawable.ic_site)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(
                    site.name.filled() ?: "-",
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                )
                ActiveStatusChip(active = site.isActiveSite)
            }
        }
        val radius = site.allowedRadius?.let { "${stringResource(R.string.allowed_radius_label)}: ${SiteRules.radiusText(it)}" }
        val lines = listOfNotNull(
            site.mobile.filled()?.let { SiteLine(R.drawable.ic_support, it.leftToRight(), ContactLink.call(it)) },
            site.email.filled()?.let { SiteLine(R.drawable.ic_email, it) },
            site.addressText?.let { SiteLine(R.drawable.ic_location, it, ContactLink.map(site.location)) },
            radius?.let { SiteLine(R.drawable.ic_qr_scan, it) },
        )
        if (lines.isNotEmpty()) {
            HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small), color = MaterialTheme.colorScheme.outlineVariant)
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                lines.forEach { line ->
                    IconLine(line.icon, line.text)
                    line.link?.let { ContactLinkButton(it) }
                }
            }
        }
    }
}

/** A line of the site's card, with "Call" under the phone and "View on map" under a placed address. */
private data class SiteLine(@DrawableRes val icon: Int, val text: String, val link: ContactLink? = null)

/**
 * "Site QR Code": the code guards scan to check in at the site, the buttons that save it and
 * make a new one, when it was made, and what a new one does to the old.
 */
@Composable
private fun SiteQrCard(state: SiteDetailsUiState, viewModel: SiteDetailsViewModel) {
    val colors = MaterialTheme.colorScheme
    val key = state.qrKey
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                Icon(painterResource(R.drawable.ic_qr_code), contentDescription = null, modifier = Modifier.size(22.dp), tint = colors.primary)
                Text(
                    stringResource(R.string.site_qr_code),
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
            }
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                when {
                    key != null -> QrCodeImage(content = key, description = stringResource(R.string.site_qr_code))
                    state.loading -> Box(modifier = Modifier.size(220.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
                    else -> Icon(
                        painterResource(R.drawable.ic_qr_code),
                        contentDescription = null,
                        modifier = Modifier.size(96.dp),
                        tint = colors.onSurfaceVariant,
                    )
                }
            }
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                SecondaryButton(
                    text = stringResource(R.string.download_qr_code),
                    onClick = { viewModel.saveQrCode(key?.let(QrCodes::png)) },
                    enabled = state.canDownload,
                    loading = state.isSavingQr,
                    leadingIcon = painterResource(R.drawable.ic_download),
                )
                SecondaryButton(
                    text = stringResource(R.string.regenerate_qr),
                    onClick = viewModel::askToRegenerate,
                    enabled = state.canRegenerate,
                    loading = state.isRegenerating,
                    leadingIcon = painterResource(R.drawable.ic_history),
                )
            }
            state.generatedAtText?.let { GeneratedAt(it) }
            QrWarning(stringResource(R.string.regenerate_qr_warning))
        }
    }
}

@Composable
private fun GeneratedAt(text: String) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.surfaceContainerHighest.copy(alpha = 0.5f), MaterialTheme.shapes.medium)
            .border(BorderStroke(1.dp, colors.outlineVariant), MaterialTheme.shapes.medium)
            .padding(Spacing.normal)
            .semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(painterResource(R.drawable.ic_calendar), contentDescription = null, tint = colors.onSurfaceVariant)
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(stringResource(R.string.generated_at), style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant, fontWeight = FontWeight.Bold)
            Text(text, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
        }
    }
}

/** What a new QR code does to the old one, in the error colour. */
@Composable
private fun QrWarning(text: String) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.errorContainer.copy(alpha = 0.35f), MaterialTheme.shapes.medium)
            .border(BorderStroke(1.dp, colors.error.copy(alpha = 0.4f)), MaterialTheme.shapes.medium)
            .padding(Spacing.normal)
            .semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
    ) {
        Icon(painterResource(R.drawable.ic_warning), contentDescription = null, tint = colors.error)
        Text(text, style = MaterialTheme.typography.bodyMedium, color = colors.error, modifier = Modifier.weight(1f))
    }
}

/** "Main Features": the site's lists, each opened on the site, two to a row. */
@Composable
private fun ModuleGrid(onOpen: (SiteModule) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Text(
            text = stringResource(R.string.main_features),
            modifier = Modifier.padding(top = Spacing.small).semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
        )
        TileRows(items = SiteModule.entries, columns = shortcutColumns()) { module ->
            ShortcutTile(
                label = stringResource(module.labelRes),
                icon = module.iconRes,
                onClick = { onOpen(module) },
                modifier = Modifier.weight(1f).fillMaxHeight(),
            )
        }
    }
}

@get:StringRes
private val SiteModule.labelRes: Int
    get() = when (this) {
        SiteModule.EMPLOYEES -> R.string.employee
        SiteModule.SHIFTING -> R.string.shifting
        SiteModule.SCHEDULING -> R.string.assign_employee_scheduling
        SiteModule.TASKS -> R.string.task
        SiteModule.LEAVE -> R.string.leave
        SiteModule.ATTENDANCE -> R.string.attendance
        SiteModule.VISITOR_LOG -> R.string.visitor_log
        SiteModule.INCIDENT_REPORTS -> R.string.incident_reports
        SiteModule.NOTES -> R.string.notes
        SiteModule.COMPLAINTS -> R.string.complaint_list
    }

@get:DrawableRes
private val SiteModule.iconRes: Int
    get() = when (this) {
        SiteModule.EMPLOYEES -> R.drawable.ic_multi_person
        SiteModule.SHIFTING -> R.drawable.ic_shift
        SiteModule.SCHEDULING -> R.drawable.ic_calendar
        SiteModule.TASKS -> R.drawable.ic_task
        SiteModule.LEAVE -> R.drawable.ic_leave
        SiteModule.ATTENDANCE -> R.drawable.ic_clock
        SiteModule.VISITOR_LOG -> R.drawable.ic_visitor_log
        SiteModule.INCIDENT_REPORTS -> R.drawable.ic_warning
        SiteModule.NOTES -> R.drawable.ic_note
        SiteModule.COMPLAINTS -> R.drawable.ic_chat
    }
