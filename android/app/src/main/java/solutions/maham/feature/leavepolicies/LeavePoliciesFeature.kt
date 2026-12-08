package solutions.maham.feature.leavepolicies

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.LeavePolicyRoute
import solutions.maham.navigation.MyLeavePolicyRoute

/** "Add Leave Policy". */
@Serializable
data object LeavePolicyFormRoute

/**
 * The company's leave policies under the profile menu (list, new policy, details with its
 * types) and an employee's own policy under Settings.
 */
class LeavePoliciesFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltLeavePolicyViewModels)

    internal fun register(app: FeatureRegistry, viewModels: LeavePolicyViewModels) {
        app.signedInScreens {
            screen<LeavePolicyRoute> {
                LeavePolicyListScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(LeavePolicyFormRoute) },
                    onOpenDetails = { navigator.open(LeavePolicyDetailsRoute.of(it)) },
                )
            }
            screen<LeavePolicyFormRoute> {
                LeavePolicyFormScreen(viewModel = viewModels.form(), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
            screen<LeavePolicyDetailsRoute> { route ->
                LeavePolicyDetailsScreen(viewModel = viewModels.details(route), onBack = { navigator.back() })
            }
            screen<MyLeavePolicyRoute> {
                MyLeavePolicyScreen(viewModel = viewModels.mine(), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface LeavePolicyViewModels {
    @Composable fun list(): LeavePolicyListViewModel

    @Composable fun form(): LeavePolicyFormViewModel

    @Composable fun details(route: LeavePolicyDetailsRoute): LeavePolicyDetailsViewModel

    @Composable fun mine(): MyLeavePolicyViewModel
}

private object HiltLeavePolicyViewModels : LeavePolicyViewModels {
    @Composable override fun list(): LeavePolicyListViewModel = hiltViewModel()

    @Composable override fun form(): LeavePolicyFormViewModel = hiltViewModel()

    @Composable
    override fun details(route: LeavePolicyDetailsRoute): LeavePolicyDetailsViewModel =
        hiltViewModel<LeavePolicyDetailsViewModel, LeavePolicyDetailsViewModel.Factory> { it.create(route) }

    @Composable override fun mine(): MyLeavePolicyViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class LeavePoliciesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: LeavePoliciesFeature): AppFeature
}
