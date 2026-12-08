package solutions.maham.feature.feedback

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.feedback.FeedbackDraft
import solutions.maham.core.feedback.FeedbackRating
import solutions.maham.core.feedback.FeedbackTopic
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.FieldWithError
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Give Feedback". */
@Composable
fun FeedbackScreen(viewModel: FeedbackViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                FeedbackEvent.Sent -> onBack()
            }
        }
    }
    FeedbackContent(
        state = state,
        description = viewModel.description,
        onBack = onBack,
        onTopic = viewModel::chooseTopic,
        onRating = viewModel::chooseRating,
        onSend = viewModel::send,
        onIncomplete = viewModel::showAllErrors,
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun FeedbackContent(
    state: FeedbackUiState,
    description: TextFieldState,
    onBack: () -> Unit,
    onTopic: (FeedbackTopic) -> Unit,
    onRating: (FeedbackRating) -> Unit,
    onSend: () -> Unit,
    onIncomplete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamScreen(title = stringResource(R.string.give_feedback), modifier = modifier, onBack = onBack) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Spacing.large),
            ) {
                Text(
                    text = stringResource(R.string.feedback_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                val required = stringResource(R.string.error_extra_input_required)
                FieldWithError(error = required.takeIf { state.topicMissing }) {
                    RequiredLabel(R.string.topic)
                    ChoiceChips(modifier = Modifier.selectableGroup()) {
                        FeedbackTopic.entries.forEach { topic ->
                            ChoiceChip(
                                label = stringResource(topic.labelRes),
                                selected = state.draft.topic == topic,
                                onClick = { onTopic(topic) },
                                role = Role.RadioButton,
                            )
                        }
                    }
                }
                FieldWithError(error = required.takeIf { state.ratingMissing }) {
                    RequiredLabel(R.string.rating)
                    Row(modifier = Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                        FeedbackRating.entries.forEach { rating ->
                            RatingOption(
                                rating = rating,
                                selected = state.draft.rating == rating,
                                onClick = { onRating(rating) },
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }
                }
                MahamTextField(
                    state = description,
                    label = stringResource(R.string.description),
                    placeholder = stringResource(R.string.write_feedback_placeholder),
                    helper = "${description.text.length}/${FeedbackDraft.MAX_DESCRIPTION_LENGTH}",
                    error = stringResource(R.string.please_enter_description).takeIf { state.descriptionMissing },
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 5, maxHeightInLines = 8),
                    maxLength = FeedbackDraft.MAX_DESCRIPTION_LENGTH,
                )
                PrimaryButton(
                    text = stringResource(R.string.submit_feedback),
                    onClick = onSend,
                    modifier = Modifier.fillMaxWidth(),
                    enabled = state.canSend || state.isSending,
                    loading = state.isSending,
                    onIncomplete = onIncomplete,
                )
            }
        }
    }
}

@Composable
private fun RequiredLabel(@StringRes labelRes: Int) {
    Text(
        text = "${stringResource(labelRes)} *",
        modifier = Modifier.semantics { heading() },
        style = MaterialTheme.typography.titleSmall,
    )
}

/** One face of the rating: its emoji over its name, outlined while chosen. */
@Composable
private fun RatingOption(rating: FeedbackRating, selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val colors = MaterialTheme.colorScheme
    val label = stringResource(rating.labelRes)
    Column(
        modifier = modifier
            .clip(MaterialTheme.shapes.small)
            .background(if (selected) colors.primaryContainer else colors.surfaceContainerHighest)
            .border(BorderStroke(if (selected) 2.dp else 0.dp, if (selected) colors.primary else colors.surfaceContainerHighest), MaterialTheme.shapes.small)
            .selectable(selected = selected, role = Role.RadioButton, onClick = onClick)
            .heightIn(min = 72.dp)
            .padding(vertical = Spacing.medium, horizontal = Spacing.xSmall)
            .clearAndSetSemantics {
                contentDescription = label
                this.selected = selected
            },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text(rating.emoji, style = MaterialTheme.typography.headlineSmall)
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal),
            color = if (selected) colors.onPrimaryContainer else colors.onSurfaceVariant,
            textAlign = TextAlign.Center,
            maxLines = 2,
        )
    }
}

@get:StringRes
private val FeedbackTopic.labelRes: Int
    get() = when (this) {
        FeedbackTopic.FEATURE -> R.string.feature
        FeedbackTopic.SUGGESTION -> R.string.suggestion
        FeedbackTopic.BUG -> R.string.bug
        FeedbackTopic.OTHER -> R.string.other
    }

@get:StringRes
private val FeedbackRating.labelRes: Int
    get() = when (this) {
        FeedbackRating.VERY_SAD -> R.string.very_sad
        FeedbackRating.SAD -> R.string.sad
        FeedbackRating.NEUTRAL -> R.string.neutral
        FeedbackRating.HAPPY -> R.string.happy
        FeedbackRating.VERY_HAPPY -> R.string.very_happy
    }
