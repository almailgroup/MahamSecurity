package solutions.maham.feature.policy

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyDocument
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.RichTextView
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing

@get:StringRes
internal val PolicyAudience.labelRes: Int
    get() = when (this) {
        PolicyAudience.COMPANY -> R.string.company
        PolicyAudience.SITE_MANAGEMENT -> R.string.sites_management
        PolicyAudience.SITE_SUPERVISOR -> R.string.site_supervisor
        PolicyAudience.EMPLOYEE -> R.string.employee
    }

/** The language the app is shown in, which picks the language of a policy's texts. */
internal val appLanguage: AppLanguage
    @Composable
    get() = AppLanguage.fromLanguageTag(currentLocale.toLanguageTag()) ?: AppLanguage.DEFAULT

/** What a card's buttons may do; a button shows only with its permission. */
internal class PolicyCardActions(
    val canChangeStatus: Boolean = false,
    val canEdit: Boolean = false,
    val canDelete: Boolean = false,
    val onChangeStatus: () -> Unit = {},
    val onEdit: () -> Unit = {},
    val onDelete: () -> Unit = {},
) {
    val hasAny: Boolean
        get() = canChangeStatus || canEdit || canDelete
}

/**
 * A policy in a list: its title, template and status, its description in the app's language,
 * who it is for, when it was made and for which roles. A tap opens all its languages.
 */
@Composable
internal fun PolicyCard(
    policy: Policy,
    zone: ZoneId,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
    actions: PolicyCardActions = PolicyCardActions(),
) {
    val language = appLanguage
    val template = policy.policyTemplate?.title?.resolve(language.code).orEmpty()
    val description = policy.description.resolve(language.code)
    MahamCard(modifier = modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
        Column(
            modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen).padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.normal)) {
                CardIcon(R.drawable.ic_note)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = policy.title.resolve(language.code),
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (template.isNotEmpty()) {
                        Text(
                            text = "${stringResource(R.string.template)}: $template",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                }
                PolicyStatusChip(policy)
            }
            if (description.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Label(stringResource(R.string.description))
                    RichTextView(html = description, style = MaterialTheme.typography.bodySmall)
                }
            }
            PolicyFacts(policy, zone, showsTemplateAndStatus = false)
        }
        if (actions.hasAny) {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            CardButtons(policy, actions)
        }
    }
}

@Composable
private fun CardButtons(policy: Policy, actions: PolicyCardActions) {
    val colors = MaterialTheme.colorScheme
    Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
        val buttons = buildList<@Composable () -> Unit> {
            if (actions.canChangeStatus) {
                add {
                    // The button names the status the policy will get.
                    CardButton(
                        text = stringResource(if (policy.isActive) R.string.in_active else R.string.active),
                        color = if (policy.isActive) colors.error else colors.primary,
                        onClick = actions.onChangeStatus,
                    )
                }
            }
            if (actions.canEdit) add { CardButton(stringResource(R.string.edit), colors.primary, actions.onEdit, R.drawable.ic_edit) }
            if (actions.canDelete) add { CardButton(stringResource(R.string.delete), colors.error, actions.onDelete, R.drawable.ic_delete) }
        }
        buttons.forEachIndexed { index, button ->
            if (index > 0) VerticalDivider(modifier = Modifier.fillMaxHeight().padding(vertical = Spacing.small))
            Row(modifier = Modifier.weight(1f)) { button() }
        }
    }
}

@Composable
private fun CardButton(text: String, color: Color, onClick: () -> Unit, iconRes: Int? = null) {
    TextButton(onClick = onClick, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
        if (iconRes != null) {
            Icon(painterResource(iconRes), contentDescription = null, modifier = Modifier.size(18.dp), tint = color)
            Spacer(Modifier.size(Spacing.xSmall))
        }
        Text(text, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = color)
    }
}

@Composable
internal fun PolicyStatusChip(policy: Policy) {
    StatusChip(
        label = stringResource(if (policy.isActive) R.string.active else R.string.in_active),
        tone = if (policy.isActive) StatusTone.SUCCESS else StatusTone.PENDING,
    )
}

@Composable
private fun Label(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold),
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

/** The box with who a policy is for, when it was made and, for a company policy, its roles. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PolicyFacts(policy: Policy, zone: ZoneId, showsTemplateAndStatus: Boolean) {
    val language = appLanguage
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.surfaceContainerHighest.copy(alpha = 0.3f), MaterialTheme.shapes.small)
            .border(BorderStroke(1.dp, colors.outlineVariant), MaterialTheme.shapes.small)
            .padding(Spacing.small),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Fact(
                label = stringResource(R.string.visible_to),
                value = PolicyAudience.of(policy.targetType)?.let { stringResource(it.labelRes) } ?: "-",
                modifier = Modifier.weight(1f),
            )
            Fact(label = stringResource(R.string.created_at), value = createdAt(policy, zone), modifier = Modifier.weight(1f))
        }
        if (showsTemplateAndStatus) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                val template = policy.policyTemplate?.title?.resolve(language.code).orEmpty()
                if (template.isNotEmpty()) {
                    Fact(label = stringResource(R.string.template), value = template, modifier = Modifier.weight(1f))
                }
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Label(stringResource(R.string.status))
                    PolicyStatusChip(policy)
                }
            }
        }
        if (policy.roleCodes.isNotEmpty()) {
            Label(stringResource(R.string.roles))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                policy.roleCodes.forEach { role ->
                    Text(
                        text = role,
                        modifier = Modifier
                            .background(colors.primary.copy(alpha = 0.15f), MaterialTheme.shapes.small)
                            .padding(horizontal = Spacing.small, vertical = Spacing.xSmall),
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }
        }
    }
}

@Composable
private fun Fact(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Label(label)
        Text(text = value, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold))
    }
}

/** When the policy was made, on the company's clock: `10 Nov 2026, 12:30 PM`; `-` when unknown. */
@Composable
private fun createdAt(policy: Policy, zone: ZoneId): String {
    val created = policy.createdAt ?: return "-"
    return created.at(zone).format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", currentLocale))
}

/** The order of the language tabs of the details sheet, as in the Flutter sheet. */
private val SHEET_LANGUAGES = listOf(AppLanguage.ENGLISH, AppLanguage.HINDI, AppLanguage.ARABIC, AppLanguage.URDU)

/**
 * A policy in full: its facts, then its title and description in each of the four languages,
 * then the files attached to it.
 *
 * @param documentUrl the address of an attached file.
 */
@Composable
internal fun PolicyDetailsSheet(policy: Policy, zone: ZoneId, documentUrl: (PolicyDocument) -> String?, onDismiss: () -> Unit) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    val language = SHEET_LANGUAGES[tab]
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.policy_details)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            PolicyFacts(policy, zone, showsTemplateAndStatus = true)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Text(
                text = stringResource(R.string.content_by_language),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleSmall,
            )
            PrimaryTabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.surfaceContainerLow) {
                SHEET_LANGUAGES.forEachIndexed { index, item ->
                    Tab(selected = index == tab, onClick = { tab = index }, text = { Text(item.code.uppercase()) })
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Label(stringResource(R.string.title))
                Text(
                    text = policy.title.resolve(language.code).ifEmpty { "-" },
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium, localeList = LocaleList(language.code)),
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Label(stringResource(R.string.description))
                val description = policy.description.resolve(language.code)
                if (description.isEmpty()) {
                    Text("-", style = MaterialTheme.typography.bodyMedium)
                } else {
                    RichTextView(
                        html = description,
                        style = MaterialTheme.typography.bodyMedium.copy(localeList = LocaleList(language.code)),
                    )
                }
            }
            if (policy.documents.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Label(stringResource(R.string.documents))
                Documents(policy.documents, documentUrl)
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Documents(documents: List<PolicyDocument>, documentUrl: (PolicyDocument) -> String?) {
    val uriHandler = LocalUriHandler.current
    FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        documents.forEach { document ->
            val address = documentUrl(document)
            val name = document.name?.takeIf { it.isNotBlank() }
                ?: document.fileUrl?.substringAfterLast('/')?.substringBefore('?').orEmpty()
            Row(
                modifier = Modifier
                    .border(BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant), MaterialTheme.shapes.small)
                    .clickable(enabled = address != null, role = Role.Button) {
                        try {
                            address?.let(uriHandler::openUri)
                        } catch (_: IllegalArgumentException) {
                            // Nothing on this phone can open the file.
                        }
                    }
                    .heightIn(min = 48.dp)
                    .padding(horizontal = Spacing.medium, vertical = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    painter = painterResource(R.drawable.ic_link),
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                    tint = MaterialTheme.colorScheme.primary,
                )
                Text(name, style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}
