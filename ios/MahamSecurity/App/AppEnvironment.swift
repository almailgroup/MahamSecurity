import Foundation
import MahamCore
import MahamFeatures
import SwiftUI

/// What belongs to the device rather than to a session: the stored preferences, the
/// language, the appearance and the text lookup. These exist before the server settings
/// are read, so even the "cannot start" screen is shown in the user's language.
@MainActor
final class DeviceSettings {
    let preferences: any PreferencesStore
    let language: LanguageStore
    let theme: ThemeStore
    let localizer: Localizer

    init(preferences: any PreferencesStore) {
        self.preferences = preferences
        self.language = LanguageStore(preferences: preferences)
        self.theme = ThemeStore(preferences: preferences)
        self.localizer = Localizer(languageStore: language)
        // Before the first view is drawn, so the app never starts in the wrong accent.
        MahamColor.palette.accent = theme.accent
    }

    static func live() -> DeviceSettings {
        // The suite name is a constant the system accepts, so the fallback is never used;
        // it only spares a force unwrap.
        let stored: (any PreferencesStore)? = UserDefaultsPreferencesStore()
        return DeviceSettings(preferences: stored ?? InMemoryPreferencesStore())
    }
}

/// The app's dependency container: one instance, created at launch, of everything the
/// screens share. `MahamSecurityApp` puts its members into the SwiftUI environment.
///
/// A feature gets what it needs in one of two ways:
///
/// - Shared state is read from the environment by type: `SessionStore`, `NavigationState`,
///   `LanguageStore`, `ThemeStore`, `Localizer`, `MessageCenter`.
/// - Repositories are taken from this container, also in the environment, when the screen
///   creates its view model:
///
/// ```swift
/// @Environment(AppEnvironment.self) private var app
/// @State private var model: AttendanceViewModel?
/// ...
/// .task { model = model ?? AttendanceViewModel(repository: app.attendanceRepository) }
/// ```
///
/// To add a repository: build it in `init` from `client`, store it as an `any Protocol`
/// property, and nothing else changes.
@MainActor
@Observable
final class AppEnvironment {
    @ObservationIgnored let configuration: AppConfiguration
    @ObservationIgnored let settings: DeviceSettings

    /// The one HTTP client. Every repository is built on it.
    @ObservationIgnored let client: APIClient
    @ObservationIgnored let authRepository: any AuthRepository
    @ObservationIgnored let userRepository: any UserRepository
    @ObservationIgnored let dashboardRepository: any DashboardRepository
    @ObservationIgnored let legalRepository: any LegalRepository
    @ObservationIgnored let attendanceRepository: any AttendanceRepository
    @ObservationIgnored let schedulingRepository: any SchedulingRepository
    @ObservationIgnored let notificationRepository: any NotificationRepository
    @ObservationIgnored let uploadRepository: any UploadRepository
    /// The complete lists of sites and employees that filters offer to choose from.
    @ObservationIgnored let directoryRepository: any DirectoryRepository
    @ObservationIgnored let policyRepository: any PolicyRepository
    @ObservationIgnored let payslipRepository: any PayslipRepository
    @ObservationIgnored let taskRepository: any TaskRepository
    @ObservationIgnored let leaveRepository: any LeaveRepository
    @ObservationIgnored let sosRepository: any SOSRepository
    @ObservationIgnored let peerVerificationRepository: any PeerVerificationRepository
    @ObservationIgnored let selfieRequestRepository: any SelfieRequestRepository
    @ObservationIgnored let visitorRepository: any VisitorRepository
    @ObservationIgnored let deliveryRepository: any DeliveryRepository
    @ObservationIgnored let complaintRepository: any ComplaintRepository
    @ObservationIgnored let incidentReportRepository: any IncidentReportRepository
    @ObservationIgnored let assetRepository: any AssetRepository
    @ObservationIgnored let penaltyRepository: any PenaltyRepository
    @ObservationIgnored let feedbackRepository: any FeedbackRepository
    @ObservationIgnored let bulletinRepository: any BulletinRepository
    @ObservationIgnored let noteRepository: any NoteRepository
    @ObservationIgnored let accountDeletionRepository: any AccountDeletionRepository
    @ObservationIgnored let profileUpdateRepository: any ProfileUpdateRepository
    @ObservationIgnored let profileRepository: any ProfileRepository
    @ObservationIgnored let supportTicketRepository: any SupportTicketRepository
    @ObservationIgnored let employeeRepository: any EmployeeRepository
    @ObservationIgnored let accountPasswordRepository: any AccountPasswordRepository
    @ObservationIgnored let siteRepository: any SiteRepository
    @ObservationIgnored let siteSupervisorRepository: any SiteSupervisorRepository
    @ObservationIgnored let shiftingRepository: any ShiftingRepository
    @ObservationIgnored let instructionRepository: any InstructionRepository
    @ObservationIgnored let scheduleRepository: any ScheduleRepository
    @ObservationIgnored let attendanceApprovalRepository: any AttendanceApprovalRepository
    @ObservationIgnored let payrollRepository: any PayrollRepository
    @ObservationIgnored let roleRepository: any RoleRepository
    @ObservationIgnored let holidayRepository: any HolidayRepository
    @ObservationIgnored let broadcastRepository: any BroadcastRepository
    @ObservationIgnored let sendEmailRepository: any SendEmailRepository
    @ObservationIgnored let companySettingsRepository: any CompanySettingsRepository
    @ObservationIgnored let companyLeavePolicyRepository: any CompanyLeavePolicyRepository
    @ObservationIgnored let attendanceGraceRepository: any AttendanceGraceRepository

    @ObservationIgnored let session: SessionStore
    @ObservationIgnored let navigation: NavigationState
    @ObservationIgnored let messages: MessageCenter
    /// The state of the screens shown without a session. It lives here, not in the views,
    /// so that it survives the rebuild a change of reading direction causes.
    @ObservationIgnored let authFlow: AuthFlow
    /// The dashboard summary behind the menus' badges, shared by the screens that show it.
    @ObservationIgnored let pendingCounts: PendingCounts
    /// The two menus of the shell. They live here for the same reason as `authFlow`: an
    /// open "Change Theme" or a dialog survives a change of reading direction.
    @ObservationIgnored let profileMenu: ProfileMenuModel
    @ObservationIgnored let settingsMenu: SettingsMenuModel
    /// The number on the notification bell, pushed by the server over the socket.
    @ObservationIgnored let unreadNotifications: UnreadNotifications
    /// The socket and the events that concern the whole app. A feature that listens to
    /// events of its own registers them here.
    @ObservationIgnored let realtime: RealtimeSession
    /// Home keeps its last answers while another destination is shown.
    @ObservationIgnored let home: HomeModel
    /// Checking in and out. One instance, because the flow runs across Home, the scanner
    /// and the selfie screen.
    @ObservationIgnored let attendance: AttendanceFlow
    /// Raising an SOS. One instance, because an alert under way is sent even when the user
    /// leaves the screen, and the shake that raises one listens across the app.
    @ObservationIgnored let sos: SOSAlertModel
    @ObservationIgnored let cameraAccess: any CameraAccess
    /// Lets the attendance list know that a day was changed in its detail.
    @ObservationIgnored let attendanceChanges: AttendanceChangeLog
    /// Lets the company's policy list know that a policy was saved on the form.
    @ObservationIgnored let policyChanges: PolicyChangeLog
    /// Lets the task lists know that a task was saved or a day was updated above them.
    @ObservationIgnored let taskChanges: TaskChangeLog
    /// Lets the leave lists and details know that a leave changed on a screen above them.
    @ObservationIgnored let leaveChanges: LeaveChangeLog
    /// Lets the peer verification lists know that a check changed on a screen above them.
    @ObservationIgnored let peerVerificationChanges: PeerVerificationChangeLog
    /// Lets the selfie request list know that a request was revoked on its own screen.
    @ObservationIgnored let selfieRequestChanges: SelfieRequestChangeLog
    /// Lets the visitor list know that a visitor was added, changed or scanned above it.
    @ObservationIgnored let visitorChanges: VisitorChangeLog
    /// Lets the delivery list know that a delivery changed above it.
    @ObservationIgnored let deliveryChanges: DeliveryChangeLog
    /// Lets the complaint lists and details know that a complaint changed above them.
    @ObservationIgnored let complaintChanges: ComplaintChangeLog
    /// Lets the incident report list and details know that a report changed above them.
    @ObservationIgnored let incidentReportChanges: IncidentReportChangeLog
    /// Lets the asset list know that an asset changed on its own screen.
    @ObservationIgnored let assetChanges: AssetChangeLog
    /// Lets the penalty list know that a penalty was decided on its own screen.
    @ObservationIgnored let penaltyChanges: PenaltyChangeLog
    /// Lets the penalty option list know that an option was saved on its form.
    @ObservationIgnored let penaltyOptionChanges: PenaltyOptionChangeLog
    /// Lets the company's news and announcement lists know that an item was saved on the form.
    @ObservationIgnored let bulletinChanges: BulletinChangeLog
    /// Lets the profile update request list know that a request was answered on its details.
    @ObservationIgnored let profileUpdateChanges: ProfileUpdateChangeLog
    /// Lets the support ticket lists know that a ticket was raised or approved, or that its
    /// status changed in its conversation or by a notification.
    @ObservationIgnored let supportTicketChanges: SupportTicketChangeLog
    /// Lets the employee list know that an employee was saved, moved to another leave
    /// policy or given a new password above it.
    @ObservationIgnored let employeeChanges: EmployeeChangeLog
    /// Lets the shift list know that a shift was saved on the form.
    @ObservationIgnored let shiftingChanges: ShiftingChangeLog
    /// Lets the instruction list know that an instruction was saved on the form.
    @ObservationIgnored let instructionChanges: InstructionChangeLog
    /// Lets the schedule lists know that a schedule was saved or a period changed above
    /// them.
    @ObservationIgnored let scheduleChanges: ScheduleChangeLog
    /// Lets the attendance approval and manual entry lists know that a request was
    /// answered, withdrawn or revoked above them, or filed on a day of attendance.
    @ObservationIgnored let approvalChanges: ApprovalChangeLog
    /// Lets the payroll list and month dashboard know that wages, bank details, bonuses or
    /// a release were saved above them.
    @ObservationIgnored let payrollChanges: PayrollChangeLog
    /// Lets the role and staff lists know that a role or a staff account was saved on its
    /// form.
    @ObservationIgnored let roleChanges: RoleChangeLog
    /// Lets the holiday list know that a holiday was added on the form.
    @ObservationIgnored let holidayChanges: HolidayChangeLog
    @ObservationIgnored let broadcastChanges: BroadcastChangeLog
    @ObservationIgnored let sendEmailChanges: SendEmailChangeLog
    /// Lets the company's leave policy list know that a policy or one of its leave types
    /// was saved above it.
    @ObservationIgnored let leavePolicyChanges: LeavePolicyChangeLog
    /// Lets an open legal page know that its text was saved in the editor above it.
    @ObservationIgnored let legalChanges: LegalDocumentChangeLog
    /// The chat's one listener on the socket, which keeps the unread count of the Chat row.
    @ObservationIgnored let chatHub: ChatHub
    /// The device's position and the addresses of positions, for the screens that send
    /// where the user is.
    @ObservationIgnored let location: any LocationService
    @ObservationIgnored let addresses: any AddressLookup
    /// The permission question at launch, notifications that arrive while the app is open,
    /// and taps on them. The system's callbacks reach it through `PushNotificationRelay`.
    @ObservationIgnored let pushNotifications: PushNotifications
    /// Keeps the server's copy of this device's push token current during a session.
    @ObservationIgnored let pushTokens: PushTokenSync

    /// Throws `PayloadCipherError.invalidKeyLength` when a configured key or IV has the
    /// wrong size.
    convenience init(configuration: AppConfiguration, settings: DeviceSettings) throws {
        try self.init(configuration: configuration, settings: settings, services: .live(configuration: configuration))
    }

    /// - Parameter services: How the app reaches the network and the device: the live
    ///   services, or in a Debug build the demo's stand-ins.
    init(configuration: AppConfiguration, settings: DeviceSettings, services: AppServices) throws {
        self.configuration = configuration
        self.settings = settings

        // One token store for the client, the sign-in calls and the session, so that all
        // three see the same tokens.
        let tokenStore = services.tokenStore
        let client = try APIClient(
            configuration: configuration.apiConfiguration(preferences: settings.preferences),
            transport: services.transport,
            tokenStore: tokenStore
        )
        // The recorder notes which push token a sign-in sent, so that `PushTokenSync` does
        // not send it a second time.
        let device = PushTokenRecorder(services.device)
        let authRepository = LiveAuthRepository(
            client: client,
            tokenStore: tokenStore,
            device: device
        )
        let userRepository = LiveUserRepository(client: client)

        self.client = client
        self.authRepository = authRepository
        self.userRepository = userRepository
        let dashboardRepository = LiveDashboardRepository(client: client)
        self.dashboardRepository = dashboardRepository
        self.legalRepository = LiveLegalRepository(client: client)
        let attendanceRepository = LiveAttendanceRepository(client: client)
        let schedulingRepository = LiveSchedulingRepository(client: client)
        self.attendanceRepository = attendanceRepository
        self.schedulingRepository = schedulingRepository
        let notificationRepository = LiveNotificationRepository(client: client)
        self.notificationRepository = notificationRepository
        let uploadRepository = LiveUploadRepository(client: client, storage: services.storageTransport)
        self.uploadRepository = uploadRepository
        self.directoryRepository = LiveDirectoryRepository(client: client)
        self.policyRepository = LivePolicyRepository(client: client)
        self.payslipRepository = LivePayslipRepository(client: client)
        self.taskRepository = LiveTaskRepository(client: client)
        self.leaveRepository = LiveLeaveRepository(client: client)
        let sosRepository = LiveSOSRepository(client: client)
        self.sosRepository = sosRepository
        self.peerVerificationRepository = LivePeerVerificationRepository(client: client)
        self.selfieRequestRepository = LiveSelfieRequestRepository(client: client)
        self.visitorRepository = LiveVisitorRepository(client: client)
        self.deliveryRepository = LiveDeliveryRepository(client: client)
        self.complaintRepository = LiveComplaintRepository(client: client)
        self.incidentReportRepository = LiveIncidentReportRepository(client: client)
        self.assetRepository = LiveAssetRepository(client: client)
        self.penaltyRepository = LivePenaltyRepository(client: client)
        self.feedbackRepository = LiveFeedbackRepository(client: client)
        self.bulletinRepository = LiveBulletinRepository(client: client)
        self.noteRepository = LiveNoteRepository(client: client)
        self.accountDeletionRepository = LiveAccountDeletionRepository(client: client)
        self.profileUpdateRepository = LiveProfileUpdateRepository(client: client)
        self.profileRepository = LiveProfileRepository(client: client)
        self.supportTicketRepository = LiveSupportTicketRepository(client: client)
        self.employeeRepository = LiveEmployeeRepository(client: client)
        self.accountPasswordRepository = LiveAccountPasswordRepository(client: client)
        self.siteRepository = LiveSiteRepository(client: client)
        self.siteSupervisorRepository = LiveSiteSupervisorRepository(client: client)
        self.shiftingRepository = LiveShiftingRepository(client: client)
        self.instructionRepository = LiveInstructionRepository(client: client)
        self.scheduleRepository = LiveScheduleRepository(client: client)
        self.attendanceApprovalRepository = LiveAttendanceApprovalRepository(client: client)
        self.payrollRepository = LivePayrollRepository(client: client)
        self.roleRepository = LiveRoleRepository(client: client)
        self.holidayRepository = LiveHolidayRepository(client: client)
        self.broadcastRepository = LiveBroadcastRepository(client: client)
        self.sendEmailRepository = LiveSendEmailRepository(client: client)
        self.companySettingsRepository = LiveCompanySettingsRepository(client: client)
        self.companyLeavePolicyRepository = LiveCompanyLeavePolicyRepository(client: client)
        self.attendanceGraceRepository = LiveAttendanceGraceRepository(client: client)
        self.attendanceChanges = AttendanceChangeLog()
        self.policyChanges = PolicyChangeLog()
        self.taskChanges = TaskChangeLog()
        self.leaveChanges = LeaveChangeLog()
        self.peerVerificationChanges = PeerVerificationChangeLog()
        self.selfieRequestChanges = SelfieRequestChangeLog()
        self.visitorChanges = VisitorChangeLog()
        self.deliveryChanges = DeliveryChangeLog()
        self.complaintChanges = ComplaintChangeLog()
        self.incidentReportChanges = IncidentReportChangeLog()
        self.assetChanges = AssetChangeLog()
        self.penaltyChanges = PenaltyChangeLog()
        self.penaltyOptionChanges = PenaltyOptionChangeLog()
        self.bulletinChanges = BulletinChangeLog()
        self.profileUpdateChanges = ProfileUpdateChangeLog()
        let supportTicketChanges = SupportTicketChangeLog()
        self.supportTicketChanges = supportTicketChanges
        self.employeeChanges = EmployeeChangeLog()
        self.shiftingChanges = ShiftingChangeLog()
        self.instructionChanges = InstructionChangeLog()
        self.scheduleChanges = ScheduleChangeLog()
        self.approvalChanges = ApprovalChangeLog()
        self.payrollChanges = PayrollChangeLog()
        self.roleChanges = RoleChangeLog()
        self.holidayChanges = HolidayChangeLog()
        self.broadcastChanges = BroadcastChangeLog()
        self.sendEmailChanges = SendEmailChangeLog()
        self.leavePolicyChanges = LeavePolicyChangeLog()
        self.legalChanges = LegalDocumentChangeLog()
        self.location = services.location
        self.addresses = services.addresses

        // Created before any request is made: it listens for the client's
        // "session ended" signal from here on.
        let session = SessionStore(
            auth: authRepository,
            users: userRepository,
            tokenStore: tokenStore,
            preferences: settings.preferences,
            sessionEvents: client.sessionEvents
        )
        let navigation = NavigationState()
        navigation.follow(session)

        let messages = MessageCenter()

        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.authFlow = AuthFlow(session: session, auth: authRepository, messages: messages)

        let pendingCounts = PendingCounts(session: session, dashboard: dashboardRepository)
        self.pendingCounts = pendingCounts
        self.settingsMenu = SettingsMenuModel(
            session: session,
            navigation: navigation,
            counts: pendingCounts,
            users: userRepository,
            messages: messages
        )

        let unreadNotifications = UnreadNotifications()
        let realtime = RealtimeSession(
            socket: services.socket,
            session: session,
            tokenStore: tokenStore,
            unread: unreadNotifications,
            counts: pendingCounts
        )
        self.unreadNotifications = unreadNotifications
        self.realtime = realtime
        let chatHub = ChatHub(realtime: realtime, session: session)
        self.chatHub = chatHub
        navigation.handConversations(to: chatHub)
        let home = HomeModel(
            session: session,
            navigation: navigation,
            messages: messages,
            unread: unreadNotifications,
            realtime: realtime,
            dashboards: dashboardRepository,
            attendances: attendanceRepository,
            scheduling: schedulingRepository,
            notifications: notificationRepository,
            preferences: settings.preferences,
            counts: pendingCounts,
            location: services.location,
            addresses: services.addresses
        )
        self.home = home
        self.profileMenu = ProfileMenuModel(
            session: session,
            navigation: navigation,
            counts: pendingCounts,
            users: userRepository,
            messages: messages,
            isCheckedIn: { home.isCheckedIn },
            checkIn: { home.checkInFromAnywhere() },
            unreadChats: { chatHub.unreadCount }
        )
        self.cameraAccess = SystemCameraAccess()
        self.sos = SOSAlertModel(
            session: session,
            navigation: navigation,
            messages: messages,
            sos: sosRepository,
            location: services.location,
            addresses: services.addresses,
            preferences: settings.preferences,
            settings: SystemSettingsOpener(),
            shakes: SystemShakeSensor(),
            isCheckedIn: { home.isCheckedIn },
            checkIn: { home.checkInFromAnywhere() }
        )
        self.attendance = AttendanceFlow(
            session: session,
            navigation: navigation,
            messages: messages,
            home: home,
            attendances: attendanceRepository,
            uploads: uploadRepository,
            location: services.location,
            addresses: services.addresses,
            device: SystemDeviceDescription(),
            settings: SystemSettingsOpener()
        )

        let pushNotifications = PushNotifications(
            session: session,
            navigation: navigation,
            messages: messages,
            notifications: notificationRepository,
            counts: pendingCounts,
            realtime: realtime,
            authorization: services.notificationAuthorization,
            supportTickets: supportTicketChanges
        )
        let pushTokens = PushTokenSync(
            session: session,
            device: device,
            notifications: notificationRepository,
            preferences: settings.preferences
        )
        self.pushNotifications = pushNotifications
        self.pushTokens = pushTokens
        PushNotificationRelay.shared.attach(notifications: pushNotifications, tokens: pushTokens)
    }

    /// The scanner's model lives as long as its screen, which owns the camera.
    func makeAttendanceScanModel(scanner: any CodeScanner) -> AttendanceScanModel {
        AttendanceScanModel(flow: attendance, camera: cameraAccess, scanner: scanner)
    }

    /// The selfie screen's model lives as long as its screen, which owns the camera.
    func makeAttendanceSelfieModel(camera: any SelfieCamera) -> AttendanceSelfieModel {
        AttendanceSelfieModel(flow: attendance, messages: messages, access: cameraAccess, camera: camera)
    }

    /// The selfie a notification asks for. It lives as long as its screen, which owns the
    /// camera.
    func makeSelfieVerificationModel(
        arguments: SelfieVerificationArguments?,
        camera: any SelfieCamera
    ) -> SelfieVerificationModel {
        SelfieVerificationModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            home: home,
            attendances: attendanceRepository,
            uploads: uploadRepository,
            location: location,
            cameraAccess: cameraAccess,
            camera: camera,
            settings: SystemSettingsOpener()
        )
    }

    /// The attendance screens load afresh every time they are opened.
    func makeOwnAttendanceModel() -> OwnAttendanceModel {
        OwnAttendanceModel(session: session, attendances: attendanceRepository)
    }

    func makeAttendanceInfoModel(attendanceID: String?) -> AttendanceInfoModel {
        AttendanceInfoModel(
            attendanceID: attendanceID,
            session: session,
            navigation: navigation,
            attendances: attendanceRepository
        )
    }

    /// - Parameter initialSite: the site the list is fixed to, when opened from a site.
    func makeEmployeeAttendanceModel(
        initialSite: SiteOption? = nil,
        todayStatus: AttendanceListFilter? = nil
    ) -> EmployeeAttendanceModel {
        EmployeeAttendanceModel(
            session: session,
            navigation: navigation,
            messages: messages,
            attendances: attendanceRepository,
            directory: directoryRepository,
            changes: attendanceChanges,
            initialSite: initialSite,
            todayStatus: todayStatus
        )
    }

    func makeAttendanceDayModel(day: DailyAttendance) -> AttendanceDayModel {
        AttendanceDayModel(
            day: day,
            session: session,
            navigation: navigation,
            messages: messages,
            attendances: attendanceRepository,
            changes: attendanceChanges
        )
    }

    /// The schedule list is loaded afresh every time its screen is opened.
    func makeShiftListModel() -> ShiftListModel {
        ShiftListModel(session: session, navigation: navigation, scheduling: schedulingRepository)
    }

    func makeMyPolicyModel() -> MyPolicyModel {
        MyPolicyModel(session: session, policies: policyRepository, configuration: configuration)
    }

    func makeMyLeavePolicyModel() -> MyLeavePolicyModel {
        MyLeavePolicyModel(session: session, leaves: leaveRepository)
    }

    func makeCompanyPolicyModel() -> CompanyPolicyModel {
        CompanyPolicyModel(
            session: session,
            navigation: navigation,
            messages: messages,
            policies: policyRepository,
            changes: policyChanges,
            configuration: configuration
        )
    }

    func makePolicyFormModel(policy: Policy?) -> PolicyFormModel {
        PolicyFormModel(
            policy: policy,
            session: session,
            navigation: navigation,
            messages: messages,
            policies: policyRepository,
            changes: policyChanges
        )
    }

    func makePayslipsModel() -> PayslipsModel {
        PayslipsModel(session: session, navigation: navigation)
    }

    func makePayslipDetailsModel(period: PayslipPeriod) -> PayslipDetailsModel {
        PayslipDetailsModel(period: period, messages: messages, payslips: payslipRepository)
    }

    // MARK: Tasks

    /// The user's own task days: the Tasks/Logs tab, and a site supervisor's "Site" tab,
    /// which alone has a filter and so alone remembers it.
    func makeAssignedTasksModel(remembersFilters: Bool = false) -> AssignedTasksModel {
        let home: HomeModel = self.home
        // The Tasks tab says why it is empty before the check-in; the site supervisor's
        // "Site" tab, a filtered list, does not.
        // Plain if/else: a closure literal inside a ternary with an optional function type
        // is ambiguous to the compiler.
        var checkInState: (@MainActor () -> Bool?)? = nil
        var checkIn: (@MainActor () -> Void)? = nil
        if !remembersFilters {
            checkInState = { home.hasLoadedAttendance ? home.isCheckedIn : nil }
            checkIn = { home.checkInFromAnywhere() }
        }
        return AssignedTasksModel(
            session: session,
            navigation: navigation,
            tasks: taskRepository,
            changes: taskChanges,
            configuration: configuration,
            remembersFilters: remembersFilters,
            checkInState: checkInState,
            checkIn: checkIn
        )
    }

    func makeAssignedTaskDayModel(day: TaskDay) -> AssignedTaskDayModel {
        let home: HomeModel = self.home
        return AssignedTaskDayModel(
            day: day,
            session: session,
            navigation: navigation,
            messages: messages,
            changes: taskChanges,
            tasks: taskRepository,
            isCheckedIn: { home.isCheckedIn },
            configuration: configuration
        )
    }

    func makeTaskDayUpdateModel(day: TaskDay, completes: Bool = false) -> TaskDayUpdateModel {
        TaskDayUpdateModel(
            day: day,
            navigation: navigation,
            messages: messages,
            tasks: taskRepository,
            uploads: uploadRepository,
            changes: taskChanges,
            completes: completes
        )
    }

    func makeTaskListModel(initialSite: SiteOption?) -> TaskListModel {
        TaskListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            tasks: taskRepository,
            directory: directoryRepository,
            changes: taskChanges,
            configuration: configuration,
            initialSite: initialSite
        )
    }

    func makeTaskDaysModel(taskID: String) -> TaskDaysModel {
        TaskDaysModel(
            taskID: taskID,
            session: session,
            navigation: navigation,
            messages: messages,
            tasks: taskRepository,
            counts: pendingCounts,
            changes: taskChanges,
            configuration: configuration
        )
    }

    func makeTaskFormModel(arguments: TaskFormArguments) -> TaskFormModel {
        TaskFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            tasks: taskRepository,
            directory: directoryRepository,
            uploads: uploadRepository,
            changes: taskChanges
        )
    }

    func makeTaskPenaltiesModel() -> TaskPenaltiesModel {
        TaskPenaltiesModel(
            session: session,
            navigation: navigation,
            messages: messages,
            tasks: taskRepository,
            counts: pendingCounts
        )
    }

    func makeTaskPenaltyFormModel(request: TaskPenaltyRequest) -> TaskPenaltyFormModel {
        TaskPenaltyFormModel(
            request: request,
            session: session,
            tasks: taskRepository,
            location: location,
            addresses: addresses
        )
    }

    // MARK: Leave

    /// The company's leaves, or a site supervisor's employees' leaves.
    func makeLeaveListModel(initialSite: SiteOption?, opensOnPending: Bool = false) -> LeaveListModel {
        LeaveListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            leaves: leaveRepository,
            counts: pendingCounts,
            changes: leaveChanges,
            initialSite: initialSite,
            opensOnPending: opensOnPending
        )
    }

    /// A guard's or a site supervisor's own pending leaves, or their whole history.
    func makeOwnLeaveListModel(kind: OwnLeaveListModel.Kind) -> OwnLeaveListModel {
        OwnLeaveListModel(
            kind: kind,
            session: session,
            navigation: navigation,
            messages: messages,
            leaves: leaveRepository,
            changes: leaveChanges
        )
    }

    func makeLeaveBalancesModel() -> LeaveBalancesModel {
        LeaveBalancesModel(session: session, navigation: navigation, leaves: leaveRepository)
    }

    func makeLeaveDetailsModel(leaveID: String) -> LeaveDetailsModel {
        LeaveDetailsModel(
            leaveID: leaveID,
            session: session,
            navigation: navigation,
            messages: messages,
            leaves: leaveRepository,
            counts: pendingCounts,
            changes: leaveChanges,
            configuration: configuration
        )
    }

    func makeLeaveFormModel(arguments: LeaveFormArguments) -> LeaveFormModel {
        LeaveFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            leaves: leaveRepository,
            directory: directoryRepository,
            uploads: uploadRepository,
            changes: leaveChanges
        )
    }

    // MARK: SOS

    func makeSOSHistoryModel() -> SOSHistoryModel {
        SOSHistoryModel(session: session, navigation: navigation, messages: messages, sos: sosRepository)
    }

    func makeSOSAlertDetailsModel(alertID: String) -> SOSAlertDetailsModel {
        SOSAlertDetailsModel(alertID: alertID, session: session, messages: messages, sos: sosRepository)
    }

    // MARK: Peer verification

    func makePeerVerificationListModel() -> PeerVerificationListModel {
        PeerVerificationListModel(
            session: session,
            navigation: navigation,
            peers: peerVerificationRepository,
            changes: peerVerificationChanges
        )
    }

    func makeAssignedPeerVerificationsModel() -> AssignedPeerVerificationsModel {
        AssignedPeerVerificationsModel(
            session: session,
            navigation: navigation,
            peers: peerVerificationRepository,
            changes: peerVerificationChanges
        )
    }

    func makePeerVerificationDetailsModel(record: PeerVerification) -> PeerVerificationDetailsModel {
        PeerVerificationDetailsModel(
            record: record,
            session: session,
            navigation: navigation,
            messages: messages,
            peers: peerVerificationRepository,
            changes: peerVerificationChanges
        )
    }

    func makePeerVerificationAssignModel(arguments: PeerVerificationAssignArguments) -> PeerVerificationAssignModel {
        PeerVerificationAssignModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            peers: peerVerificationRepository,
            changes: peerVerificationChanges
        )
    }

    func makePeerVerificationCaptureModel(record: PeerVerification) -> PeerVerificationCaptureModel {
        PeerVerificationCaptureModel(
            record: record,
            session: session,
            navigation: navigation,
            messages: messages,
            peers: peerVerificationRepository,
            uploads: uploadRepository,
            location: location,
            camera: cameraAccess,
            settings: SystemSettingsOpener(),
            changes: peerVerificationChanges
        )
    }

    // MARK: Selfie requests

    func makeSelfieRequestListModel(opensOnPending: Bool = false) -> SelfieRequestListModel {
        SelfieRequestListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            requests: selfieRequestRepository,
            directory: directoryRepository,
            changes: selfieRequestChanges,
            opensOnPending: opensOnPending
        )
    }

    func makeSelfieRequestDetailsModel(request: SelfieRequest) -> SelfieRequestDetailsModel {
        SelfieRequestDetailsModel(
            request: request,
            session: session,
            navigation: navigation,
            messages: messages,
            requests: selfieRequestRepository,
            changes: selfieRequestChanges
        )
    }

    func makeSelfieReviewModel(request: SelfieRequest, decision: SelfieReviewDecision) -> SelfieReviewModel {
        SelfieReviewModel(
            request: request,
            decision: decision,
            messages: messages,
            requests: selfieRequestRepository,
            reasons: session.recentReasons
        )
    }

    func makeSelfieRevokeModel(request: SelfieRequest) -> SelfieRevokeModel {
        SelfieRevokeModel(request: request, messages: messages, requests: selfieRequestRepository)
    }

    func makeSendSelfieReminderModel() -> SendSelfieReminderModel {
        SendSelfieReminderModel(messages: messages, requests: selfieRequestRepository, directory: directoryRepository)
    }

    // MARK: Attendance approval and manual entry

    /// What an answer, a withdrawal, a revoke or a manual entry changes: the request lists,
    /// the attendance lists and days, and the menus' counts.
    private var attendanceRequestChanges: AttendanceRequestChanges {
        AttendanceRequestChanges(approvals: approvalChanges, attendance: attendanceChanges, counts: pendingCounts)
    }

    func makeAttendanceApprovalListModel(opensOnPending: Bool = false) -> AttendanceApprovalListModel {
        AttendanceApprovalListModel(
            session: session,
            navigation: navigation,
            approvals: attendanceApprovalRepository,
            changes: approvalChanges,
            counts: pendingCounts,
            opensOnPending: opensOnPending
        )
    }

    func makeAttendanceApprovalDetailsModel(approval: AttendanceApproval) -> AttendanceApprovalDetailsModel {
        AttendanceApprovalDetailsModel(
            approval: approval,
            session: session,
            navigation: navigation,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges
        )
    }

    /// An answer from a list's card, in a sheet the list closes itself.
    func makeAttendanceApprovalDecisionModel(approval: AttendanceApproval, approves: Bool) -> AttendanceApprovalDecisionModel {
        AttendanceApprovalDecisionModel(
            requestID: approval.id,
            approval: approval,
            approves: approves,
            session: session,
            navigation: navigation,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges
        )
    }

    /// An answer from a day of attendance, on a screen of its own that closes once done.
    func makeAttendanceApprovalDecisionModel(arguments: AttendanceApprovalDecisionArguments) -> AttendanceApprovalDecisionModel {
        AttendanceApprovalDecisionModel(
            requestID: arguments.requestID,
            approves: arguments.approves,
            closesScreen: true,
            session: session,
            navigation: navigation,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges
        )
    }

    func makeApprovalRevokeModel(approval: AttendanceApproval) -> PenaltyRevokeModel {
        PenaltyRevokeModel(approval: approval, approvals: attendanceApprovalRepository, changes: attendanceRequestChanges, messages: messages)
    }

    func makeManualEntryListModel(arguments: ManualEntryListArguments) -> ManualEntryListModel {
        ManualEntryListModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges,
            counts: pendingCounts
        )
    }

    func makeManualEntryDetailsModel(request: ManualEntryRequest) -> ManualEntryDetailsModel {
        ManualEntryDetailsModel(
            request: request,
            session: session,
            navigation: navigation,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges
        )
    }

    func makeManualEntryApproveModel(request: ManualEntryRequest) -> ManualEntryApproveModel {
        ManualEntryApproveModel(
            request: request,
            session: session,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges
        )
    }

    func makeManualEntryRejectModel(request: ManualEntryRequest) -> ManualEntryRejectModel {
        ManualEntryRejectModel(
            request: request,
            session: session,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges
        )
    }

    func makeManualEntryRevokeModel(request: ManualEntryRequest) -> PenaltyRevokeModel {
        PenaltyRevokeModel(manualEntry: request, approvals: attendanceApprovalRepository, changes: attendanceRequestChanges, messages: messages)
    }

    func makeManualAttendanceFormModel(arguments: ManualAttendanceArguments) -> ManualAttendanceFormModel {
        ManualAttendanceFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            approvals: attendanceApprovalRepository,
            changes: attendanceRequestChanges
        )
    }

    // MARK: Visitors

    /// A guard's own visitor log, or the log the managers read; for one site when given.
    func makeVisitorListModel(initialSite: SiteOption?) -> VisitorListModel {
        let home: HomeModel = self.home
        return VisitorListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            visitors: visitorRepository,
            scheduling: schedulingRepository,
            directory: directoryRepository,
            changes: visitorChanges,
            isCheckedIn: { home.isCheckedIn },
            initialSite: initialSite
        )
    }

    func makeVisitorDetailsModel(visitor: Visitor) -> VisitorDetailsModel {
        VisitorDetailsModel(
            visitor: visitor,
            session: session,
            navigation: navigation,
            messages: messages,
            visitors: visitorRepository,
            changes: visitorChanges,
            configuration: configuration
        )
    }

    func makeVisitorFormModel(arguments: VisitorFormArguments) -> VisitorFormModel {
        VisitorFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            visitors: visitorRepository,
            uploads: uploadRepository,
            recognizer: VisionTextRecognizer(),
            changes: visitorChanges,
            configuration: configuration
        )
    }

    /// The pass scanner's model lives as long as its screen, which owns the camera.
    func makeVisitorScanModel(scanner: any CodeScanner) -> VisitorScanModel {
        VisitorScanModel(
            session: session,
            navigation: navigation,
            messages: messages,
            visitors: visitorRepository,
            camera: cameraAccess,
            scanner: scanner,
            settings: SystemSettingsOpener(),
            changes: visitorChanges
        )
    }

    // MARK: Deliveries

    func makeDeliveryListModel() -> DeliveryListModel {
        DeliveryListModel(
            session: session,
            navigation: navigation,
            deliveries: deliveryRepository,
            changes: deliveryChanges
        )
    }

    /// - Parameter initial: the list's row, shown while the delivery is fetched again.
    func makeDeliveryDetailsModel(deliveryID: String, initial: Delivery?) -> DeliveryDetailsModel {
        DeliveryDetailsModel(
            deliveryID: deliveryID,
            initial: initial,
            session: session,
            messages: messages,
            deliveries: deliveryRepository,
            changes: deliveryChanges,
            configuration: configuration
        )
    }

    func makeDeliveryProofModel(purpose: DeliveryProofModel.Purpose) -> DeliveryProofModel {
        DeliveryProofModel(purpose: purpose, messages: messages, deliveries: deliveryRepository, uploads: uploadRepository)
    }

    func makeDeliveryTransferModel(deliveryID: String) -> DeliveryTransferModel {
        DeliveryTransferModel(deliveryID: deliveryID, messages: messages, deliveries: deliveryRepository)
    }

    func makeDeliveryTypeListModel() -> DeliveryTypeListModel {
        DeliveryTypeListModel(session: session, messages: messages, deliveries: deliveryRepository)
    }

    func makeDeliveryTypeFormModel(type: DeliveryType?) -> DeliveryTypeFormModel {
        DeliveryTypeFormModel(type: type, session: session, messages: messages, deliveries: deliveryRepository)
    }

    // MARK: Complaints

    /// The complaint screen of the menus: a guard's own list, or the kinds to choose from.
    func makeComplaintCategoriesModel() -> ComplaintCategoriesModel {
        ComplaintCategoriesModel(session: session, navigation: navigation, counts: pendingCounts)
    }

    func makeComplaintListModel(arguments: ComplaintListArguments?, initialSite: SiteOption?) -> ComplaintListModel {
        ComplaintListModel(
            arguments: arguments,
            initialSite: initialSite,
            session: session,
            navigation: navigation,
            messages: messages,
            complaints: complaintRepository,
            directory: directoryRepository,
            counts: pendingCounts,
            changes: complaintChanges,
            configuration: configuration
        )
    }

    /// - Parameter initial: the list's row, shown while the complaint is fetched again.
    func makeComplaintDetailsModel(complaintID: String, initial: Complaint?) -> ComplaintDetailsModel {
        ComplaintDetailsModel(
            complaintID: complaintID,
            initial: initial,
            session: session,
            navigation: navigation,
            messages: messages,
            complaints: complaintRepository,
            changes: complaintChanges,
            configuration: configuration
        )
    }

    func makeComplaintFormModel(complaint: Complaint?) -> ComplaintFormModel {
        ComplaintFormModel(
            complaint: complaint,
            navigation: navigation,
            messages: messages,
            complaints: complaintRepository,
            uploads: uploadRepository,
            changes: complaintChanges
        )
    }

    func makeComplaintReplyModel(complaint: Complaint) -> ComplaintReplyModel {
        ComplaintReplyModel(
            complaint: complaint,
            session: session,
            navigation: navigation,
            messages: messages,
            complaints: complaintRepository,
            uploads: uploadRepository,
            counts: pendingCounts,
            changes: complaintChanges
        )
    }

    func makeComplaintAssignModel(complaint: Complaint, isReassignment: Bool) -> ComplaintAssignModel {
        ComplaintAssignModel(
            complaint: complaint,
            isReassignment: isReassignment,
            messages: messages,
            complaints: complaintRepository
        )
    }

    // MARK: Incident reports

    func makeIncidentReportListModel(initialSite: SiteOption?, opensOnPending: Bool = false) -> IncidentReportListModel {
        IncidentReportListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            reports: incidentReportRepository,
            directory: directoryRepository,
            counts: pendingCounts,
            changes: incidentReportChanges,
            initialSite: initialSite,
            opensOnPending: opensOnPending
        )
    }

    /// - Parameter initial: the list's row, shown while the report is fetched again.
    func makeIncidentReportDetailsModel(reportID: String, initial: IncidentReport?) -> IncidentReportDetailsModel {
        IncidentReportDetailsModel(
            reportID: reportID,
            initial: initial,
            session: session,
            messages: messages,
            reports: incidentReportRepository,
            changes: incidentReportChanges,
            configuration: configuration
        )
    }

    func makeIncidentReportFormModel(report: IncidentReport?) -> IncidentReportFormModel {
        IncidentReportFormModel(
            report: report,
            session: session,
            navigation: navigation,
            messages: messages,
            reports: incidentReportRepository,
            directory: directoryRepository,
            uploads: uploadRepository,
            location: location,
            addresses: addresses,
            changes: incidentReportChanges
        )
    }

    func makeIncidentResponseModel(report: IncidentReport) -> IncidentResponseModel {
        IncidentResponseModel(
            report: report,
            session: session,
            messages: messages,
            reports: incidentReportRepository,
            uploads: uploadRepository
        )
    }

    func makeIncidentAssignModel(report: IncidentReport) -> IncidentAssignModel {
        IncidentAssignModel(report: report, messages: messages, reports: incidentReportRepository)
    }

    func makeIncidentHistoryModel(report: IncidentReport) -> IncidentHistoryModel {
        IncidentHistoryModel(report: report, session: session, reports: incidentReportRepository)
    }

    // MARK: Penalties

    func makePenaltyListModel() -> PenaltyListModel {
        PenaltyListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            penalties: penaltyRepository,
            counts: pendingCounts,
            changes: penaltyChanges
        )
    }

    func makePenaltyDetailsModel(penalty: Penalty) -> PenaltyDetailsModel {
        PenaltyDetailsModel(
            penalty: penalty,
            session: session,
            messages: messages,
            penalties: penaltyRepository,
            addresses: addresses,
            counts: pendingCounts,
            changes: penaltyChanges,
            configuration: configuration
        )
    }

    /// - Parameter workforce: the tab the list was on.
    func makePenaltyFormModel(workforce: Workforce) -> PenaltyFormModel {
        PenaltyFormModel(
            workforce: workforce,
            session: session,
            messages: messages,
            penalties: penaltyRepository,
            uploads: uploadRepository,
            location: location,
            addresses: addresses,
            counts: pendingCounts
        )
    }

    func makePenaltyPickerModel(kind: PenaltyPickerModel.Kind, selectedID: String?) -> PenaltyPickerModel {
        PenaltyPickerModel(kind: kind, selectedID: selectedID, penalties: penaltyRepository)
    }

    func makePenaltyOptionListModel() -> PenaltyOptionListModel {
        PenaltyOptionListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            penalties: penaltyRepository,
            changes: penaltyOptionChanges
        )
    }

    func makePenaltyOptionFormModel(arguments: PenaltyOptionFormArguments) -> PenaltyOptionFormModel {
        PenaltyOptionFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            penalties: penaltyRepository,
            changes: penaltyOptionChanges
        )
    }

    // MARK: Assets

    func makeAssetListModel() -> AssetListModel {
        AssetListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            assets: assetRepository,
            changes: assetChanges
        )
    }

    func makeAssetDetailsModel(asset: Asset) -> AssetDetailsModel {
        AssetDetailsModel(
            asset: asset,
            session: session,
            navigation: navigation,
            messages: messages,
            assets: assetRepository,
            changes: assetChanges,
            configuration: configuration
        )
    }

    func makeAssetFormModel(asset: Asset?) -> AssetFormModel {
        AssetFormModel(asset: asset, messages: messages, assets: assetRepository, uploads: uploadRepository)
    }

    func makeAssetAssignModel(asset: Asset?, isReassignment: Bool) -> AssetAssignModel {
        AssetAssignModel(
            asset: asset,
            isReassignment: isReassignment,
            session: session,
            messages: messages,
            assets: assetRepository
        )
    }

    func makeAssetHandoverModel(asset: Asset) -> AssetHandoverModel {
        AssetHandoverModel(asset: asset, messages: messages, assets: assetRepository)
    }

    /// - Parameter asksDestination: a guard says whether the asset goes to the company or
    ///   to the site.
    func makeAssetReturnModel(asset: Asset, asksDestination: Bool) -> AssetReturnModel {
        AssetReturnModel(
            asset: asset,
            asksDestination: asksDestination,
            session: session,
            messages: messages,
            assets: assetRepository
        )
    }

    func makeAssetHistoryModel(asset: Asset) -> AssetHistoryModel {
        AssetHistoryModel(asset: asset, session: session, assets: assetRepository)
    }

    func makeAssetCategoryListModel() -> AssetCategoryListModel {
        AssetCategoryListModel(session: session, messages: messages, assets: assetRepository)
    }

    func makeAssetCategoryFormModel(category: AssetCategory?) -> AssetCategoryFormModel {
        AssetCategoryFormModel(category: category, messages: messages, assets: assetRepository)
    }

    // MARK: Employees

    /// - Parameter initialSite: the site the list is fixed to, when opened from a site.
    func makeEmployeeListModel(initialSite: SiteOption?) -> EmployeeListModel {
        EmployeeListModel(
            initialSite: initialSite,
            session: session,
            navigation: navigation,
            messages: messages,
            employees: employeeRepository,
            users: userRepository,
            selfieRequests: selfieRequestRepository,
            changes: employeeChanges
        )
    }

    /// - Parameter initial: the list's row, shown while the whole record loads.
    func makeEmployeeDetailsModel(employeeID: String, initial: Employee?) -> EmployeeDetailsModel {
        EmployeeDetailsModel(
            employeeID: employeeID,
            initial: initial,
            session: session,
            navigation: navigation,
            messages: messages,
            employees: employeeRepository,
            configuration: configuration
        )
    }

    func makeEmployeeFormModel(arguments: EmployeeFormArguments) -> EmployeeFormModel {
        EmployeeFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            employees: employeeRepository,
            profiles: profileRepository,
            uploads: uploadRepository,
            faces: VisionFaceDetector(),
            changes: employeeChanges
        )
    }

    func makeAccountPasswordResetModel(arguments: AccountPasswordResetArguments) -> AccountPasswordResetModel {
        AccountPasswordResetModel(
            arguments: arguments,
            navigation: navigation,
            messages: messages,
            passwords: accountPasswordRepository,
            changes: employeeChanges
        )
    }

    func makeEmployeeTypeListModel() -> EmployeeTypeListModel {
        EmployeeTypeListModel(session: session, messages: messages, employees: employeeRepository)
    }

    func makeEmployeeTypeFormModel(type: EmployeeType?) -> EmployeeTypeFormModel {
        EmployeeTypeFormModel(type: type, messages: messages, employees: employeeRepository)
    }

    // MARK: Sites

    func makeSiteListModel() -> SiteListModel {
        SiteListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            sites: siteRepository,
            users: userRepository,
            changes: employeeChanges
        )
    }

    func makeSiteFormModel(arguments: SiteFormArguments) -> SiteFormModel {
        SiteFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            sites: siteRepository,
            places: employeeRepository,
            profiles: profileRepository,
            changes: employeeChanges
        )
    }

    func makeSiteDetailsModel(site: Site) -> SiteDetailsModel {
        SiteDetailsModel(
            site: site,
            session: session,
            navigation: navigation,
            messages: messages,
            sites: siteRepository,
            files: TemporaryExportFileStore()
        )
    }

    /// - Parameter initial: the position the site has, which the map opens on.
    func makeSiteLocationPickerModel(initial: SiteLocationChoice?) -> SiteLocationPickerModel {
        SiteLocationPickerModel(
            initial: initial,
            location: location,
            addresses: addresses,
            search: SystemPlaceSearch()
        )
    }

    // MARK: Site supervisors

    func makeSiteSupervisorListModel() -> SiteSupervisorListModel {
        SiteSupervisorListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            supervisors: siteSupervisorRepository,
            users: userRepository,
            changes: employeeChanges
        )
    }

    func makeSiteSupervisorDetailsModel(supervisorID: String) -> SiteSupervisorDetailsModel {
        SiteSupervisorDetailsModel(
            supervisorID: supervisorID,
            session: session,
            messages: messages,
            supervisors: siteSupervisorRepository,
            configuration: configuration
        )
    }

    func makeSiteSupervisorFormModel(arguments: SiteSupervisorFormArguments) -> SiteSupervisorFormModel {
        SiteSupervisorFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            supervisors: siteSupervisorRepository,
            employees: employeeRepository,
            profiles: profileRepository,
            uploads: uploadRepository,
            changes: employeeChanges
        )
    }

    // MARK: Shifts, instructions and schedules

    func makeShiftingListModel(initialSite: SiteOption?) -> ShiftingListModel {
        ShiftingListModel(
            initialSite: initialSite,
            session: session,
            navigation: navigation,
            messages: messages,
            shiftings: shiftingRepository,
            employees: employeeRepository,
            changes: shiftingChanges
        )
    }

    func makeShiftingFormModel(arguments: ShiftingFormArguments) -> ShiftingFormModel {
        ShiftingFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            shiftings: shiftingRepository,
            employees: employeeRepository,
            changes: shiftingChanges
        )
    }

    func makeInstructionListModel() -> InstructionListModel {
        InstructionListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            instructions: instructionRepository,
            employees: employeeRepository,
            changes: instructionChanges
        )
    }

    func makeInstructionFormModel(arguments: InstructionFormArguments) -> InstructionFormModel {
        InstructionFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            instructions: instructionRepository,
            employees: employeeRepository,
            changes: instructionChanges
        )
    }

    func makeScheduleListModel(initialSite: SiteOption?) -> ScheduleListModel {
        ScheduleListModel(
            initialSite: initialSite,
            session: session,
            navigation: navigation,
            messages: messages,
            schedules: scheduleRepository,
            employees: employeeRepository,
            people: directoryRepository,
            supervisors: siteSupervisorRepository,
            changes: scheduleChanges
        )
    }

    func makeScheduleFormModel(arguments: ScheduleFormArguments) -> ScheduleFormModel {
        ScheduleFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            schedules: scheduleRepository,
            employees: employeeRepository,
            people: directoryRepository,
            supervisors: siteSupervisorRepository,
            shiftings: shiftingRepository,
            instructions: instructionRepository,
            changes: scheduleChanges
        )
    }

    func makePeriodChangeModel(arguments: PeriodChangeArguments) -> PeriodChangeModel {
        PeriodChangeModel(
            arguments: arguments,
            session: session,
            messages: messages,
            schedules: scheduleRepository,
            employees: employeeRepository,
            people: directoryRepository,
            supervisors: siteSupervisorRepository,
            shiftings: shiftingRepository,
            changes: scheduleChanges
        )
    }

    func makeEmployeeAvailabilityModel(initialTab: AvailabilityTab) -> EmployeeAvailabilityModel {
        EmployeeAvailabilityModel(initialTab: initialTab, session: session, schedules: scheduleRepository)
    }

    // MARK: News and announcements

    func makeBulletinListModel(kind: BulletinKind, scope: BulletinListQuery.Scope) -> BulletinListModel {
        BulletinListModel(
            kind: kind,
            scope: scope,
            session: session,
            navigation: navigation,
            messages: messages,
            bulletins: bulletinRepository,
            changes: bulletinChanges,
            configuration: configuration
        )
    }

    func makeBulletinFormModel(arguments: BulletinFormArguments) -> BulletinFormModel {
        BulletinFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            bulletins: bulletinRepository,
            uploads: uploadRepository,
            changes: bulletinChanges
        )
    }

    // MARK: Notes

    /// - Parameter initialSite: the site whose notes are shown, when opened from a site.
    func makeNoteListModel(initialSite: SiteOption? = nil) -> NoteListModel {
        NoteListModel(
            session: session,
            messages: messages,
            notes: noteRepository,
            configuration: configuration,
            initialSite: initialSite
        )
    }

    func makeNoteFormModel(note: Note?) -> NoteFormModel {
        NoteFormModel(note: note, messages: messages, notes: noteRepository, uploads: uploadRepository)
    }

    // MARK: Account deletion requests

    func makeAccountDeletionListModel(requester: AccountType?) -> AccountDeletionListModel {
        AccountDeletionListModel(
            requester: requester,
            session: session,
            messages: messages,
            deletions: accountDeletionRepository,
            counts: pendingCounts
        )
    }

    // MARK: The user's own profile

    func makeEditProfileModel() -> EditProfileModel {
        EditProfileModel(
            session: session,
            messages: messages,
            profiles: profileRepository,
            uploads: uploadRepository,
            faces: VisionFaceDetector()
        )
    }

    // MARK: Profile update requests

    func makeProfileUpdateListModel(opensOnPending: Bool = false) -> ProfileUpdateListModel {
        ProfileUpdateListModel(
            session: session,
            navigation: navigation,
            requests: profileUpdateRepository,
            directory: directoryRepository,
            changes: profileUpdateChanges,
            opensOnPending: opensOnPending
        )
    }

    func makeProfileUpdateDetailsModel(requestID: String, initial: ProfileUpdateRequest?) -> ProfileUpdateDetailsModel {
        ProfileUpdateDetailsModel(
            requestID: requestID,
            initial: initial,
            session: session,
            navigation: navigation,
            messages: messages,
            requests: profileUpdateRepository,
            counts: pendingCounts,
            changes: profileUpdateChanges,
            configuration: configuration
        )
    }

    // MARK: Chat

    /// The chat lives as long as its screen; times read in the phone's own zone.
    func makeChatModel(initial: ChatOpenArguments?) -> ChatModel {
        ChatModel(
            initial: initial,
            hub: chatHub,
            session: session,
            messages: messages,
            uploads: uploadRepository,
            shrinker: SystemImageShrinker(),
            configuration: configuration,
            clock: CompanyClock(timeZoneName: TimeZone.current.identifier)
        )
    }

    func makeChatLocationModel() -> ChatLocationModel {
        ChatLocationModel(location: location, addresses: addresses)
    }

    // MARK: Support tickets

    func makeSupportTicketCategoriesModel() -> SupportTicketCategoriesModel {
        SupportTicketCategoriesModel(session: session, navigation: navigation, counts: pendingCounts)
    }

    func makeSupportTicketListModel(arguments: SupportTicketListArguments?) -> SupportTicketListModel {
        SupportTicketListModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            tickets: supportTicketRepository,
            counts: pendingCounts,
            changes: supportTicketChanges
        )
    }

    func makeSupportTicketFormModel() -> SupportTicketFormModel {
        SupportTicketFormModel(
            session: session,
            navigation: navigation,
            messages: messages,
            tickets: supportTicketRepository,
            uploads: uploadRepository,
            counts: pendingCounts,
            changes: supportTicketChanges
        )
    }

    func makeSupportTicketConversationModel(ticket: SupportTicket) -> SupportTicketConversationModel {
        SupportTicketConversationModel(
            ticket: ticket,
            session: session,
            messages: messages,
            tickets: supportTicketRepository,
            uploads: uploadRepository,
            realtime: realtime,
            counts: pendingCounts,
            changes: supportTicketChanges,
            configuration: configuration
        )
    }

    func makeSupportTicketConversationModel(arguments: SupportTicketArguments) -> SupportTicketConversationModel {
        SupportTicketConversationModel(
            arguments: arguments,
            session: session,
            messages: messages,
            tickets: supportTicketRepository,
            uploads: uploadRepository,
            realtime: realtime,
            counts: pendingCounts,
            changes: supportTicketChanges,
            configuration: configuration
        )
    }

    func makeSupportTicketAssignModel(ticket: SupportTicket) -> SupportTicketAssignModel {
        SupportTicketAssignModel(ticket: ticket, messages: messages, tickets: supportTicketRepository)
    }

    func makeSupportTicketHistoryModel(ticket: SupportTicket) -> SupportTicketHistoryModel {
        SupportTicketHistoryModel(ticket: ticket, tickets: supportTicketRepository, clock: session.companyClock())
    }

    // MARK: Company payroll

    func makePayrollListModel() -> PayrollListModel {
        PayrollListModel(session: session, navigation: navigation, payroll: payrollRepository, changes: payrollChanges)
    }

    func makePayrollSettingFormModel(setting: PayrollSetting) -> PayrollSettingFormModel {
        PayrollSettingFormModel(
            setting: setting,
            session: session,
            navigation: navigation,
            messages: messages,
            payroll: payrollRepository,
            changes: payrollChanges
        )
    }

    func makePayrollHistoryModel(personID: String) -> PayrollHistoryModel {
        PayrollHistoryModel(personID: personID, session: session, payroll: payrollRepository)
    }

    func makePayrollPayslipModel(arguments: PayrollPayslipArguments) -> PayrollPayslipModel {
        PayrollPayslipModel(
            arguments: arguments,
            session: session,
            messages: messages,
            payroll: payrollRepository,
            payslips: payslipRepository
        )
    }

    func makeManagePayslipsModel(workforce: Workforce) -> ManagePayslipsModel {
        ManagePayslipsModel(
            workforce: workforce,
            session: session,
            navigation: navigation,
            messages: messages,
            payroll: payrollRepository,
            changes: payrollChanges
        )
    }

    func makeProcessPayrollModel(period: PayrollMonth) -> ProcessPayrollModel {
        ProcessPayrollModel(
            period: period,
            session: session,
            messages: messages,
            payroll: payrollRepository,
            employees: employeeRepository,
            changes: payrollChanges
        )
    }

    func makeMonthlySalarySummaryModel(period: PayrollMonth) -> MonthlySalarySummaryModel {
        MonthlySalarySummaryModel(
            period: period,
            session: session,
            messages: messages,
            payroll: payrollRepository,
            changes: payrollChanges
        )
    }

    func makePayrollBankDetailsModel(period: PayrollMonth) -> PayrollBankDetailsModel {
        PayrollBankDetailsModel(
            period: period,
            session: session,
            messages: messages,
            payroll: payrollRepository,
            changes: payrollChanges
        )
    }

    func makePayrollBonusModel(period: PayrollMonth) -> PayrollBonusModel {
        PayrollBonusModel(
            period: period,
            session: session,
            messages: messages,
            payroll: payrollRepository,
            changes: payrollChanges
        )
    }

    func makePayrollLeaveSummaryModel(period: PayrollMonth) -> PayrollLeaveSummaryModel {
        PayrollLeaveSummaryModel(
            period: period,
            session: session,
            messages: messages,
            leaves: leaveRepository,
            counts: pendingCounts,
            leaveChanges: leaveChanges,
            payrollChanges: payrollChanges
        )
    }

    func makePayrollPenaltyListModel(period: PayrollMonth) -> PayrollPenaltyListModel {
        PayrollPenaltyListModel(
            period: period,
            services: PayrollPenaltyServices(
                session: session,
                navigation: navigation,
                messages: messages,
                penalties: penaltyRepository,
                tasks: taskRepository,
                approvals: attendanceApprovalRepository,
                selfieRequests: selfieRequestRepository,
                counts: pendingCounts,
                penaltyChanges: penaltyChanges,
                approvalChanges: approvalChanges,
                payrollChanges: payrollChanges
            )
        )
    }

    // MARK: Roles and staff accounts

    func makeRoleListModel() -> RoleListModel {
        RoleListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            roles: roleRepository,
            changes: roleChanges
        )
    }

    func makeRoleFormModel(arguments: RoleFormArguments) -> RoleFormModel {
        RoleFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            roles: roleRepository,
            changes: roleChanges
        )
    }

    func makeStaffListModel() -> StaffListModel {
        StaffListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            roles: roleRepository,
            users: userRepository,
            changes: roleChanges,
            passwordChanges: employeeChanges
        )
    }

    func makeStaffFormModel(arguments: StaffFormArguments) -> StaffFormModel {
        StaffFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            roles: roleRepository,
            changes: roleChanges
        )
    }

    // MARK: Holidays

    func makeHolidayListModel() -> HolidayListModel {
        HolidayListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            holidays: holidayRepository,
            changes: holidayChanges
        )
    }

    func makeHolidayFormModel(arguments: HolidayFormArguments) -> HolidayFormModel {
        HolidayFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: messages,
            holidays: holidayRepository,
            changes: holidayChanges
        )
    }

    // MARK: Sent notifications

    func makeSentNotificationListModel() -> SentNotificationListModel {
        SentNotificationListModel(
            session: session,
            navigation: navigation,
            messages: messages,
            broadcasts: broadcastRepository,
            changes: broadcastChanges
        )
    }

    func makeNotificationBroadcastFormModel() -> NotificationBroadcastFormModel {
        NotificationBroadcastFormModel(
            session: session,
            navigation: navigation,
            messages: messages,
            broadcasts: broadcastRepository,
            changes: broadcastChanges
        )
    }

    // MARK: Sent emails

    func makeSentEmailListModel() -> SentEmailListModel {
        SentEmailListModel(
            session: session,
            navigation: navigation,
            emails: sendEmailRepository,
            changes: sendEmailChanges,
            configuration: configuration
        )
    }

    func makeSendEmailFormModel() -> SendEmailFormModel {
        SendEmailFormModel(
            session: session,
            navigation: navigation,
            messages: messages,
            broadcasts: broadcastRepository,
            emails: sendEmailRepository,
            uploads: uploadRepository,
            changes: sendEmailChanges
        )
    }

    // MARK: Legal pages

    func makeLegalDocumentEditorModel(type: LegalDocumentType) -> LegalDocumentEditorModel {
        LegalDocumentEditorModel(
            type: type,
            session: session,
            navigation: navigation,
            messages: messages,
            legal: legalRepository,
            changes: legalChanges
        )
    }

    // MARK: Company settings

    func makeCompanySettingsModel() -> CompanySettingsModel {
        CompanySettingsModel(
            session: session,
            navigation: navigation,
            messages: messages,
            settings: companySettingsRepository,
            places: employeeRepository,
            profiles: profileRepository,
            uploads: uploadRepository
        )
    }

    func makeCommonSettingsModel() -> CommonSettingsModel {
        CommonSettingsModel(session: session, navigation: navigation, messages: messages, settings: companySettingsRepository)
    }

    func makeAttendanceGraceSettingsModel() -> AttendanceGraceSettingsModel {
        AttendanceGraceSettingsModel(
            session: session,
            messages: messages,
            grace: attendanceGraceRepository,
            sites: siteRepository,
            employees: employeeRepository,
            supervisors: siteSupervisorRepository
        )
    }

    func makeSelfieReminderSettingsModel() -> SelfieReminderSettingsModel {
        SelfieReminderSettingsModel(
            session: session,
            navigation: navigation,
            messages: messages,
            settings: companySettingsRepository,
            directory: directoryRepository
        )
    }

    // MARK: Leave policies

    func makeLeavePolicyListModel() -> LeavePolicyListModel {
        LeavePolicyListModel(
            session: session,
            navigation: navigation,
            policies: companyLeavePolicyRepository,
            changes: leavePolicyChanges
        )
    }

    func makeLeavePolicyDetailsModel(policy: CompanyLeavePolicy) -> LeavePolicyDetailsModel {
        LeavePolicyDetailsModel(
            policy: policy,
            session: session,
            messages: messages,
            policies: companyLeavePolicyRepository,
            changes: leavePolicyChanges
        )
    }

    func makeLeavePolicyFormModel() -> LeavePolicyFormModel {
        LeavePolicyFormModel(
            session: session,
            navigation: navigation,
            messages: messages,
            policies: companyLeavePolicyRepository,
            changes: leavePolicyChanges
        )
    }

    // MARK: Feedback

    func makeFeedbackModel() -> FeedbackModel {
        FeedbackModel(navigation: navigation, messages: messages, feedback: feedbackRepository)
    }

    /// The notification list is loaded afresh every time its screen is opened.
    func makeNotificationsModel() -> NotificationsModel {
        NotificationsModel(
            repository: notificationRepository,
            session: session,
            navigation: navigation,
            messages: messages
        )
    }
}

/// How the launch went: the app proper, or a build without usable server settings.
@MainActor
enum AppLaunch {
    case ready(AppEnvironment)
    case misconfigured(DeviceSettings, reason: String)

    static func start(infoDictionary: [String: Any]? = Bundle.main.infoDictionary) -> AppLaunch {
        #if DEBUG
        // Launch arguments can start a Debug build on sample data instead of the server.
        if let demo = DemoLaunch.start(arguments: ProcessInfo.processInfo.arguments) {
            return demo
        }
        #endif
        let settings: DeviceSettings = DeviceSettings.live()
        InterfaceDirection.apply(for: settings.language.language)
        do {
            let configuration = try AppConfiguration(infoDictionary: infoDictionary ?? [:])
            return .ready(try AppEnvironment(configuration: configuration, settings: settings))
        } catch let error as AppConfigurationError {
            return .misconfigured(settings, reason: describe(error))
        } catch {
            return .misconfigured(settings, reason: "The API encryption keys have the wrong length.")
        }
    }

    /// For developers, shown in Debug builds only. It names the Info.plist key and never
    /// its value.
    private static func describe(_ error: AppConfigurationError) -> String {
        switch error {
        case .missing(let key):
            return "Info.plist key \(key) is missing or empty."
        case .invalidURL(let key):
            return "Info.plist key \(key) is not an http(s) address."
        }
    }
}
