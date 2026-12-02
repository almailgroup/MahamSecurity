package solutions.maham.feature.notes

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
import solutions.maham.navigation.EmployeeNotesRoute
import solutions.maham.navigation.FeatureRegistry

/**
 * "Notes" in the profile menu of the company, its roles and a site supervisor, and "Mark or Note"
 * in an employee's; a site's details open the notes of that site.
 */
class NotesFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app) { siteId ->
        hiltViewModel<NotesViewModel, NotesViewModel.Factory> { it.create(siteId) }
    }

    /** @param viewModel where the screen gets its ViewModel: Hilt in the app, built by hand in tests. */
    internal fun register(app: FeatureRegistry, viewModel: @Composable (siteId: String?) -> NotesViewModel) {
        app.signedInScreens {
            screen<EmployeeNotesRoute> { route ->
                NotesScreen(viewModel = viewModel(route.siteId), messenger = messenger, onBack = { navigator.back() })
            }
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class NotesModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: NotesFeature): AppFeature
}
