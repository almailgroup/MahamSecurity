package solutions.maham.screenshots

import android.content.res.Resources
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Rect
import android.util.Base64
import android.view.View
import android.view.WindowManager
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import java.io.ByteArrayOutputStream
import java.io.File
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import kotlin.math.abs
import kotlin.math.max
import kotlin.time.Duration
import kotlin.time.Duration.Companion.days
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import org.junit.Assume
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runner.notification.RunNotifier
import org.junit.runners.model.Statement
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceFilter
import solutions.maham.core.attendance.AttendancePeriod
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.bulletin.BulletinRights
import solutions.maham.core.country.Countries
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.home.AvailabilityState
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.home.HomeDashboard
import solutions.maham.core.menu.ProfileMenu
import solutions.maham.core.menu.SettingsMenu
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.ApprovalRequest
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.NotificationContent
import solutions.maham.core.model.NotificationLeave
import solutions.maham.core.model.NotificationScheduledTask
import solutions.maham.core.model.NotificationScheduling
import solutions.maham.core.model.NotificationSubject
import solutions.maham.core.model.NotificationTask
import solutions.maham.core.model.NotificationTicket
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonRef
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.PunchLocation
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.ShiftTimes
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.paging.PagedList
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.Access
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.text.LocalTimeSource
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.attendance.AttendanceFlowActions
import solutions.maham.feature.attendance.AttendanceFlowContent
import solutions.maham.feature.attendance.AttendanceFlowState
import solutions.maham.feature.attendance.AttendanceStep
import solutions.maham.feature.attendance.CameraAccess
import solutions.maham.feature.attendance.FlowPermission
import solutions.maham.feature.attendance.PermissionAlert
import solutions.maham.feature.attendance.records.AttendanceFilterActions
import solutions.maham.feature.attendance.records.AttendanceFilterSheet
import solutions.maham.feature.attendance.records.EmployeeAttendanceContent
import solutions.maham.feature.attendance.records.EmployeeAttendanceUiState
import solutions.maham.feature.attendance.records.OwnAttendanceContent
import solutions.maham.feature.attendance.records.OwnAttendanceDayContent
import solutions.maham.feature.attendance.records.OwnAttendanceDayUiState
import solutions.maham.feature.attendance.records.OwnAttendanceUiState
import solutions.maham.feature.auth.EmailOrMobileUi
import solutions.maham.feature.auth.ForgotPasswordContent
import solutions.maham.feature.auth.ForgotPasswordUiState
import solutions.maham.feature.auth.IdentifierKind
import solutions.maham.feature.auth.IntroContent
import solutions.maham.feature.auth.OtpVerificationContent
import solutions.maham.feature.auth.OtpVerificationUiState
import solutions.maham.feature.auth.ResetPasswordContent
import solutions.maham.feature.auth.ResetPasswordUiState
import solutions.maham.feature.auth.SignInContent
import solutions.maham.feature.auth.SignInUiState
import solutions.maham.feature.auth.TwoFactorContent
import solutions.maham.feature.auth.TwoFactorUiState
import solutions.maham.feature.bulletins.CompanyBulletinsActions
import solutions.maham.feature.bulletins.CompanyBulletinsContent
import solutions.maham.feature.bulletins.CompanyBulletinsUiState
import solutions.maham.feature.home.AttendanceCardUi
import solutions.maham.feature.home.CountCardUi
import solutions.maham.feature.home.HomeBody
import solutions.maham.feature.home.HomeContent
import solutions.maham.feature.home.HomeUiState
import solutions.maham.feature.home.ScheduleCardUi
import solutions.maham.feature.home.ScheduleEntryUi
import solutions.maham.feature.home.SelfieReminderUi
import solutions.maham.feature.home.SosAlertUi
import solutions.maham.feature.notifications.NotificationsContent
import solutions.maham.feature.notifications.NotificationsUiState
import solutions.maham.feature.profile.ProfileContent
import solutions.maham.feature.profile.ProfileUiState
import solutions.maham.feature.settings.LanguageContent
import solutions.maham.feature.settings.SettingsAccount
import solutions.maham.feature.settings.SettingsContent
import solutions.maham.feature.settings.SettingsUiState
import solutions.maham.feature.settings.TwoFactorSetupContent
import solutions.maham.feature.settings.TwoFactorSetupUiState
import solutions.maham.feature.settings.TwoFactorStep
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeAttendanceCameras
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.TestTime

/**
 * A catalogue of the app's main screens as PNG files, for people who want to see the app
 * without a device. It draws the stateless screen content with sample data on the JVM
 * (Robolectric with native graphics), inside the real theme and, for the tabs, the real
 * signed-in shell with its bottom bar. Nothing talks to a server.
 *
 * HOW TO RUN
 *
 * It is skipped unless asked for, so the normal test runs do not draw anything:
 *
 * ```
 * cd android
 * ./gradlew :app:testDevDebugUnitTest --tests 'solutions.maham.screenshots.ScreenshotCatalogTest' \
 *     -Pmaham.screenshots=true --rerun --console=plain --max-workers=2
 * ```
 *
 * The PNG files land in `android/app/build/screenshots/`, named `NN-screen[-dark|-ar][-large].png`
 * (English light; English dark; Arabic, right to left; "-large" with the system text size at
 * [LARGE_TEXT]). `--rerun` makes Gradle run the class again even when nothing changed, because
 * the pictures are not task outputs.
 *
 * What it does not show: the live camera (the QR scanner shows its frame over a black area,
 * the selfie camera is left out), maps, pictures loaded from the network (avatars show their
 * placeholder), the system status and navigation bars, system permission prompts, and running
 * animations (a spinning progress indicator is caught at its first frame). A dialog
 * or a bottom sheet is drawn from its own window and laid over the screen, with the window's
 * dim where it asks for one; a dialog gets the width a phone gives it (see [fitDialogWidth]).
 */
@RunWith(ScreenshotCatalogTest.OptInRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi")
class ScreenshotCatalogTest : ScreenTest() {

    /** Skips the whole class, without starting Robolectric, unless the property is set. */
    class OptInRunner(testClass: Class<*>) : RobolectricTestRunner(testClass) {
        override fun classBlock(notifier: RunNotifier): Statement {
            if (System.getProperty(ENABLED_PROPERTY).toBoolean()) return super.classBlock(notifier)
            return object : Statement() {
                override fun evaluate() {
                    Assume.assumeTrue("Screenshots are drawn only with -P$ENABLED_PROPERTY=true", false)
                }
            }
        }
    }

    // Tuesday the 1st of December 2026, 10:37:12 in Kuwait.
    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val today = LocalDate.of(2026, 12, 1)
    private val time = TestTime(kuwaitTime("2026-12-01", "10:37:12"))

    private val outputDir = File(System.getProperty(DIR_PROPERTY) ?: "build/screenshots").apply { mkdirs() }

    // Drawing

    /**
     * Draws [content] in the app theme, lets [prepare] act on it (open a sheet, say), and writes
     * what the phone would show to `<name>.png`.
     */
    private fun shoot(
        name: String,
        dark: Boolean = false,
        prepare: () -> Unit = {},
        content: @Composable () -> Unit,
    ) {
        compose.setContent {
            CompositionLocalProvider(LocalTimeSource provides time) {
                MahamTheme(darkTheme = dark, content = content)
            }
        }
        compose.waitForIdle()
        prepare()
        compose.waitForIdle()

        val screen = compose.onAllNodes(isRoot())[0].captureToImage().asAndroidBitmap()
        val result = screen.copy(Bitmap.Config.ARGB_8888, true)
        val canvas = Canvas(result)
        // Dialogs and sheets are windows of their own. The compose capture reads the activity
        // window for them on Robolectric, so they are drawn from their own views here.
        val activityWindow = compose.activity.window.decorView
        otherWindows(activityWindow).forEach { view ->
            val params = view.layoutParams as WindowManager.LayoutParams
            if (params.width == WindowManager.LayoutParams.WRAP_CONTENT) fitDialogWidth(view, screen.height)
            val image = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
            drawView.invoke(null, view, image, null)
            if (params.flags and WindowManager.LayoutParams.FLAG_DIM_BEHIND != 0) {
                canvas.drawColor(Color.argb((params.dimAmount * 255).toInt(), 0, 0, 0))
            }
            // Dialog windows are centred; a sheet's window fills the screen.
            canvas.drawBitmap(image, (screen.width - image.width) / 2f, (screen.height - image.height) / 2f, null)
        }
        File(outputDir, "$name.png").outputStream().use { result.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    /**
     * Gives a dialog window the width a phone gives it. The platform first measures a window that
     * wraps its content at the preferred dialog width (`config_prefDialogWidth`, 320dp on a
     * phone) and the window manager sizes the window to that. Robolectric's window manager hands
     * every window the whole screen instead, which stretches a dialog with a long text from edge
     * to edge.
     */
    private fun fitDialogWidth(view: View, screenHeight: Int) {
        val resources = Resources.getSystem()
        val id = resources.getIdentifier("config_prefDialogWidth", "dimen", "android")
        val preferred = if (id != 0) resources.getDimensionPixelSize(id) else return
        if (view.width <= preferred) return
        view.measure(
            View.MeasureSpec.makeMeasureSpec(preferred, View.MeasureSpec.AT_MOST),
            View.MeasureSpec.makeMeasureSpec(screenHeight, View.MeasureSpec.AT_MOST),
        )
        view.layout(0, 0, view.measuredWidth, view.measuredHeight)
        compose.waitForIdle()
    }

    /** The windows above the activity, bottom first. */
    private fun otherWindows(activityWindow: View): List<View> {
        val global = Class.forName("android.view.WindowManagerGlobal").getMethod("getInstance").invoke(null)
        @Suppress("UNCHECKED_CAST")
        val views = global.javaClass.getMethod("getWindowViews").invoke(global) as List<View>
        return views.filter { it !== activityWindow && it.isShown && it.width > 0 && it.height > 0 }
    }

    // Robolectric's own drawing of a view tree, the one its PixelCopy uses.
    private val drawView = Class.forName("org.robolectric.shadows.ShadowPixelCopy")
        .getDeclaredMethod("takeScreenshot", View::class.java, Bitmap::class.java, Rect::class.java)
        .apply { isAccessible = true }

    // Sample data: a security company in Kuwait

    private fun kuwaitTime(date: String, time: String): Instant =
        Instant.fromEpochMilliseconds(LocalDateTime.parse("${date}T$time").atZone(kuwait).toInstant().toEpochMilli())

    private fun kuwaitDay(date: String): Instant = kuwaitTime(date, "00:00")

    private val companyName = "Desert Falcon Security Co."

    private val guardName = "Mohammed Rafiq"
    private val supervisorName = "Khalid Al-Mutairi"
    private val ownerName = "Yousef Al-Kandari"
    private val roleName = "Noura Al-Shammari"

    private val alHamra = ScheduleSite(id = "site-hamra", name = "Al Hamra Tower")
    private val avenues = ScheduleSite(id = "site-avenues", name = "Avenues Mall Gate 3")
    private val marina = ScheduleSite(id = "site-marina", name = "Marina Mall")
    private val mall360 = ScheduleSite(id = "site-360", name = "360 Mall Entrance B")

    private val alHamraAddress = "Al Shuhada St, Sharq, Kuwait City"
    private val avenuesAddress = "Fifth Ring Rd, Al Rai, Kuwait"

    private fun place(address: String, latitude: Double, longitude: Double) = PunchLocation(
        address = Address(fullAddress = address),
        location = GeoPoint(type = "Point", coordinates = listOf(longitude, latitude)),
    )

    private val alHamraGate = place("Al Hamra Tower, $alHamraAddress", 29.3790, 47.9935)
    private val avenuesGate = place("Avenues Mall Gate 3, $avenuesAddress", 29.3036, 47.9370)
    private val marinaGate = place("Marina Mall, Arabian Gulf St, Salmiya", 29.3412, 48.0711)

    private val morningShift = ShiftTimes(shiftName = "Morning", startTime = "07:00", endTime = "19:00")
    private val nightShift = ShiftTimes(shiftName = "Night", startTime = "19:00", endTime = "07:00")

    private fun minutesBetween(from: Instant, to: Instant): Int = (to - from).inWholeMinutes.toInt()

    /** A worked day: one check-in per pair of times, in the order they were made. */
    private fun workedDay(
        id: String,
        date: String,
        vararg sessions: Pair<String, String?>,
        site: ScheduleSite = alHamra,
        location: PunchLocation = alHamraGate,
        shift: ShiftTimes = morningShift,
        guard: PersonSummary? = null,
        lateApproval: ApprovalRequest? = null,
    ): DailyAttendance {
        val nextDay = LocalDate.parse(date).plusDays(1).toString()
        val punches = sessions.mapIndexed { index, (checkIn, checkOut) ->
            AttendancePunch(
                id = "$id-p$index",
                checkIn = kuwaitTime(date, checkIn),
                // "07:04+1" is a time on the next morning, the end of a night shift.
                checkOut = checkOut?.let { if (it.endsWith("+1")) kuwaitTime(nextDay, it.removeSuffix("+1")) else kuwaitTime(date, it) },
                checkInLocation = location,
                checkOutLocation = checkOut?.let { location },
                checkInApprovalRequest = lateApproval.takeIf { index == 0 },
            )
        }
        val closed = punches.filter { it.checkOut != null }
        val effective = closed.sumOf { minutesBetween(it.checkIn!!, it.checkOut!!) }
        val gross = if (closed.isEmpty()) 0 else minutesBetween(punches.first().checkIn!!, closed.last().checkOut!!)
        return DailyAttendance(
            id = id,
            date = kuwaitDay(date),
            status = 1,
            autoAttendanceStatus = 1,
            effectiveMinutes = effective,
            grossMinutes = gross,
            guard = guard,
            site = site,
            shifting = shift,
            attendances = punches,
        )
    }

    /**
     * A day without work: absent (2), leave (3) or week off (5). The server sets the worked-out
     * status of such a day as well; an absence is only worked out, never set.
     */
    private fun markedDay(id: String, date: String, status: Int, guard: PersonSummary? = null, site: ScheduleSite? = null) =
        DailyAttendance(
            id = id,
            date = kuwaitDay(date),
            status = status.takeIf { it != 2 },
            autoAttendanceStatus = status,
            guard = guard,
            site = site,
            shifting = morningShift.takeIf { site != null },
        )

    /** The guard's own last thirty days, newest first. */
    private val guardDays = listOf(
        workedDay("d-1201", "2026-12-01", "06:52" to null),
        workedDay("d-1130", "2026-11-30", "06:55" to "13:01", "13:31" to "19:02"),
        workedDay("d-1129", "2026-11-29", "06:48" to "19:05"),
        workedDay("d-1128", "2026-11-28", "06:57" to "19:00"),
        markedDay("d-1127", "2026-11-27", status = 5),
        workedDay(
            "d-1126", "2026-11-26", "07:24" to "19:03",
            lateApproval = ApprovalRequest("ap-1126", ApprovalStatus.APPROVED, ApprovalStatus.APPROVED),
        ),
        workedDay("d-1125", "2026-11-25", "06:50" to "19:01"),
        markedDay("d-1124", "2026-11-24", status = 2),
        workedDay("d-1123", "2026-11-23", "06:53" to "19:00"),
        markedDay("d-1122", "2026-11-22", status = 3),
        workedDay("d-1121", "2026-11-21", "06:51" to "19:04"),
        markedDay("d-1120", "2026-11-20", status = 5),
    )

    private val guardDetailDay = guardDays[1]

    private fun person(id: String, name: String) = PersonSummary(id = id, name = name)

    /** Yesterday's attendance across the company, as the company sees it. */
    private val companyDays = listOf(
        workedDay("e-1", "2026-11-30", "06:55" to "13:01", "13:31" to "19:02", guard = person("g-1", guardName)),
        workedDay(
            "e-2", "2026-11-30", "07:24" to "19:03",
            site = avenues, location = avenuesGate, guard = person("g-2", "Rajesh Kumar"),
            lateApproval = ApprovalRequest("ap-2", ApprovalStatus.PENDING, ApprovalStatus.PENDING),
        ),
        workedDay(
            "e-3", "2026-11-30", "18:52" to "07:04+1",
            site = marina, location = marinaGate, shift = nightShift, guard = person("g-3", "Bikash Thapa"),
        ),
        markedDay("e-4", "2026-11-30", status = 2, guard = person("g-4", "Joseph Fernandes"), site = mall360),
        markedDay("e-5", "2026-11-30", status = 3, guard = person("g-5", "Ahmed Abdelrahman"), site = alHamra),
    )

    // Screens

    @Composable
    private fun Shell(type: AccountType, selected: MainDestination, tab: @Composable () -> Unit) {
        val features = remember { FeatureRegistry.of(listOf(AppFeature { app -> app.tab(selected) { tab() } })) }
        SignedInNavHost(
            navigation = MainNavigationState(MainDestination.forAccountType(type), selected),
            features = features,
            onSelectTab = { false },
            onBackOnShell = {},
            messages = remember { SnackbarHostState() },
        )
    }

    @Composable
    private fun SignIn(state: SignInUiState = SignInUiState(), identifier: String = "", password: String = "") {
        SignInContent(
            state = state,
            identifierField = remember { TextFieldState(identifier) },
            passwordField = remember { TextFieldState(password) },
            onSelectCountry = {},
            onSelectLanguage = {},
            onForgotPassword = {},
            onSubmit = {},
            onIncomplete = {},
        )
    }

    @Composable
    private fun Home(state: HomeUiState) {
        HomeContent(
            state = state,
            onOpenProfile = {},
            onOpenNotifications = {},
            onSos = {},
            onRefresh = {},
            onRetry = {},
            onOpen = {},
            onOpenTasks = {},
            onAttendanceAction = {},
            onNextStep = {},
            onSelfieReminder = {},
            onWorkforce = {},
        )
    }

    @Composable
    private fun Flow(state: AttendanceFlowState, checkOut: Boolean = false) {
        AttendanceFlowContent(
            state = state,
            cameras = remember { FakeAttendanceCameras() },
            checkOutHint = checkOut,
            actions = AttendanceFlowActions(),
        )
    }

    private fun checkedInSince(checkIn: String) = AttendanceStatus.of(
        listOf(DailyAttendance(id = "d-1201", date = kuwaitDay("2026-12-01"), attendances = listOf(AttendancePunch(id = "p-1", checkIn = kuwaitTime("2026-12-01", checkIn))))),
        time.now,
        kuwait,
    )

    private val guardSchedule = ScheduleCardUi.Shifts(
        entries = listOf(
            ScheduleEntryUi(shiftName = "Morning", startTime = "07:00", endTime = "19:00", siteName = "Al Hamra Tower", address = alHamraAddress),
        ),
        detailsId = "sch-1",
    )

    private fun guardHome(status: AttendanceStatus, blocker: PunchBlocker? = null, reminder: SelfieReminderUi? = null) = HomeUiState(
        name = guardName,
        address = alHamraAddress,
        unreadCount = 2,
        showsSosButton = true,
        zone = kuwait,
        body = HomeBody.Guard(
            attendance = AttendanceCardUi(status = status, isKnown = true, showsAction = true, blocker = blocker),
            shortcuts = GuardShortcut.entries,
            schedule = guardSchedule,
            selfieReminder = reminder,
        ),
    )

    @Composable
    private fun GuardHome(status: AttendanceStatus, blocker: PunchBlocker? = null, reminder: SelfieReminderUi? = null) {
        Shell(AccountType.GUARD, MainDestination.HOME) { Home(guardHome(status, blocker, reminder)) }
    }

    private val supervisorHome = HomeUiState(
        name = supervisorName,
        address = avenuesAddress,
        unreadCount = 5,
        showsSosButton = true,
        zone = kuwait,
        body = HomeBody.Dashboard(
            sosAlerts = listOf(
                SosAlertUi(
                    id = "sos-1",
                    senderName = "Bikash Thapa",
                    senderImageUrl = null,
                    role = null,
                    senderType = AccountType.GUARD,
                    message = "Suspicious person near the parking entrance",
                    address = "Avenues Mall Gate 3, $avenuesAddress",
                    raisedAt = time.now - 4.minutes,
                ),
            ),
            attendance = AttendanceCardUi(status = checkedInSince("06:45"), isKnown = true, showsAction = true),
            schedule = ScheduleCardUi.Shifts(
                entries = listOf(
                    ScheduleEntryUi(shiftName = "Morning", startTime = "07:00", endTime = "15:00", siteName = "Avenues Mall Gate 3", address = avenuesAddress),
                ),
                detailsId = "sch-2",
            ),
            employees = CountCardUi(total = 38, today = 2),
            shortcuts = HomeDashboard.shortcuts(Access(AccountType.SITE_SUPERVISOR, emptySet())),
        ),
    )

    private fun availability(name: String, daysLeft: Int? = null, free: Boolean = false, gap: Int? = null) = EmployeeAvailability(
        guardId = name.lowercase().replace(' ', '-'),
        guardName = name,
        daysLeft = daysLeft,
        status = if (free) "free" else "busy",
        gapFreeDays = gap,
    )

    private val ownerHome = HomeUiState(
        name = ownerName,
        address = "Khalid Ibn Al Waleed St, Sharq, Kuwait City",
        unreadCount = 12,
        zone = kuwait,
        body = HomeBody.Dashboard(
            sites = CountCardUi(total = 18, today = 1),
            employees = CountCardUi(total = 146, today = 4),
            shortcuts = HomeDashboard.shortcuts(Access(AccountType.COMPANY, emptySet())),
            availability = AvailabilityState(
                workforce = Workforce.EMPLOYEES,
                freeingUp = listOf(
                    availability("Joseph Fernandes", daysLeft = 1),
                    availability("Bikash Thapa", daysLeft = 3),
                    availability("Ahmed Abdelrahman", daysLeft = 5),
                ),
                free = listOf(
                    availability("Sameer Al-Khatib", free = true, gap = 2),
                    availability("Ramesh Patil", free = true, gap = 6),
                ),
            ),
        ),
    )

    private val roleAccess = Access(
        AccountType.COMPANY_ROLE,
        setOf(
            Permission.COMPANY_DASHBOARD,
            Permission.SITE_LIST,
            Permission.EMPLOYEE_LIST,
            Permission.SCHEDULING_LIST,
            Permission.SHIFTING_LIST,
            Permission.LEAVE_LIST,
        ).map { it.key }.toSet(),
    )

    private val roleHome = HomeUiState(
        name = roleName,
        address = "Khalid Ibn Al Waleed St, Sharq, Kuwait City",
        unreadCount = 3,
        zone = kuwait,
        body = HomeBody.Dashboard(
            sites = CountCardUi(total = 18, today = 1),
            employees = CountCardUi(total = 146, today = 4),
            shortcuts = HomeDashboard.shortcuts(roleAccess),
        ),
    )

    @Composable
    private fun OwnAttendance() {
        OwnAttendanceContent(
            state = OwnAttendanceUiState(
                periods = AttendancePeriod.choices(today),
                content = OwnAttendanceContent.Days(guardDays),
                zone = kuwait,
                userName = guardName,
            ),
            onBack = {},
            onSelectPeriod = {},
            onRetry = {},
            onOpenMap = { _, _ -> },
        )
    }

    @Composable
    private fun OwnDay() {
        OwnAttendanceDayContent(
            state = OwnAttendanceDayUiState(content = OwnAttendanceDayContent.Day(guardDetailDay), zone = kuwait),
            onBack = {},
            onOpenHistory = {},
            onRetry = {},
            onOpenMap = { _, _ -> },
        )
    }

    @Composable
    private fun EmployeeAttendance(filterSheet: AttendanceFilterSheet? = null) {
        EmployeeAttendanceContent(
            state = EmployeeAttendanceUiState(
                list = PagedList(items = companyDays, endReached = true),
                showsWorkforceTabs = true,
                isFilterApplied = filterSheet != null,
                filterSheet = filterSheet,
                zone = kuwait,
            ),
            mediaUrl = { null },
            onBack = {},
            onRefresh = {},
            onLoadMore = {},
            onRetry = {},
            onSelectWorkforce = {},
            onOpenDay = {},
            onExport = {},
            onOpenMap = { _, _ -> },
            filterActions = AttendanceFilterActions(),
        )
    }

    private fun notification(
        id: String,
        type: NotificationType,
        age: Duration,
        sender: String,
        read: Boolean = false,
        change: (AppNotification) -> AppNotification = { it },
    ) = change(
        AppNotification(
            id = id,
            notificationType = type.value,
            isRead = read,
            createdAt = time.now - age,
            sender = PersonSummary(id = "s-$id", name = sender),
        ),
    )

    private val ownerNotifications = listOf(
        notification("n-1", NotificationType.SOS_NOTIFICATION, 4.minutes, "Bikash Thapa") {
            it.copy(siteDetails = PersonSummary(name = "Avenues Mall Gate 3"), address = Address(fullAddress = "Avenues Mall Gate 3, $avenuesAddress"))
        },
        notification("n-2", NotificationType.ATTENDANCE_APPROVAL_REQUEST, 38.minutes, "Rajesh Kumar"),
        notification("n-3", NotificationType.LEAVE_APPLIED, 2.hours, "Joseph Fernandes") {
            it.copy(leaves = NotificationLeave(id = "leave-3", totalDays = 3.0))
        },
        notification("n-4", NotificationType.INCIDENT_REPORT_CREATED, 1.days + 3.hours, supervisorName, read = true) {
            it.copy(incidentReportDetails = NotificationSubject(id = "ir-4", subject = "Unattended bag at Al Hamra Tower lobby"))
        },
        notification("n-5", NotificationType.MANUAL_ENTRY_REQUEST, 2.days, supervisorName, read = true),
        notification("n-6", NotificationType.CREATE_SUPPORT_TICKET, 5.days, "Ahmed Abdelrahman", read = true) {
            it.copy(supportTicketDetails = NotificationTicket(ticketId = "T-1042", subject = "Uniform size exchange"))
        },
    )

    /** What a guard finds in the list: a message from the company, a task, a leave, a schedule. */
    private val guardNotifications = listOf(
        notification("g-1", NotificationType.SEND_NOTIFICATION, 12.minutes, ownerName) {
            it.copy(
                contents = mapOf(
                    "en" to NotificationContent(
                        title = "Uniform inspection on Thursday",
                        description = "All guards on the morning shift come to the site office at Al Hamra Tower at 6:30 on " +
                            "Thursday for the uniform inspection. Bring your ID card, work boots and safety vest, and make " +
                            "sure the uniform is clean and pressed.",
                    ),
                    "ar" to NotificationContent(
                        title = "تفتيش الزي الرسمي يوم الخميس",
                        description = "على جميع حراس الوردية الصباحية الحضور إلى مكتب الموقع في برج الحمراء الساعة السادسة " +
                            "والنصف صباح يوم الخميس لتفتيش الزي الرسمي. يرجى إحضار بطاقة الهوية وحذاء العمل وسترة السلامة، " +
                            "والتأكد من أن الزي نظيف ومكوي.",
                    ),
                ),
            )
        },
        notification("g-2", NotificationType.TASK_SCHEDULE, 1.hours, supervisorName) {
            it.copy(
                scheduledTask = NotificationScheduledTask(
                    startDate = kuwaitDay("2026-12-02"),
                    task = NotificationTask(
                        title = "Car park patrol",
                        description = "Walk every level of the car park and report any vehicle parked in the fire lane.",
                    ),
                ),
            )
        },
        notification("g-3", NotificationType.APPROVE_LEAVE, 3.hours, supervisorName) {
            it.copy(leaves = NotificationLeave(id = "leave-g3", totalDays = 2.0, approvedBy = PersonSummary(name = supervisorName)))
        },
        notification("g-4", NotificationType.SCHEDULING_CREATED, 1.days + 2.hours, supervisorName, read = true) {
            it.copy(schedulings = NotificationScheduling(fromDate = kuwaitDay("2026-12-06"), toDate = kuwaitDay("2026-12-12")))
        },
        notification("g-5", NotificationType.PENALTY_ISSUED, 3.days, supervisorName, read = true),
    )

    private fun profile(type: AccountType, name: String, email: String, summary: DashboardSummary? = null): ProfileUiState {
        val access = Access(type, emptySet())
        return ProfileUiState(
            name = name,
            email = email,
            companyName = companyName,
            accountType = type,
            showsUserProfileButton = ProfileMenu.showsUserProfileButton(access),
            entries = ProfileMenu.entries(access, summary),
        )
    }

    @Composable
    private fun Profile(state: ProfileUiState) {
        ProfileContent(
            state = state,
            deleteConfirmationField = remember { TextFieldState() },
            onBack = {},
            onEditProfile = {},
            onItem = {},
            onSignOut = {},
            onRequestDeletion = {},
            onDismissDialog = {},
        )
    }

    private val ownerSummary = DashboardSummary(
        pendingLeaveRequests = 3,
        pendingApprovals = 2,
        pendingManualEntries = 1,
        pendingPenalties = 1,
        pendingEmployeeComplaints = 1,
        pendingEmployeeSupportTickets = 2,
    )

    @Composable
    private fun Settings() {
        val user = User(id = "u-owner", name = ownerName, accountType = AccountType.COMPANY)
        Shell(AccountType.COMPANY, MainDestination.SETTING) {
            SettingsContent(
                state = SettingsUiState(
                    account = SettingsAccount(ownerName, imageUrl = null, accountType = AccountType.COMPANY),
                    sections = SettingsMenu.sections(Access(AccountType.COMPANY, emptySet()), user, ownerSummary),
                    isTwoFactorEnabled = true,
                ),
                disableCodeField = remember { TextFieldState() },
                onOpen = {},
                onToggleTwoFactor = {},
                onSelectThemeMode = {},
                onSelectAccent = {},
                onDisableTwoFactor = {},
                onIncompleteDisableTwoFactor = {},
                onDismissDisableTwoFactor = {},
            )
        }
    }

    @Composable
    private fun TwoFactorSetup(state: TwoFactorSetupUiState) {
        TwoFactorSetupContent(
            state = state,
            codeField = remember { TextFieldState() },
            onNext = {},
            onPrevious = {},
            onJumpTo = {},
            onSubmit = {},
            onSecretCopied = {},
            onBack = {},
            onDone = {},
        )
    }

    /**
     * A picture in the shape of a QR code, as the server would send it. It is a sample: the
     * squares are random and it does not scan.
     */
    private fun sampleQrCode(): String {
        val modules = 29
        val quiet = 2
        val size = modules + 2 * quiet
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).apply { eraseColor(Color.WHITE) }
        val random = java.util.Random(2026)
        val finders = listOf(0 to 0, modules - 7 to 0, 0 to modules - 7)
        for (y in 0 until modules) {
            for (x in 0 until modules) {
                val finder = finders.firstOrNull { (fx, fy) -> x in fx - 1..fx + 7 && y in fy - 1..fy + 7 }
                val dark = if (finder != null) {
                    val (fx, fy) = finder
                    val inside = x - fx in 0..6 && y - fy in 0..6
                    val ring = max(abs(x - fx - 3), abs(y - fy - 3))
                    inside && (ring == 3 || ring <= 1)
                } else {
                    random.nextInt(100) < 48
                }
                if (dark) bitmap.setPixel(x + quiet, y + quiet, Color.BLACK)
            }
        }
        val bytes = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
        return "data:image/png;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
    }

    // 01 to 09: before sign-in

    @Test
    fun intro() = shoot("01-intro") {
        IntroContent(language = AppLanguage.ENGLISH, onSelectLanguage = {}, onFinish = {})
    }

    @Test
    fun signIn() = shoot("02-sign-in") { SignIn() }

    @Test
    @Config(qualifiers = "+night")
    fun signInDark() = shoot("02-sign-in-dark", dark = true) { SignIn() }

    @Test
    @Config(qualifiers = "+ar")
    fun signInArabic() = shoot("02-sign-in-ar") { SignIn(state = SignInUiState(language = AppLanguage.ARABIC)) }

    @Test
    fun signInError() = shoot("03-sign-in-error") {
        SignIn(
            state = SignInUiState(
                identifier = EmailOrMobileUi(kind = IdentifierKind.EMAIL, error = R.string.error_email_address_invalid_format),
                passwordError = R.string.error_password_required,
            ),
            identifier = "rafiq.mohammed@example",
        )
    }

    @Test
    fun signInMobile() = shoot("04-sign-in-mobile") {
        SignIn(
            state = SignInUiState(
                identifier = EmailOrMobileUi(kind = IdentifierKind.MOBILE, country = Countries.default, isValid = true),
                canSubmit = true,
            ),
            identifier = "65123456",
            password = "sample-password",
        )
    }

    @Test
    fun signInLanguageSheet() = shoot(
        "05-sign-in-language-sheet",
        prepare = { compose.onNodeWithContentDescription(string(R.string.change_language)).performClick() },
    ) { SignIn() }

    @Test
    fun forgotPassword() = shoot("06-forgot-password") {
        ForgotPasswordContent(
            state = ForgotPasswordUiState(
                identifier = EmailOrMobileUi(kind = IdentifierKind.MOBILE, country = Countries.default, isValid = true),
                canSubmit = true,
            ),
            identifierField = remember { TextFieldState("65123456") },
            onSelectCountry = {},
            onSubmit = {},
            onIncomplete = {},
            onBack = {},
        )
    }

    @Test
    fun oneTimeCode() = shoot("07-one-time-code") {
        OtpVerificationContent(
            state = OtpVerificationUiState(destination = "+965 6512 3456", sentToMobile = true, canSubmit = true, secondsUntilResend = 42),
            codeField = remember { TextFieldState("4821") },
            onSubmit = {},
            onIncomplete = {},
            onResend = {},
            onContinue = {},
            onBack = {},
        )
    }

    @Test
    fun resetPassword() = shoot("08-reset-password") {
        ResetPasswordContent(
            state = ResetPasswordUiState(canSubmit = true),
            passwordField = remember { TextFieldState("Sample-Pass-2026") },
            confirmPasswordField = remember { TextFieldState("Sample-Pass-2026") },
            onSubmit = {},
            onIncomplete = {},
            onDone = {},
            onBack = {},
        )
    }

    @Test
    fun twoFactorChallenge() = shoot("09-two-factor-challenge") {
        TwoFactorContent(
            state = TwoFactorUiState(canSubmit = true),
            codeField = remember { TextFieldState("482913") },
            onSubmit = {},
            onIncomplete = {},
            onBack = {},
        )
    }

    // 10 to 16: home

    @Test
    fun guardHomeNotCheckedIn() = shoot("10-home-guard-not-checked-in") {
        GuardHome(AttendanceStatus())
    }

    @Test
    fun guardHomeCheckedIn() = shoot("11-home-guard-checked-in") { GuardHome(checkedInSince("06:52")) }

    @Test
    @Config(fontScale = LARGE_TEXT)
    fun guardHomeCheckedInLarge() = shoot("11-home-guard-checked-in-large") { GuardHome(checkedInSince("06:52")) }

    @Test
    @Config(qualifiers = "+night")
    fun guardHomeCheckedInDark() = shoot("11-home-guard-checked-in-dark", dark = true) { GuardHome(checkedInSince("06:52")) }

    @Test
    @Config(qualifiers = "+ar")
    fun guardHomeCheckedInArabic() = shoot("11-home-guard-checked-in-ar") { GuardHome(checkedInSince("06:52")) }

    @Test
    fun guardHomeCheckedOut() {
        // 19:20 in Kuwait, after a full shift.
        time.now = kuwaitTime("2026-12-01", "19:20:45")
        val day = workedDay("d-1201", "2026-12-01", "06:52" to "19:04")
        shoot("12-home-guard-checked-out") { GuardHome(AttendanceStatus.of(listOf(day), time.now, kuwait)) }
    }

    @Test
    fun supervisorHome() = shoot("13-home-site-supervisor") {
        Shell(AccountType.SITE_SUPERVISOR, MainDestination.HOME) { Home(supervisorHome) }
    }

    @Test
    fun ownerHome() = shoot("14-home-company-owner") {
        Shell(AccountType.COMPANY, MainDestination.HOME) { Home(ownerHome) }
    }

    @Test
    @Config(fontScale = LARGE_TEXT)
    fun ownerHomeLarge() = shoot("14-home-company-owner-large") {
        Shell(AccountType.COMPANY, MainDestination.HOME) { Home(ownerHome) }
    }

    /** The whole of the company's home, on a screen tall enough to hold it. */
    @Test
    @Config(qualifiers = "+h1900dp")
    fun ownerHomeFull() = shoot("15-home-company-owner-full") {
        Shell(AccountType.COMPANY, MainDestination.HOME) { Home(ownerHome) }
    }

    @Test
    fun companyRoleHome() = shoot("16-home-company-role") {
        Shell(AccountType.COMPANY_ROLE, MainDestination.HOME) { Home(roleHome) }
    }

    // 17 to 24: check-in and check-out

    @Test
    fun checkInLocationPermission() = shoot("17-check-in-location-permission") {
        Flow(AttendanceFlowState(step = AttendanceStep.Preparing, permissionAlert = PermissionAlert(FlowPermission.LOCATION, isPermanent = false)))
    }

    @Test
    fun checkInBlocked() = shoot("18-check-in-blocked-on-home") {
        GuardHome(AttendanceStatus(), blocker = PunchBlocker.LOCATION_OFF)
    }

    @Test
    fun homeSelfieReminder() = shoot("19-home-selfie-reminder") {
        val reminder = AppNotification(
            id = "n-1",
            message = "Please take a selfie at Al Hamra Tower to confirm your presence.",
            notificationType = NotificationType.ATTENDANCE_ALERT.value,
            createdAt = time.now,
            attendanceId = "att-1",
            selfieReminderId = "rem-1",
        )
        GuardHome(checkedInSince("06:52"), reminder = SelfieReminderUi(reminder, AccountType.GUARD, "guard-1"))
    }

    @Test
    fun checkInScan() = shoot("20-check-in-scan-qr") {
        Flow(AttendanceFlowState(step = AttendanceStep.Scan(camera = CameraAccess.GRANTED)))
    }

    @Test
    fun checkInCameraDenied() = shoot("21-check-in-camera-denied") {
        Flow(AttendanceFlowState(step = AttendanceStep.Scan(camera = CameraAccess.DENIED)))
    }

    @Test
    fun checkInSelfie() = shoot("23-check-in-selfie") {
        Flow(AttendanceFlowState(step = AttendanceStep.Selfie()))
    }

    @Test
    fun checkOutSelfie() = shoot("24-check-out-selfie") {
        Flow(AttendanceFlowState(isCheckOut = true, step = AttendanceStep.Selfie()), checkOut = true)
    }

    // 25 to 29: attendance

    @Test
    fun ownAttendance() = shoot("25-attendance-own-list") { OwnAttendance() }

    @Test
    @Config(qualifiers = "+night")
    fun ownAttendanceDark() = shoot("25-attendance-own-list-dark", dark = true) { OwnAttendance() }

    @Test
    @Config(qualifiers = "+ar")
    fun ownAttendanceArabic() = shoot("25-attendance-own-list-ar") { OwnAttendance() }

    @Test
    fun ownAttendanceTimeLog() = shoot(
        "26-attendance-own-time-log",
        prepare = { compose.onAllNodesWithContentDescription(string(R.string.time_logs))[1].performClick() },
    ) { OwnAttendance() }

    @Test
    fun ownDay() = shoot("27-attendance-day-detail") { OwnDay() }

    @Test
    @Config(qualifiers = "+night")
    fun ownDayDark() = shoot("27-attendance-day-detail-dark", dark = true) { OwnDay() }

    @Test
    @Config(qualifiers = "+ar")
    fun ownDayArabic() = shoot("27-attendance-day-detail-ar") { OwnDay() }

    @Test
    fun employeeAttendance() = shoot("28-attendance-employees") { EmployeeAttendance() }

    @Test
    fun employeeAttendanceFilter() = shoot("29-attendance-employees-filter") {
        EmployeeAttendance(
            filterSheet = AttendanceFilterSheet(
                draft = AttendanceFilter(
                    site = SiteOption(id = alHamra.id, name = alHamra.name),
                    fromDate = LocalDate.of(2026, 11, 1),
                    toDate = LocalDate.of(2026, 11, 30),
                ),
                sites = listOf(alHamra, avenues, marina, mall360).map { SiteOption(id = it.id, name = it.name) },
                employees = listOf(EmployeeOption(id = "g-1", name = guardName), EmployeeOption(id = "g-5", name = "Ahmed Abdelrahman")),
                showsSite = true,
                earliestDay = LocalDate.of(2024, 3, 10),
                today = today,
                canClear = true,
            ),
        )
    }

    // 30 to 36: notifications, menus and settings

    @Composable
    private fun Notifications(items: List<AppNotification>, viewer: AccountType, viewerId: String) {
        NotificationsContent(
            state = NotificationsUiState(
                list = PagedList(items = items, endReached = true),
                zone = kuwait,
                viewer = viewer,
                viewerId = viewerId,
            ),
            senderImageUrl = { null },
            onBack = {},
            onRefresh = {},
            onLoadMore = {},
            onRetry = {},
            onOpen = {},
            onReadMore = {},
            onDelete = {},
            onMarkAllRead = {},
            onDeleteAll = {},
            onConfirmDelete = {},
            onDismissDialog = {},
        )
    }

    @Test
    fun notifications() = shoot("30-notifications") { Notifications(ownerNotifications, AccountType.COMPANY, "u-owner") }

    @Test
    fun guardNotifications() = shoot("30-notifications-guard") { Notifications(guardNotifications, AccountType.GUARD, "u-guard") }

    @Test
    @Config(fontScale = LARGE_TEXT)
    fun guardNotificationsLarge() = shoot("30-notifications-guard-large") {
        Notifications(guardNotifications, AccountType.GUARD, "u-guard")
    }

    @Test
    @Config(qualifiers = "+ar", fontScale = LARGE_TEXT)
    fun guardNotificationsArabicLarge() = shoot("30-notifications-guard-ar-large") {
        Notifications(guardNotifications, AccountType.GUARD, "u-guard")
    }

    private val guardProfile get() = profile(AccountType.GUARD, guardName, "rafiq.mohammed@example.com")

    @Test
    fun guardProfileMenu() = shoot("31-profile-guard") { Profile(guardProfile) }

    @Test
    @Config(fontScale = LARGE_TEXT)
    fun guardProfileMenuLarge() = shoot("31-profile-guard-large") { Profile(guardProfile) }

    @Test
    @Config(qualifiers = "+night")
    fun guardProfileMenuDark() = shoot("31-profile-guard-dark", dark = true) { Profile(guardProfile) }

    @Test
    @Config(qualifiers = "+ar")
    fun guardProfileMenuArabic() = shoot("31-profile-guard-ar") { Profile(guardProfile) }

    @Test
    fun ownerProfileMenu() = shoot("32-profile-company-owner") {
        Profile(profile(AccountType.COMPANY, ownerName, "yousef.alkandari@example.com", ownerSummary))
    }

    @Test
    fun settings() = shoot("33-settings") { Settings() }

    @Test
    @Config(qualifiers = "+night")
    fun settingsDark() = shoot("33-settings-dark", dark = true) { Settings() }

    @Test
    @Config(qualifiers = "+ar")
    fun settingsArabic() = shoot("33-settings-ar") { Settings() }

    @Test
    fun language() = shoot("34-language") {
        LanguageContent(selected = AppLanguage.ENGLISH, onSelect = {}, onBack = {})
    }

    @Test
    fun twoFactorSetup() = shoot("35-two-factor-setup") {
        TwoFactorSetup(TwoFactorSetupUiState(step = TwoFactorStep.DOWNLOAD_APP))
    }

    @Test
    fun twoFactorSetupQrCode() {
        val qrCode = sampleQrCode()
        shoot("36-two-factor-setup-qr") {
            TwoFactorSetup(TwoFactorSetupUiState(step = TwoFactorStep.SCAN_QR_CODE, qrCode = qrCode, secret = "MAHAMSAMPLEKEY23"))
        }
    }

    // 37: a list whose cards carry actions

    private val announcements = listOf(
        Bulletin(
            id = "an-1",
            title = LocalizedText(mapOf("en" to "Eid holiday duty roster")),
            description = LocalizedText(mapOf("en" to "The duty roster for the Eid holiday is ready. Swaps go through your site supervisor.")),
            targetType = PolicyAudience.EMPLOYEE.targetType,
            status = Bulletin.STATUS_ACTIVE,
            createdAt = kuwaitTime("2026-11-28", "09:15"),
            createdBy = PersonRef(name = ownerName),
        ),
        Bulletin(
            id = "an-2",
            title = LocalizedText(mapOf("en" to "New radio channels")),
            description = LocalizedText(mapOf("en" to "From Sunday all sites use channel 4 for the control room and channel 6 for patrols.")),
            targetType = PolicyAudience.EMPLOYEE.targetType,
            status = Bulletin.STATUS_INACTIVE,
            createdAt = kuwaitTime("2026-11-20", "16:40"),
            createdBy = PersonRef(name = ownerName),
        ),
    )

    @Composable
    private fun Announcements() {
        CompanyBulletinsContent(
            state = CompanyBulletinsUiState(
                kind = BulletinKind.ANNOUNCEMENT,
                rights = BulletinRights.of(BulletinKind.ANNOUNCEMENT, Access(AccountType.COMPANY, emptySet())),
                list = PagedList(items = announcements, endReached = true),
                zone = kuwait,
            ),
            search = remember { TextFieldState() },
            onBack = {},
            actions = CompanyBulletinsActions(),
        )
    }

    @Test
    fun announcements() = shoot("37-announcements-company") { Announcements() }

    @Test
    @Config(fontScale = LARGE_TEXT)
    fun announcementsLarge() = shoot("37-announcements-company-large") { Announcements() }

    companion object {
        const val ENABLED_PROPERTY = "maham.screenshots"
        const val DIR_PROPERTY = "maham.screenshots.dir"

        /** The text size of the "-large" pictures: the system font size two steps above the default. */
        const val LARGE_TEXT = 1.3f
    }
}
