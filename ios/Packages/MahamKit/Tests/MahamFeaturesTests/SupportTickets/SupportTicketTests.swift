import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Support tickets: rules")
struct SupportTicketRulesTests {
    private func viewer(_ type: AccountType, id: String = "me", roleID: String? = nil, permissions: [PermissionKey] = []) -> SupportTicketRules.Viewer {
        SupportTicketRules.Viewer(type: type, id: id, roleID: roleID, access: AccessControl(accountType: type, permissions: PermissionSet(permissions)))
    }

    @Test("field staff always see the conversation; the company its own tickets, and the others once reviewed")
    func showChat() {
        #expect(SupportTicketRules.canShowChat(reviewStatus: 0, ticketUserType: 5, viewer: .guard))
        #expect(SupportTicketRules.canShowChat(reviewStatus: 0, ticketUserType: 3, viewer: .companyRole))
        #expect(!SupportTicketRules.canShowChat(reviewStatus: 0, ticketUserType: 5, viewer: .company))
        #expect(SupportTicketRules.canShowChat(reviewStatus: 1, ticketUserType: 5, viewer: .company))
        #expect(SupportTicketRules.canShowChat(reviewStatus: nil, ticketUserType: 5, viewer: .company))
    }

    @Test("the creator of a guard's ticket stays on the far side for the company")
    func sides() {
        #expect(!SupportTicketRules.isOnViewerSide(messageUserType: 5, viewerUserType: 3, ticketCreatorUserType: 5))
        #expect(SupportTicketRules.isOnViewerSide(messageUserType: 4, viewerUserType: 3, ticketCreatorUserType: 5))
        #expect(SupportTicketRules.isOnViewerSide(messageUserType: 5, viewerUserType: 5, ticketCreatorUserType: 5))
        #expect(SupportTicketRules.isOnViewerSide(messageUserType: 4, viewerUserType: 3, ticketCreatorUserType: 3))
        #expect(!SupportTicketRules.isOnViewerSide(messageUserType: 1, viewerUserType: 3, ticketCreatorUserType: 3))
    }

    @Test("the owner closes and writes until the ticket is approved; an assignee always writes")
    func ownerAndAssignee() {
        var ticket = SupportSample.ticket(review: .pendingReview)
        #expect(SupportTicketRules.canClose(ticket, viewer: viewer(.company)))
        ticket.reviewStatus = SupportTicketReviewStatus.approved.rawValue
        #expect(!SupportTicketRules.canClose(ticket, viewer: viewer(.company)))
        #expect(!SupportTicketRules.canSend(ticket, viewer: viewer(.company)))

        ticket.assignType = SupportTicketAssignType.role.rawValue
        ticket.assignToRoleID = "role-1"
        #expect(SupportTicketRules.canSend(ticket, viewer: viewer(.companyRole, roleID: "role-1")))
        #expect(!SupportTicketRules.canSend(ticket, viewer: viewer(.companyRole, roleID: "role-2")))
        ticket.assignToUserIDs = ["someone"]
        #expect(!SupportTicketRules.canSend(ticket, viewer: viewer(.companyRole, roleID: "role-1")))
        #expect(SupportTicketRules.canSend(ticket, viewer: viewer(.companyRole, id: "someone")))

        ticket.status = SupportTicketStatus.closed.rawValue
        #expect(!SupportTicketRules.canSend(ticket, viewer: viewer(.companyRole, id: "someone")))
    }

    @Test("a Company role writes on a guard's ticket and closes with the permissions; a site supervisor as the assignee")
    func staff() {
        var ticket = SupportSample.ticket(review: .escalated)
        #expect(!SupportTicketRules.canSend(ticket, viewer: viewer(.companyRole)))
        #expect(SupportTicketRules.canSend(ticket, viewer: viewer(.companyRole, permissions: [.supervisorSupportTicketSendMessage])))
        #expect(!SupportTicketRules.canClose(ticket, viewer: viewer(.companyRole)))
        #expect(SupportTicketRules.canClose(ticket, viewer: viewer(.companyRole, permissions: [.supervisorSupportTicketClose])))
        ticket.assignToSiteSupervisorID = "me"
        #expect(SupportTicketRules.canClose(ticket, viewer: viewer(.siteSupervisor)))
        #expect(!SupportTicketRules.canClose(ticket, viewer: viewer(.guard)))
        // An escalated ticket with an assignee is view-only for the owner.
        #expect(!SupportTicketRules.canSend(ticket, viewer: viewer(.company)))
    }

    @Test("Assigned To reads the role while the review waits, then the assignee")
    func assignedTo() {
        var ticket = SupportSample.ticket(review: .pendingReview)
        #expect(SupportTicketRules.assignedToLabel(ticket) == .key(.pendingApproval))
        ticket.assignToRoleData = SupportAssignee(roleName: "Ops")
        #expect(SupportTicketRules.assignedToLabel(ticket) == .verbatim("Ops"))
        ticket.reviewStatus = SupportTicketReviewStatus.approved.rawValue
        ticket.assignToRoleData = nil
        ticket.assignToSiteSupervisorData = SupportAssignee(name: "Omar")
        #expect(SupportTicketRules.assignedToLabel(ticket) == .joined([.key(.siteSupervisor), .verbatim(": Omar")]))
        ticket.assignedTo = "Site Supervisor: Omar"
        #expect(SupportTicketRules.assignedToLabel(ticket) == .verbatim("Site Supervisor: Omar"))
    }
}

@Suite("Support tickets: the support screen and the lists")
@MainActor
struct SupportTicketListTests {
    @Test("the owner sees the admin list and the managed lists; a Company role needs the list permission for the managed ones")
    func categories() async {
        let owner = await SupportHarness(.company)
        let staff = await SupportHarness(.companyRole)
        let supervisor = await SupportHarness(.siteSupervisor)
        let guardUser = await SupportHarness(.guard)
        func model(_ harness: SupportHarness) -> SupportTicketCategoriesModel {
            SupportTicketCategoriesModel(session: harness.menu.session, navigation: harness.menu.navigation, counts: harness.menu.counts)
        }

        #expect(model(owner).categories.map(\.id) == ["admin", "employee", "siteManagement", "siteSupervisor"])
        #expect(model(staff).categories.map(\.id) == ["admin"])
        #expect(model(supervisor).categories.map(\.arguments) == [
            SupportTicketListArguments(listScope: "own"),
            SupportTicketListArguments(filterUserType: 5, listScope: "assigned"),
        ])
        #expect(!model(guardUser).showsCategories)

        let owners = model(owner)
        owners.open(owners.categories[0])
        #expect(owner.menu.pushed == [.supportTicketList(SupportTicketListArguments(adminTickets: true))])
    }

    @Test("the admin list asks for the company's tickets; the owner raises tickets there and exports")
    func adminList() async {
        let harness = await SupportHarness(.company)
        harness.tickets.page.set(.success(SupportTicketPage(tickets: [SupportSample.ticket(creator: .company, review: nil)], total: 1)))
        let model = harness.list(SupportTicketListArguments(adminTickets: true))

        await model.start()

        #expect(harness.tickets.queries.get().first == SupportTicketListQuery(userType: "3,4"))
        #expect(model.title == .key(.admin))
        #expect(model.canCreate)
        #expect(model.canExport)
        #expect(!model.showsReviewStatus)
        model.create()
        #expect(harness.menu.pushed == [.supportTicketForm])
    }

    @Test("a Company role without the list permission is turned away from a guard's tickets")
    func denied() async {
        let harness = await SupportHarness(.companyRole)
        let model = harness.list(SupportTicketListArguments(filterUserType: 5))

        await model.start()

        #expect(!model.canView)
        #expect(harness.tickets.queries.get().isEmpty)
    }

    @Test("the owner's card of a guard's ticket shows the number, the assignee, the review and the creator")
    func card() async {
        let harness = await SupportHarness(.company)
        let model = harness.list(SupportTicketListArguments(filterUserType: 5))

        let card = model.card(for: SupportSample.ticket(review: .escalated, canApprove: true))

        #expect(model.title == .joined([.key(.employee), .verbatim(" "), .key(.supportTicket)]))
        #expect(card.subject == "Gate broken")
        #expect(card.message == "The gate does not close")
        // In the company's zone, Kuwait, it is already the 15th.
        #expect(card.date == "15 Nov, 2023")
        #expect(card.ticketNo == "1733")
        #expect(card.reviewStatus == .escalated)
        #expect(card.createdByLabel == .format(.createdBy, [.key(.employee)]))
        #expect(card.createdByName == "Fahad")
        #expect(card.status == .pending)
        #expect(card.canApprove)
        #expect(card.showsHistory)
        #expect(card.canOpenChat)
        #expect(!model.canCreate)
    }

    @Test("a guard's own card is plain; a guard raises tickets but does not export")
    func guardCard() async {
        let harness = await SupportHarness(.guard)
        harness.tickets.page.set(.success(SupportTicketPage(tickets: [SupportSample.ticket()], total: 1)))
        let model = harness.list(nil)
        await model.start()

        let card = model.card(for: SupportSample.ticket())

        #expect(card.ticketNo == nil)
        #expect(card.assignedTo == nil)
        #expect(card.createdByLabel == nil)
        #expect(!card.showsHistory)
        #expect(card.canOpenChat)
        #expect(model.canCreate)
        #expect(!model.canExport)
        model.open(SupportSample.ticket())
        #expect(harness.menu.pushed == [.supportTicket(SupportSample.ticket())])
    }

    @Test("the filters are sent; the owner filters a managed list by the review too")
    func filters() async {
        let harness = await SupportHarness(.company)
        let model = harness.list(SupportTicketListArguments(filterUserType: 8))
        await model.start()

        var draft = model.makeFilterDraft()
        #expect(draft.showsReviewStatus)
        draft.status = .closed
        draft.reviewStatus = .approved
        await model.apply(draft)

        #expect(harness.tickets.queries.get().last == SupportTicketListQuery(userType: "8", status: .closed, reviewStatus: .approved))
        #expect(model.isFilterApplied)
        await model.clearFilters()
        #expect(harness.tickets.queries.get().last == SupportTicketListQuery(userType: "8"))
    }

    @Test("a status changed in a conversation updates the card; a raised ticket reloads the list")
    func changes() async {
        let harness = await SupportHarness(.guard)
        harness.tickets.page.set(.success(SupportTicketPage(tickets: [SupportSample.ticket()], total: 1)))
        let model = harness.list(nil)
        await model.start()

        harness.changes.recordStatus(.responded, ticketID: "t-1")
        await model.reappeared()
        #expect(model.list.items.first?.ticketStatus == .responded)
        #expect(harness.tickets.queries.get().count == 1)

        harness.changes.recordListChange()
        await model.reappeared()
        #expect(harness.tickets.queries.get().count == 2)
    }
}

@Suite("Support tickets: approval and history")
@MainActor
struct SupportTicketAssignTests {
    @Test("a guard's ticket goes to a role, its site supervisor or the site; the original role is chosen")
    func approveRole() async {
        let harness = await SupportHarness(.company)
        harness.tickets.roleList.set([AssignableRole(id: "r-1", roleName: "Ops"), AssignableRole(id: "r-2", roleName: "HR", hasSupportPermission: false)])
        harness.tickets.memberLists.set(["r-1": [RoleMember(id: "m-1", name: "Mona")]])
        var ticket = SupportSample.ticket()
        ticket.assignToRoleID = "r-1"
        ticket.assignToRoleData = SupportAssignee(roleName: "Ops")
        ticket.assignmentNotes = " check "
        let model = SupportTicketAssignModel(ticket: ticket, messages: harness.menu.messages, tickets: harness.tickets)

        await model.start()

        #expect(model.assignTypes == [.role, .siteSupervisor, .siteManagement])
        #expect(model.title == .approveTicket)
        #expect(model.selectedRole?.id == "r-1")
        #expect(model.members.map(\.id) == ["m-1"])
        model.toggleMember(id: "m-1")
        await model.submit()

        #expect(harness.tickets.approvals.get() == [SupportTicketAssignment(ticketID: "t-1", assignType: .role, assignTo: "r-1", notes: "check", memberIDs: ["m-1"])])
        #expect(model.isFinished)
        #expect(harness.notice == .key(.approveTicketSuccess))

        await model.selectRole(id: "r-2")
        #expect(model.roleLacksPermission)
        #expect(!model.canSubmit)
    }

    @Test("an escalated ticket is reassigned; a site needs choosing when there are several")
    func reassignSite() async {
        let harness = await SupportHarness(.company)
        harness.tickets.sites.set(ComplaintSiteOptions(sites: [ComplaintAssignee(id: "s-1", name: "A"), ComplaintAssignee(id: "s-2", name: "B")]))
        let model = SupportTicketAssignModel(
            ticket: SupportSample.ticket(creator: .siteSupervisor, review: .escalated),
            messages: harness.menu.messages,
            tickets: harness.tickets
        )
        await model.start()

        #expect(model.assignTypes == [.role, .siteManagement])
        await model.selectAssignType(.siteManagement)
        #expect(model.choosesSite)
        await model.submit()
        #expect(model.assigneeError == .key(.pleaseSelectSiteManagement))

        model.selectSite(id: "s-2")
        await model.submit()
        #expect(harness.tickets.assignments.get() == [SupportTicketAssignment(ticketID: "t-1", assignType: .siteManagement, assignTo: "s-2", notes: "")])
        #expect(harness.notice == .key(.assignTicketSuccess))
    }

    @Test("without a role chosen the approval asks for one")
    func needsRole() async {
        let harness = await SupportHarness(.company)
        let model = SupportTicketAssignModel(ticket: SupportSample.ticket(creator: .siteManagement), messages: harness.menu.messages, tickets: harness.tickets)
        await model.start()

        await model.submit()

        #expect(model.assigneeError == .key(.pleaseSelectSupervisorRole))
        #expect(model.check.firstInvalidField == .assignee && harness.tickets.approvals.get().isEmpty)
        #expect(model.assignTypes == [.role])
        #expect(model.showsAssignTypes)
    }

    @Test("history steps read their own text, or the Flutter texts with the assignee")
    func history() {
        let clock = CompanyClock(timeZoneName: "UTC")
        let approved = SupportTicketHistoryModel.row(
            SupportTicketHistoryEntry(action: "approved", actionBy: SupportPerson(name: "Acme"), actionAssign: SupportAssignee(name: "Ops", type: "role"), createdAt: Date(timeIntervalSince1970: 1_700_000_000)),
            index: 0,
            clock: clock
        )
        let escalated = SupportTicketHistoryModel.row(SupportTicketHistoryEntry(action: "ESCALATED", notes: "late"), index: 1, clock: clock)
        let custom = SupportTicketHistoryModel.row(SupportTicketHistoryEntry(action: "CLOSED", description: "Done by hand"), index: 2, clock: clock)

        #expect(approved.title == .key(.ticketApprovedHistory))
        #expect(approved.description == .key(.ticketApprovedHistoryDesc, ["Ops (role)"]))
        #expect(approved.footer == "Acme  |  14 Nov 2023, 10:13 PM")
        #expect(approved.tone == .success)
        #expect(escalated.notes == "late")
        #expect(escalated.footer == "System  |  -")
        #expect(custom.description == .verbatim("Done by hand"))
    }
}

@Suite("Support tickets: raising one")
@MainActor
struct SupportTicketFormTests {
    @Test("a guard needs a title, a message and a role; the files go to the support folder")
    func create() async {
        let harness = await SupportHarness(.guard)
        // Two roles, so that one must be chosen; a single role is chosen by itself.
        harness.tickets.roleList.set([AssignableRole(id: "r-1", roleName: "Ops"), AssignableRole(id: "r-2", roleName: "HR")])
        harness.uploads.outcome.set(.success(UploadedFile(key: "support/a.jpg")))
        harness.menu.navigation.push(.supportTicketForm)
        let model = harness.form()
        await model.start()

        #expect(model.requiresRole)
        #expect(model.titleError == nil)
        model.setTitle("Gate")
        #expect(model.titleError == .key(.minimumMinlengthCharactersRequired, ["5"]))
        model.setTitle("Gate broken")
        model.setMessage("The gate does not close at night.")
        #expect(!model.canSubmit)
        model.selectRole(id: "r-1")
        model.addFiles([PickedFile(fileName: "a.jpg", contentType: "image/jpeg", data: Data([1])), PickedFile(fileName: "a.gif", contentType: "image/gif", data: Data([1]))])
        #expect(model.files.count == 1)
        #expect(harness.notice == .key(.filesUnsupportedTypeDesc))
        #expect(model.canSubmit)

        await model.submit()

        #expect(harness.uploads.requests.get().map(\.folder) == ["support"])
        #expect(harness.tickets.created.get() == [SupportTicketDraft(
            subject: "Gate broken", message: "The gate does not close at night.", mediaMessage: ["support/a.jpg"], assignToRoleID: "r-1"
        )])
        #expect(harness.menu.pushed.isEmpty)
        #expect(harness.changes.listRevision == 1)
    }

    @Test("an early tap on Submit shows every missing field, goes to the first and sends nothing")
    func submitShowsWhatIsMissing() async {
        let harness = await SupportHarness(.guard)
        harness.tickets.roleList.set([AssignableRole(id: "r-1", roleName: "Ops"), AssignableRole(id: "r-2", roleName: "HR")])
        let model = harness.form()
        await model.start()
        #expect(model.roleError == nil)

        await model.submit()

        #expect(harness.tickets.created.get().isEmpty)
        #expect(model.check.firstInvalidField == .title)
        #expect(model.titleError == .key(.errorExtraInputRequired))
        #expect(model.messageError == .key(.errorExtraInputRequired))
        #expect(model.roleError == .key(.roleIsRequired))
        model.setTitle("Gate broken")
        model.setMessage("The gate does not close at night.")
        await model.submit()
        #expect(model.check.firstInvalidField == .role && harness.tickets.created.get().isEmpty)
        model.selectRole(id: "r-2")
        #expect(model.roleError == nil && model.canSubmit)
    }

    @Test("the owner raises a ticket to the admin without a role")
    func owner() async {
        let harness = await SupportHarness(.company)
        let model = harness.form()
        await model.start()

        model.setTitle("Billing help")
        model.setMessage("Please check our invoice.")
        await model.submit()

        #expect(!model.requiresRole)
        #expect(harness.tickets.created.get().first?.assignToRoleID == "")
    }
}

@Suite("Support tickets: the conversation")
@MainActor
struct SupportTicketConversationTests {
    @Test("from a list the viewer's rights are known; messages load newest first and show oldest first")
    func fromList() async {
        let harness = await SupportHarness(.guard)
        harness.tickets.messagePages.set(.success(SupportMessagePage(messages: [
            SupportSample.message("c-2", text: "Answer", from: .company, at: 1_700_000_100),
            SupportSample.message("c-1", text: "Question", from: .guard),
        ])))
        let model = harness.conversation(SupportSample.ticket())

        await model.start()

        #expect(harness.socket.payloads(of: SupportTicketEvent.join) == [["ticketId": "t-1"]])
        #expect(harness.tickets.messageRequests.get() == [1])
        #expect(model.footer == .composer)
        #expect(model.rows.map(\.text) == ["Question", "Answer"])
        #expect(model.rows.map(\.isOnViewerSide) == [true, false])
        #expect(model.rows.first?.dayHeader != nil)
        #expect(model.title == "Gate broken")
        #expect(model.shownStatus == .pending)
    }

    @Test("from a notification the ticket is read to know whether the viewer may write and close")
    func fromNotification() async {
        let harness = await SupportHarness(.company)
        harness.tickets.details.set(.success(SupportSample.ticket(creator: .guard, status: .responded, review: .escalated)))
        harness.tickets.messagePages.set(.success(SupportMessagePage(messages: [SupportSample.message("c-1", text: "Hi", from: .guard)])))
        let model = harness.conversation(SupportTicketArguments(ticketID: "t-1", requesterType: 3))

        #expect(model.footer == .none)
        await model.start()

        #expect(model.accessReady)
        #expect(model.mayWrite)
        #expect(model.showsCloseAction)
        #expect(model.status == .responded)
        #expect(model.creatorType == 5)

        // A guard answers an open ticket at once; the ticket is still read for the rest.
        let guardUser = await SupportHarness(.guard)
        let guardModel = guardUser.conversation(SupportTicketArguments(ticketID: "t-1", status: 1, requesterType: 5))
        #expect(guardModel.mayWrite)
        #expect(guardModel.accessReady)
        #expect(!guardUser.conversation(SupportTicketArguments(ticketID: "t-1", status: 0, requesterType: 5)).mayWrite)
    }

    @Test("a view-only ticket says so; a closed one offers a guard to open it again")
    func footers() async {
        let owner = await SupportHarness(.company)
        owner.tickets.messagePages.set(.success(SupportMessagePage(messages: [SupportSample.message("c-1", text: "Hi", from: .guard)])))
        let viewOnly = owner.conversation(SupportSample.ticket(review: .approved))
        await viewOnly.start()
        #expect(viewOnly.footer == .viewOnly)

        let guardUser = await SupportHarness(.guard)
        guardUser.tickets.messagePages.set(.success(SupportMessagePage(messages: [SupportSample.message("c-1", text: "Hi", from: .guard)])))
        let closed = guardUser.conversation(SupportSample.ticket(status: .closed))
        await closed.start()
        #expect(closed.footer == .openAgain)
        closed.openAgain()
        #expect(closed.footer == .composer)
    }

    @Test("a live answer from the company marks the ticket responded; the copy of a sent message is not shown twice")
    func live() async {
        let harness = await SupportHarness(.guard)
        let model = harness.conversation(SupportSample.ticket())
        await model.start()

        harness.socket.deliver(SupportTicketEvent.newMessage, ["ticketObj": [
            "_id": "c-9", "message": "On it", "createdAt": "2023-11-14T22:13:20.000Z", "userData": ["name": "Acme", "userType": 3],
        ]])
        #expect(model.messages.map(\.id) == ["c-9"])
        #expect(model.status == .responded)
        #expect(harness.changes.statuses["t-1"] == .responded)

        model.text = "Thanks"
        await model.send()
        #expect(harness.tickets.sent.get() == [SupportMessageDraft(ticketID: "t-1", type: .text, message: "Thanks")])
        harness.socket.deliver(SupportTicketEvent.newMessage, ["ticketObj": [
            "_id": "c-10", "message": "Thanks", "createdAt": "2023-11-14T22:13:21.000Z", "userData": ["name": "sara ahmed", "userType": 5],
        ]])
        // The copy of one's own message is dropped before it could change the status.
        #expect(model.messages.count == 2)
        #expect(model.status == .responded)

        harness.socket.deliver(SupportTicketEvent.closed, ["ticketId": "t-1"])
        #expect(model.status == .closed)

        model.close()
        #expect(harness.socket.payloads(of: SupportTicketEvent.leave) == [["ticketId": "t-1"]])
        #expect(!harness.socket.handledEvents.contains(SupportTicketEvent.newMessage))
    }

    @Test("the ticket's room is joined again on every new connection until the screen closes")
    func rejoins() async {
        let harness = await SupportHarness(.guard)
        let model = harness.conversation(SupportSample.ticket())
        await model.start()

        harness.socket.establish()
        model.close()
        harness.socket.establish()

        #expect(harness.socket.payloads(of: SupportTicketEvent.join).count == 2)
    }

    @Test("without a connection the room is joined again and the user asked to retry")
    func offline() async {
        let harness = await SupportHarness(.guard)
        let model = harness.conversation(SupportSample.ticket())
        await model.start()
        harness.socket.isConnected = false

        model.text = "Hello"
        await model.send()

        #expect(harness.tickets.sent.get().isEmpty)
        #expect(harness.notice == .key(.pleaseRetryAfterSomeTime))
    }

    @Test("files are stored in the support folder and the message type follows them")
    func files() async {
        let harness = await SupportHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "support/v.mp4")))
        let model = harness.conversation(SupportSample.ticket())
        await model.start()

        model.addFiles([PickedFile(fileName: "v.mp4", contentType: "video/mp4", data: Data([1]))])
        model.text = "See"
        await model.send()

        #expect(harness.tickets.sent.get() == [SupportMessageDraft(ticketID: "t-1", type: .video, message: "See", mediaMessage: ["support/v.mp4"])])
        #expect(SupportTicketConversationModel.messageType(of: [ChatSample.image(), PickedFile(fileName: "a.pdf", contentType: "application/pdf", data: Data())]) == .pdf)
        #expect(SupportTicketConversationModel.messageType(of: [ChatSample.image()]) == .image)
    }

    @Test("a failed send gives back the text and the files, and shows the error")
    func failedSend() async {
        let harness = await SupportHarness(.guard)
        let model = harness.conversation(SupportSample.ticket())
        await model.start()
        let picture = ChatSample.image()

        harness.tickets.writeOutcome.set(.failure(.noConnection))
        model.addFiles([picture])
        model.text = "  Gate is locked "
        await model.send()

        #expect(model.text == "Gate is locked")
        #expect(model.files == [picture])
        #expect(model.messages.isEmpty)
        #expect(harness.notice == .key(.internetErrorDescription))

        harness.uploads.outcome.set(.failure(.noConnection))
        await model.send()
        #expect(model.text == "Gate is locked")
        #expect(model.files == [picture])

        harness.uploads.outcome.set(.success(UploadedFile(key: "support/a.jpg")))
        harness.tickets.writeOutcome.set(.success(()))
        await model.send()
        #expect(model.text.isEmpty)
        #expect(model.files.isEmpty)
        #expect(harness.tickets.sent.get().last == SupportMessageDraft(ticketID: "t-1", type: .image, message: "Gate is locked", mediaMessage: ["support/a.jpg"]))
    }

    @Test("the owner closes an open ticket; the lists hear of it")
    func close() async {
        let harness = await SupportHarness(.company)
        let model = harness.conversation(SupportSample.ticket(creator: .company, review: nil))
        await model.start()

        #expect(model.showsCloseAction)
        await model.closeTicket()

        #expect(harness.tickets.closed.get() == ["t-1"])
        #expect(model.status == .closed)
        #expect(!model.showsCloseAction)
        #expect(harness.changes.statuses["t-1"] == .closed)
    }

    @Test("a Company role reads conversations with the view permission only")
    func staffView() async {
        let without = await SupportHarness(.companyRole)
        let with = await SupportHarness(.companyRole, permissions: [.supervisorSupportTicketViewChat])

        #expect(!without.conversation(SupportSample.ticket()).canView)
        #expect(with.conversation(SupportSample.ticket()).canView)
    }
}
