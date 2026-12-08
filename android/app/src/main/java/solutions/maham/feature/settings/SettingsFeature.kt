package solutions.maham.feature.settings

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.core.navigation.MainDestination
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EditLegalDocumentRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * The settings tab and the account settings behind it: language, password, two-factor
 * authentication and the legal pages with their editor. The theme is chosen in a sheet on the
 * tab itself.
 *
 * The other lines of the menu lead to the routes of `navigation/FeatureRoutes.kt` and show
 * the shared "not available" screen until their features register them.
 */
class SettingsFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltSettingsViewModels)

    internal fun register(app: FeatureRegistry, viewModels: SettingsViewModels) {
        app.tab(MainDestination.SETTING) { navigator ->
            SettingsScreen(viewModel = viewModels.settings(), onOpen = { route -> navigator.open(route) })
        }

        app.signedInScreens {
            screen<LanguageRoute> {
                LanguageScreen(viewModel = viewModels.language(), onBack = { navigator.back() })
            }
            screen<ChangePasswordRoute> {
                ChangePasswordScreen(
                    viewModel = viewModels.changePassword(),
                    onBack = { navigator.back() },
                    onDone = { navigator.back() },
                )
            }
            screen<TwoFactorSetupRoute> {
                TwoFactorSetupScreen(
                    viewModel = viewModels.twoFactorSetup(),
                    onBack = { navigator.back() },
                    onDone = { navigator.back() },
                )
            }
            screen<LegalRoute> {
                LegalScreen(
                    viewModel = viewModels.legal(),
                    onBack = { navigator.back() },
                    onOpenDocument = { type -> navigator.open(LegalDocumentRoute(type.value)) },
                )
            }
            screen<LegalDocumentRoute> { route ->
                LegalDocumentScreen(
                    viewModel = viewModels.legalDocument(route),
                    onBack = { navigator.back() },
                    onEdit = { navigator.open(EditLegalDocumentRoute(route.type)) },
                )
            }
            screen<EditLegalDocumentRoute> { route ->
                LegalDocumentEditorScreen(
                    viewModel = viewModels.legalEditor(route),
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
        }
    }
}

/**
 * Where the screens get their ViewModels: from Hilt in the app, built by hand where the
 * screens are tested on the JVM without Hilt. Each one belongs to the screen it is asked for on.
 */
internal interface SettingsViewModels {
    @Composable fun settings(): SettingsViewModel

    @Composable fun language(): LanguageViewModel

    @Composable fun changePassword(): ChangePasswordViewModel

    @Composable fun twoFactorSetup(): TwoFactorSetupViewModel

    @Composable fun legal(): LegalViewModel

    @Composable fun legalDocument(route: LegalDocumentRoute): LegalDocumentViewModel

    @Composable fun legalEditor(route: EditLegalDocumentRoute): LegalDocumentEditorViewModel
}

private object HiltSettingsViewModels : SettingsViewModels {
    @Composable override fun settings(): SettingsViewModel = hiltViewModel()

    @Composable override fun language(): LanguageViewModel = hiltViewModel()

    @Composable override fun changePassword(): ChangePasswordViewModel = hiltViewModel()

    @Composable override fun twoFactorSetup(): TwoFactorSetupViewModel = hiltViewModel()

    @Composable override fun legal(): LegalViewModel = hiltViewModel()

    @Composable
    override fun legalDocument(route: LegalDocumentRoute): LegalDocumentViewModel =
        hiltViewModel<LegalDocumentViewModel, LegalDocumentViewModel.Factory> { it.create(route) }

    @Composable
    override fun legalEditor(route: EditLegalDocumentRoute): LegalDocumentEditorViewModel =
        hiltViewModel<LegalDocumentEditorViewModel, LegalDocumentEditorViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SettingsFeatureModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: SettingsFeature): AppFeature
}
