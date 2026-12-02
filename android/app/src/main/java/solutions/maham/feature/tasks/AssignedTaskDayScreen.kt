package solutions.maham.feature.tasks

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Task Details" of a day assigned to the user, with "Update Task" while it can be worked on. */
@Composable
fun AssignedTaskDayScreen(
    viewModel: AssignedTaskDayViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onOpenUpdate: (dayId: String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberTaskFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is AssignedTaskDayEvent.OpenUpdate -> onOpenUpdate(event.dayId)
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.task_details),
        onBack = onBack,
        bottomBar = {
            if (state.canUpdate) {
                Surface(color = MaterialTheme.colorScheme.surface) {
                    PrimaryButton(
                        text = stringResource(R.string.update_task),
                        onClick = viewModel::update,
                        loading = state.isCheckingIn,
                        modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal),
                    )
                }
            }
        },
    ) { padding ->
        val day = state.day
        val status = state.status
        val approval = state.approval
        val error = state.error
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            day != null && status != null && approval != null -> Box(
                modifier = area.verticalScroll(rememberScrollState()).padding(Spacing.normal),
                contentAlignment = Alignment.TopCenter,
            ) {
                TaskDayCard(
                    day = day,
                    status = status,
                    approval = approval,
                    formats = formats,
                    showsHistory = true,
                    attemptIndex = state.attemptIndex,
                    onSelectAttempt = viewModel::selectAttempt,
                    fileUrl = viewModel::fileUrl,
                    onOpenFile = { shownFile = it },
                    showsOverlayBadge = true,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                )
            }
            error != null -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }

    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}
