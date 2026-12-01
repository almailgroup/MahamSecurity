package solutions.maham.feature.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.compose.foundation.text.KeyboardOptions
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.menu.ProfileMenuItem
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.MenuDivider
import solutions.maham.designsystem.component.MenuEntryRow
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.component.UpperCaseLetters
import solutions.maham.designsystem.text.labelRes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.navigation.EditProfileRoute

private val ProfileAvatarSize = 90.dp

/**
 * The profile menu.
 *
 * @param onOpenDashboard the "Dashboard" line of the company: leaves the menu for the Home tab.
 * @param onOpen opens the screen of a route; a screen that is not built yet shows the shared
 *   "not available" screen.
 */
@Composable
fun ProfileScreen(
    viewModel: ProfileViewModel,
    onBack: () -> Unit,
    onOpenDashboard: () -> Unit,
    onOpen: (route: Any) -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    // On opening and on every return from a screen above, as the Flutter menu does.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.refresh() }

    ProfileContent(
        state = state,
        deleteConfirmationField = viewModel.deleteConfirmationField,
        onBack = onBack,
        onEditProfile = { onOpen(EditProfileRoute) },
        onItem = { item ->
            when (val action = item.action) {
                is ProfileMenuAction.Open -> onOpen(action.route)
                ProfileMenuAction.OpenDashboard -> onOpenDashboard()
                ProfileMenuAction.AskToSignOut -> viewModel.askToSignOut()
                ProfileMenuAction.AskToDeleteAccount -> viewModel.askToDeleteAccount()
                ProfileMenuAction.None -> Unit
            }
        },
        onSignOut = viewModel::signOut,
        onRequestDeletion = viewModel::requestAccountDeletion,
        onDismissDialog = viewModel::dismissDialog,
        modifier = modifier,
    )
}

@Composable
internal fun ProfileContent(
    state: ProfileUiState,
    deleteConfirmationField: TextFieldState,
    onBack: () -> Unit,
    onEditProfile: () -> Unit,
    onItem: (ProfileMenuItem) -> Unit,
    onSignOut: () -> Unit,
    onRequestDeletion: () -> Unit,
    onDismissDialog: () -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamScreen(title = "", modifier = modifier, onBack = onBack) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = Spacing.normal)
                .padding(bottom = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.large),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            ProfileHeader(state = state, onEditProfile = onEditProfile)
            if (state.entries.isNotEmpty()) {
                MahamCard(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                    contentPadding = PaddingValues(vertical = Spacing.small),
                ) {
                    state.entries.forEachIndexed { index, entry ->
                        if (index > 0) MenuDivider()
                        // Keyed, so that an open group stays open when a line above it comes or goes.
                        key(entry.item) {
                            MenuEntryRow(
                                entry = entry,
                                label = { it.label() },
                                icon = { it.iconRes },
                                onOpen = onItem,
                            )
                        }
                    }
                }
            }
        }
    }

    when (state.dialog) {
        ProfileDialog.SIGN_OUT -> ConfirmationDialog(
            title = stringResource(R.string.logout),
            message = stringResource(R.string.logout_desc),
            confirmLabel = stringResource(R.string.logout),
            onConfirm = onSignOut,
            onDismiss = onDismissDialog,
            confirmLoading = state.isWorking,
        )
        ProfileDialog.DELETE_ACCOUNT -> DeleteAccountDialog(
            field = deleteConfirmationField,
            canConfirm = state.canConfirmDeletion,
            isWorking = state.isWorking,
            onConfirm = onRequestDeletion,
            onDismiss = onDismissDialog,
        )
        null -> Unit
    }
}

@Composable
private fun ProfileHeader(state: ProfileUiState, onEditProfile: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // The name stands right below, so the picture needs no description of its own.
        Avatar(name = null, imageUrl = state.imageUrl, size = ProfileAvatarSize)
        // The name and the company are typed by people, in any script. Their own first letter
        // decides their direction, so that "Security Co." keeps its full stop at the end on a
        // right-to-left screen.
        Text(
            text = state.name,
            modifier = Modifier.padding(top = Spacing.small).semantics { heading() },
            style = MaterialTheme.typography.titleLarge.copy(textDirection = TextDirection.Content),
            color = colors.onSurface,
            textAlign = TextAlign.Center,
        )
        Text(
            text = state.email,
            style = MaterialTheme.typography.bodyMedium.copy(textDirection = TextDirection.Ltr),
            color = colors.onSurface,
            textAlign = TextAlign.Center,
        )
        if (state.companyName != null) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    painter = painterResource(R.drawable.ic_site),
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                    tint = colors.onSurfaceVariant,
                )
                Text(
                    text = state.companyName,
                    style = MaterialTheme.typography.bodyMedium.copy(textDirection = TextDirection.Content),
                    color = colors.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
            }
        }
        state.accountType?.labelRes?.let { label ->
            StatusChip(label = stringResource(label), tone = StatusTone.SUCCESS, modifier = Modifier.padding(top = Spacing.xSmall))
        }
        if (state.showsUserProfileButton) {
            PrimaryButton(
                text = stringResource(R.string.user_profile),
                onClick = onEditProfile,
                modifier = Modifier.padding(top = Spacing.small),
            )
        }
    }
}

/**
 * Asks for the word DELETE before the deletion request is sent. It only accepts letters and
 * writes them in upper case, so the user cannot fail on the case.
 */
@Composable
private fun DeleteAccountDialog(
    field: TextFieldState,
    canConfirm: Boolean,
    isWorking: Boolean,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = { if (!isWorking) onDismiss() },
        confirmButton = {
            MahamTextButton(
                text = stringResource(R.string.deactive_account),
                onClick = onConfirm,
                enabled = canConfirm || isWorking,
                loading = isWorking,
                destructive = true,
            )
        },
        dismissButton = {
            MahamTextButton(text = stringResource(R.string.cancel), onClick = onDismiss, enabled = !isWorking)
        },
        title = { Text(stringResource(R.string.deactive_account)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(stringResource(R.string.are_you_sure_you_want_to_deactive_account))
                MahamTextField(
                    state = field,
                    label = stringResource(R.string.account_delete_type_delete_label),
                    placeholder = DELETE_CONFIRMATION_WORD,
                    enabled = !isWorking,
                    inputTransformation = UpperCaseLetters,
                    keyboardOptions = KeyboardOptions(
                        capitalization = KeyboardCapitalization.Characters,
                        autoCorrectEnabled = false,
                    ),
                    // The word is English in every language of the app.
                    textDirection = TextDirection.Ltr,
                )
            }
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        titleContentColor = MaterialTheme.colorScheme.onSurface,
        textContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
        properties = DialogProperties(dismissOnBackPress = !isWorking, dismissOnClickOutside = !isWorking),
    )
}
