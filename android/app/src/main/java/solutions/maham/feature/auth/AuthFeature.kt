package solutions.maham.feature.auth

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EntryScreen
import solutions.maham.navigation.FeatureRegistry

/**
 * Everything before the shell: the first-launch pages, sign-in, the two-factor challenge and
 * the password reset.
 *
 * Which of the three entry screens is in front follows the session and the intro flag, so
 * none of them navigates when it is done: the intro ends with `IntroFlag.complete()`, sign-in
 * and the challenge with `SessionManager`. Only the password reset moves by itself, from
 * forgotten password through the one-time code to the new password and back to sign-in.
 */
class AuthFeature @Inject constructor() : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltAuthViewModels)

    internal fun register(app: FeatureRegistry, viewModels: AuthViewModels) {
        app.entryScreen(EntryScreen.INTRO) { IntroScreen(viewModel = viewModels.intro()) }
        app.entryScreen(EntryScreen.SIGN_IN) { navigator ->
            SignInScreen(viewModel = viewModels.signIn(), onForgotPassword = { navigator.open(ForgotPasswordRoute) })
        }
        app.entryScreen(EntryScreen.TWO_FACTOR) { TwoFactorScreen(viewModel = viewModels.twoFactor()) }

        app.signedOutScreens {
            screen<ForgotPasswordRoute> {
                ForgotPasswordScreen(
                    viewModel = viewModels.forgotPassword(),
                    onBack = { navigator.back() },
                    onCodeSent = { navigator.open(it) },
                )
            }
            screen<OtpVerificationRoute> { route ->
                OtpVerificationScreen(
                    viewModel = viewModels.otpVerification(route),
                    onBack = { navigator.back() },
                    // A used code must not be returned to: back from the new password leads
                    // to the screen that asks for the email address or mobile number.
                    onVerified = { navigator.replace(it) },
                )
            }
            screen<ResetPasswordRoute> { route ->
                ResetPasswordScreen(
                    viewModel = viewModels.resetPassword(route),
                    onBack = { navigator.back() },
                    onDone = { navigator.backToRoot() },
                )
            }
        }
    }
}

/**
 * Where the screens get their ViewModels: from Hilt in the app, built by hand where the flow
 * is tested on the JVM without Hilt. Each one belongs to the screen it is asked for on.
 */
internal interface AuthViewModels {
    @Composable fun intro(): IntroViewModel

    @Composable fun signIn(): SignInViewModel

    @Composable fun twoFactor(): TwoFactorViewModel

    @Composable fun forgotPassword(): ForgotPasswordViewModel

    @Composable fun otpVerification(route: OtpVerificationRoute): OtpVerificationViewModel

    @Composable fun resetPassword(route: ResetPasswordRoute): ResetPasswordViewModel
}

private object HiltAuthViewModels : AuthViewModels {
    @Composable override fun intro(): IntroViewModel = hiltViewModel()

    @Composable override fun signIn(): SignInViewModel = hiltViewModel()

    @Composable override fun twoFactor(): TwoFactorViewModel = hiltViewModel()

    @Composable override fun forgotPassword(): ForgotPasswordViewModel = hiltViewModel()

    @Composable
    override fun otpVerification(route: OtpVerificationRoute): OtpVerificationViewModel =
        hiltViewModel<OtpVerificationViewModel, OtpVerificationViewModel.Factory> { it.create(route) }

    @Composable
    override fun resetPassword(route: ResetPasswordRoute): ResetPasswordViewModel =
        hiltViewModel<ResetPasswordViewModel, ResetPasswordViewModel.Factory> { it.create(route) }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AuthModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AuthFeature): AppFeature
}
