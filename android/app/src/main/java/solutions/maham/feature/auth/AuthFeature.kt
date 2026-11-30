package solutions.maham.feature.auth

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

    override fun register(app: FeatureRegistry) {
        app.entryScreen(EntryScreen.INTRO) { IntroScreen() }
        app.entryScreen(EntryScreen.SIGN_IN) { navigator ->
            SignInScreen(onForgotPassword = { navigator.open(ForgotPasswordRoute) })
        }
        app.entryScreen(EntryScreen.TWO_FACTOR) { TwoFactorScreen() }

        app.signedOutScreens {
            screen<ForgotPasswordRoute> {
                ForgotPasswordScreen(onBack = { navigator.back() }, onCodeSent = { navigator.open(it) })
            }
            screen<OtpVerificationRoute> { route ->
                OtpVerificationScreen(
                    route = route,
                    onBack = { navigator.back() },
                    // A used code must not be returned to: back from the new password leads
                    // to the screen that asks for the email address or mobile number.
                    onVerified = { navigator.replace(it) },
                )
            }
            screen<ResetPasswordRoute> { route ->
                ResetPasswordScreen(route = route, onBack = { navigator.back() }, onDone = { navigator.backToRoot() })
            }
        }
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class AuthModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: AuthFeature): AppFeature
}
