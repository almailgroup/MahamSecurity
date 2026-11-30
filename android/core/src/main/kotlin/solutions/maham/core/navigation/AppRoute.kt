package solutions.maham.core.navigation

import kotlinx.serialization.Serializable
import solutions.maham.core.session.SessionState

/**
 * A typed place in the app. The objects are serializable so that they can be used directly as
 * type-safe navigation routes; [path] is a stable text form for logs and for mapping push
 * targets.
 *
 * The paths of the start-up screens and of the shell are the Flutter ones. The Flutter app has
 * no path per tab (its tabs are not routes), so the tab paths below exist only in the native
 * app; they sit under `/home/tab/` to stay clear of the Flutter paths of pushed screens such
 * as `/home/instruction`.
 */
@Serializable
sealed interface AppRoute {
    val path: String

    /** Shown while the stored session is being looked at. */
    @Serializable
    data object Launch : AppRoute {
        override val path: String get() = "/"
    }

    @Serializable
    data object Intro : AppRoute {
        override val path: String get() = "/intro"
    }

    @Serializable
    data object SignIn : AppRoute {
        override val path: String get() = "/login"
    }

    @Serializable
    data object TwoFactorChallenge : AppRoute {
        override val path: String get() = "/login/google-auth-verify"
    }

    /** The shell: one page with the bottom bar and the selected tab. */
    @Serializable
    data object Main : AppRoute {
        override val path: String get() = "/home"
    }

    /** The content of one bottom bar destination inside the shell. */
    @Serializable
    sealed interface Tab : AppRoute

    @Serializable
    data object HomeTab : Tab {
        override val path: String get() = "/home/tab/home"
    }

    @Serializable
    data object TasksTab : Tab {
        override val path: String get() = "/home/tab/tasks"
    }

    @Serializable
    data object ShiftTab : Tab {
        override val path: String get() = "/home/tab/shift"
    }

    @Serializable
    data object ShiftingTab : Tab {
        override val path: String get() = "/home/tab/shifting"
    }

    @Serializable
    data object InstructionTab : Tab {
        override val path: String get() = "/home/tab/instruction"
    }

    @Serializable
    data object SettingTab : Tab {
        override val path: String get() = "/home/tab/setting"
    }
}

/**
 * The screen the app belongs on for a session state, in the order of the Flutter start-up
 * rules: not signed in and intro not done → intro; not signed in → sign-in; else the shell.
 * The root of the UI follows this value, which is also what sends the user back to sign-in
 * from anywhere when the session ends.
 */
fun entryRoute(session: SessionState, introPending: Boolean): AppRoute = when (session) {
    SessionState.Launching -> AppRoute.Launch
    SessionState.SignedOut -> if (introPending) AppRoute.Intro else AppRoute.SignIn
    is SessionState.TwoFactorPending -> AppRoute.TwoFactorChallenge
    is SessionState.SignedIn -> AppRoute.Main
}
