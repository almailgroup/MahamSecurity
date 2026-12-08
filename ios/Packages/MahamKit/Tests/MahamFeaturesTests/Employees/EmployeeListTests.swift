import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("Employees: the list")
struct EmployeeListTests {
    @Test("the owner gets every action; the selfie reminder follows the site's setting")
    func ownerActions() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.selfieSettings.set(.success(SelfieReminderSettings(isEnabled: false, siteOverrides: ["s-1": true])))
        harness.employees.pages.set([1: .success(EmployeePage(employees: [EmployeeSample.employee()], total: 1))])
        let model = harness.list()
        #expect(model.canView && model.canAdd && model.canViewDetails)

        await model.start()

        #expect(harness.employees.selfiePermissionSkips.get() == [true])
        let onSite = model.card(for: EmployeeSample.employee())
        #expect(onSite.actions == [.peerVerification, .selfieReminder, .toggleStatus, .edit, .changePassword, .delete])
        #expect(onSite.primaryActions == [.peerVerification, .selfieReminder, .toggleStatus])
        #expect(onSite.secondaryActions == [.edit, .changePassword, .delete])
        #expect(onSite.employeeNumber == "EMP000123" && onSite.isActive && onSite.opensDetails)
        #expect(onSite.toggleTitle == .inActive && onSite.statusTitle == .active)

        // Another site follows the company, which has reminders off; an expired document
        // offers the notification.
        let elsewhere = model.card(for: EmployeeSample.employee(siteID: "s-9", expired: true))
        #expect(elsewhere.actions == [.peerVerification, .documentNotification, .toggleStatus, .edit, .changePassword, .delete])
    }

    @Test("the card reads the email, the notes, the birthday and the nationality, as the Flutter card does")
    func cardLines() async {
        let model = await EmployeeHarness(.company).list()
        let card = model.card(for: EmployeeSample.employee())
        #expect(card.lines == [
            EmployeeCardLine(kind: .email, text: "ali@example.com"),
            EmployeeCardLine(kind: .notes, text: "Night shifts"),
            EmployeeCardLine(kind: .date, text: "1990-05-01"),
            EmployeeCardLine(kind: .nationality, text: "Indian"),
        ])

        var plain = EmployeeSample.employee(email: nil)
        plain.nationalityText = nil
        plain.details?.notes = nil
        plain.details?.dateOfBirth = nil
        let lines = model.card(for: plain).lines
        #expect(lines.map(\.kind) == [.phone, .date, .employeeType])
        #expect(lines.first?.text == "+965 55512345")
        // The join date is stored at midnight in Kuwait.
        #expect(lines[1].text == "2023-01-10")
    }

    @Test("staff get the actions of their permissions")
    func staffActions() async {
        let viewer = await EmployeeHarness(.companyRole, permissions: [.employeeList])
        let viewerModel = viewer.list()
        #expect(viewerModel.canView && !viewerModel.canAdd && !viewerModel.canViewDetails)
        #expect(viewerModel.card(for: EmployeeSample.employee(expired: true)).actions.isEmpty)
        viewerModel.openDetails(EmployeeSample.employee())
        #expect(viewer.pushed.isEmpty)

        let editor = await EmployeeHarness(.companyRole, permissions: [
            .employeeList, .employeeAdd, .employeeView, .employeeUpdate, .expireDocumentNotification, .supervisorEmployeeChangesPassword,
        ])
        let editorModel = editor.list()
        #expect(editorModel.canAdd)
        #expect(editorModel.card(for: EmployeeSample.employee(expired: true)).actions == [
            .documentNotification, .toggleStatus, .edit, .changePassword,
        ])
        #expect(!(await EmployeeHarness(.companyRole)).list().canView)
    }

    @Test("a site supervisor only reads and opens, and never sends a site")
    func siteSupervisor() async {
        let harness = await EmployeeHarness(.siteSupervisor)
        let model = harness.list()
        #expect(model.canView && !model.canAdd && model.canViewDetails)
        #expect(model.card(for: EmployeeSample.employee(expired: true)).actions.isEmpty)

        await model.start()
        #expect(harness.employees.siteReads.get() == 0)
        #expect(harness.employees.selfiePermissionSkips.get().isEmpty)
        let draft = await model.makeFilterDraft()
        #expect(!draft.showsSiteFilter)
        var filters = draft.filters
        filters.siteID = "s-1"
        filters.expiredOnly = true
        await model.apply(EmployeeFilterDraft(filters: filters, sites: [], types: [], showsSiteFilter: false, canClear: false))
        #expect(harness.employees.queries.get().last == EmployeeQuery(expiredOnly: true))
        #expect(!(await EmployeeHarness(.guard)).list().canView)
    }

    @Test("the filters are sent, cleared back to the list's own site, and searched in lower case")
    func filters() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.list(initialSite: SiteOption(id: "s-1", name: "Tower A"))
        await model.start()
        #expect(harness.employees.queries.get().first == EmployeeQuery(siteID: "s-1"))
        #expect(!model.isFilterApplied)

        let draft = await model.makeFilterDraft()
        #expect(!draft.showsSiteFilter && !draft.canClear)
        #expect(draft.types.map(\.id) == ["t-1", "t-2"])
        var filters = draft.filters
        filters.status = .inactive
        filters.employeeTypeID = "t-1"
        filters.expiredOnly = true
        filters.siteID = "s-2"
        await model.apply(EmployeeFilterDraft(filters: filters, sites: draft.sites, types: draft.types, showsSiteFilter: false, canClear: false))
        // A list fixed to a site keeps its site.
        #expect(harness.employees.queries.get().last == EmployeeQuery(activeStatus: 2, siteID: "s-1", employeeTypeID: "t-1", expiredOnly: true))
        #expect(model.isFilterApplied)

        await model.search("  ALI ")
        #expect(harness.employees.queries.get().last?.search == "ali")

        await model.clearFilters()
        #expect(harness.employees.queries.get().last == EmployeeQuery(search: "ali", siteID: "s-1"))
        #expect(!model.isFilterApplied)
    }

    @Test("the company picks a site in the filter and reads its label")
    func siteFilter() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.list()
        var draft = await model.makeFilterDraft()
        #expect(draft.showsSiteFilter)
        draft.filters.siteID = "s-1"
        #expect(draft.siteTitle == "Tower A (a@site.com)")
        draft.filters.employeeTypeID = "t-2"
        #expect(draft.typeTitle == "Supervisor")
        await model.apply(draft)
        #expect(harness.employees.queries.get().last == EmployeeQuery(siteID: "s-1", employeeTypeID: "t-2"))
        #expect(model.isFilterApplied)
    }

    @Test("switching, deleting, reminding and notifying go to the server after the question")
    func actions() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.selfieSettings.set(.success(SelfieReminderSettings(isEnabled: true)))
        let employee = EmployeeSample.employee(expired: true)
        harness.employees.pages.set([1: .success(EmployeePage(employees: [employee, EmployeeSample.employee("g-2")], total: 2))])
        let model = harness.list()
        await model.start()

        let toggle = model.question(for: .toggleStatus, on: employee)
        #expect(toggle?.title == .key(.inactiveEmployee))
        #expect(toggle?.message == .format(.activeInactiveEmployeeDesc, [.key(.inActiveThisEmployee)]))
        #expect(toggle?.confirmTitle == .inActive && toggle?.isDestructive == true)
        #expect(model.question(for: .documentNotification, on: employee)?.message
            == .format(.sendExpiredDocumentNotificationMessage, [.verbatim("Ali Hassan")]))

        await model.perform(.toggleStatus, on: employee)
        #expect(model.list.items.first?.isActive == 2)
        await model.perform(.selfieReminder, on: employee)
        #expect(harness.selfieRequests.sent.get() == [.employee("g-1")])
        #expect(harness.menu.successText == .key(.selfieReminderSentTo, ["Ali Hassan"]))
        await model.perform(.documentNotification, on: employee)
        #expect(harness.menu.successText == .key(.notificationSentSuccessfully))
        await model.perform(.delete, on: employee)
        #expect(model.list.items.map(\.id) == ["g-2"])
        #expect(harness.menu.successText == .key(.employeeDeletedSuccessfully))
        #expect(harness.employees.calls.get() == [.toggle("g-1"), .notify("g-1"), .delete("g-1")])
    }

    @Test("a refused action keeps the row and shows the server's message")
    func refusal() async {
        let harness = await EmployeeHarness(.company)
        harness.employees.pages.set([1: .success(EmployeePage(employees: [EmployeeSample.employee()], total: 1))])
        harness.employees.callOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Has active schedule"))))
        let model = harness.list()
        await model.start()
        await model.perform(.delete, on: EmployeeSample.employee())
        #expect(model.list.items.count == 1)
        #expect(harness.menu.errorText == .verbatim("Has active schedule"))
    }

    @Test("add, edit, details and peer verification open their screens")
    func opening() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.list()
        let employee = EmployeeSample.employee()
        model.add()
        model.openDetails(employee)
        model.open(.edit, for: employee)
        model.open(.peerVerification, for: employee)
        #expect(harness.pushed == [
            .employeeForm(.add),
            .employee(employee),
            .employeeForm(.edit(employeeID: "g-1")),
            .peerVerificationAssign(.forEmployee(id: "g-1", name: "Ali Hassan")),
        ])
    }

    @Test("the list loads again when an employee changed above it")
    func reappearing() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.list()
        await model.start()
        await model.reappeared()
        #expect(harness.employees.queries.get().count == 1)
        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.employees.queries.get().count == 2)
    }
}

@MainActor
@Suite("Employees: setting a password")
struct AccountPasswordTests {
    @Test("without two-factor authentication the user is offered its setup, and the flow ends")
    func needsTwoFactor() async {
        let harness = await EmployeeHarness(.company, twoFactor: .disabled)
        let model = harness.list()
        model.open(.changePassword, for: EmployeeSample.employee())
        #expect(model.passwordGate.step == .needsTwoFactor)
        model.passwordGate.openTwoFactorSetup()
        #expect(model.passwordGate.step == .idle)
        #expect(harness.pushed == [.twoFactorStatus])
    }

    @Test("a correct code opens the password screen; a wrong one is shown and opens nothing")
    func verifyCode() async {
        let harness = await EmployeeHarness(.company, twoFactor: .enabled)
        let gate = harness.list().passwordGate
        gate.begin(AccountPasswordResetArguments(userID: "g-1", name: "Ali Hassan"))
        #expect(gate.step == .askingCode)
        gate.code = "12a3٤5"
        #expect(gate.code == "12345" && !gate.canVerify)
        gate.code = "123456"
        #expect(gate.canVerify)
        await gate.verify()
        #expect(harness.menu.users.calls.get().verifiedCodes == ["123456"])
        #expect(harness.pushed == [.accountPasswordReset(AccountPasswordResetArguments(userID: "g-1", name: "Ali Hassan"))])

        harness.menu.users.verifyFailure.set(.http(HTTPFailure(status: 400, message: "Invalid code")))
        gate.begin(AccountPasswordResetArguments(userID: "g-2", name: "Bilal"))
        gate.code = "000000"
        await gate.verify()
        #expect(harness.pushed.count == 1)
        #expect(harness.menu.errorText == .verbatim("Invalid code"))
        #expect(gate.step == .idle)
    }

    @Test("Verify and Continue stay tappable: a short code or empty passwords say what is missing")
    func incompleteSteps() async {
        let harness = await EmployeeHarness(.company, twoFactor: .enabled)
        let gate = harness.list().passwordGate
        gate.begin(AccountPasswordResetArguments(userID: "g-1", name: "Ali Hassan"))
        gate.code = "123"
        #expect(gate.isVerifyAvailable && gate.codeError == nil)
        await gate.verify()
        #expect(gate.codeError == .key(.pleaseEnterValidVerificationCode))
        #expect(gate.check.firstInvalidField == .code)
        #expect(gate.step == .askingCode)
        #expect(harness.menu.users.calls.get().verifiedCodes.isEmpty)

        let model = harness.passwordReset()
        await model.submit()
        #expect(model.newPasswordError != nil)
        #expect(model.confirmationError != nil)
        #expect(model.check.firstInvalidField == .newPassword)
        #expect(harness.passwords.resets.get().isEmpty)
    }

    @Test("the new password follows the server's rule and must be typed twice")
    func resetForm() async {
        let harness = await EmployeeHarness(.company)
        let model = harness.passwordReset()
        #expect(model.description == .key(.employeeChangePasswordDesc, ["Ali"]))
        #expect(harness.passwordReset(AccountPasswordResetArguments(userID: "x", name: " ")).description
            == .key(.employeeChangePasswordDescGeneric))
        #expect(model.newPasswordError == nil && !model.canSubmit)

        model.newPassword = "weakpass"
        #expect(model.newPasswordError == NewPasswordFailure.invalidPattern.displayText)
        // Any symbol counts, as on the server.
        model.newPassword = "Strong1~pass"
        #expect(model.newPasswordError == nil)
        model.confirmation = "Strong1~pas"
        #expect(model.confirmationError != nil && !model.canSubmit)
        model.confirmation = "Strong1~pass"
        #expect(model.canSubmit)
        model.newPassword = String(repeating: "Aa1!", count: 6)
        #expect(model.newPassword.count == 20)

        model.newPassword = "Strong1~pass"
        await model.submit()
        #expect(harness.passwords.resets.get() == [StubAccountPasswordRepository.Reset(userID: "g-1", password: "Strong1~pass", confirmation: "Strong1~pass")])
        #expect(model.showsCompleted)
        #expect(harness.changes.revision == 1)
        model.acknowledgeCompleted()
        #expect(!model.showsCompleted)
    }

    @Test("a refused password stays on the form with the server's message")
    func resetRefused() async {
        let harness = await EmployeeHarness(.company)
        harness.passwords.outcome.set(.failure(.http(HTTPFailure(status: 403, message: "Account is inactive"))))
        let model = harness.passwordReset()
        model.newPassword = "Strong1~pass"
        model.confirmation = "Strong1~pass"
        await model.submit()
        #expect(!model.showsCompleted)
        #expect(harness.menu.errorText == .verbatim("Account is inactive"))
    }
}
