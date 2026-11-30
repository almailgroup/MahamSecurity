import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Profile answers in the shape `profileController.getProfile` builds for each account type.
enum ProfileFixture {
    static let profilePath = "/api/user/get-profile"

    static let guardProfile = """
    {
      "data": {
        "_id": "665f1c2ab7e4a1d2c3b4a596",
        "name": "Fahad Al-Mutairi",
        "email": "fahad@example.com",
        "mobile": "+965 55512345",
        "profileImage": "profile/665f1c2ab7e4a1d2c3b4a596/photo.jpg",
        "isActive": 1,
        "deletedAt": null,
        "google2faStatus": 1,
        "companyId": "65a0b1c2d3e4f5a6b7c8d9e0",
        "packageId": null,
        "roleId": null,
        "userType": 5,
        "lastLogin": null,
        "walletBalance": 0,
        "location": { "type": "Point", "coordinates": [0, 0] },
        "address": {
          "fullAddress": "Block 4, Street 12, Salmiya",
          "country": "Kuwait",
          "state": "Hawalli",
          "city": "Salmiya",
          "street": "Street 12",
          "zipCode": "22001",
          "displayAddress": "Salmiya, Kuwait"
        },
        "countryId": "64f0a1b2c3d4e5f6a7b8c9d0",
        "stateId": "64f0a1b2c3d4e5f6a7b8c9d1",
        "cityId": "64f0a1b2c3d4e5f6a7b8c9d2",
        "allowedRadius": null,
        "selfieReminderEnabled": null,
        "selfieReminderCount": null,
        "selfieActionTimeoutMinutes": null,
        "selfieWarningUploadMinutes": null,
        "selfieReminderResendCooldownMinutes": null,
        "qrKey": null,
        "qrGeneratedAt": null,
        "qrGeneratedBy": null,
        "language": "ar",
        "createdAt": "2024-06-04T13:55:22.417Z",
        "has2faSecret": true,
        "is2faInconsistent": false,
        "lastSalary": { "_id": "66b2c3d4e5f6a7b8c9d0e1f2", "month": 7, "year": 2025 },
        "guardDetails": {
          "_id": "665f1c2bb7e4a1d2c3b4a599",
          "user": "665f1c2ab7e4a1d2c3b4a596",
          "addedBy": "65a0b1c2d3e4f5a6b7c8d9e0",
          "gender": "male",
          "dateOfBirth": "1990-02-14T00:00:00.000Z",
          "height": "178",
          "weight": "82",
          "language": "Arabic, English",
          "guardType": "65b1c2d3e4f5a6b7c8d9e0f1",
          "joinDate": "2024-06-01T00:00:00.000Z",
          "notes": "Night shifts preferred",
          "guardNumber": "EMP-0042",
          "nationality": "64f0a1b2c3d4e5f6a7b8c9d0",
          "civilId": "290021400123",
          "civilIdExpiryDate": "2027-01-31T00:00:00.000Z",
          "passportNumber": null,
          "passportExpiryDate": null,
          "drivingLicence": "DL-778812",
          "drivingLicenceExpiryDate": "2026-09-30T00:00:00.000Z",
          "presentAddress": {
            "fullAddress": "Block 4, Street 12, Salmiya",
            "country": "Kuwait",
            "state": "Hawalli",
            "city": "Salmiya",
            "street": "Street 12",
            "zipCode": "22001"
          },
          "presentAddressCountryId": "64f0a1b2c3d4e5f6a7b8c9d0",
          "presentAddressStateId": "64f0a1b2c3d4e5f6a7b8c9d1",
          "presentAddressCityId": null,
          "isPresentSameAsPermanent": true,
          "qualification": "Diploma",
          "experience": 6,
          "siteManagementId": "65c2d3e4f5a6b7c8d9e0f1a2",
          "companyId": "65a0b1c2d3e4f5a6b7c8d9e0",
          "leavePolicyId": "65d3e4f5a6b7c8d9e0f1a2b3",
          "activeLeaveAssignmentId": null,
          "weekOffDays": [5, 6],
          "assetReturnEnabled": true,
          "createdAt": "2024-06-04T13:55:23.102Z"
        },
        "attendanceTimezone": "Asia/Kuwait",
        "companyDetails": {
          "_id": "65a0b1c3d3e4f5a6b7c8d9e9",
          "company": "65a0b1c2d3e4f5a6b7c8d9e0",
          "companyName": "Al Hosn Security"
        },
        "guardLeavePolicyVisible": true,
        "notificationCount": 3
      }
    }
    """

    static let companyProfile = """
    {
      "data": {
        "_id": "65a0b1c2d3e4f5a6b7c8d9e0",
        "name": "Al Hosn Security",
        "email": "admin@alhosn.example.com",
        "mobile": "+965 22445566",
        "profileImage": null,
        "expiryDate": "2026-12-31T20:59:59.999Z",
        "isActive": 1,
        "deletedAt": null,
        "google2faStatus": 2,
        "companyId": null,
        "packageId": "64e0a1b2c3d4e5f6a7b8c9aa",
        "guardLimit": 250,
        "siteLimit": 40,
        "roleId": null,
        "userType": 3,
        "lastLogin": "2025-08-01T06:12:44.000Z",
        "walletBalance": 1250.5,
        "location": { "type": "Point", "coordinates": [47.9774, 29.3759] },
        "countryId": "64f0a1b2c3d4e5f6a7b8c9d0",
        "allowedRadius": null,
        "qrKey": null,
        "language": "en",
        "createdAt": "2024-01-12T08:00:00.000Z",
        "has2faSecret": false,
        "is2faInconsistent": false,
        "companyDetails": {
          "_id": "65a0b1c3d3e4f5a6b7c8d9e9",
          "company": "65a0b1c2d3e4f5a6b7c8d9e0",
          "companyName": "Al Hosn Security",
          "address": {
            "fullAddress": "Tower 3, Sharq",
            "country": "Kuwait",
            "state": "Al Asimah",
            "city": "Kuwait City",
            "street": "Ahmad Al Jaber Street",
            "zipCode": "13001"
          },
          "countryId": "64f0a1b2c3d4e5f6a7b8c9d0",
          "stateId": "64f0a1b2c3d4e5f6a7b8c9d3",
          "cityId": "64f0a1b2c3d4e5f6a7b8c9d4",
          "clientNumberPrefix": "AHS",
          "appName": "Al Hosn",
          "logo": "company/65a0b1c2d3e4f5a6b7c8d9e0/logo.png",
          "lightLogo": "company/65a0b1c2d3e4f5a6b7c8d9e0/logo-light.png",
          "favicon": "company/65a0b1c2d3e4f5a6b7c8d9e0/favicon.png",
          "salaryUpdateAt": "2025-07-31T21:00:00.000Z",
          "attendanceTimezone": "Asia/Kuwait",
          "lastScheduleTransferDate": "2025-08-01",
          "lastTaskScheduleDate": "2025-08-01",
          "taskSkipBackfillDone": true,
          "createdAt": "2024-01-12T08:00:01.000Z"
        },
        "notificationCount": 0
      }
    }
    """

    static let companyRoleProfile = """
    {
      "data": {
        "_id": "66c3d4e5f6a7b8c9d0e1f2a3",
        "name": "Mariam Al-Sabah",
        "email": "mariam@alhosn.example.com",
        "mobile": "+965 66778899",
        "profileImage": null,
        "isActive": 1,
        "google2faStatus": 1,
        "companyId": "65a0b1c2d3e4f5a6b7c8d9e0",
        "roleId": "66a1b2c3d4e5f6a7b8c9d0e1",
        "userType": 4,
        "language": "en",
        "createdAt": "2025-02-03T09:30:00.000Z",
        "allowedRadius": null,
        "has2faSecret": false,
        "is2faInconsistent": true,
        "startDate": "2024-01-12T08:00:00.000Z",
        "notificationCount": 12
      }
    }
    """

    static func date(_ text: String) throws -> Date {
        try #require(ServerDate.parse(text))
    }
}

@Suite("User repository")
struct UserRepositoryTests {
    @Test("the profile is fetched with the permission bypass flag and the session token")
    func profileRequest() async throws {
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: [ProfileFixture.profilePath: try Fixture.encrypted(ProfileFixture.guardProfile)]
        )

        _ = try await repository.profile()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.url?.path == ProfileFixture.profilePath)
        #expect(request.url?.query == "isPermission=true")
        #expect(request.bearer == "access-1")
        #expect(request.httpBody == nil)
    }

    @Test("a guard's profile is decoded with its employee record and company")
    func guardProfile() async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: [ProfileFixture.profilePath: try Fixture.encrypted(ProfileFixture.guardProfile)]
        )

        let user = try await repository.profile()

        #expect(user.id == "665f1c2ab7e4a1d2c3b4a596")
        #expect(user.name == "Fahad Al-Mutairi")
        #expect(user.email == "fahad@example.com")
        #expect(user.mobile == "+965 55512345")
        #expect(user.profileImage == "profile/665f1c2ab7e4a1d2c3b4a596/photo.jpg")
        #expect(user.accountType == .guard)
        #expect(user.status == .active)
        #expect(user.twoFactorStatus == .enabled)
        #expect(user.isTwoFactorEnabled)
        #expect(user.hasTwoFactorSecret)
        #expect(!user.isTwoFactorInconsistent)
        #expect(user.companyID == "65a0b1c2d3e4f5a6b7c8d9e0")
        #expect(user.roleID == nil)
        #expect(user.packageID == nil)
        #expect(user.walletBalance == 0)
        #expect(user.location == GeoPoint(longitude: 0, latitude: 0))
        #expect(user.location?.isSet == false)
        #expect(user.address == Address(
            fullAddress: "Block 4, Street 12, Salmiya",
            displayAddress: "Salmiya, Kuwait",
            country: "Kuwait",
            state: "Hawalli",
            city: "Salmiya",
            street: "Street 12",
            zipCode: "22001"
        ))
        #expect(user.countryID == "64f0a1b2c3d4e5f6a7b8c9d0")
        #expect(user.stateID == "64f0a1b2c3d4e5f6a7b8c9d1")
        #expect(user.cityID == "64f0a1b2c3d4e5f6a7b8c9d2")
        #expect(user.allowedRadius == nil)
        #expect(user.selfieReminderEnabled == nil)
        #expect(user.language == "ar")
        #expect(user.createdAt == (try ProfileFixture.date("2024-06-04T13:55:22.417Z")))
        #expect(user.lastLogin == nil)
        #expect(user.attendanceTimezone == "Asia/Kuwait")
        #expect(user.guardLeavePolicyVisible == true)
        #expect(user.notificationCount == 3)
        #expect(user.lastSalary == SalaryPeriod(id: "66b2c3d4e5f6a7b8c9d0e1f2", month: 7, year: 2025))
        #expect(user.companyDetails == CompanyDetails(
            id: "65a0b1c3d3e4f5a6b7c8d9e9",
            companyUserID: "65a0b1c2d3e4f5a6b7c8d9e0",
            companyName: "Al Hosn Security"
        ))
        #expect(user.canReturnAssignedAssets)

        let details = try #require(user.guardDetails)
        #expect(details.id == "665f1c2bb7e4a1d2c3b4a599")
        #expect(details.userID == "665f1c2ab7e4a1d2c3b4a596")
        #expect(details.addedBy == "65a0b1c2d3e4f5a6b7c8d9e0")
        #expect(details.gender == .male)
        #expect(details.dateOfBirth == (try ProfileFixture.date("1990-02-14T00:00:00.000Z")))
        #expect(details.height == "178")
        #expect(details.weight == "82")
        #expect(details.language == "Arabic, English")
        #expect(details.guardTypeID == "65b1c2d3e4f5a6b7c8d9e0f1")
        #expect(details.joinDate == (try ProfileFixture.date("2024-06-01T00:00:00.000Z")))
        #expect(details.notes == "Night shifts preferred")
        #expect(details.guardNumber == "EMP-0042")
        #expect(details.nationalityID == "64f0a1b2c3d4e5f6a7b8c9d0")
        #expect(details.civilID == "290021400123")
        #expect(details.civilIDExpiryDate == (try ProfileFixture.date("2027-01-31T00:00:00.000Z")))
        #expect(details.passportNumber == nil)
        #expect(details.passportExpiryDate == nil)
        #expect(details.drivingLicence == "DL-778812")
        #expect(details.drivingLicenceExpiryDate == (try ProfileFixture.date("2026-09-30T00:00:00.000Z")))
        #expect(details.presentAddress?.city == "Salmiya")
        #expect(details.presentAddress?.displayAddress == nil)
        #expect(details.presentAddressCountryID == "64f0a1b2c3d4e5f6a7b8c9d0")
        #expect(details.presentAddressStateID == "64f0a1b2c3d4e5f6a7b8c9d1")
        #expect(details.presentAddressCityID == nil)
        #expect(details.isPresentSameAsPermanent)
        #expect(details.qualification == "Diploma")
        #expect(details.experience == 6)
        #expect(details.siteManagementID == "65c2d3e4f5a6b7c8d9e0f1a2")
        #expect(details.companyID == "65a0b1c2d3e4f5a6b7c8d9e0")
        #expect(details.leavePolicyID == "65d3e4f5a6b7c8d9e0f1a2b3")
        #expect(details.activeLeaveAssignmentID == nil)
        #expect(details.weekOffDays == [5, 6])
        #expect(details.assetReturnEnabled)
        #expect(details.createdAt == (try ProfileFixture.date("2024-06-04T13:55:23.102Z")))
    }

    @Test("a company's profile is decoded with its whole company record")
    func companyProfile() async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: [ProfileFixture.profilePath: try Fixture.encrypted(ProfileFixture.companyProfile)]
        )

        let user = try await repository.profile()

        #expect(user.accountType == .company)
        #expect(user.twoFactorStatus == .disabled)
        #expect(!user.isTwoFactorEnabled)
        #expect(!user.hasTwoFactorSecret)
        #expect(user.companyID == nil)
        #expect(user.packageID == "64e0a1b2c3d4e5f6a7b8c9aa")
        #expect(user.guardLimit == 250)
        #expect(user.siteLimit == 40)
        #expect(user.expiryDate == (try ProfileFixture.date("2026-12-31T20:59:59.999Z")))
        #expect(user.lastLogin == (try ProfileFixture.date("2025-08-01T06:12:44.000Z")))
        #expect(user.walletBalance == 1250.5)
        #expect(user.location == GeoPoint(longitude: 47.9774, latitude: 29.3759))
        #expect(user.location?.isSet == true)
        #expect(user.address == nil)
        #expect(user.attendanceTimezone == nil)
        #expect(user.guardDetails == nil)
        #expect(!user.canReturnAssignedAssets)
        #expect(user.notificationCount == 0)

        let company = try #require(user.companyDetails)
        #expect(company.id == "65a0b1c3d3e4f5a6b7c8d9e9")
        #expect(company.companyUserID == "65a0b1c2d3e4f5a6b7c8d9e0")
        #expect(company.companyName == "Al Hosn Security")
        #expect(company.address?.street == "Ahmad Al Jaber Street")
        #expect(company.countryID == "64f0a1b2c3d4e5f6a7b8c9d0")
        #expect(company.stateID == "64f0a1b2c3d4e5f6a7b8c9d3")
        #expect(company.cityID == "64f0a1b2c3d4e5f6a7b8c9d4")
        #expect(company.clientNumberPrefix == "AHS")
        #expect(company.appName == "Al Hosn")
        #expect(company.logo == "company/65a0b1c2d3e4f5a6b7c8d9e0/logo.png")
        #expect(company.lightLogo == "company/65a0b1c2d3e4f5a6b7c8d9e0/logo-light.png")
        #expect(company.favicon == "company/65a0b1c2d3e4f5a6b7c8d9e0/favicon.png")
        #expect(company.salaryUpdateAt == (try ProfileFixture.date("2025-07-31T21:00:00.000Z")))
        #expect(company.attendanceTimezone == "Asia/Kuwait")
        #expect(company.lastScheduleTransferDate == "2025-08-01")
        #expect(company.lastTaskScheduleDate == "2025-08-01")
        #expect(company.taskSkipBackfillDone == true)
        #expect(company.createdAt == (try ProfileFixture.date("2024-01-12T08:00:01.000Z")))
    }

    @Test("a company role's profile carries its role and the company's start date")
    func companyRoleProfile() async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: [ProfileFixture.profilePath: try Fixture.encrypted(ProfileFixture.companyRoleProfile)]
        )

        let user = try await repository.profile()

        #expect(user.accountType == .companyRole)
        #expect(user.roleID == "66a1b2c3d4e5f6a7b8c9d0e1")
        #expect(user.companyID == "65a0b1c2d3e4f5a6b7c8d9e0")
        #expect(user.companyStartDate == (try ProfileFixture.date("2024-01-12T08:00:00.000Z")))
        #expect(user.isTwoFactorEnabled)
        #expect(user.isTwoFactorInconsistent)
        #expect(user.attendanceTimezone == nil)
        #expect(user.companyDetails == nil)
        #expect(user.notificationCount == 12)
    }

    @Test("a profile that is not an object is an unreadable response")
    func profileNotAnObject() async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: [ProfileFixture.profilePath: try Fixture.encrypted(#"{"data":"none"}"#)]
        )

        do {
            _ = try await repository.profile()
            Issue.record("Expected the call to fail.")
        } catch let error as APIError {
            guard case .invalidResponse(.undecodable) = error else {
                Issue.record("Unexpected error \(error).")
                return
            }
        }
    }

    @Test("the permission list is read as trimmed keys")
    func rolePermissions() async throws {
        let body = #"{"message":"Role detail.","data":["employee_list"," site_list ","policy_List","guard_list","",null,7]}"#
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: ["/api/role/permission-list": try Fixture.encrypted(body)]
        )

        let permissions = try await repository.rolePermissions()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.url?.path == "/api/role/permission-list")
        #expect(request.url?.query == nil)
        #expect(request.bearer == "access-1")
        #expect(permissions.keys == ["employee_list", "site_list", "policy_List", "guard_list", "7"])
        #expect(permissions.contains(.employeeList))
        #expect(permissions.contains(.siteList))
        #expect(permissions.contains(.policyListAlt))
        #expect(!permissions.contains(.policyList))
        #expect(permissions.contains(rawKey: "guard_list"))
    }

    @Test("a role without permissions answers with an empty list")
    func noRolePermissions() async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: ["/api/role/permission-list": try Fixture.encrypted(#"{"message":"Role detail.","data":[]}"#)]
        )

        #expect(try await repository.rolePermissions() == .empty)
    }

    @Test("an account type that may not ask for permissions gets the server's 406")
    func rolePermissionsRefused() async throws {
        let body = #"{"error":"Access denied. Required roles: [SUB_ADMIN, COMPANY_ROLE], but your role is: COMPANY"}"#
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: ["/api/role/permission-list": Fixture.plain(body, status: 406)]
        )

        await #expect(throws: APIError.http(HTTPFailure(
            status: 406,
            message: "Access denied. Required roles: [SUB_ADMIN, COMPANY_ROLE], but your role is: COMPANY"
        ))) {
            try await repository.rolePermissions()
        }
    }

    @Test("changing the password posts the three passwords")
    func changePassword() async throws {
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: ["/api/user/auth/change-password": try Fixture.encrypted(#"{"message":"Password updated successfully."}"#)]
        )

        try await repository.changePassword(current: "Sample#Pass1", new: "Sample#Pass2", confirmation: "Sample#Pass2")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == "/api/user/auth/change-password")
        #expect(request.bearer == "access-1")
        #expect(try Fixture.decryptedBody(of: request) == [
            "currentPassword": "Sample#Pass1",
            "newPassword": "Sample#Pass2",
            "confirmPassword": "Sample#Pass2",
        ])
    }

    @Test("a wrong current password and a reused password keep their statuses", arguments: [400, 409])
    func changePasswordRefused(status: Int) async throws {
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: ["/api/user/auth/change-password": Fixture.plain(#"{"error":"Refused."}"#, status: status)]
        )

        await #expect(throws: APIError.http(HTTPFailure(status: status, message: "Refused."))) {
            try await repository.changePassword(current: "Sample#Pass1", new: "Sample#Pass2", confirmation: "Sample#Pass2")
        }
    }

    @Test("generating a two-factor secret is a PUT without a body")
    func generateTwoFactorSecret() async throws {
        let body = #"{"message":"Google 2fa generated successfully.","data":{"data_url":"data:image/png;base64,iVBORw0KGgo=","secret":"JBSWY3DPEHPK3PXP"}}"#
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: ["/api/user/auth/generate-google-2fa": try Fixture.encrypted(body)]
        )

        let setup = try await repository.generateTwoFactorSecret()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "PUT")
        #expect(request.url?.path == "/api/user/auth/generate-google-2fa")
        #expect(request.bearer == "access-1")
        #expect(request.httpBody == nil)
        #expect(setup.secret == "JBSWY3DPEHPK3PXP")
        #expect(setup.qrCodeDataURL == "data:image/png;base64,iVBORw0KGgo=")
        #expect(setup.qrCodeImageData == Data([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))
        #expect(!"\(setup)".contains("JBSWY3DPEHPK3PXP"))
        #expect(!String(reflecting: setup).contains("JBSWY3DPEHPK3PXP"))
    }

    @Test("a setup answer without a readable QR code has no image")
    func twoFactorSetupWithoutImage() throws {
        let setup = try JSONDecoder().decode(TwoFactorSetup.self, from: Data(#"{"data_url":"https://example.test/qr.png"}"#.utf8))

        #expect(setup.secret == nil)
        #expect(setup.qrCodeImageData == nil)
        #expect(TwoFactorSetup(qrCodeDataURL: nil, secret: nil).qrCodeImageData == nil)
    }

    @Test("toggling two-factor puts the trimmed code")
    func toggleTwoFactor() async throws {
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: ["/api/user/auth/google-2fa-check": try Fixture.encrypted(#"{"message":"Google 2fa enabled successfully."}"#)]
        )

        try await repository.toggleTwoFactor(code: " 654321 ")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "PUT")
        #expect(request.url?.path == "/api/user/auth/google-2fa-check")
        #expect(request.bearer == "access-1")
        #expect(try Fixture.decryptedBody(of: request) == ["otp": "654321"])
    }

    @Test("verifying a two-factor code posts it and changes nothing else")
    func verifyTwoFactorCode() async throws {
        let (repository, transport) = try RepositoryFixture.userRepository(
            routes: ["/api/user/auth/google-2fa-verify": try Fixture.encrypted(#"{"message":"OTP verified successfully."}"#)]
        )

        try await repository.verifyTwoFactorCode("654321")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == "/api/user/auth/google-2fa-verify")
        #expect(try Fixture.decryptedBody(of: request) == ["otp": "654321"])
    }

    @Test("a wrong authenticator code is the server's 400")
    func wrongAuthenticatorCode() async throws {
        let refused = Fixture.plain(#"{"error":"Invalid Google 2FA OTP."}"#, status: 400)
        let (repository, _) = try RepositoryFixture.userRepository(
            routes: ["/api/user/auth/google-2fa-check": refused, "/api/user/auth/google-2fa-verify": refused]
        )
        let expected = APIError.http(HTTPFailure(status: 400, message: "Invalid Google 2FA OTP."))

        await #expect(throws: expected) { try await repository.toggleTwoFactor(code: "000000") }
        await #expect(throws: expected) { try await repository.verifyTwoFactorCode("000000") }
    }
}
