package solutions.maham.feature.broadcasts

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.broadcast.BroadcastRecipient
import solutions.maham.core.broadcast.BroadcastRules
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.BroadcastTargetName
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SheetButtons
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "dd MMM yyyy, hh:mm a" on the company's clock, or a dash. */
internal fun sentAtText(at: Instant?, zone: ZoneId, locale: Locale): String =
    at?.at(zone)?.format(DateTimeFormatter.ofPattern(BroadcastRules.SENT_AT_PATTERN, locale)) ?: "-"

/** The heading of the chosen groups in the details: roles for the company's staff, employees, else the audience. */
internal fun groupTitleRes(target: BroadcastTarget): Int = when (target) {
    BroadcastTarget.COMPANY -> R.string.roles
    BroadcastTarget.EMPLOYEE -> R.string.employee
    BroadcastTarget.SITE_MANAGEMENT, BroadcastTarget.SITE_SUPERVISOR -> target.labelRes
}

internal fun groupNames(targets: List<BroadcastTargetName>): String? =
    targets.mapNotNull { (it.name ?: it.id)?.takeIf(String::isNotEmpty) }.joinToString(", ").takeIf { it.isNotEmpty() }

internal fun recipientNames(recipients: List<BroadcastRecipient>): String =
    recipients.mapNotNull { it.name?.takeIf(String::isNotEmpty) }.joinToString(", ")

/** A label over its value, as the Flutter details dialogs lay them out. */
@Composable
internal fun LabeledValue(label: String, value: String, modifier: Modifier = Modifier, rightToLeft: Boolean? = null) {
    Column(modifier = modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        val text = @Composable { Text(value, modifier = Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium) }
        if (rightToLeft == null) {
            text()
        } else {
            CompositionLocalProvider(LocalLayoutDirection provides if (rightToLeft) LayoutDirection.Rtl else LayoutDirection.Ltr) { text() }
        }
    }
}

/** The language tabs of a form or a details sheet; a tab whose fields are refused is marked in the error colour. */
@Composable
internal fun LanguageTabs(
    languages: List<AppLanguage>,
    selected: AppLanguage,
    onSelect: (AppLanguage) -> Unit,
    marksRequired: Boolean,
    hasError: (AppLanguage) -> Boolean = { false },
) {
    PrimaryScrollableTabRow(
        selectedTabIndex = languages.indexOf(selected).coerceAtLeast(0),
        containerColor = MaterialTheme.colorScheme.background,
        edgePadding = 0.dp,
    ) {
        languages.forEach { language ->
            Tab(
                selected = language == selected,
                onClick = { onSelect(language) },
                modifier = Modifier.heightIn(min = Sizes.touchTarget),
                text = {
                    TabLabel(
                        text = language.code.uppercase() + if (marksRequired) " *" else "",
                        color = if (hasError(language)) MaterialTheme.colorScheme.error else Color.Unspecified,
                        style = MaterialTheme.typography.titleMedium,
                    )
                },
            )
        }
    }
}

/** The "Content by language" heading with the hint that every language is needed. */
@Composable
internal fun ContentByLanguageHeading() {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
        Text(
            text = stringResource(R.string.content_by_language),
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
        )
        Text(
            text = stringResource(R.string.all_languages_required_hint),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

/** The message of a refused title, subject or description, as the Flutter forms word it. */
@Composable
internal fun languageTextMessage(error: LanguageTextError, minimumRes: Int): String = when (error.error) {
    PolicyTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    PolicyTextError.TOO_SHORT -> stringResource(minimumRes, error.rule.minLength.toString())
    PolicyTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, error.rule.maxLength.toString())
    PolicyTextError.NO_LETTER -> stringResource(R.string.please_enter_a_valid_input)
}

/** "Visible To" and the roles or people of the chosen audience. */
@Composable
internal fun AudienceFields(audience: AudienceState, onOpenTargets: () -> Unit, onOpenPicker: () -> Unit, missing: Boolean = false) {
    PickerField(
        label = stringResource(R.string.visible_to_required),
        value = stringResource(audience.target.labelRes),
        onClick = onOpenTargets,
        onClear = null,
    )
    val texts = audience.fieldTexts
    val label = stringResource(texts.label)
    PickerField(
        label = if (texts.addsStar) "$label *" else label,
        value = audience.summary ?: stringResource(texts.prompt),
        onClick = onOpenPicker,
        onClear = null,
        error = stringResource(R.string.error_extra_input_required).takeIf { missing },
    )
}

/** The sheets of [AudienceFields]: the audiences, and the ticks of the chosen audience's picker. */
@Composable
internal fun AudienceSheets(
    audience: AudienceState,
    onChooseTarget: (BroadcastTarget) -> Unit,
    onToggle: (String) -> Unit,
    onToggleAll: () -> Unit,
    onApply: () -> Unit,
    onDismiss: () -> Unit,
) {
    if (audience.isPickingTarget) {
        MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.send_to)) {
            Column(modifier = Modifier.selectableGroup()) {
                BroadcastRules.TARGETS.forEach { target ->
                    ChoiceRow(label = stringResource(target.labelRes), selected = target == audience.target, onClick = { onChooseTarget(target) })
                }
            }
        }
    }
    val pick = audience.pick ?: return
    val texts = audience.fieldTexts
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(texts.prompt)) {
        when {
            audience.isLoading && audience.choices.isEmpty() -> Box(
                modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(modifier = Modifier.size(32.dp))
            }
            audience.choices.isEmpty() -> EmptyState(
                title = stringResource(texts.empty),
                modifier = Modifier.heightIn(max = 320.dp),
                icon = painterResource(R.drawable.ic_multi_person),
            )
            else -> {
                CheckboxRow(label = stringResource(R.string.select_all), checked = pick.isAllChosen, onCheckedChange = { onToggleAll() })
                audience.choices.forEach { choice ->
                    CheckboxRow(label = choice.label, checked = pick.isChosen(choice.id), onCheckedChange = { onToggle(choice.id) })
                }
            }
        }
        SheetButtons {
            PrimaryButton(text = stringResource(R.string.apply), onClick = onApply, enabled = audience.choices.isNotEmpty(), modifier = Modifier.fillMaxWidth())
        }
    }
}
