import Foundation
import MahamCore

/// One titled card of the settings menu.
public struct SettingsSection: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let entries: [MenuEntry]
}

/// The rows of the settings menu, in the Flutter app's order for each account type.
///
/// Everyone gets "Privacy & Security" with the two-factor switch. "App Settings" starts
/// with the company's settings for the owner and the company's staff, and with the policies
/// to read for site supervisors and guards; language, password and theme close it for all.
/// "Help & Legal" follows. While no user is loaded only the first section is shown.
public enum SettingsMenu {
    public static func sections(
        user: User?,
        access: AccessControl,
        summary: DashboardSummary?
    ) -> [SettingsSection] {
        let security = SettingsSection(
            id: "privacySecurity",
            title: .privacySecurity,
            entries: [
                MenuEntry(
                    id: "twoFactor",
                    title: MenuTitle(.twoFactorAuthentication),
                    content: .twoFactorSwitch(isOn: user?.isTwoFactorEnabled ?? false)
                ),
            ]
        )
        guard let user else { return [security] }

        let builder = MenuBuilder(access: access)
        let own: [MenuEntry?]
        switch access.accountType {
        case .company, .companyRole:
            own = companySettings(builder)
        case .guard, .siteSupervisor, .siteManagement, .subAdmin:
            own = [
                builder.row("my-policy", .myPolicy, icon: .note, opens: .myPolicy),
                access.accountType == .guard && user.guardLeavePolicyVisible == true
                    ? builder.row("my-leave-policy", .leavePolicy, icon: .leave, opens: .myLeavePolicy)
                    : nil,
            ]
        case .admin, .unknown:
            return [security]
        }

        let device: [MenuEntry?] = [
            builder.row("language", .language, icon: .language, opens: .language),
            builder.row("change-password", .changePassword, icon: .security, opens: .changePassword),
            MenuEntry(id: "theme", title: MenuTitle(.changeTheme), icon: .theme, content: .themeOptions),
        ]
        let help: [MenuEntry?] = [
            builder.row(
                "support", .support, icon: .support,
                badge: summary?.pendingSupportTicketsMenuCount, opens: .supportTickets
            ),
            builder.row("feedback", .giveFeedback, icon: .note, opens: .feedback),
            builder.row("legal", .legal, icon: .legal, needs: .key(.companyCmsPageView), opens: .legal),
        ]
        return [
            security,
            SettingsSection(id: "appSettings", title: .appSettings, entries: (own + device).compactMap { $0 }),
            SettingsSection(id: "helpLegal", title: .helpLegal, entries: help.compactMap { $0 }),
        ]
    }

    private static func companySettings(_ builder: MenuBuilder) -> [MenuEntry?] {
        [
            builder.row(
                "common-setting", .commonSetting, icon: .setting,
                needs: .key(.commonSettingView), opens: .commonSetting
            ),
            builder.row(
                "attendance-grace-settings", .attendanceGraceSettings, icon: .calendar,
                needs: .key(.graceSettingView), opens: .attendanceGraceSettings
            ),
            builder.row(
                "company-setting", .companySettings, icon: .multiPerson,
                needs: .key(.companySettingView), opens: .companySettings
            ),
            builder.row(
                "selfie-reminder-setting", .selfieReminderSettings, icon: .camera,
                needs: .key(.selfieReminderSettingView), opens: .selfieReminderSettings
            ),
            builder.row(
                "holiday-setting", .holidaySetting, icon: .calendar,
                needs: .key(.holidaySettingView), opens: .holidaySetting
            ),
            builder.row(
                "send-notification", .sendNotification, icon: .notification,
                needs: .key(.companySendNotificationList), opens: .sendNotifications
            ),
            builder.row(
                "send-email", .sendEmail, icon: .email,
                needs: .key(.companySendEmailList), opens: .sendEmails
            ),
            builder.group(
                "policy", .policy, icon: .privacyPolicy,
                children: [
                    builder.row(
                        "company-policy", .createPolicy,
                        needs: .any([.policyCreateList, .policyList, .policyListAlt]), opens: .managePolicies
                    ),
                    builder.row("my-policy", .myPolicy, opens: .myPolicy),
                ]
            ),
        ]
    }
}
