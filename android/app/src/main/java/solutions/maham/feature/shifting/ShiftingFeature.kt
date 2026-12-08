package solutions.maham.feature.shifting

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.network.ApiJson
import solutions.maham.core.shifting.Shifting
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.ShiftingListRoute
import solutions.maham.navigation.SiteShiftingListRoute

/**
 * `/home/profile/shifting-list/create-shifting`: "Add Shifting", or "Edit Shifting" of the shift
 * in [shiftingJson], as the list read it. The server has no request for one shift, so the form
 * starts from what the list showed.
 */
@Serializable
data class ShiftingFormRoute(val shiftingJson: String? = null)

/**
 * Shift definitions: the "Shifting" tab of the company's accounts, the same list from the
 * profile menu, Home and a site's details (fixed to that site), and the form that adds and
 * changes a shift.
 */
class ShiftingFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltShiftingViewModels)

    internal fun register(app: FeatureRegistry, viewModels: ShiftingViewModels) {
        app.tab(MainDestination.SHIFTING) { navigator ->
            ShiftingListScreen(
                viewModel = viewModels.list(siteId = null, siteName = null),
                onBack = null,
                onOpenForm = { navigator.open(ShiftingFormRoute(it?.let(::encodeShifting))) },
            )
        }
        app.signedInScreens {
            screen<ShiftingListRoute> {
                ShiftingListScreen(
                    viewModel = viewModels.list(siteId = null, siteName = null),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(ShiftingFormRoute(it?.let(::encodeShifting))) },
                )
            }
            screen<SiteShiftingListRoute> { route ->
                ShiftingListScreen(
                    viewModel = viewModels.list(siteId = route.siteId, siteName = route.siteName),
                    onBack = { navigator.back() },
                    onOpenForm = { navigator.open(ShiftingFormRoute(it?.let(::encodeShifting))) },
                )
            }
            screen<ShiftingFormRoute> { route ->
                ShiftingFormScreen(
                    viewModel = viewModels.form(route.shiftingJson?.let(::decodeShifting)),
                    onBack = { navigator.back() },
                    onSaved = { navigator.back() },
                )
            }
        }
    }
}

internal fun encodeShifting(shifting: Shifting): String = ApiJson.encodeToString(Shifting.serializer(), shifting)

internal fun decodeShifting(json: String): Shifting? = try {
    ApiJson.decodeFromString(Shifting.serializer(), json)
} catch (_: SerializationException) {
    null
} catch (_: IllegalArgumentException) {
    null
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface ShiftingViewModels {
    @Composable fun list(siteId: String?, siteName: String?): ShiftingListViewModel

    @Composable fun form(edited: Shifting?): ShiftingFormViewModel
}

private object HiltShiftingViewModels : ShiftingViewModels {
    @Composable
    override fun list(siteId: String?, siteName: String?): ShiftingListViewModel =
        hiltViewModel<ShiftingListViewModel, ShiftingListViewModel.Factory> { it.create(siteId, siteName) }

    @Composable
    override fun form(edited: Shifting?): ShiftingFormViewModel =
        hiltViewModel<ShiftingFormViewModel, ShiftingFormViewModel.Factory> { it.create(edited) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class ShiftingModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: ShiftingFeature): AppFeature
}
