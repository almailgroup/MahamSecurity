package solutions.maham.feature.companysettings

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.CommonSettingRoute
import solutions.maham.navigation.CompanySettingsRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SelfieReminderSettingsRoute

/** "Company Settings", "Common Setting" and "Selfie Reminder Settings", opened from the settings menu. */
class CompanySettingsFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltCompanySettingsViewModels)

    internal fun register(app: FeatureRegistry, viewModels: CompanySettingsViewModels) {
        app.signedInScreens {
            screen<CompanySettingsRoute> {
                CompanySettingsScreen(viewModel = viewModels.company(), messenger = messenger, onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
            screen<CommonSettingRoute> {
                CommonSettingScreen(viewModel = viewModels.common(), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
            screen<SelfieReminderSettingsRoute> {
                SelfieReminderSettingsScreen(viewModel = viewModels.selfieReminders(), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface CompanySettingsViewModels {
    @Composable fun company(): CompanySettingsViewModel

    @Composable fun common(): CommonSettingViewModel

    @Composable fun selfieReminders(): SelfieReminderSettingsViewModel
}

private object HiltCompanySettingsViewModels : CompanySettingsViewModels {
    @Composable override fun company(): CompanySettingsViewModel = hiltViewModel()

    @Composable override fun common(): CommonSettingViewModel = hiltViewModel()

    @Composable override fun selfieReminders(): SelfieReminderSettingsViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class CompanySettingsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: CompanySettingsFeature): AppFeature
}
