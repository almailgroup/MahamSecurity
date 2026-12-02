package solutions.maham.feature.editprofile

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.SerializationException
import solutions.maham.core.network.ApiJson
import solutions.maham.core.profile.VerifiedCredential
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EditProfileRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.NavResultEffect

/** The result the change of a credential hands back to the profile: a [VerifiedCredential] as JSON. */
internal const val CREDENTIAL_VERIFIED = "solutions.maham.profile.credential"

/**
 * "User Profile": from the profile menu's header, and from the notifications about the user's
 * own profile and documents; with the change of the email address or mobile number it opens.
 */
class EditProfileFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltEditProfileViewModels)

    internal fun register(app: FeatureRegistry, viewModels: EditProfileViewModels) {
        app.signedInScreens {
            screen<EditProfileRoute> {
                val viewModel = viewModels.profile()
                NavResultEffect<String>(CREDENTIAL_VERIFIED) { json -> decode(json)?.let(viewModel::applyCredential) }
                EditProfileScreen(
                    viewModel = viewModel,
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onChangeCredential = { kind, token -> navigator.open(ChangeCredentialRoute(kind.value, token)) },
                )
            }
            screen<ChangeCredentialRoute> { route ->
                ChangeCredentialScreen(
                    viewModel = viewModels.credential(route),
                    onBack = { navigator.back() },
                    onVerified = { credential ->
                        navigator.backWithResult(CREDENTIAL_VERIFIED, ApiJson.encodeToString(VerifiedCredential.serializer(), credential))
                    },
                )
            }
        }
    }

    private fun decode(json: String): VerifiedCredential? = try {
        ApiJson.decodeFromString(VerifiedCredential.serializer(), json)
    } catch (_: SerializationException) {
        null
    } catch (_: IllegalArgumentException) {
        null
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface EditProfileViewModels {
    @Composable fun profile(): EditProfileViewModel

    @Composable fun credential(route: ChangeCredentialRoute): ChangeCredentialViewModel
}

private object HiltEditProfileViewModels : EditProfileViewModels {
    @Composable override fun profile(): EditProfileViewModel = hiltViewModel()

    @Composable
    override fun credential(route: ChangeCredentialRoute): ChangeCredentialViewModel =
        hiltViewModel<ChangeCredentialViewModel, ChangeCredentialViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class EditProfileModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: EditProfileFeature): AppFeature
}
