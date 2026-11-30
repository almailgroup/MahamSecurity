import Foundation
import Testing
@testable import MahamCore

private func decode<Value: Decodable>(_ type: Value.Type, _ json: String) throws -> Value {
    try JSONDecoder().decode(type, from: Data(json.utf8))
}

@Suite("User model: lenient decoding")
struct UserLenientDecodingTests {
    @Test("an empty object decodes to the defaults")
    func emptyObject() throws {
        let user = try decode(User.self, "{}")

        #expect(user == User())
        #expect(user.id == "")
        #expect(user.name == "")
        #expect(user.email == "")
        #expect(user.mobile == nil)
        #expect(user.accountType == .unknown)
        #expect(user.status == .unknown)
        #expect(user.twoFactorStatus == .unknown)
        #expect(!user.isTwoFactorEnabled)
        #expect(!user.hasTwoFactorSecret)
        #expect(!user.isTwoFactorInconsistent)
        #expect(user.notificationCount == 0)
        #expect(user.guardDetails == nil)
        #expect(user.companyDetails == nil)
        #expect(!user.canReturnAssignedAssets)
    }

    @Test("null members decode to the defaults")
    func nullMembers() throws {
        let user = try decode(User.self, """
        {
          "_id": null, "name": null, "email": null, "mobile": null, "profileImage": null,
          "userType": null, "isActive": null, "google2faStatus": null, "has2faSecret": null,
          "is2faInconsistent": null, "roleId": null, "companyId": null, "packageId": null,
          "guardLimit": null, "siteLimit": null, "expiryDate": null, "lastLogin": null,
          "walletBalance": null, "location": null, "address": null, "countryId": null,
          "allowedRadius": null, "selfieReminderEnabled": null, "selfieReminderCount": null,
          "qrKey": null, "qrGeneratedAt": null, "qrGeneratedBy": null, "language": null,
          "createdAt": null, "attendanceTimezone": null, "notificationCount": null,
          "companyDetails": null, "guardDetails": null, "guardLeavePolicyVisible": null,
          "startDate": null, "lastSalary": null
        }
        """)

        #expect(user == User())
    }

    @Test("numbers sent as text, and text sent as numbers, are still read")
    func numbersAsStrings() throws {
        let user = try decode(User.self, """
        {
          "_id": 42,
          "name": 7,
          "userType": "4",
          "isActive": "1",
          "google2faStatus": " 1 ",
          "has2faSecret": "true",
          "is2faInconsistent": 1,
          "guardLimit": "250",
          "siteLimit": 40.0,
          "walletBalance": "1250.5",
          "allowedRadius": "0.25",
          "selfieReminderEnabled": "0",
          "selfieReminderCount": "3",
          "selfieActionTimeoutMinutes": 10.9,
          "notificationCount": "12",
          "guardLeavePolicyVisible": "1",
          "location": { "type": "Point", "coordinates": ["47.9774", 29.3759] },
          "lastSalary": { "_id": "66b2c3d4e5f6a7b8c9d0e1f2", "month": "7", "year": "2025" }
        }
        """)

        #expect(user.id == "42")
        #expect(user.name == "7")
        #expect(user.accountType == .companyRole)
        #expect(user.status == .active)
        #expect(user.twoFactorStatus == .enabled)
        #expect(user.hasTwoFactorSecret)
        #expect(user.isTwoFactorInconsistent)
        #expect(user.guardLimit == 250)
        #expect(user.siteLimit == 40)
        #expect(user.walletBalance == 1250.5)
        #expect(user.allowedRadius == 0.25)
        #expect(user.selfieReminderEnabled == false)
        #expect(user.selfieReminderCount == 3)
        #expect(user.selfieActionTimeoutMinutes == 10)
        #expect(user.notificationCount == 12)
        #expect(user.guardLeavePolicyVisible == true)
        #expect(user.location == GeoPoint(longitude: 47.9774, latitude: 29.3759))
        #expect(user.lastSalary == SalaryPeriod(id: "66b2c3d4e5f6a7b8c9d0e1f2", month: 7, year: 2025))
    }

    @Test("values of the wrong type fall back to the default instead of failing the response")
    func wrongTypes() throws {
        let user = try decode(User.self, """
        {
          "_id": "665f1c2ab7e4a1d2c3b4a596",
          "name": ["Fahad"],
          "email": { "value": "fahad@example.com" },
          "userType": "guard",
          "isActive": true,
          "google2faStatus": [],
          "has2faSecret": "yes",
          "guardLimit": "many",
          "walletBalance": "n/a",
          "lastLogin": "yesterday",
          "createdAt": true,
          "location": { "type": "Point", "coordinates": [47.9774] },
          "address": "Salmiya",
          "notificationCount": {},
          "companyDetails": "Al Hosn Security",
          "guardDetails": [],
          "lastSalary": 7
        }
        """)

        #expect(user == User(id: "665f1c2ab7e4a1d2c3b4a596"))
    }

    @Test("unknown enumeration values become unknown", arguments: ["0", "7", "9", "-1", "99"])
    func unknownEnumValues(raw: String) throws {
        let user = try decode(User.self, #"{"userType":\#(raw),"isActive":\#(raw),"google2faStatus":\#(raw)}"#)

        #expect(user.accountType == .unknown)
        #expect(user.status == .unknown)
        #expect(user.twoFactorStatus == .unknown)
        #expect(!user.accountType.allowsMobileSignIn)
        #expect(!user.isTwoFactorEnabled)
    }

    @Test("a reference sent as a populated document is read as its id")
    func populatedReferences() throws {
        let user = try decode(User.self, """
        {
          "roleId": { "_id": "66a1b2c3d4e5f6a7b8c9d0e1", "roleName": "HR" },
          "companyId": { "_id": "65a0b1c2d3e4f5a6b7c8d9e0", "name": "Al Hosn Security" },
          "packageId": "",
          "countryId": { "name": "Kuwait" },
          "guardDetails": {
            "guardType": { "_id": "65b1c2d3e4f5a6b7c8d9e0f1", "name": "Armed" },
            "nationality": { "_id": "64f0a1b2c3d4e5f6a7b8c9d0", "name": "Kuwait" },
            "siteManagementId": { "_id": "65c2d3e4f5a6b7c8d9e0f1a2" }
          }
        }
        """)

        #expect(user.roleID == "66a1b2c3d4e5f6a7b8c9d0e1")
        #expect(user.companyID == "65a0b1c2d3e4f5a6b7c8d9e0")
        #expect(user.packageID == nil)
        #expect(user.countryID == nil)
        #expect(user.guardDetails?.guardTypeID == "65b1c2d3e4f5a6b7c8d9e0f1")
        #expect(user.guardDetails?.nationalityID == "64f0a1b2c3d4e5f6a7b8c9d0")
        #expect(user.guardDetails?.siteManagementID == "65c2d3e4f5a6b7c8d9e0f1a2")
    }

    @Test("an employee record with gaps keeps what it has")
    func sparseGuardDetails() throws {
        let details = try decode(GuardDetails.self, """
        {
          "gender": "Diverse",
          "experience": "6.5",
          "weekOffDays": [5, "6", null, "Friday", 0.0, {}],
          "isPresentSameAsPermanent": "true",
          "assetReturnEnabled": 1,
          "presentAddress": { "city": 12 },
          "dateOfBirth": "1990-02-14"
        }
        """)

        #expect(details.gender == .unknown)
        #expect(details.experience == 6.5)
        #expect(details.weekOffDays == [5, 6, 0])
        #expect(details.isPresentSameAsPermanent)
        #expect(details.assetReturnEnabled)
        #expect(details.presentAddress == Address(city: "12"))
        #expect(details.dateOfBirth == Date(timeIntervalSince1970: 634_953_600))
        #expect(details.joinDate == nil)

        let empty = try decode(GuardDetails.self, "{}")
        #expect(empty == GuardDetails())
        #expect(empty.gender == .unknown)
        #expect(empty.weekOffDays.isEmpty)
        #expect(!empty.assetReturnEnabled)
    }

    @Test("genders are read whatever their case", arguments: [("male", Gender.male), ("Female", .female), (" OTHER ", .other), ("", .unknown)])
    func genders(raw: String, expected: Gender) throws {
        #expect(try decode(GuardDetails.self, #"{"gender":"\#(raw)"}"#).gender == expected)
    }

    @Test("dates are read with and without milliseconds, as a day, and as a JavaScript timestamp")
    func dates() throws {
        let expected = Date(timeIntervalSince1970: 1_717_509_322)
        let user = try decode(User.self, """
        {
          "createdAt": "2024-06-04T13:55:22.000Z",
          "lastLogin": "2024-06-04T13:55:22Z",
          "expiryDate": "2024-06-04T16:55:22+03:00",
          "qrGeneratedAt": 1717509322000
        }
        """)

        #expect(user.createdAt == expected)
        #expect(user.lastLogin == expected)
        #expect(user.expiryDate == expected)
        #expect(user.qrGeneratedAt == expected)
        #expect(ServerDate.parse("2024-06-04") == Date(timeIntervalSince1970: 1_717_459_200))
        let withMilliseconds = try #require(ServerDate.parse(" 2024-06-04T13:55:22.417Z "))
        #expect(abs(withMilliseconds.timeIntervalSince1970 - 1_717_509_322.417) < 0.0005)
        #expect(ServerDate.parse("") == nil)
        #expect(ServerDate.parse("04/06/2024") == nil)
        #expect(ServerDate.format(Date(timeIntervalSince1970: 1_717_509_322.417)) == "2024-06-04T13:55:22.417Z")
        #expect(ServerDate.format(Date(timeIntervalSince1970: 1_717_509_322)) == "2024-06-04T13:55:22.000Z")
        #expect(ServerDate.format(Date(timeIntervalSince1970: -0.5)) == "1969-12-31T23:59:59.500Z")
    }

    @Test("a date keeps its milliseconds however often it is written and read",
          arguments: ["2024-06-04T13:55:22.417Z", "2026-12-31T20:59:59.999Z", "2024-01-12T08:00:00.001Z", "1990-02-14T00:00:00.000Z"])
    func dateStability(text: String) throws {
        var date = try #require(ServerDate.parse(text))
        for _ in 0..<5 {
            #expect(ServerDate.format(date) == text)
            date = try #require(ServerDate.parse(ServerDate.format(date)))
        }
    }

    @Test("the profile keeps the sign-in account type only when it has none of its own")
    func keepingAccountType() {
        let signedIn = User(id: "665f1c2ab7e4a1d2c3b4a596", accountType: .guard)

        #expect(User(name: "Fahad").keepingAccountType(of: signedIn) == User(name: "Fahad", accountType: .guard))
        #expect(User(accountType: .company).keepingAccountType(of: signedIn).accountType == .company)
    }

    @Test("a user survives being cached as JSON, whatever the encoder's date strategy",
          arguments: [ProfileFixture.guardProfile, ProfileFixture.companyProfile, ProfileFixture.companyRoleProfile])
    func roundTrip(profile: String) throws {
        struct Envelope: Decodable {
            let data: User
        }
        let original = try decode(Envelope.self, profile).data
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .secondsSince1970

        let restored = try JSONDecoder().decode(User.self, from: try encoder.encode(original))

        #expect(restored == original)
    }

    @Test("a cached user is written with the server's member names")
    func encodedNames() throws {
        let user = User(
            id: "665f1c2ab7e4a1d2c3b4a596",
            accountType: .siteSupervisor,
            status: .active,
            twoFactorStatus: .disabled,
            roleID: "66a1b2c3d4e5f6a7b8c9d0e1",
            location: GeoPoint(longitude: 47.9774, latitude: 29.3759),
            createdAt: Date(timeIntervalSince1970: 1_717_509_322.417),
            companyStartDate: Date(timeIntervalSince1970: 1_717_509_322)
        )

        let json = try JSONValue(encoding: user)

        #expect(json["_id"] == "665f1c2ab7e4a1d2c3b4a596")
        #expect(json["userType"] == 8)
        #expect(json["isActive"] == 1)
        #expect(json["google2faStatus"] == 2)
        #expect(json["roleId"] == "66a1b2c3d4e5f6a7b8c9d0e1")
        #expect(json["location"] == ["type": "Point", "coordinates": [47.9774, 29.3759]])
        #expect(json["createdAt"] == "2024-06-04T13:55:22.417Z")
        #expect(json["startDate"] == "2024-06-04T13:55:22.000Z")
        #expect(json["has2faSecret"] == false)
        #expect(json["mobile"] == nil)
        #expect(try JSONValue(encoding: User())["userType"] == nil)
    }
}

@Suite("Lossy lists")
struct LossyListTests {
    struct Item: Decodable, Sendable, Equatable {
        let id: String

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
        }
    }

    @Test("elements that cannot be read are dropped and the rest kept in order")
    func badElements() throws {
        let list = try decode(LossyList<Item>.self, #"[{"_id":"a"},null,{"name":"no id"},7,"text",[1],{"_id":"b"}]"#)

        #expect(list.elements == [Item(id: "a"), Item(id: "b")])
    }

    @Test("anything that is not a list reads as empty", arguments: [#"{"_id":"a"}"#, #""text""#, "7", "null", "true"])
    func notAList(json: String) throws {
        #expect(try decode(LossyList<Item>.self, json).elements.isEmpty)
    }

    @Test("an empty list stays empty")
    func empty() throws {
        #expect(try decode(LossyList<Item>.self, "[]") == LossyList<Item>())
    }
}

@Suite("Account types")
struct AccountTypeTests {
    @Test("server values map to cases and back",
          arguments: [
            (1, AccountType.admin), (2, .subAdmin), (3, .company), (4, .companyRole),
            (5, .guard), (6, .siteManagement), (8, .siteSupervisor),
          ])
    func serverValues(value: Int, type: AccountType) {
        #expect(AccountType(serverValue: value) == type)
        #expect(type.serverValue == value)
    }

    @Test("the unused value 7, other numbers and nothing at all are unknown", arguments: [7, 0, 9, -1, nil] as [Int?])
    func unknown(value: Int?) {
        #expect(AccountType(serverValue: value) == .unknown)
        #expect(AccountType.unknown.serverValue == nil)
    }

    @Test("only the company, the company role, the guard and the site supervisor may use the app")
    func mobileSignIn() {
        let allowed = AccountType.allCases.filter(\.allowsMobileSignIn)

        #expect(allowed == [.company, .companyRole, .guard, .siteSupervisor])
    }

    @Test("the switches defined on the account type follow the Flutter enum")
    func switches() {
        func cases(_ flag: (AccountType) -> Bool) -> [AccountType] {
            AccountType.allCases.filter { $0 != .unknown && flag($0) }
        }

        #expect(cases(\.showsSiteFilterInLists) == [.company, .companyRole])
        #expect(cases(\.showsTaskAssigneeTypeFilter) == [.company, .companyRole, .siteSupervisor])
        #expect(cases(\.showsIncidentReportTypeTabs) == [.company, .companyRole, .siteSupervisor])
        #expect(cases(\.showsComplaintTypeTabs) == [.company, .companyRole, .siteSupervisor])
        #expect(cases(\.appliesLeaveOnBehalfOfEmployee) == [.company, .companyRole, .siteSupervisor])
        #expect(cases(\.showsSelfieReminderSettings) == [.admin, .subAdmin, .company, .companyRole, .guard, .siteManagement])
        #expect(cases(\.isLimitedByPermissions) == [.companyRole])
    }

    @Test("each account type names the Flutter string of its label")
    func localizationKeys() {
        let keys = AccountType.allCases.map(\.localizationKey)

        #expect(keys == [
            "admin", "subAdmin", "companyManagement", "companyRole", "securityEmployee",
            "sitesManagement", "siteSupervisor", nil,
        ])
    }

    @Test("an account type decodes from a number or text and encodes as its number")
    func coding() throws {
        #expect(try decode([AccountType].self, #"[5, "8", 5.0, "x", null, 7]"#)
            == [.guard, .siteSupervisor, .guard, .unknown, .unknown, .unknown])
        #expect(try JSONValue(encoding: [AccountType.company, .unknown]) == [3, nil])
    }

    @Test("login types, account status and two-factor status carry the server's numbers")
    func otherEnums() {
        #expect(LoginType.mobile.rawValue == 1)
        #expect(LoginType.email.rawValue == 2)
        #expect(AccountStatus(serverValue: 1) == .active)
        #expect(AccountStatus(serverValue: 2) == .inactive)
        #expect(AccountStatus(serverValue: 0) == .unknown)
        #expect(AccountStatus.allCases.map(\.serverValue) == [1, 2, nil])
        #expect(TwoFactorStatus(serverValue: 1) == .enabled)
        #expect(TwoFactorStatus(serverValue: 2) == .disabled)
        #expect(TwoFactorStatus(serverValue: 3) == .unknown)
        #expect(TwoFactorStatus.allCases.map(\.serverValue) == [1, 2, nil])
        #expect(OTPPurpose.forgotPassword.rawValue == 1)
        #expect(OTPPurpose.verifyOldCredential.rawValue == 2)
        #expect(OTPPurpose.verifyNewCredential.rawValue == 3)
    }
}

@Suite("Permissions")
struct PermissionTests {
    @Test("the enumeration has the 171 keys of the Flutter app, each once")
    func completeness() {
        let rawValues = PermissionKey.allCases.map(\.rawValue)

        #expect(rawValues.count == 171)
        #expect(Set(rawValues).count == 171)
        #expect(rawValues.first == "company_dashboard")
        #expect(rawValues.last == "missed_selfie_send")
        #expect(rawValues.allSatisfy { !$0.isEmpty && $0 == $0.trimmingCharacters(in: .whitespaces) })
    }

    @Test("spellings that look like mistakes are kept exactly")
    func contractSpellings() {
        #expect(PermissionKey.policyList.rawValue == "policy_list")
        #expect(PermissionKey.policyListAlt.rawValue == "policy_List")
        #expect(PermissionKey.policyStatus.rawValue == "policy_status")
        #expect(PermissionKey.policyStatusAlt.rawValue == "status_policy")
        #expect(PermissionKey.incidentReportAddEditResponse.rawValue == "incident_report_add_edit_responce")
        #expect(PermissionKey.accountDeleteRequestList.rawValue == "account_delete_req_list")
        #expect(PermissionKey.profileUpdateRequestList.rawValue == "view_request_profile_list")
        #expect(PermissionKey.profileUpdateRequestManage.rawValue == "request_profile_status_action")
        #expect(PermissionKey.newsStatus.rawValue == "status_news")
        #expect(PermissionKey.announcementStatus.rawValue == "status_announcement")
        #expect(PermissionKey.companyChangesPassword.rawValue == "company_changes_password")
        #expect(PermissionKey.supervisorEmployeeChangesPassword.rawValue == "supervisor_employee_changes_password")
        #expect(PermissionKey(rawValue: "guard_list") == nil)
    }

    @Test("the keys the server seeds itself are all known")
    func seededKeys() {
        let seeded = [
            "grace_setting_view", "grace_setting_update", "site_supervisor_list", "site_supervisor_view",
            "site_supervisor_add", "site_supervisor_update", "site_supervisor_delete",
            "site_supervisor_changes_password", "peer_verification_list", "peer_verification_view",
            "peer_verification_add", "peer_verification_update", "peer_verification_close",
            "missed_selfie_list", "missed_selfie_send",
        ]

        #expect(seeded.allSatisfy { PermissionKey(rawValue: $0) != nil })
    }

    @Test("a permission set trims its keys, drops empty ones and keeps unknown ones")
    func permissionSet() {
        let set = PermissionSet(keys: [" employee_list", "site_list\n", "", "   ", "guard_list", "employee_list"])

        #expect(set.keys == ["employee_list", "site_list", "guard_list"])
        #expect(set.contains(.employeeList))
        #expect(!set.contains(.employeeAdd))
        #expect(set.contains(rawKey: "guard_list"))
        #expect(!set.isEmpty)
        #expect(PermissionSet.empty.isEmpty)
        #expect(PermissionSet([.siteAdd, .siteList]) == PermissionSet(keys: ["site_list", "site_add"]))
    }

    @Test("a permission set decodes leniently and survives being cached")
    func permissionSetCoding() throws {
        #expect(try decode(PermissionSet.self, #"["employee_list", 7, null, {"x":1}, " site_list "]"#)
            == PermissionSet(keys: ["employee_list", "7", "site_list"]))
        #expect(try decode(PermissionSet.self, #"{"message":"Role detail."}"#) == .empty)
        #expect(try decode(PermissionSet.self, "null") == .empty)

        let set = PermissionSet([.siteList, .employeeList])
        let data = try JSONEncoder().encode(set)
        #expect(String(decoding: data, as: UTF8.self) == #"["employee_list","site_list"]"#)
        #expect(try JSONDecoder().decode(PermissionSet.self, from: data) == set)
    }

    @Test("only a company role is limited by its permission keys",
          arguments: AccountType.allCases.filter { $0 != .companyRole })
    func otherAccountTypesAreAllowed(type: AccountType) {
        let access = AccessControl(accountType: type)

        #expect(access.allows(.employeeList))
        #expect(access.allowsAny(of: [.supervisorList, .supervisorRoleList]))
        #expect(access.allowsAny(of: []))
        #expect(access.allowsAll(of: [.employeeList, .employeeAdd]))
    }

    @Test("a company role is allowed exactly what its role lists")
    func companyRole() {
        let access = AccessControl(accountType: .companyRole, permissions: PermissionSet([.employeeList, .supervisorList]))

        #expect(access.allows(.employeeList))
        #expect(!access.allows(.employeeAdd))
        #expect(access.allowsAny(of: [.supervisorList, .supervisorRoleList]))
        #expect(!access.allowsAny(of: [.siteList, .siteAdd]))
        #expect(!access.allowsAny(of: []))
        #expect(access.allowsAll(of: [.employeeList, .supervisorList]))
        #expect(!access.allowsAll(of: [.employeeList, .employeeAdd]))
        #expect(!AccessControl(accountType: .companyRole).allows(.companyDashboard))
    }
}
