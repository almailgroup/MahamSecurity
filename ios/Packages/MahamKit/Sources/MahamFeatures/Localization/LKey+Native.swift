/// Text that exists only in the native app. The strings are in the app target's
/// `Resources/Native.xcstrings`, in English, Arabic, Hindi and Urdu.
///
/// To add one: add the entry with all four languages to that catalog, declare its key here,
/// and add the key to `LKey.nativeKeys` so the catalog test covers it.
public extension LKey {
    /// Title of the screen shown for a destination whose feature is not built yet.
    static let featureUnavailableTitle = LKey("featureUnavailableTitle", table: nativeTable)
    static let featureUnavailableMessage = LKey("featureUnavailableMessage", table: nativeTable)
    /// Shown instead of the app when the build carries no usable server settings.
    static let configurationErrorTitle = LKey("configurationErrorTitle", table: nativeTable)
    static let configurationErrorMessage = LKey("configurationErrorMessage", table: nativeTable)
    /// Spoken labels of the button that reveals or hides a password.
    static let showPassword = LKey("showPassword", table: nativeTable)
    static let hidePassword = LKey("hidePassword", table: nativeTable)
    static let loading = LKey("loading", table: nativeTable)
    /// The third appearance choice, next to `lightMode` and `darkMode`.
    static let themeFollowsDevice = LKey("themeFollowsDevice", table: nativeTable)
    /// Spoken names of the four accent swatches under "Change Theme".
    static let themeAccentGrey = LKey("themeAccentGrey", table: nativeTable)
    static let themeAccentGreen = LKey("themeAccentGreen", table: nativeTable)
    static let themeAccentPink = LKey("themeAccentPink", table: nativeTable)
    static let themeAccentOrange = LKey("themeAccentOrange", table: nativeTable)
    /// Spoken label of the button that copies the authenticator key.
    static let copy = LKey("copy", table: nativeTable)
    /// The button that opens the authenticator app's App Store page, where the Flutter app
    /// shows the store's badge as a picture.
    static let downloadOnTheAppStore = LKey("downloadOnTheAppStore", table: nativeTable)
    /// The age of something that happened less than a minute ago. The Flutter app shows
    /// the English words in every language.
    static let justNow = LKey("justNow", table: nativeTable)
    /// Spoken label of the mark on a notification that was not read yet.
    static let unreadNotification = LKey("unreadNotification", table: nativeTable)
    /// Spoken label of a button that opens a menu of further actions.
    static let moreActions = LKey("moreActions", table: nativeTable)
    /// Shown when the device's position, or the address of it, cannot be found for a
    /// punch. The Flutter app waits without end in that case.
    static let locationUnavailable = LKey("locationUnavailable", table: nativeTable)
    /// Shown in place of the camera's picture on a device without a usable camera.
    static let cameraUnavailable = LKey("cameraUnavailable", table: nativeTable)
    /// Spoken label of the button that switches the camera light on the QR scanner.
    static let flashlight = LKey("flashlight", table: nativeTable)

    // The detail of a day of attendance. The Flutter app writes these in English in every
    // language.
    static let attendanceDayOverview = LKey("attendanceDayOverview", table: nativeTable)
    static let attendanceFinalAction = LKey("attendanceFinalAction", table: nativeTable)
    static let attendanceRecordsTitle = LKey("attendanceRecordsTitle", table: nativeTable)
    /// 1 argument: what the manual change asks for ("Absent", "Half Day").
    static let attendanceManualRequestPending = LKey("attendanceManualRequestPending", table: nativeTable)
    /// 1 argument: the name of whoever asked.
    static let attendanceRequestedBy = LKey("attendanceRequestedBy", table: nativeTable)
    /// 2 arguments: the requested check-in and check-out times.
    static let attendanceSessionTimes = LKey("attendanceSessionTimes", table: nativeTable)
    /// 1 argument: the number of manual changes that wait for an answer.
    static let attendancePendingCount = LKey("attendancePendingCount", table: nativeTable)
    /// Spoken label of the button that opens the selfie taken with a punch.
    static let attendancePhoto = LKey("attendancePhoto", table: nativeTable)

    // Spoken labels of the rich text editor's formatting buttons. The Flutter editor shows
    // icons with the package's own English tooltips.
    static let richTextBold = LKey("richTextBold", table: nativeTable)
    static let richTextItalic = LKey("richTextItalic", table: nativeTable)
    static let richTextUnderline = LKey("richTextUnderline", table: nativeTable)
    static let richTextBulletedList = LKey("richTextBulletedList", table: nativeTable)
    static let richTextNumberedList = LKey("richTextNumberedList", table: nativeTable)

    // Tasks. The Flutter app writes the one-time type, the four priorities and the
    // weekday rule in English in every language.
    static let taskTypeOneTime = LKey("taskTypeOneTime", table: nativeTable)
    static let taskPriorityLow = LKey("taskPriorityLow", table: nativeTable)
    static let taskPriorityMedium = LKey("taskPriorityMedium", table: nativeTable)
    static let taskPriorityHigh = LKey("taskPriorityHigh", table: nativeTable)
    static let taskPriorityUrgent = LKey("taskPriorityUrgent", table: nativeTable)
    /// Under "Repeat On" while no weekday is ticked.
    static let taskSelectAtLeastOneDay = LKey("taskSelectAtLeastOneDay", table: nativeTable)
    /// Under the permissions of a role when "Create" or "Save" is tapped with none ticked.
    /// The Flutter form only keeps its button grey.
    static let roleSelectAtLeastOnePermission = LKey("roleSelectAtLeastOnePermission", table: nativeTable)

    // Visitors. The Flutter app writes the purposes of a visit in English in every
    // language; "Other" is the shared `other`.
    static let visitPurposeVisitor = LKey("visitPurposeVisitor", table: nativeTable)
    static let visitPurposeMeeting = LKey("visitPurposeMeeting", table: nativeTable)
    static let visitPurposeDelivery = LKey("visitPurposeDelivery", table: nativeTable)
    static let visitPurposeInterview = LKey("visitPurposeInterview", table: nativeTable)
    static let visitPurposeMaintenance = LKey("visitPurposeMaintenance", table: nativeTable)
    /// Shown when the one-tap "Check-out" opens the visitor's form instead: the stored civil
    /// ID or passport, or its pictures, cannot go to the server as they are.
    static let visitorCheckOutNeedsIdentity = LKey("visitorCheckOutNeedsIdentity", table: nativeTable)
    /// Under an incident's date and time that is after now: a stored one, as the picker
    /// offers none (the company portal's `incident_report.date_time_future`).
    static let incidentDateTimeFuture = LKey("incidentDateTimeFuture", table: nativeTable)

    /// A role in the incident report's assignment sheet that lacks the incident report
    /// permissions. 1 argument: the role's name. The Flutter app writes the note in
    /// English in every language.
    static let incidentRoleWithoutPermission = LKey("incidentRoleWithoutPermission", table: nativeTable)
    /// Under "Assign To Users" when "Assign" is tapped with nobody ticked. The Flutter
    /// sheet only keeps its button grey.
    static let incidentSelectAtLeastOneUser = LKey("incidentSelectAtLeastOneUser", table: nativeTable)
    /// The empty Tasks tab before the check-in: a day appears only once its assignee has
    /// checked in. The same words as on Android.
    static let tasksCheckInFirst = LKey("tasksCheckInFirst", table: nativeTable)
    /// The second tab of the reader of one's own news and announcements; the catalog has
    /// "Announcement" only. The same words as on Android.
    static let announcementsTab = LKey("announcementsTab", table: nativeTable)
    /// Above the last reasons the person rejected with, on the reject sheets. The same
    /// words as on Android.
    static let rejectRecentReasons = LKey("rejectRecentReasons", table: nativeTable)

    /// The employee list's filter of employees with an expired document. The Flutter app
    /// shows the English word in every language.
    static let employeeFilterExpired = LKey("employeeFilterExpired", table: nativeTable)
    /// An identity document of an employee whose number is not filled in.
    static let documentNotUploaded = LKey("documentNotUploaded", table: nativeTable)
    /// The question before an employee is told about expired documents. Argument: the name.
    static let sendExpiredDocumentNotificationTitle = LKey("sendExpiredDocumentNotificationTitle", table: nativeTable)
    static let sendExpiredDocumentNotificationMessage = LKey("sendExpiredDocumentNotificationMessage", table: nativeTable)
    /// The full-width button at the bottom of the complaints list.
    static let addComplaint = LKey("addComplaint", table: nativeTable)

    /// A rejection reason shorter than the two characters the server accepts.
    static let reasonMinimumLength = LKey("reasonMinimumLength", table: nativeTable)
    /// Names of manual entry actions the Flutter app writes in English in every language.
    /// The amount variant takes 1 argument: the penalty amount.
    static let manualEntryActionPenaltyAmount = LKey("manualEntryActionPenaltyAmount", table: nativeTable)
    static let manualEntryActionDelete = LKey("manualEntryActionDelete", table: nativeTable)
    /// A manual entry that only sets the check-in and check-out times.
    static let manualEntryActionTimes = LKey("manualEntryActionTimes", table: nativeTable)
    /// What the manual attendance form says about a day that already has a manual entry.
    static let manualEntryPendingDayNotice = LKey("manualEntryPendingDayNotice", table: nativeTable)
    static let manualEntryAppliedDayNoticeSite = LKey("manualEntryAppliedDayNoticeSite", table: nativeTable)
    static let manualEntryAppliedDayNoticeCompany = LKey("manualEntryAppliedDayNoticeCompany", table: nativeTable)
    /// Under the approve button of an attendance approval request.
    static let attendanceApprovalApproveRecordNote = LKey("attendanceApprovalApproveRecordNote", table: nativeTable)
    /// The manual entry approval form: the action the site asked for and the one the
    /// company applies, with the form's explanations.
    static let manualEntryCompanyAction = LKey("manualEntryCompanyAction", table: nativeTable)
    static let manualEntrySiteAction = LKey("manualEntrySiteAction", table: nativeTable)
    static let manualEntryApproveReviewNote = LKey("manualEntryApproveReviewNote", table: nativeTable)
    static let manualEntryApproveDeleteQuestion = LKey("manualEntryApproveDeleteQuestion", table: nativeTable)
    /// The other manual entry requests of the same person and shift day.
    static let manualEntryDayRequestsTitle = LKey("manualEntryDayRequestsTitle", table: nativeTable)
    static let manualEntryDayRequestsNote = LKey("manualEntryDayRequestsNote", table: nativeTable)
    static let manualEntryDayRequestsSubmittedNote = LKey("manualEntryDayRequestsSubmittedNote", table: nativeTable)
    /// A manual entry request filed without a reason.
    static let manualEntryNoReason = LKey("manualEntryNoReason", table: nativeTable)
    /// Under the day of "Add Holiday" when the list already holds a holiday on it.
    static let holidayDayTaken = LKey("holidayDayTaken", table: nativeTable)
    /// A selfie asked for by a notification that names no visit, sent while the person has
    /// none open.
    static let selfieVerificationNotCheckedIn = LKey("selfieVerificationNotCheckedIn", table: nativeTable)
    /// The worded button of the site's map that moves the pin to the device's position, in
    /// place of the map's icon-only control.
    static let siteLocationUseCurrent = LKey("siteLocationUseCurrent", table: nativeTable)

    // Checking in and out. The catalog's `checkin` and `checkout` are, in Arabic, the words
    // of signing in and out of the app; these use the attendance words of the catalog's
    // own "are you sure you want to check in" question instead.
    /// Home's attendance button and the selfie screen's last button.
    static let attendanceCheckIn = LKey("attendanceCheckIn", table: nativeTable)
    static let attendanceCheckOut = LKey("attendanceCheckOut", table: nativeTable)
    /// The message once the punch is recorded, and the state on Home's attendance card.
    static let attendanceCheckedIn = LKey("attendanceCheckedIn", table: nativeTable)
    static let attendanceCheckedOut = LKey("attendanceCheckedOut", table: nativeTable)
    static let attendanceNotCheckedIn = LKey("attendanceNotCheckedIn", table: nativeTable)
    /// What the SOS screen says the button does. The catalog's text promises three shakes
    /// and an SMS, which the app does not do.
    static let sosInstructions = LKey("sosInstructions", table: nativeTable)
    /// The button next to a phone number that dials it.
    static let contactCall = LKey("contactCall", table: nativeTable)
    /// The button under an address whose position is known; the Android app has the same
    /// words.
    static let siteLocationViewOnMap = LKey("siteLocationViewOnMap", table: nativeTable)
    /// Under the empty title of a list whose filter or search hides every row, above
    /// "Clear".
    static let emptyListNoMatches = LKey("emptyListNoMatches", table: nativeTable)

    static let nativeTable = "Native"

    static let nativeKeys: [LKey] = [
        .featureUnavailableTitle,
        .featureUnavailableMessage,
        .configurationErrorTitle,
        .configurationErrorMessage,
        .showPassword,
        .hidePassword,
        .loading,
        .themeFollowsDevice,
        .themeAccentGrey,
        .themeAccentGreen,
        .themeAccentPink,
        .themeAccentOrange,
        .copy,
        .downloadOnTheAppStore,
        .justNow,
        .unreadNotification,
        .moreActions,
        .locationUnavailable,
        .cameraUnavailable,
        .flashlight,
        .attendanceDayOverview,
        .attendanceFinalAction,
        .attendanceRecordsTitle,
        .attendanceManualRequestPending,
        .attendanceRequestedBy,
        .attendanceSessionTimes,
        .attendancePendingCount,
        .attendancePhoto,
        .richTextBold,
        .richTextItalic,
        .richTextUnderline,
        .richTextBulletedList,
        .richTextNumberedList,
        .taskTypeOneTime,
        .taskPriorityLow,
        .taskPriorityMedium,
        .taskPriorityHigh,
        .taskPriorityUrgent,
        .taskSelectAtLeastOneDay,
        .visitPurposeVisitor,
        .visitPurposeMeeting,
        .visitPurposeDelivery,
        .visitPurposeInterview,
        .visitPurposeMaintenance,
        .incidentRoleWithoutPermission,
        .employeeFilterExpired,
        .documentNotUploaded,
        .sendExpiredDocumentNotificationTitle,
        .sendExpiredDocumentNotificationMessage,
        .addComplaint,
        .reasonMinimumLength,
        .manualEntryActionPenaltyAmount,
        .manualEntryActionDelete,
        .manualEntryActionTimes,
        .manualEntryPendingDayNotice,
        .manualEntryAppliedDayNoticeSite,
        .manualEntryAppliedDayNoticeCompany,
        .attendanceApprovalApproveRecordNote,
        .manualEntryCompanyAction,
        .manualEntrySiteAction,
        .manualEntryApproveReviewNote,
        .manualEntryApproveDeleteQuestion,
        .manualEntryDayRequestsTitle,
        .manualEntryDayRequestsNote,
        .manualEntryDayRequestsSubmittedNote,
        .manualEntryNoReason,
        .holidayDayTaken,
        .selfieVerificationNotCheckedIn,
        .siteLocationUseCurrent,
        .attendanceCheckIn,
        .attendanceCheckOut,
        .attendanceCheckedIn,
        .attendanceCheckedOut,
        .attendanceNotCheckedIn,
        .sosInstructions,
        .contactCall,
        .siteLocationViewOnMap,
        .emptyListNoMatches,
        .roleSelectAtLeastOnePermission,
        .incidentSelectAtLeastOneUser,
        .tasksCheckInFirst,
        .announcementsTab,
        .rejectRecentReasons,
        .visitorCheckOutNeedsIdentity,
        .incidentDateTimeFuture,
    ]
}
