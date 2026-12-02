package solutions.maham.feature.accountdeletion

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AccountDeleteRequestsRoute
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry

/**
 * The account delete requests that wait for the company, its roles and a site supervisor: from
 * the profile menu, and from an "account delete request" notification.
 */
class AccountDeletionFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app) { requesterType ->
        hiltViewModel<AccountDeleteRequestsViewModel, AccountDeleteRequestsViewModel.Factory>(key = "account-deletion-$requesterType") {
            it.create(requesterType)
        }
    }

    /** @param viewModel where the screen gets its ViewModel: Hilt in the app, built by hand in tests. */
    internal fun register(app: FeatureRegistry, viewModel: @Composable (requesterType: Int?) -> AccountDeleteRequestsViewModel) {
        app.signedInScreens {
            screen<AccountDeleteRequestsRoute> { route ->
                AccountDeleteRequestsScreen(viewModel = viewModel(route.requesterUserType), onBack = { navigator.back() })
            }
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AccountDeletionModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AccountDeletionFeature): AppFeature
}
