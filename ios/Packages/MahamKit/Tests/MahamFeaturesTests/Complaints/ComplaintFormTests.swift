import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Complaints: details")
struct ComplaintDetailsTests {
    @Test("the list's row shows at once and the complaint is fetched again with its history")
    func load() async {
        let harness = await ComplaintHarness(.guard)
        var fetched = ComplaintSample.complaint(reply: "On it", documents: [ComplaintSample.document("d-1")])
        fetched.history = [
            ComplaintHistoryEntry(action: "COMPLAINT_CREATED", actorName: "Sara", assigneeName: "Supervisors (Role)",
                                  createdAt: HomeSample.date("2023-11-14T06:30:00Z")),
            ComplaintHistoryEntry(action: "status_changed", actorName: nil, fromStatus: 0, toStatus: 2),
            ComplaintHistoryEntry(action: "APPROVED", assigneeName: nil),
            ComplaintHistoryEntry(action: "SOMETHING_NEW"),
        ]
        harness.complaints.detailOutcome.set(.success(fetched))
        let model = harness.details(initial: ComplaintSample.complaint())

        #expect(model.card != nil)
        #expect(model.history.isEmpty)
        await model.loadIfNeeded()

        #expect(harness.complaints.detailRequests.get() == ["c-1"])
        #expect(model.replyText == "On it")
        #expect(model.attachments.map(\.url?.absoluteString) == [nil])
        let items = model.history
        #expect(items.map(\.title) == [.key(.complaintCreated), .key(.statusChanged), .verbatim("APPROVED"), .verbatim("SOMETHING_NEW")])
        #expect(items[0].sentence == .format(.complaintWasSubmittedAndAssignedToActionAssignNameForReview, [.verbatim("Supervisors (Role)")]))
        #expect(items[0].byline == "Sara  | 14 Nov 2023, 09:30 AM")
        #expect(items[0].tint == .hex(ComplaintColors.green))
        #expect(items[1].sentence == .format(.statusChangedFromFromStatusToToStatus, [.key(.pending), .key(.resolved)]))
        #expect(items[1].byline == "-  | -")
        #expect(items[2].sentence == .format(.complaintWasApprovedAndAssignedToActionAssignName, [.verbatim("-")]))
        #expect(items[3].sentence == .verbatim("-") && items[3].tint == .hex(ComplaintColors.blue))
    }

    @Test("only a guard changes a complaint here, while it waits for review")
    func editing() async {
        let guardHarness = await ComplaintHarness(.guard)
        let waiting = guardHarness.details(initial: ComplaintSample.complaint())
        #expect(waiting.card?.showsEdit == true && waiting.card?.showsDelete == false)
        waiting.openEdit()
        #expect(guardHarness.pushed == [.complaintForm(ComplaintSample.complaint())])

        let approved = guardHarness.details(initial: ComplaintSample.complaint(review: .approved))
        #expect(approved.card?.showsEdit == false)

        let supervisor = await ComplaintHarness(.siteSupervisor)
        #expect(supervisor.details(initial: ComplaintSample.complaint()).card?.showsEdit == false)
    }

    @Test("staff always reassign from the details; the owner reassigns an escalated complaint")
    func reassignment() async {
        let staff = await ComplaintHarness(.companyRole, permissions: [.complaintViewDetails])
        #expect(staff.details(initial: ComplaintSample.complaint()).approvalIsReassignment)
        let owner = await ComplaintHarness(.company)
        #expect(!owner.details(initial: ComplaintSample.complaint()).approvalIsReassignment)
        #expect(owner.details(initial: ComplaintSample.complaint(review: .escalated)).approvalIsReassignment)
    }

    @Test("staff without complaint_view_details are refused and nothing is fetched")
    func permission() async {
        let harness = await ComplaintHarness(.companyRole, permissions: [.complaintList])
        let model = harness.details()
        await model.loadIfNeeded()
        #expect(!model.canView)
        #expect(harness.complaints.detailRequests.get().isEmpty)
    }

    @Test("a complaint that cannot be fetched fails the screen; a known one stays")
    func failure() async {
        let harness = await ComplaintHarness(.guard)
        harness.complaints.detailOutcome.set(.failure(.noConnection))
        let empty = harness.details()
        await empty.load()
        #expect(empty.phase.failure != nil)

        let known = harness.details(initial: ComplaintSample.complaint())
        await known.load()
        #expect(known.phase == .loaded && known.card != nil)
        #expect(harness.menu.errorText != nil)
    }

    @Test("a closed complaint says so; an approval fetches it again and tells the lists")
    func closedAndApproved() async {
        let harness = await ComplaintHarness(.company)
        harness.complaints.detailOutcome.set(.success(ComplaintSample.complaint(status: .closed)))
        let model = harness.details(initial: ComplaintSample.complaint())

        await model.approved()

        #expect(model.isClosed)
        #expect(harness.changes.revision == 1)
        #expect(harness.complaints.detailRequests.get().count == 1)
        await model.reappeared()
        #expect(harness.complaints.detailRequests.get().count == 1)
    }
}

@MainActor
@Suite("Complaints: the form")
struct ComplaintFormTests {
    @Test("a new complaint needs a title, a description of five characters and a role")
    func validation() async {
        let harness = await ComplaintHarness(.guard)
        let model = harness.form()
        await model.start()

        #expect(model.title == .complaints && model.saveTitle == .create)
        #expect(model.priority == .medium)
        #expect(model.roles == ComplaintSample.roles)
        #expect(!model.canSave)
        #expect(model.subjectError == nil)

        model.setSubject("12")
        #expect(model.subjectError == .key(.pleaseEnterAValidInput))
        model.setSubject("Gate")
        model.setDescription("Bad")
        #expect(model.descriptionError == .key(.minimumMinlengthCharactersRequired, ["5"]))
        model.setDescription("Broken gate")
        #expect(!model.canSave)
        model.selectRole(id: "r-1")
        #expect(model.canSave)
        model.setDescription(String(repeating: "a", count: 600))
        #expect(model.description.count == 500)
    }

    @Test("saving uploads the files as documents and sends the role and priority")
    func add() async {
        let harness = await ComplaintHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/IMG_1.jpg")))
        let model = harness.form()
        await model.start()
        model.setSubject("Gate")
        model.setDescription("Broken gate")
        model.selectRole(id: "r-1")
        model.selectPriority(.urgent)
        model.addFiles([ComplaintSample.photo()])

        await model.save()

        #expect(harness.uploads.requests.get().map(\.folder) == ["document"])
        #expect(harness.complaints.added.get() == [ComplaintDraft(
            subject: "Gate",
            description: "Broken gate",
            assignToRoleID: "r-1",
            priority: 4,
            newDocuments: [TaskFileUpload(path: "document/IMG_1.jpg", name: "IMG_1.jpg", size: 4, type: "document")]
        )])
        #expect(harness.menu.successText == .key(.complaintAdded))
        #expect(harness.changes.revision == 1)
    }

    @Test("a change keeps the role by name, saves nothing when nothing changed, and sends removed files")
    func edit() async {
        let harness = await ComplaintHarness(.guard)
        let complaint = ComplaintSample.complaint(documents: [ComplaintSample.document("d-1"), ComplaintSample.document("d-2")])
        let model = harness.form(complaint)
        await model.start()

        #expect(model.isEditing && model.title == .updateComplaint)
        #expect(model.selectedRole?.id == "r-1")
        #expect(model.priority == .high)
        #expect(model.canSave)

        await model.save()
        #expect(harness.complaints.updated.get().isEmpty)
        #expect(harness.menu.successText == .key(.complaintUpdatedSuccessfully))

        model.removeStoredDocument(at: 0)
        await model.save()
        #expect(harness.complaints.updated.get() == [ComplaintDraft(
            complaintID: "c-1",
            subject: "Broken gate",
            description: "The gate is broken",
            assignToRoleID: "r-1",
            priority: 3,
            removedDocumentIDs: ["d-1"]
        )])
    }

    @Test("a role that is no longer on offer is not chosen, so the form asks for one")
    func missingRole() async {
        let harness = await ComplaintHarness(.siteSupervisor)
        let model = harness.form(ComplaintSample.complaint(role: "Gone", roleID: "r-9"))
        await model.start()
        #expect(model.selectedRole == nil && !model.canSave)

        let byID = harness.form(ComplaintSample.complaint(role: nil, roleID: "r-1"))
        await byID.start()
        #expect(byID.selectedRole?.id == "r-1")
    }

    @Test("Create on an empty form shows every missing field, points at the first one and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await ComplaintHarness(.guard)
        let model = harness.form()
        await model.start()

        await model.save()

        #expect(harness.complaints.added.get().isEmpty)
        #expect(model.check.showsAllErrors)
        #expect(model.check.firstInvalidField == .subject)
        #expect(model.subjectError == .key(.errorExtraInputRequired))
        #expect(model.descriptionError == .key(.errorExtraInputRequired))
        #expect(model.roleError == .key(.roleIsRequired))

        model.setSubject("Gate")
        model.setDescription("Broken gate")
        await model.save()
        #expect(model.check.firstInvalidField == .role)
        #expect(model.check.incompleteTap?.number == 2)
        #expect(model.subjectError == nil)

        model.selectRole(id: "r-1")
        #expect(model.roleError == nil)
        await model.save()
        #expect(harness.complaints.added.get().count == 1)
    }

    @Test("six files at most, pictures and PDFs only")
    func files() async {
        let harness = await ComplaintHarness(.guard)
        let model = harness.form()
        let photos = (1...7).map { ComplaintSample.photo("IMG_\($0).jpg") }

        model.addFiles(photos + [PickedFile(fileName: "notes.txt", contentType: "text/plain", data: Data([1]))])

        #expect(model.newFiles.count == 6)
        #expect(model.remainingFiles == 0)
        #expect(model.addFilesRefusal() == .key(.fileCountLimit, ["6"]))
    }

    @Test("a failed upload sends nothing and says why")
    func uploadFailure() async {
        let harness = await ComplaintHarness(.guard)
        harness.uploads.outcome.set(.failure(.noConnection))
        let model = harness.form()
        await model.start()
        model.setSubject("Gate")
        model.setDescription("Broken gate")
        model.selectRole(id: "r-1")
        model.addFiles([ComplaintSample.photo()])

        await model.save()

        #expect(harness.complaints.added.get().isEmpty)
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
        #expect(!model.isSaving)
    }
}

@MainActor
@Suite("Complaints: the answer")
struct ComplaintReplyTests {
    @Test("staff need complaint_reply; the answer is required and the status offers all but closed")
    func rules() async {
        #expect(await !ComplaintHarness(.companyRole).reply(ComplaintSample.complaint()).canUse)
        let harness = await ComplaintHarness(.company)
        let model = harness.reply(ComplaintSample.complaint(status: .inProgress, review: .approved))

        #expect(model.canUse)
        #expect(model.statusChoices == [.pending, .inProgress, .resolved])
        #expect(model.status == .inProgress)
        #expect(!model.canSave)
        model.setReply("1")
        #expect(model.replyError == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.setReply("Fixed it")
        #expect(model.canSave)
    }

    @Test("Update without an answer shows the answer's message and sends nothing")
    func updateShowsWhatIsMissing() async {
        let harness = await ComplaintHarness(.company)
        let model = harness.reply(ComplaintSample.complaint(status: .inProgress, review: .approved))
        #expect(model.replyError == nil)

        await model.save()

        #expect(harness.complaints.replies.get().isEmpty)
        #expect(model.replyError == .key(.errorExtraInputRequired))
        #expect(model.check.firstInvalidField == .reply)
    }

    @Test("an answer that changes nothing closes without a request")
    func unchanged() async {
        let harness = await ComplaintHarness(.siteSupervisor)
        let model = harness.reply(ComplaintSample.complaint(review: .approved, reply: "Done"))
        #expect(model.canSave)

        await model.save()

        #expect(harness.complaints.replies.get().isEmpty)
        #expect(harness.menu.successText == nil)
    }

    @Test("the answer sends the status, the text and the files, and reads the badges again")
    func send() async {
        let harness = await ComplaintHarness(.company)
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/IMG_1.jpg")))
        let complaint = ComplaintSample.complaint(review: .escalated, reply: "Old", replyDocuments: [ComplaintSample.document("d-5")])
        let model = harness.reply(complaint)
        model.selectStatus(.resolved)
        model.setReply(" Fixed it ")
        model.removeStoredDocument(at: 0)
        model.addFiles([ComplaintSample.photo()])

        await model.save()

        #expect(harness.complaints.replies.get() == [ComplaintReplyDraft(
            complaintID: "c-1",
            status: .resolved,
            reply: "Fixed it",
            newDocuments: [TaskFileUpload(path: "document/IMG_1.jpg", name: "IMG_1.jpg", size: 4, type: "document")],
            removedDocumentIDs: ["d-5"]
        )])
        #expect(harness.menu.successText == .key(.complaintUpdatedSuccessfully))
        #expect(harness.changes.revision == 1)
        #expect(harness.menu.dashboard.calls.get() == 1)
    }
}

@MainActor
@Suite("Complaints: approval and assignment")
struct ComplaintAssignTests {
    @Test("the assignee types follow who raised the complaint")
    func assignTypes() async {
        let harness = await ComplaintHarness(.company)
        #expect(harness.assign(ComplaintSample.complaint(kind: .employee)).assignTypes == [.role, .siteSupervisor, .siteManagement])
        #expect(harness.assign(ComplaintSample.complaint(kind: .siteSupervisor)).assignTypes == [.role, .siteManagement])
        let site = harness.assign(ComplaintSample.complaint(kind: .siteManagement))
        #expect(site.assignTypes == [.role] && !site.showsAssignTypes)
        #expect(site.helperText == .complaintApproveAssignmentHelper)
        #expect(harness.assign(ComplaintSample.complaint()).helperText == .approveTicketAssignmentHelper)
    }

    @Test("the complaint's role is chosen with its members, and the approval sends the chosen members")
    func approveToRole() async {
        let harness = await ComplaintHarness(.company)
        var complaint = ComplaintSample.complaint()
        complaint.assignmentNotes = " Look at it "
        let model = harness.assign(complaint)

        await model.start()

        #expect(model.title == .approveComplaint && model.submitTitle == .approve)
        #expect(model.notes == "Look at it")
        #expect(model.selectedRole?.id == "r-1")
        #expect(harness.complaints.memberRequests.get() == ["r-1"])
        #expect(model.members == ComplaintSample.members)
        model.toggleMember(id: "u-2")
        model.toggleMember(id: "u-1")
        model.toggleMember(id: "u-2")

        await model.submit()

        #expect(harness.complaints.approvals.get() == [
            ComplaintAssignment(complaintID: "c-1", assignType: .role, assignTo: "r-1", notes: "Look at it", memberIDs: ["u-1"]),
        ])
        #expect(model.isFinished)
        #expect(harness.menu.successText == .key(.approveComplaintSuccess))
    }

    @Test("a role without the permissions is named in a warning and cannot take the complaint")
    func roleWithoutPermission() async {
        let harness = await ComplaintHarness(.company)
        let model = harness.assign(ComplaintSample.complaint(role: "Clerks", roleID: "r-2"))
        await model.start()

        #expect(model.unavailableOriginalRole == "Clerks")
        #expect(model.selectedRole == nil)
        await model.submit()
        #expect(model.assigneeError == .key(.pleaseSelectSupervisorRole))
        #expect(harness.complaints.approvals.get().isEmpty)

        await model.selectRole(id: "r-2")
        #expect(model.roleLacksPermission && !model.canSubmit)
        #expect(model.unavailableOriginalRole == nil)
    }

    @Test("a role without members cannot take the complaint")
    func roleWithoutMembers() async {
        let harness = await ComplaintHarness(.company)
        harness.complaints.membersOutcome.set(.success([]))
        let model = harness.assign(ComplaintSample.complaint())
        await model.start()

        #expect(model.roleHasNoMembers && !model.canSubmit)

        // The button stays tappable: a tap points at the role instead of sending.
        await model.submit()
        #expect(harness.complaints.approvals.get().isEmpty)
        #expect(model.check.firstInvalidField == .assignee)
    }

    @Test("a guard's complaint goes to the only site supervisor of the site, and is reassigned when escalated")
    func reassignToSupervisor() async {
        let harness = await ComplaintHarness(.company)
        harness.complaints.siteOptions.set(.success(ComplaintSiteOptions(
            sites: [ComplaintAssignee(id: "s-1", name: "Tower A")],
            supervisors: [ComplaintAssignee(id: "ss-1", name: "Omar")]
        )))
        let model = harness.assign(ComplaintSample.complaint(review: .escalated), isReassignment: true)
        await model.start()

        await model.selectAssignType(.siteSupervisor)

        #expect(model.selectedRole == nil && model.members.isEmpty)
        #expect(harness.complaints.siteOptionRequests.get() == ["c-1"])
        #expect(model.siteChoices.map(\.id) == ["ss-1"])
        #expect(model.selectedSiteChoiceID == "ss-1")
        #expect(model.siteFieldTitle == .siteSupervisor)
        model.setNotes("")
        await model.submit()
        #expect(harness.complaints.reassignments.get() == [
            ComplaintAssignment(complaintID: "c-1", assignType: .siteSupervisor, assignTo: "ss-1", notes: ""),
        ])
        #expect(harness.menu.successText == .key(.assignComplaintSuccess))
    }

    @Test("a site supervisor's complaint with several sites asks for one; a guard's leaves it to the server")
    func siteManagement() async {
        let harness = await ComplaintHarness(.company)
        harness.complaints.siteOptions.set(.success(ComplaintSiteOptions(sites: [
            ComplaintAssignee(id: "s-1", name: "Tower A"), ComplaintAssignee(id: "s-2", name: "Tower B"),
        ])))
        let model = harness.assign(ComplaintSample.complaint(kind: .siteSupervisor))
        await model.start()
        await model.selectAssignType(.siteManagement)

        await model.submit()
        #expect(model.assigneeError == .key(.pleaseSelectSiteManagement))
        model.selectSite(id: "s-2")
        await model.submit()
        #expect(harness.complaints.approvals.get().map(\.assignTo) == ["s-2"])

        harness.complaints.siteOptions.set(.success(ComplaintSiteOptions()))
        let guardComplaint = harness.assign(ComplaintSample.complaint(kind: .employee))
        await guardComplaint.start()
        await guardComplaint.selectAssignType(.siteManagement)
        #expect(guardComplaint.noSiteChoiceText == .noDataFound)
        await guardComplaint.submit()
        #expect(harness.complaints.approvals.get().last == ComplaintAssignment(
            complaintID: "c-1", assignType: .siteManagement, assignTo: "", notes: ""
        ))
    }

    @Test("a refused approval stays open with the server's message")
    func refused() async {
        let harness = await ComplaintHarness(.company)
        harness.complaints.assignOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Not allowed"))))
        let model = harness.assign(ComplaintSample.complaint())
        await model.start()

        await model.submit()

        #expect(!model.isFinished)
        #expect(model.failure == .verbatim("Not allowed"))
    }
}
