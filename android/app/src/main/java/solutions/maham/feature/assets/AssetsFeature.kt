package solutions.maham.feature.assets

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AssetCategoriesRoute
import solutions.maham.navigation.AssetsRoute
import solutions.maham.navigation.FeatureRegistry

/** `/home/profile/assets/asset-details` of one asset of the list. */
@Serializable
data class AssetDetailsRoute(val assetId: String)

/**
 * "Add Asset" and "Edit Asset", the Flutter add-asset sheet.
 *
 * @property assetId null for a new asset.
 */
@Serializable
data class AssetFormRoute(val assetId: String? = null)

/**
 * The Flutter assign-asset sheet: give assets out, or move one to another person.
 *
 * @property assetId the asset the form opens with, if any.
 */
@Serializable
data class AssetAssignRoute(val assetId: String? = null, val reassign: Boolean = false)

/**
 * Assets: the list of each account type with its steps, the details with the history, the add
 * and edit form, the assign form, and the company's categories. The profile menu and the
 * guard's home button open `AssetsRoute`; the company's menu opens `AssetCategoriesRoute`.
 */
class AssetsFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltAssetViewModels)

    internal fun register(app: FeatureRegistry, viewModels: AssetViewModels) {
        app.signedInScreens {
            screen<AssetsRoute> {
                AssetListScreen(
                    viewModel = viewModels.list(),
                    onBack = { navigator.back() },
                    onOpenDetails = { navigator.open(AssetDetailsRoute(it)) },
                    onOpenForm = { navigator.open(AssetFormRoute(it)) },
                    onOpenAssign = { assetId, reassign -> navigator.open(AssetAssignRoute(assetId, reassign)) },
                )
            }
            screen<AssetDetailsRoute> { route ->
                AssetDetailsScreen(
                    viewModel = viewModels.details(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(AssetFormRoute(it)) },
                    onOpenAssign = { assetId, reassign -> navigator.open(AssetAssignRoute(assetId, reassign)) },
                )
            }
            screen<AssetFormRoute> { route ->
                AssetFormScreen(viewModel = viewModels.form(route), messenger = messenger, onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
            screen<AssetAssignRoute> { route ->
                AssetAssignScreen(viewModel = viewModels.assign(route), onBack = { navigator.back() }, onSaved = { navigator.back() })
            }
            screen<AssetCategoriesRoute> {
                AssetCategoriesScreen(viewModel = viewModels.categories(), onBack = { navigator.back() })
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface AssetViewModels {
    @Composable fun list(): AssetListViewModel

    @Composable fun details(route: AssetDetailsRoute): AssetDetailsViewModel

    @Composable fun form(route: AssetFormRoute): AssetFormViewModel

    @Composable fun assign(route: AssetAssignRoute): AssetAssignViewModel

    @Composable fun categories(): AssetCategoriesViewModel
}

private object HiltAssetViewModels : AssetViewModels {
    @Composable override fun list(): AssetListViewModel = hiltViewModel()

    @Composable
    override fun details(route: AssetDetailsRoute): AssetDetailsViewModel =
        hiltViewModel<AssetDetailsViewModel, AssetDetailsViewModel.Factory> { it.create(route.assetId) }

    @Composable
    override fun form(route: AssetFormRoute): AssetFormViewModel =
        hiltViewModel<AssetFormViewModel, AssetFormViewModel.Factory> { it.create(route.assetId) }

    @Composable
    override fun assign(route: AssetAssignRoute): AssetAssignViewModel =
        hiltViewModel<AssetAssignViewModel, AssetAssignViewModel.Factory> { it.create(route.assetId, route.reassign) }

    @Composable override fun categories(): AssetCategoriesViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AssetsModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AssetsFeature): AppFeature
}
