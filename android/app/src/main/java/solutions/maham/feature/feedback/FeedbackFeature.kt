package solutions.maham.feature.feedback

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.FeedbackRoute

/** "Give Feedback" in Settings, for every account type. */
class FeedbackFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app) { hiltViewModel() }

    /** @param viewModel where the screen gets its ViewModel: Hilt in the app, built by hand in tests. */
    internal fun register(app: FeatureRegistry, viewModel: @Composable () -> FeedbackViewModel) {
        app.signedInScreens {
            screen<FeedbackRoute> { FeedbackScreen(viewModel = viewModel(), onBack = { navigator.back() }) }
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class FeedbackModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: FeedbackFeature): AppFeature
}
