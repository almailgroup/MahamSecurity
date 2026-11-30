// DO NOT EDIT. This is code generated via package:intl/generate_localized.dart
// This is a library that provides messages for a en locale. All the
// messages from the main program should be duplicated here with the same
// function name.

// Ignore issues from commonly used lints in this file.
// ignore_for_file:unnecessary_brace_in_string_interps, unnecessary_new
// ignore_for_file:prefer_single_quotes,comment_references, directives_ordering
// ignore_for_file:annotate_overrides,prefer_generic_function_type_aliases
// ignore_for_file:unused_import, file_names, avoid_escaping_inner_quotes
// ignore_for_file:unnecessary_string_interpolations, unnecessary_string_escapes

import 'package:intl/intl.dart';
import 'package:intl/message_lookup_by_library.dart';

final messages = new MessageLookup();

typedef String MessageIfAbsent(String messageStr, List<dynamic> args);

class MessageLookup extends MessageLookupByLibrary {
  String get localeName => 'en';

  static String m0(message) =>
      "A new incident report has been created: \"${message}\"";

  static String m1(fromStatus, toStatus) =>
      "A reply was added and status changed from ${fromStatus} to ${toStatus}.";

  static String m2(deduction) => "Absent Deductions: ${deduction}";

  static String m3(accountNumber) => "Acc: ${accountNumber}";

  static String m4(guardName) =>
      "Account deletion request for ${guardName} has been escalated to the company.";

  static String m5(accountHolderName) => "Name: ${accountHolderName}";

  static String m6(value) => "Are you sure want to ${value}?";

  static String m7(leaveDays, applyBeforeDays) =>
      "Advance notice: for ${leaveDays} day(s) of leave, apply at least ${applyBeforeDays} day(s) before the start date.";

  static String m8(count) => "All selfie reminders (${count})";

  static String m9(name) => "Approved by ${name}";

  static String m10(senderName, taskTitle, taskDescription, schedulingDate) =>
      "${senderName} has assigned the task ${taskTitle} to you — ${taskDescription} on ${schedulingDate}.";

  static String m11(employeeName) => "Assigned to: ${employeeName}";

  static String m12(count) => "Attachments: ${count}";

  static String m13(count) => "Attachments (${count})";

  static String m14(count) => "${count} Attempt";

  static String m15(amount) => "Rejected + Penalty ${amount}";

  static String m16(duration) => "arrived ${duration} late";

  static String m17(name) => "By ${name}";

  static String m18(name) => "by ${name}";

  static String m19(name, time) => "By: ${name}  •  ${time}";

  static String m20(senderName) =>
      "Attendance approval request for ${senderName} has been escalated.";

  static String m21(count) => "EXISTING ACTIONS (${count})";

  static String m22(minutes) => "${minutes} min";

  static String m23(requestLabel, requestType, count) =>
      "${requestLabel}  ${requestType}  (${count} updates)";

  static String m24(duration) => "left ${duration} early";

  static String m25(count) => "Show ${count} more";

  static String m26(count) => "${count} AWAITING COMPANY";

  static String m27(count) => "${count} SITE PENDING";

  static String m28(bankName) => "Bank: ${bankName}";

  static String m29(basicWage) => "Basic Wage: ${basicWage}";

  static String m30(bonus) => "Bonus: ${bonus}";

  static String m31(count) =>
      "${count} employee(s) need a bonus note. Tap a name to go there:";

  static String m32(value) =>
      "Are you sure you want to ${value} this schedule?";

  static String m33(days) => "Carry Forward: ${days} d";

  static String m34(policyName) =>
      "Review balances before switching to ${policyName}. This takes effect immediately.";

  static String m35(meters) => "Accurate to ${meters}m";

  static String m36(size) => "File is too large (max ${size}MB).";

  static String m37(count) => "${count} members";

  static String m38(name) => "Remove ${name} from this group?";

  static String m39(name) => "Start the conversation with ${name}.";

  static String m40(actor, targets) => "${actor} added ${targets}";

  static String m41(actor) => "${actor} left";

  static String m42(actor, target) => "${actor} removed ${target}";

  static String m43(compsOff) => "Comp offs: ${compsOff}";

  static String m44(message) =>
      "Company responded to incident report: \"${message}\"";

  static String m45(subject) =>
      "Complaint \"${subject}\" has been assigned to you.";

  static String m46(subject) => "Please check the complaint \"${subject}\".";

  static String m47(subject, statusText, senderName) =>
      "Complaint ${subject} has been marked as ${statusText} by ${senderName}.";

  static String m48(actionAssignName) =>
      "Complaint was approved and assigned to ${actionAssignName}.";

  static String m49(actionAssignName) =>
      "Complaint was assigned to ${actionAssignName}.";

  static String m50(actionAssignName) =>
      "Complaint was reassigned to ${actionAssignName}.";

  static String m51(actionAssignName) =>
      "Complaint was submitted and assigned to ${actionAssignName} for review.";

  static String m52(consumed) => "${consumed} Consumed";

  static String m53(name) => "Created by ${name}";

  static String m54(name) => "You can not change ${name} from date.";

  static String m55(deduction) => "Deduction: ${deduction}";

  static String m56(lang) => "Enter type name (${lang})";

  static String m57(lang) => "Type name (${lang}) is required";

  static String m58(minLength) =>
      "Description must be at least ${minLength} characters long";

  static String m59(lang) =>
      "Description (${lang}) must be at least 15 characters";

  static String m60(lang) => "Description (${lang}) is required";

  static String m61(days) => "Eligible after: ${days} days";

  static String m62(employeeName) =>
      "Enter a new password for ${employeeName} and confirm it below.";

  static String m63(deleteDate, joinDate) =>
      "The employee was remove on ${deleteDate}, before their joining date of ${joinDate}.";

  static String m64(employeeName) => "${employeeName} Employee";

  static String m65(lang) => "Enter description (${lang})";

  static String m66(lang) => "Enter penalty option (${lang})";

  static String m67(lang) => "Enter title (${lang})";

  static String m68(fieldName) => "${fieldName} must be today or later";

  static String m69(fieldName) => "${fieldName} is required";

  static String m70(error) => "Failed to save policy: ${error}";

  static String m71(count) => "You can select a maximum of ${count} files.";

  static String m72(maxUploadFileSizeMb) =>
      "File exceeds maximum size of ${maxUploadFileSizeMb} MB";

  static String m73(size) =>
      "Some files were not added because they exceeded the maximum size of ${size} MB.";

  static String m74(extensions) => "File Supported: ${extensions}";

  static String m75(floaterLeave) => "Floater Leaves: ${floaterLeave}";

  static String m76(count) => "${count} free day before next scheduling";

  static String m77(count) => "${count} free days before next scheduling";

  static String m78(group) => "Already in ${group}";

  static String m79(name) => "Delete Group \"${name}\"?";

  static String m80(group, site) =>
      "No individual override. The group rule from ${group} follows this employee onto every site, including ${site}.";

  static String m81(site) =>
      "No employee or group override. The rule comes from the site ${site}.";

  static String m82(name) => "Group Override: ${name}";

  static String m83(group) => "Group: ${group}.";

  static String m84(name) => "Employee Override: ${name}";

  static String m85(late, early) => "Late ${late} min · Early ${early} min";

  static String m86(name) => "Manage Members: ${name}";

  static String m87(count) =>
      "Group members updated successfully (${count} employees).";

  static String m88(name) =>
      "Removing the override for ${name} will cause attendance to inherit from the parent level (group, site, or company default).";

  static String m89(target) => "Select ${target}";

  static String m90(count) => "${count} selected";

  static String m91(site) =>
      "No schedule today. Site used: ${site} (profile site).";

  static String m92(site) => "Site used: ${site} (today\'s schedule).";

  static String m93(name) => "Site Override: ${name}";

  static String m94(tasksCount, pendingCount) =>
      "${tasksCount} incomplete task(s) · ${pendingCount} pending choice(s)";

  static String m95(approverName) =>
      "Your early check-out has been approved by ${approverName}.";

  static String m96(guardName) =>
      "${guardName} checked out early. Please review and approve the attendance request.";

  static String m97(approverName) =>
      "Your late check-in has been approved by ${approverName}.";

  static String m98(guardName) =>
      "${guardName} checked in late. Please review and approve the attendance request.";

  static String m99(action) =>
      "Keep previous action (${action}) for this attendance record";

  static String m100(senderName, guardName, totalDays) =>
      "${senderName} has applied leave on behalf of ${guardName} for ${totalDays} days.";

  static String m101(approvedByName) =>
      "Your leave has been approved by ${approvedByName}.";

  static String m102(joinDate) =>
      "Leave cannot be applied before the employee join date (${joinDate}).";

  static String m103(senderName) =>
      "Your leave has been cancelled by ${senderName}.";

  static String m104(dates) =>
      "Selected date(s) are not in this person\'s schedule at your site: ${dates}.";

  static String m105(deduction) => "Leave Deductions: ${deduction}";

  static String m106(guardName) =>
      "Leave request for ${guardName} has been escalated to the company.";

  static String m107(leaveDays, noticeDays) =>
      "${leaveDays}d leave → ${noticeDays}d notice";

  static String m108(senderName, totalDays) =>
      "${senderName} has applied leave on your behalf for ${totalDays} days.";

  static String m109(senderName, totalDays) =>
      "${senderName} has a pending leave request for ${totalDays} day(s). Please review and take action.";

  static String m110(policyName, date) => "${policyName} is effective ${date}.";

  static String m111(yearType) =>
      "Your leave year is based on the ${yearType}.";

  static String m112(rejectedByName) =>
      "Your leave has been Rejected by ${rejectedByName}.";

  static String m113(senderName, totalDays) =>
      "${senderName} has submitted a leave request for ${totalDays} days.";

  static String m114(date) => "Leave requested on ${date}";

  static String m115(leaveType) => "${leaveType} Balance";

  static String m116(taken, remaining) =>
      "You have consumed ${taken} day(s). You have ${remaining} day(s) remaining.";

  static String m117(days) =>
      "You can carry forward up to ${days} day(s) into the next leave year.";

  static String m118(days) =>
      "You become eligible for this leave after ${days} day(s).";

  static String m119(leaveDays, noticeDays) =>
      "If your leave is ${leaveDays} day(s) or more, apply ${noticeDays} day(s) in advance.";

  static String m120(leaveName, leaveCode, days) =>
      "${leaveName} (${leaveCode}) is a paid leave. You are allocated ${days} day(s) per year.";

  static String m121(leaveName, leaveCode, days) =>
      "${leaveName} (${leaveCode}) is an unpaid leave. You are allocated ${days} day(s) per year.";

  static String m122(title) =>
      "${title} not available at the moment. Please check back later.";

  static String m123(senderName) =>
      "Your manual entry request has been approved by ${senderName}.";

  static String m124(senderName) =>
      "Your manual entry request has been rejected by ${senderName}.";

  static String m125(senderName) =>
      "${senderName} submitted a manual entry request. Please review and approve.";

  static String m126(count) => "Max ${count} files";

  static String m127(maxLength) =>
      "Maximum ${maxLength} characters only allowed.";

  static String m128(minutes) => "Maximum ${minutes} minutes allowed.";

  static String m129(value) => "Maximum ${value} allowed.";

  static String m130(minLength) => "Minimum ${minLength} characters required.";

  static String m131(minutes) => "Minimum ${minutes} minutes required.";

  static String m132(value) => "Minimum ${value} required.";

  static String m133(moduleType) => "Module Type: ${moduleType}";

  static String m134(netSalary) => "Net Salary: ${netSalary}";

  static String m135(count) =>
      "${count} employees do not have a net wage. Update their salary package, then try again.";

  static String m136(name) =>
      "${name} does not have a net wage. Update the salary package, then try again.";

  static String m137(dates) =>
      "This person has no active schedule at any site for the selected date(s): ${dates}.";

  static String m138(index) => "Rule #${index}";

  static String m139(leaveDays, noticeDays) =>
      "If leave is ${leaveDays} days or more, apply ${noticeDays} days in advance.";

  static String m140(role) =>
      "Originally requested role \"${role}\" does not have complaint permissions. Please select a role with complaint list and reply access.";

  static String m141(overtime) => "Overtime: ${overtime}";

  static String m142(overtimeMinutes) => " (${overtimeMinutes})";

  static String m143(paid) => "Paid: ${paid}";

  static String m144(deduction) => "Penalty Deductions: ${deduction}";

  static String m145(senderName) => "${senderName} issued a penalty.";

  static String m146(lang) =>
      "Penalty option in ${lang} cannot exceed 150 characters";

  static String m147(lang) =>
      "Penalty option in ${lang} must be at least 2 characters";

  static String m148(lang) => "Penalty option is required in ${lang}";

  static String m149(guardName, senderName) =>
      "The penalty for ${guardName} has been revoked by ${senderName}.";

  static String m150(guardName, senderName, reason) =>
      "The penalty for ${guardName} has been revoked by ${senderName}: ${reason}.";

  static String m151(perDay) => "(Per Day: ${perDay})";

  static String m152(permissionName) =>
      "You have denied the ${permissionName} permission. Please go to device settings to enable ${permissionName} permissions.";

  static String m153(permissionName) =>
      "It looks like ${permissionName} access has been permanently disabled. Please go to your device settings to manually enable ${permissionName} permissions.";

  static String m154(title) => "Please enter your ${title}";

  static String m155(value) => "Please select ${value}";

  static String m156(presentDaysWage) =>
      "Present Days Wage: ${presentDaysWage}";

  static String m157(totalPresentDays) => "(${totalPresentDays} days)";

  static String m158(employeeName) =>
      "A profile update request for employee ${employeeName} has been escalated to the company.";

  static String m159(rejectionReason) =>
      "Your profile update request has been rejected by the company. Reason: ${rejectionReason}";

  static String m160(rejectionReason) =>
      "Your profile update request has been rejected by the site supervisor. Reason: ${rejectionReason}";

  static String m161(employeeName) =>
      "Employee ${employeeName} has requested a profile update. Please review and approve.";

  static String m162(employeeName) =>
      "${employeeName}\'s profile update request has been approved by the site supervisor and is pending your approval.";

  static String m163(senderName, complainsSubject) =>
      "${senderName} raised a complaint titled ${complainsSubject}. Please review it.";

  static String m164(rejectionReason) => "Reason: ${rejectionReason}";

  static String m165(count) => "${count} recipient(s)";

  static String m166(approver) => "Rejected by ${approver}";

  static String m167(rejectionReason) => "Rejected: ${rejectionReason}";

  static String m168(count) => "Reminder #${count}";

  static String m169(count) => "Reply Attachments (${count})";

  static String m170(seconds) => "${seconds} seconds";

  static String m171(name) => "Scanned by: ${name}";

  static String m172(fromDate, toDate) =>
      "A new scheduling has been assigned to you from ${fromDate} to ${toDate}.";

  static String m173(name) => "Selfie reminder sent to ${name}";

  static String m174(name) =>
      "Are you sure you want to send a selfie reminder to ${name}?";

  static String m175(senderName, subject) =>
      "${senderName} replied to your complaint ${subject}.";

  static String m176(senderName, subject, statusText) =>
      "${senderName} replied to your complaint ${subject} and marked it as ${statusText}.";

  static String m177(message) =>
      "Site responded to incident report: \"${message}\"";

  static String m178(senderName, site, location, time) =>
      "${senderName} triggered an SOS at ${site}.\n📍 Location: ${location}\n🕒 Time: ${time}\nPlease take immediate action.";

  static String m179(senderName, sosTitle) =>
      "${senderName} replied to your SOS Alert : \"${sosTitle}\"";

  static String m180(fromStatus, toStatus) =>
      "Status changed from ${fromStatus} to ${toStatus}.";

  static String m181(minLength) =>
      "Subject must be at least ${minLength} characters long";

  static String m182(subject) =>
      "Support ticket \"${subject}\" has been assigned to you. Please review.";

  static String m183(senderName, supportTicketDetailsSubject) =>
      "A new support ticket has been created by ${senderName}: ${supportTicketDetailsSubject}. Please review.";

  static String m184(subject) =>
      "Support ticket \"${subject}\" has been escalated. Immediate action required.";

  static String m185(supportTicketDetailsSubject, senderName) =>
      "Support ticket ${supportTicketDetailsSubject} from \$${senderName} has been closed.";

  static String m186(subject) =>
      "Please check the support ticket \"${subject}\".";

  static String m187(swiftCode) => "IBAN: ${swiftCode}";

  static String m188(date) => "Approved On: ${date}";

  static String m189(senderName) => "${senderName} rescheduled the task.";

  static String m190(date) => "Rescheduled from ${date}";

  static String m191(date, reason) => "Rescheduled from ${date} (${reason})";

  static String m192(date) => "Rescheduled On: ${date}";

  static String m193(taskTitle, statusTextName, senderName) =>
      "Task ${taskTitle} updated to ${statusTextName} by ${senderName}.";

  static String m194(deletedDayOfMonth, salarySettingDays) =>
      "The employee was deleted after completing just ${deletedDayOfMonth} of the minimum ${salarySettingDays} working days needed for salary eligibility.";

  static String m195(joiningDate) =>
      "This employee\'s joining date is ${joiningDate}, so no salary data is available.";

  static String m196(assignName) =>
      "Ticket has been approved and assigned to ${assignName}.";

  static String m197(assignName) =>
      "Ticket has been reassigned to ${assignName}.";

  static String m198(minLength) =>
      "Title must be at least ${minLength} characters long";

  static String m199(lang) => "Title (${lang}) must be at least 5 characters";

  static String m200(lang) => "Title (${lang}) is required";

  static String m201(total) => "Total: ${total}";

  static String m202(totalDays) => "Total Days: ${totalDays}";

  static String m203(senderName, totalDays) =>
      "${senderName} has submitted a leave request for ${totalDays} days. Please review the request and take appropriate action.";

  static String m204(unpaid) => "Unpaid: ${unpaid}";

  static String m205(version) => "v${version} Available!";

  static String m206(vehicleNumber) =>
      "Vehicle number detected: ${vehicleNumber}";

  static String m207(leaveName) => "View notice rules — ${leaveName}";

  static String m208(subject, senderName) =>
      "Your complaint ${subject} has been escalated to higher authority by ${senderName}.";

  final messages = _notInlinedMessages(_notInlinedMessages);
  static Map<String, Function> _notInlinedMessages(_) => <String, Function>{
    "aGuardHasRequestedAccountDeletion": MessageLookupByLibrary.simpleMessage(
      "A guard has requested account deletion.",
    ),
    "aNewIncidentReportHasBeenCreated": m0,
    "aNewReplyWasAdded": MessageLookupByLibrary.simpleMessage(
      "A new reply was added.",
    ),
    "aReplyWasAddedAndStatusChangedFromFromStatusToToStatus": m1,
    "absentDeductions": m2,
    "accessDenied": MessageLookupByLibrary.simpleMessage("Access Denied"),
    "account": m3,
    "accountDeleteApproved": MessageLookupByLibrary.simpleMessage(
      "Account Delete Approved",
    ),
    "accountDeleteEscalatedDesc": m4,
    "accountDeleteReason": MessageLookupByLibrary.simpleMessage(
      "Account Delete Reason",
    ),
    "accountDeleteReasonHint": MessageLookupByLibrary.simpleMessage(
      "Please enter the reason for deleting your account",
    ),
    "accountDeleteRejected": MessageLookupByLibrary.simpleMessage(
      "Account Delete Rejected",
    ),
    "accountDeleteRequest": MessageLookupByLibrary.simpleMessage(
      "Account Delete Request",
    ),
    "accountDeleteRequestApproveDescription":
        MessageLookupByLibrary.simpleMessage(
          "Are you sure you want to approve this account deletion request?",
        ),
    "accountDeleteRequestApprovedSuccess": MessageLookupByLibrary.simpleMessage(
      "Account deletion request approved successfully.",
    ),
    "accountDeleteRequestDetails": MessageLookupByLibrary.simpleMessage(
      "Account Delete Request Details",
    ),
    "accountDeleteRequestEscalated": MessageLookupByLibrary.simpleMessage(
      "Account Deletion Request Escalated",
    ),
    "accountDeleteRequestRejectedSuccess": MessageLookupByLibrary.simpleMessage(
      "Account deletion request rejected successfully.",
    ),
    "accountDeleteRequestSubmittedSuccessfully":
        MessageLookupByLibrary.simpleMessage(
          "Your account deletion request has been submitted successfully.",
        ),
    "accountDeleteThreshold": MessageLookupByLibrary.simpleMessage(
      "Account Delete Threshold (Minutes)",
    ),
    "accountDeleteThresholdDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes before an account delete request is automatically escalated to the company.",
    ),
    "accountDeleteTypeDeleteLabel": MessageLookupByLibrary.simpleMessage(
      "Type \"DELETE\" to confirm your action",
    ),
    "accountDetails": MessageLookupByLibrary.simpleMessage("Account Details"),
    "accountHolder": MessageLookupByLibrary.simpleMessage(
      "Account Holder Name",
    ),
    "accountHolderName": MessageLookupByLibrary.simpleMessage(
      "Account Holder Name",
    ),
    "accountHolderNameMax": MessageLookupByLibrary.simpleMessage(
      "Account holder name must be at most 55 characters.",
    ),
    "accountHolderNameMin": MessageLookupByLibrary.simpleMessage(
      "Account holder name must be at least 2 characters.",
    ),
    "accountName": m5,
    "accountNo": MessageLookupByLibrary.simpleMessage("Account No"),
    "accountNumber": MessageLookupByLibrary.simpleMessage("Account Number"),
    "accountNumberMax": MessageLookupByLibrary.simpleMessage(
      "Account number must be at most 30 characters.",
    ),
    "accountNumberMin": MessageLookupByLibrary.simpleMessage(
      "Account number must be at least 16 characters.",
    ),
    "accountStatus": MessageLookupByLibrary.simpleMessage("Account Status"),
    "accountVerification": MessageLookupByLibrary.simpleMessage(
      "Account Verification",
    ),
    "accrualAllowances": MessageLookupByLibrary.simpleMessage(
      "Accrual & Allowances",
    ),
    "accruedSoFar": MessageLookupByLibrary.simpleMessage("Accrued so far"),
    "actionRequired": MessageLookupByLibrary.simpleMessage("Action Required:"),
    "actionRevokedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Action revoked",
    ),
    "actionStatus": MessageLookupByLibrary.simpleMessage("Action/Status"),
    "active": MessageLookupByLibrary.simpleMessage("Active"),
    "activeEmployee": MessageLookupByLibrary.simpleMessage("Active Employee"),
    "activeEmployeeDesc": MessageLookupByLibrary.simpleMessage(
      "Please active the employee in order to delete",
    ),
    "activeEmployeeTypeTitle": MessageLookupByLibrary.simpleMessage(
      "Active Employee Type",
    ),
    "activeInactiveEmployeeDesc": m6,
    "activeRole": MessageLookupByLibrary.simpleMessage("Active Role"),
    "activeRoleDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to active role?",
    ),
    "activeShift": MessageLookupByLibrary.simpleMessage("Active Shift"),
    "activeSite": MessageLookupByLibrary.simpleMessage("Active Site"),
    "activeSupervisor": MessageLookupByLibrary.simpleMessage(
      "Active Supervisor",
    ),
    "activeThisEmployee": MessageLookupByLibrary.simpleMessage(
      "active this employee",
    ),
    "activeThisShift": MessageLookupByLibrary.simpleMessage(
      "active this shift",
    ),
    "activeThisSite": MessageLookupByLibrary.simpleMessage("active this site"),
    "activeThisSupervisor": MessageLookupByLibrary.simpleMessage(
      "active this supervisor",
    ),
    "activity": MessageLookupByLibrary.simpleMessage("Activity"),
    "actualPayableDays": MessageLookupByLibrary.simpleMessage(
      "Actual Payable Days",
    ),
    "add": MessageLookupByLibrary.simpleMessage("Add"),
    "addAnnouncement": MessageLookupByLibrary.simpleMessage("Add Announcement"),
    "addAnnouncementText": MessageLookupByLibrary.simpleMessage(
      "Add announcement using the bottom right button",
    ),
    "addAsset": MessageLookupByLibrary.simpleMessage("Add Asset"),
    "addAssetCategory": MessageLookupByLibrary.simpleMessage("Add Category"),
    "addAttendance": MessageLookupByLibrary.simpleMessage("Add Attendance"),
    "addCompanyNoteLabel": MessageLookupByLibrary.simpleMessage("Add Note"),
    "addEmployee": MessageLookupByLibrary.simpleMessage("Add Employee"),
    "addEmployeeDesc": MessageLookupByLibrary.simpleMessage(
      "Add employee using the bottom right button.",
    ),
    "addEmployeeTypeUsingTheBottomRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Add employee type using the bottom right button.",
        ),
    "addExtraTask": MessageLookupByLibrary.simpleMessage("Add Extra Task"),
    "addHoliday": MessageLookupByLibrary.simpleMessage("Add Holiday"),
    "addHolidayUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add holiday using the bottom right button.",
    ),
    "addIncidentReport": MessageLookupByLibrary.simpleMessage(
      "Add Incident Report",
    ),
    "addIncidentReportResponse": MessageLookupByLibrary.simpleMessage(
      "Add Response",
    ),
    "addInstruction": MessageLookupByLibrary.simpleMessage("Add Instruction"),
    "addInstructionText": MessageLookupByLibrary.simpleMessage(
      "Add Instruction Using The Bottom Right Button",
    ),
    "addLeavePolicy": MessageLookupByLibrary.simpleMessage("Add Leave Policy"),
    "addLeaveType": MessageLookupByLibrary.simpleMessage("Add Leave Type"),
    "addLeaveUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add leave using the bottom right button.",
    ),
    "addManualAttendanceUsingTheBottomRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Add manual attendance using the bottom right button.",
        ),
    "addMarkOrNote": MessageLookupByLibrary.simpleMessage("Add Mark or Note"),
    "addMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Add Mobile Number",
    ),
    "addMoreLocationDetails": MessageLookupByLibrary.simpleMessage(
      "Add more location details",
    ),
    "addNewShift": MessageLookupByLibrary.simpleMessage("Add New"),
    "addNews": MessageLookupByLibrary.simpleMessage("Add News"),
    "addNewsText": MessageLookupByLibrary.simpleMessage(
      "Add news using the bottom right button",
    ),
    "addNoteDes": MessageLookupByLibrary.simpleMessage(
      "Add mark or note using the bottom right button.",
    ),
    "addPayroll": MessageLookupByLibrary.simpleMessage("Add Payroll"),
    "addPayrollDesc": MessageLookupByLibrary.simpleMessage(
      "Add payroll using the bottom right button.",
    ),
    "addPenalty": MessageLookupByLibrary.simpleMessage("Add Penalty"),
    "addPenaltyOption": MessageLookupByLibrary.simpleMessage(
      "Add Penalty Option",
    ),
    "addPolicy": MessageLookupByLibrary.simpleMessage("Add policy"),
    "addPolicyText": MessageLookupByLibrary.simpleMessage(
      "Add policy using the bottom right button",
    ),
    "addRole": MessageLookupByLibrary.simpleMessage("Add Role"),
    "addRoleUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add role using the bottom right button.",
    ),
    "addRule": MessageLookupByLibrary.simpleMessage("Add Rule"),
    "addSchedule": MessageLookupByLibrary.simpleMessage("Add Schedule"),
    "addShifting": MessageLookupByLibrary.simpleMessage("Add Shifting"),
    "addShiftingUsingTheBottomRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Add shifting using the bottom right button.",
        ),
    "addSite": MessageLookupByLibrary.simpleMessage("Add Site"),
    "addSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Add Site Supervisor",
    ),
    "addSiteUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add site using the bottom right button.",
    ),
    "addSupervisor": MessageLookupByLibrary.simpleMessage("Add Member"),
    "addTask": MessageLookupByLibrary.simpleMessage("Add Task"),
    "addTaskDesc": MessageLookupByLibrary.simpleMessage(
      "Add task using the bottom right button.",
    ),
    "addType": MessageLookupByLibrary.simpleMessage("Add Type"),
    "addVehicleButton": MessageLookupByLibrary.simpleMessage("Add Vehicle"),
    "addVisitorEntry": MessageLookupByLibrary.simpleMessage(
      "Add Visitor Entry",
    ),
    "addVisitorUsingBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add visitor using the bottom right button.",
    ),
    "address": MessageLookupByLibrary.simpleMessage("Address"),
    "addressDetails": MessageLookupByLibrary.simpleMessage("Address Details"),
    "addressLabel": MessageLookupByLibrary.simpleMessage("Address"),
    "addressLength": MessageLookupByLibrary.simpleMessage(
      "Address must be between 2 and 255 characters",
    ),
    "admin": MessageLookupByLibrary.simpleMessage("Admin"),
    "advanceNotice": MessageLookupByLibrary.simpleMessage(
      "Advance notice required",
    ),
    "advanceNoticeRequired": MessageLookupByLibrary.simpleMessage(
      "Advance notice required",
    ),
    "advanceNoticeRuleHint": m7,
    "afternoon": MessageLookupByLibrary.simpleMessage("Afternoon"),
    "alertInitiator": MessageLookupByLibrary.simpleMessage("Alert Initiator"),
    "all": MessageLookupByLibrary.simpleMessage("All"),
    "allAmountsDisplayedInThisPayslipAreIn":
        MessageLookupByLibrary.simpleMessage(
          "All amounts displayed in this payslip are in",
        ),
    "allEmployees": MessageLookupByLibrary.simpleMessage("All Employees"),
    "allEmployeesAssetReturnDesc": MessageLookupByLibrary.simpleMessage(
      "Update the return permission for all existing employees and use this value for future employees.",
    ),
    "allEmployeesDesc": MessageLookupByLibrary.simpleMessage(
      "Update the notification interval for all existing employees and use the new value for future employees.",
    ),
    "allLanguagesRequiredHint": MessageLookupByLibrary.simpleMessage(
      "(All languages required)",
    ),
    "allNotificationDeleteSuccessfully": MessageLookupByLibrary.simpleMessage(
      "All notification delete successfully",
    ),
    "allNotificationReadSuccessfully": MessageLookupByLibrary.simpleMessage(
      "All notification read successfully",
    ),
    "allSelfieRemindersCount": m8,
    "allSitesUseCompanyDefault": MessageLookupByLibrary.simpleMessage(
      "All sites use company default settings.",
    ),
    "allocatedDays": MessageLookupByLibrary.simpleMessage("Allocated days"),
    "allowEmployeesToReturnAssets": MessageLookupByLibrary.simpleMessage(
      "Allow employees to return assets",
    ),
    "allowEmployeesToReturnAssetsNote": MessageLookupByLibrary.simpleMessage(
      "Company default for new employees. Changing it asks whether to update all existing employees or only new ones. Each employee’s own toggle takes priority.",
    ),
    "allowedRadiusLabel": MessageLookupByLibrary.simpleMessage(
      "Allowed Radius (km)",
    ),
    "anniversaryPolicyAlreadyExists": MessageLookupByLibrary.simpleMessage(
      "An Anniversary policy already exists.",
    ),
    "anniversaryYear": MessageLookupByLibrary.simpleMessage("Anniversary"),
    "announcement": MessageLookupByLibrary.simpleMessage("Announcement"),
    "announcementActiveConfirmDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to activate this announcement?",
    ),
    "announcementAdded": MessageLookupByLibrary.simpleMessage(
      "Announcement added successfully",
    ),
    "announcementDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Announcement deleted successfully",
    ),
    "announcementInactiveConfirmDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to deactivate this announcement?",
    ),
    "announcementLoadError": MessageLookupByLibrary.simpleMessage(
      "Unable to load announcements",
    ),
    "announcementUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Announcement updated successfully",
    ),
    "annualCompensationOffLeaveDay": MessageLookupByLibrary.simpleMessage(
      "Annual Compensatory Off Leave Days",
    ),
    "annualFloaterLeaveDay": MessageLookupByLibrary.simpleMessage(
      "Annual Floater Leave Days",
    ),
    "annualPaidLeaveDay": MessageLookupByLibrary.simpleMessage(
      "Annual Paid Leave Days",
    ),
    "annualQuota": MessageLookupByLibrary.simpleMessage("Annual Quota"),
    "annualquota": MessageLookupByLibrary.simpleMessage("annualQuota"),
    "appName": MessageLookupByLibrary.simpleMessage("MAHAM"),
    "appSettings": MessageLookupByLibrary.simpleMessage("App Settings"),
    "appliedByLabel": MessageLookupByLibrary.simpleMessage("APPLIED BY"),
    "appliedByRoleLabel": MessageLookupByLibrary.simpleMessage(
      "APPLIED BY ROLE",
    ),
    "appliedOnLabel": MessageLookupByLibrary.simpleMessage("APPLIED ON"),
    "appliesTo": MessageLookupByLibrary.simpleMessage("Applies to"),
    "apply": MessageLookupByLibrary.simpleMessage("Apply"),
    "applyBeforeDays": MessageLookupByLibrary.simpleMessage(
      "Apply before (days)",
    ),
    "applyEmployeeAssetReturnDesc": MessageLookupByLibrary.simpleMessage(
      "How should this change apply to employees?",
    ),
    "applyEmployeeAssetReturnTitle": MessageLookupByLibrary.simpleMessage(
      "Apply employee asset return setting?",
    ),
    "applyForYourNextLeaveHere": MessageLookupByLibrary.simpleMessage(
      "Apply for your next leave here",
    ),
    "applyLeave": MessageLookupByLibrary.simpleMessage("Apply Leave"),
    "applyPenalty": MessageLookupByLibrary.simpleMessage("Apply Penalty"),
    "applyPenaltyButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Apply penalty",
    ),
    "applySelfieReminderTimeTo": MessageLookupByLibrary.simpleMessage(
      "Apply selfie reminder time to:",
    ),
    "applynleave": MessageLookupByLibrary.simpleMessage("Apply\nLeave"),
    "approvalActionRevoked": MessageLookupByLibrary.simpleMessage("Revoked"),
    "approvalCurrentFinalAction": MessageLookupByLibrary.simpleMessage(
      "Current final action",
    ),
    "approvalReplacedByNewer": MessageLookupByLibrary.simpleMessage(
      "Replaced by a newer action",
    ),
    "approvalRevokeCurrentFinal": MessageLookupByLibrary.simpleMessage(
      "Revoke current final action",
    ),
    "approvalStatus": MessageLookupByLibrary.simpleMessage("Approval Status"),
    "approve": MessageLookupByLibrary.simpleMessage("Approve"),
    "approveComplaint": MessageLookupByLibrary.simpleMessage(
      "Approve Complaint",
    ),
    "approveComplaintSuccess": MessageLookupByLibrary.simpleMessage(
      "Complaint approved successfully.",
    ),
    "approveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to approve this leave?",
    ),
    "approveLeave": MessageLookupByLibrary.simpleMessage("Approve Leave"),
    "approveRequest": MessageLookupByLibrary.simpleMessage("Approve Request"),
    "approveRequestDescription": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to approve this profile update request?",
    ),
    "approveRequestTitle": MessageLookupByLibrary.simpleMessage(
      "Approve Request",
    ),
    "approveTaskConfirm": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to approve this task?",
    ),
    "approveTaskTitle": MessageLookupByLibrary.simpleMessage("Approve Task?"),
    "approveThisAttendance": MessageLookupByLibrary.simpleMessage(
      "Approve this attendance",
    ),
    "approveTicket": MessageLookupByLibrary.simpleMessage("Approve Ticket"),
    "approveTicketAssignmentHelper": MessageLookupByLibrary.simpleMessage(
      "Defaults to the role selected when the ticket was created. Change the assignment type to Site Supervisor or Site Management when needed.",
    ),
    "approveTicketSuccess": MessageLookupByLibrary.simpleMessage(
      "Ticket approved successfully.",
    ),
    "approved": MessageLookupByLibrary.simpleMessage("approved"),
    "approvedBy": m9,
    "approvedDate": MessageLookupByLibrary.simpleMessage("Approved Date"),
    "april": MessageLookupByLibrary.simpleMessage("April"),
    "areYouSure": MessageLookupByLibrary.simpleMessage("Are you sure?"),
    "areYouSureWantToActiveEmployeeTypeDesc":
        MessageLookupByLibrary.simpleMessage(
          "Are you sure want to active employee type?",
        ),
    "areYouSureWantToCheckin": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to check-in?",
    ),
    "areYouSureWantToCheckout": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to check-out?",
    ),
    "areYouSureWantToDeleteAllNotification":
        MessageLookupByLibrary.simpleMessage(
          "Are you sure want to delete all notification?",
        ),
    "areYouSureWantToDeleteNotification": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to delete notification?",
    ),
    "areYouSureWantToInactiveEmployeeTypeDesc":
        MessageLookupByLibrary.simpleMessage(
          "Are you sure want to inactive employee type?",
        ),
    "areYouSureWantToReleasePayslips": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to release payslips?",
    ),
    "areYouSureYouWantToCancelThisLeave": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to cancel this leave?",
    ),
    "areYouSureYouWantToCloseThisTicket": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to close this ticket?",
    ),
    "areYouSureYouWantToDeactiveAccount": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to request account deletion? This will be sent for approval.",
    ),
    "areYouSureYouWantToRejectTheLeaveIf": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to reject the leave? If so, please give a valid reason.",
    ),
    "arrival": MessageLookupByLibrary.simpleMessage("ARRIVAL"),
    "assetActionActivated": MessageLookupByLibrary.simpleMessage("Activated"),
    "assetActionAssign": MessageLookupByLibrary.simpleMessage("Assigned"),
    "assetActionCancel": MessageLookupByLibrary.simpleMessage("Cancelled"),
    "assetActionCreated": MessageLookupByLibrary.simpleMessage("Created"),
    "assetActionDeactivated": MessageLookupByLibrary.simpleMessage(
      "Deactivated",
    ),
    "assetActionDeleted": MessageLookupByLibrary.simpleMessage("Deleted"),
    "assetActionHandover": MessageLookupByLibrary.simpleMessage("Handed over"),
    "assetActionReassign": MessageLookupByLibrary.simpleMessage("Reassigned"),
    "assetActionReturn": MessageLookupByLibrary.simpleMessage("Returned"),
    "assetActionUpdated": MessageLookupByLibrary.simpleMessage("Updated"),
    "assetActiveAssignment": MessageLookupByLibrary.simpleMessage(
      "Active assignment",
    ),
    "assetActiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to activate this asset?",
    ),
    "assetActiveTitle": MessageLookupByLibrary.simpleMessage("Activate asset"),
    "assetAllCategories": MessageLookupByLibrary.simpleMessage(
      "All categories",
    ),
    "assetAllConditions": MessageLookupByLibrary.simpleMessage(
      "All conditions",
    ),
    "assetAllStatuses": MessageLookupByLibrary.simpleMessage("All statuses"),
    "assetAssign": MessageLookupByLibrary.simpleMessage("Assign"),
    "assetAssignTo": MessageLookupByLibrary.simpleMessage("Assign to"),
    "assetAssignToEmployee": MessageLookupByLibrary.simpleMessage(
      "Assign to employee",
    ),
    "assetAssignToSite": MessageLookupByLibrary.simpleMessage(
      "Assign to Site Supervisor",
    ),
    "assetAssignedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Asset assigned successfully",
    ),
    "assetAssignmentLevel": MessageLookupByLibrary.simpleMessage(
      "Assignment level",
    ),
    "assetCategories": MessageLookupByLibrary.simpleMessage("Categories"),
    "assetCategory": MessageLookupByLibrary.simpleMessage("Category"),
    "assetCategoryActiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to activate this category?",
    ),
    "assetCategoryActiveTitle": MessageLookupByLibrary.simpleMessage(
      "Activate category",
    ),
    "assetCategoryCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Category created successfully",
    ),
    "assetCategoryInactiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to deactivate this category?",
    ),
    "assetCategoryInactiveTitle": MessageLookupByLibrary.simpleMessage(
      "Deactivate category",
    ),
    "assetCategoryNameFormat": MessageLookupByLibrary.simpleMessage(
      "Category name can contain letters, numbers, spaces, dots, hyphens and underscores",
    ),
    "assetCategoryNameMaxLength": MessageLookupByLibrary.simpleMessage(
      "Category name cannot exceed 50 characters",
    ),
    "assetCategoryNameMinLength": MessageLookupByLibrary.simpleMessage(
      "Category name must be at least 2 characters",
    ),
    "assetCategoryNameRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter a category name",
    ),
    "assetCategoryUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Category updated successfully",
    ),
    "assetCompanyPool": MessageLookupByLibrary.simpleMessage("Company pool"),
    "assetCondition": MessageLookupByLibrary.simpleMessage("Condition"),
    "assetConditionDamaged": MessageLookupByLibrary.simpleMessage("Damaged"),
    "assetConditionFair": MessageLookupByLibrary.simpleMessage("Fair"),
    "assetConditionGood": MessageLookupByLibrary.simpleMessage("Good"),
    "assetConditionLost": MessageLookupByLibrary.simpleMessage("Lost"),
    "assetCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Asset created successfully",
    ),
    "assetCurrentHolder": MessageLookupByLibrary.simpleMessage(
      "Current Holder",
    ),
    "assetDeleteDesc": MessageLookupByLibrary.simpleMessage(
      "This action cannot be undone.",
    ),
    "assetDeleteTitle": MessageLookupByLibrary.simpleMessage(
      "Delete this asset?",
    ),
    "assetDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Asset deleted successfully.",
    ),
    "assetDescription": MessageLookupByLibrary.simpleMessage("Description"),
    "assetDescriptionMaxLength": MessageLookupByLibrary.simpleMessage(
      "Description cannot exceed 255 characters",
    ),
    "assetDetails": MessageLookupByLibrary.simpleMessage("Asset Details"),
    "assetHistory": MessageLookupByLibrary.simpleMessage("History"),
    "assetInactiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to deactivate this asset?",
    ),
    "assetInactiveTitle": MessageLookupByLibrary.simpleMessage(
      "Deactivate asset",
    ),
    "assetLevelCompanyToSite": MessageLookupByLibrary.simpleMessage(
      "Company → Site",
    ),
    "assetLevelSiteToEmployee": MessageLookupByLibrary.simpleMessage(
      "Site → Employee",
    ),
    "assetName": MessageLookupByLibrary.simpleMessage("Name"),
    "assetNameFormat": MessageLookupByLibrary.simpleMessage(
      "Asset name can contain letters, numbers, spaces, dots, hyphens and underscores",
    ),
    "assetNameMaxLength": MessageLookupByLibrary.simpleMessage(
      "Asset name cannot exceed 50 characters",
    ),
    "assetNameMinLength": MessageLookupByLibrary.simpleMessage(
      "Asset name must be at least 2 characters",
    ),
    "assetNameRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter asset name",
    ),
    "assetNoAssetsToAssign": MessageLookupByLibrary.simpleMessage(
      "No assets available to assign.",
    ),
    "assetNoHistory": MessageLookupByLibrary.simpleMessage("No history yet."),
    "assetNoSiteSupervisors": MessageLookupByLibrary.simpleMessage(
      "No site supervisors found for this site.",
    ),
    "assetNotFound": MessageLookupByLibrary.simpleMessage("Asset not found."),
    "assetNotes": MessageLookupByLibrary.simpleMessage("Notes"),
    "assetPhotos": MessageLookupByLibrary.simpleMessage("Photos"),
    "assetPleaseSelectAssets": MessageLookupByLibrary.simpleMessage(
      "Please select at least one asset",
    ),
    "assetPleaseSelectCategory": MessageLookupByLibrary.simpleMessage(
      "Please select a category",
    ),
    "assetPleaseSelectEmployee": MessageLookupByLibrary.simpleMessage(
      "Please select an employee",
    ),
    "assetPleaseSelectSite": MessageLookupByLibrary.simpleMessage(
      "Please select Site Supervisor.",
    ),
    "assetPleaseSelectSupervisor": MessageLookupByLibrary.simpleMessage(
      "Please select a site supervisor.",
    ),
    "assetReassignDesc": MessageLookupByLibrary.simpleMessage(
      "Assign this asset to another employee.",
    ),
    "assetReassignedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Asset reassigned successfully.",
    ),
    "assetReturnDesc": MessageLookupByLibrary.simpleMessage(
      "This asset will be returned to the company pool.",
    ),
    "assetReturnDescSite": MessageLookupByLibrary.simpleMessage(
      "This asset will be returned to the site pool.",
    ),
    "assetReturnTitle": MessageLookupByLibrary.simpleMessage(
      "Return this asset?",
    ),
    "assetReturnToCompany": MessageLookupByLibrary.simpleMessage("Company"),
    "assetReturnToSite": MessageLookupByLibrary.simpleMessage("Site"),
    "assetReturnToTitle": MessageLookupByLibrary.simpleMessage(
      "Return asset to?",
    ),
    "assetReturnedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Asset returned successfully.",
    ),
    "assetSelectAssets": MessageLookupByLibrary.simpleMessage("Select assets"),
    "assetSelectAssetsPlaceholder": MessageLookupByLibrary.simpleMessage(
      "Choose assets...",
    ),
    "assetSelectCategory": MessageLookupByLibrary.simpleMessage(
      "Select category",
    ),
    "assetSelectEmployee": MessageLookupByLibrary.simpleMessage(
      "Select employee",
    ),
    "assetSelectEmployeePlaceholder": MessageLookupByLibrary.simpleMessage(
      "Select an employee...",
    ),
    "assetSelectSite": MessageLookupByLibrary.simpleMessage(
      "Select Site Supervisor",
    ),
    "assetSelectSitePlaceholder": MessageLookupByLibrary.simpleMessage(
      "Select Site Supervisor...",
    ),
    "assetSelectSupervisor": MessageLookupByLibrary.simpleMessage(
      "Select site supervisor",
    ),
    "assetSelectSupervisorPlaceholder": MessageLookupByLibrary.simpleMessage(
      "Select a site supervisor...",
    ),
    "assetSerialFormat": MessageLookupByLibrary.simpleMessage(
      "Serial number can contain letters, numbers, dots, hyphens, underscores and slashes",
    ),
    "assetSerialMaxLength": MessageLookupByLibrary.simpleMessage(
      "Serial number cannot exceed 50 characters",
    ),
    "assetSerialMinLength": MessageLookupByLibrary.simpleMessage(
      "Serial number must be at least 2 characters",
    ),
    "assetSerialNumber": MessageLookupByLibrary.simpleMessage("Serial Number"),
    "assetSerialRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter serial number",
    ),
    "assetStatusAvailable": MessageLookupByLibrary.simpleMessage("Available"),
    "assetStatusWithEmployee": MessageLookupByLibrary.simpleMessage(
      "With employee",
    ),
    "assetStatusWithSite": MessageLookupByLibrary.simpleMessage(
      "With Site Supervisor",
    ),
    "assetUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Asset updated successfully",
    ),
    "assets": MessageLookupByLibrary.simpleMessage("Assets"),
    "assign": MessageLookupByLibrary.simpleMessage("Assign"),
    "assignAsset": MessageLookupByLibrary.simpleMessage("Assign asset"),
    "assignComplaint": MessageLookupByLibrary.simpleMessage("Assign Complaint"),
    "assignComplaintSuccess": MessageLookupByLibrary.simpleMessage(
      "Complaint assigned successfully.",
    ),
    "assignEmployee": MessageLookupByLibrary.simpleMessage("Assign Employee"),
    "assignEmployeeScheduling": MessageLookupByLibrary.simpleMessage(
      "Scheduling",
    ),
    "assignGuardPrerequisiteAddEmployee": MessageLookupByLibrary.simpleMessage(
      "Add at least one Employee",
    ),
    "assignGuardPrerequisiteAddShift": MessageLookupByLibrary.simpleMessage(
      "Add shift for the selected site",
    ),
    "assignGuardPrerequisiteAddSiteSupervisor":
        MessageLookupByLibrary.simpleMessage(
          "Add at least one Site Supervisor",
        ),
    "assignGuardPrerequisiteBannerFooter": MessageLookupByLibrary.simpleMessage(
      "Once these are added, you can create a schedule.",
    ),
    "assignGuardPrerequisiteBannerFooterEdit":
        MessageLookupByLibrary.simpleMessage(
          "Once these are resolved, you can update the schedule.",
        ),
    "assignGuardPrerequisiteBannerIntro": MessageLookupByLibrary.simpleMessage(
      "Please complete the following before adding a schedule:",
    ),
    "assignGuardPrerequisiteBannerIntroEdit":
        MessageLookupByLibrary.simpleMessage(
          "Please resolve the following before updating this schedule:",
        ),
    "assignIncidentReport": MessageLookupByLibrary.simpleMessage(
      "Assign Incident Report",
    ),
    "assignIncidentReportDesc": MessageLookupByLibrary.simpleMessage(
      "Select a role and one or more users to handle this incident report.",
    ),
    "assignIncidentReportSuccess": MessageLookupByLibrary.simpleMessage(
      "Incident report assigned successfully",
    ),
    "assignPeerVerification": MessageLookupByLibrary.simpleMessage(
      "Assign Peer Verification",
    ),
    "assignPeerVerificationAgain": MessageLookupByLibrary.simpleMessage(
      "Assign again",
    ),
    "assignTicket": MessageLookupByLibrary.simpleMessage("Assign Ticket"),
    "assignTicketSuccess": MessageLookupByLibrary.simpleMessage(
      "Ticket assigned successfully.",
    ),
    "assignTo": MessageLookupByLibrary.simpleMessage("Assign To"),
    "assignToMember": MessageLookupByLibrary.simpleMessage("Assign To Member"),
    "assignToRole": MessageLookupByLibrary.simpleMessage("Assign To Role"),
    "assignToSpecificUsersOptional": MessageLookupByLibrary.simpleMessage(
      "Assign to Specific Users (Optional)",
    ),
    "assignToSupervisor": MessageLookupByLibrary.simpleMessage(
      "Assign To Supervisor",
    ),
    "assignToUsers": MessageLookupByLibrary.simpleMessage("Assign To Users"),
    "assigned": MessageLookupByLibrary.simpleMessage("Assigned"),
    "assignedAt": MessageLookupByLibrary.simpleMessage("Assigned At"),
    "assignedBy": MessageLookupByLibrary.simpleMessage("Assigned By"),
    "assignedSites": MessageLookupByLibrary.simpleMessage("Assigned Sites"),
    "assignedTheTask": m10,
    "assignedTo": m11,
    "assignedToLabel": MessageLookupByLibrary.simpleMessage("Assigned to"),
    "assigneeType": MessageLookupByLibrary.simpleMessage("Assignee Type"),
    "assignmentNotes": MessageLookupByLibrary.simpleMessage("Assignment Notes"),
    "assignmentType": MessageLookupByLibrary.simpleMessage("Assignment Type"),
    "attach": MessageLookupByLibrary.simpleMessage("Attach"),
    "attachNotesAndDocuments": MessageLookupByLibrary.simpleMessage(
      "Attach Notes and Documents",
    ),
    "attachedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attached successfully",
    ),
    "attachmentCount": m12,
    "attachments": m13,
    "attemptCountItem": m14,
    "attemptHistory": MessageLookupByLibrary.simpleMessage("Attempt History"),
    "attendance": MessageLookupByLibrary.simpleMessage("Attendance"),
    "attendanceActionRequired": MessageLookupByLibrary.simpleMessage(
      "Please choose whether to approve attendance or keep the previous action.",
    ),
    "attendanceAlert": MessageLookupByLibrary.simpleMessage("Attendance Alert"),
    "attendanceApproval": MessageLookupByLibrary.simpleMessage(
      "Attendance Approval",
    ),
    "attendanceApprovalAbsent": MessageLookupByLibrary.simpleMessage("Absent"),
    "attendanceApprovalActionColumn": MessageLookupByLibrary.simpleMessage(
      "Action",
    ),
    "attendanceApprovalActionHistory": MessageLookupByLibrary.simpleMessage(
      "Action History",
    ),
    "attendanceApprovalActionPartiallyApproved":
        MessageLookupByLibrary.simpleMessage("Partially Approved"),
    "attendanceApprovalActionPendingEarlyCheckout":
        MessageLookupByLibrary.simpleMessage("Pending Early Check-out"),
    "attendanceApprovalActionPendingLateCheckin":
        MessageLookupByLibrary.simpleMessage("Pending Late Check-in"),
    "attendanceApprovalActionRejectedPenalty":
        MessageLookupByLibrary.simpleMessage("Rejected + Penalty"),
    "attendanceApprovalActionRejectedPenaltyAmount": m15,
    "attendanceApprovalActionScopeNote": MessageLookupByLibrary.simpleMessage(
      "This action applies to this request and all previous requests on this employee\'s shift for the same day.",
    ),
    "attendanceApprovalActionUnknown": MessageLookupByLibrary.simpleMessage(
      "Unknown",
    ),
    "attendanceApprovalActual": MessageLookupByLibrary.simpleMessage("ACTUAL"),
    "attendanceApprovalActualTime": MessageLookupByLibrary.simpleMessage(
      "Actual",
    ),
    "attendanceApprovalAgainCheckIn": MessageLookupByLibrary.simpleMessage(
      "Again check-in",
    ),
    "attendanceApprovalAgainCheckOut": MessageLookupByLibrary.simpleMessage(
      "Again check-out",
    ),
    "attendanceApprovalApprovalScopeNote": MessageLookupByLibrary.simpleMessage(
      "Approving will override any previous rejections and remove associated penalties for this shift.",
    ),
    "attendanceApprovalApproveConfirm": MessageLookupByLibrary.simpleMessage(
      "Approve this late attendance without penalty?",
    ),
    "attendanceApprovalApproveTitle": MessageLookupByLibrary.simpleMessage(
      "Approve Attendance",
    ),
    "attendanceApprovalApproved": MessageLookupByLibrary.simpleMessage(
      "Approved",
    ),
    "attendanceApprovalApprovedSuccess": MessageLookupByLibrary.simpleMessage(
      "Attendance approved successfully.",
    ),
    "attendanceApprovalArrivedLate": m16,
    "attendanceApprovalBy": m17,
    "attendanceApprovalByLower": m18,
    "attendanceApprovalByPerformed": m19,
    "attendanceApprovalChange": MessageLookupByLibrary.simpleMessage(
      "Change: ",
    ),
    "attendanceApprovalCompanyApproval": MessageLookupByLibrary.simpleMessage(
      "COMPANY APPROVAL",
    ),
    "attendanceApprovalDateLabel": MessageLookupByLibrary.simpleMessage("DATE"),
    "attendanceApprovalEarlyCheckOut": MessageLookupByLibrary.simpleMessage(
      "Early check-out",
    ),
    "attendanceApprovalEarlyCheckOutCompact":
        MessageLookupByLibrary.simpleMessage("EARLY\nCHECK-OUT"),
    "attendanceApprovalEarlyCheckOutTitle":
        MessageLookupByLibrary.simpleMessage("Early Check-out"),
    "attendanceApprovalEnterPenaltyAmount":
        MessageLookupByLibrary.simpleMessage("Enter penalty amount"),
    "attendanceApprovalEnterRejectionReason":
        MessageLookupByLibrary.simpleMessage("Enter rejection reason"),
    "attendanceApprovalEnterValidAmount": MessageLookupByLibrary.simpleMessage(
      "Enter a valid amount",
    ),
    "attendanceApprovalEscalated": MessageLookupByLibrary.simpleMessage(
      "Attendance Approval Escalated",
    ),
    "attendanceApprovalEscalatedDesc": m20,
    "attendanceApprovalEscalationThreshold":
        MessageLookupByLibrary.simpleMessage(
          "Attendance Approval Escalation Threshold (Minutes)",
        ),
    "attendanceApprovalEscalationThresholdDesc":
        MessageLookupByLibrary.simpleMessage(
          "Time in minutes before a site-pending late check-in / early check-out approval is automatically escalated to the company.",
        ),
    "attendanceApprovalExistingActionsCount": m21,
    "attendanceApprovalExistingActionsFound":
        MessageLookupByLibrary.simpleMessage("Existing Actions Found"),
    "attendanceApprovalExistingActionsWarning":
        MessageLookupByLibrary.simpleMessage(
          "An action has already been taken for this Guard, Shift and Date. Please review the existing actions before proceeding.",
        ),
    "attendanceApprovalFinalStatus": MessageLookupByLibrary.simpleMessage(
      "Final status",
    ),
    "attendanceApprovalFullDayAbsent": MessageLookupByLibrary.simpleMessage(
      "Full Day Absent",
    ),
    "attendanceApprovalFullShiftHistory": MessageLookupByLibrary.simpleMessage(
      "Full shift history",
    ),
    "attendanceApprovalGracePeriod": MessageLookupByLibrary.simpleMessage(
      "GRACE PERIOD",
    ),
    "attendanceApprovalGracePeriodMinutes": m22,
    "attendanceApprovalGranted": MessageLookupByLibrary.simpleMessage(
      "Attendance Approval Granted",
    ),
    "attendanceApprovalHalfDay": MessageLookupByLibrary.simpleMessage(
      "Half Day",
    ),
    "attendanceApprovalHalfDayLeave": MessageLookupByLibrary.simpleMessage(
      "Half Day Leave",
    ),
    "attendanceApprovalHistoryGroupTitle": m23,
    "attendanceApprovalLateCheckIn": MessageLookupByLibrary.simpleMessage(
      "Late check-in",
    ),
    "attendanceApprovalLateCheckInCompact":
        MessageLookupByLibrary.simpleMessage("LATE\nCHECK-IN"),
    "attendanceApprovalLateCheckInTitle": MessageLookupByLibrary.simpleMessage(
      "Late Check-in",
    ),
    "attendanceApprovalLeftEarly": m24,
    "attendanceApprovalManualEntry": MessageLookupByLibrary.simpleMessage(
      "Manual entry",
    ),
    "attendanceApprovalNoExistingActions": MessageLookupByLibrary.simpleMessage(
      "No existing actions",
    ),
    "attendanceApprovalNoExistingActionsFound":
        MessageLookupByLibrary.simpleMessage("No existing actions found"),
    "attendanceApprovalNoShiftHistory": MessageLookupByLibrary.simpleMessage(
      "No shift history available.",
    ),
    "attendanceApprovalNoUpdatesRecorded": MessageLookupByLibrary.simpleMessage(
      "No updates recorded.",
    ),
    "attendanceApprovalPenalty": MessageLookupByLibrary.simpleMessage(
      "Penalty",
    ),
    "attendanceApprovalPenaltyAmountEmptyError":
        MessageLookupByLibrary.simpleMessage("Penalty amount is required"),
    "attendanceApprovalPenaltyAmountLabel":
        MessageLookupByLibrary.simpleMessage("Penalty amount"),
    "attendanceApprovalPenaltyAmountRequired":
        MessageLookupByLibrary.simpleMessage("Penalty Amount"),
    "attendanceApprovalPenaltyDeduction": MessageLookupByLibrary.simpleMessage(
      "Penalty Deduction",
    ),
    "attendanceApprovalPending": MessageLookupByLibrary.simpleMessage(
      "Pending",
    ),
    "attendanceApprovalPreviousActions": MessageLookupByLibrary.simpleMessage(
      "Previous Actions",
    ),
    "attendanceApprovalReasonEmptyError": MessageLookupByLibrary.simpleMessage(
      "Reason is required",
    ),
    "attendanceApprovalReasonPrefix": MessageLookupByLibrary.simpleMessage(
      "Reason ",
    ),
    "attendanceApprovalRejectFullDayAbsent":
        MessageLookupByLibrary.simpleMessage("Absent"),
    "attendanceApprovalRejectHalfDayLeave":
        MessageLookupByLibrary.simpleMessage("Half Day"),
    "attendanceApprovalRejected": MessageLookupByLibrary.simpleMessage(
      "Rejected",
    ),
    "attendanceApprovalRejectedSuccess": MessageLookupByLibrary.simpleMessage(
      "Attendance rejected successfully.",
    ),
    "attendanceApprovalRejectionAction": MessageLookupByLibrary.simpleMessage(
      "Rejection Action",
    ),
    "attendanceApprovalRejectionReasonColon":
        MessageLookupByLibrary.simpleMessage("Rejection Reason: "),
    "attendanceApprovalRequest": MessageLookupByLibrary.simpleMessage(
      "Attendance Approval Request",
    ),
    "attendanceApprovalRequestDetails": MessageLookupByLibrary.simpleMessage(
      "Request Details",
    ),
    "attendanceApprovalRequestFallback": MessageLookupByLibrary.simpleMessage(
      "Request",
    ),
    "attendanceApprovalScheduled": MessageLookupByLibrary.simpleMessage(
      "SCHEDULED",
    ),
    "attendanceApprovalScheduledTime": MessageLookupByLibrary.simpleMessage(
      "Scheduled",
    ),
    "attendanceApprovalShiftActions": MessageLookupByLibrary.simpleMessage(
      "Shift Actions",
    ),
    "attendanceApprovalShiftContext": MessageLookupByLibrary.simpleMessage(
      "SHIFT CONTEXT",
    ),
    "attendanceApprovalShowAll": MessageLookupByLibrary.simpleMessage(
      "Show All",
    ),
    "attendanceApprovalShowLess": MessageLookupByLibrary.simpleMessage(
      "Show less",
    ),
    "attendanceApprovalShowLessCapitalized":
        MessageLookupByLibrary.simpleMessage("Show Less"),
    "attendanceApprovalShowMore": m25,
    "attendanceApprovalSiteApproval": MessageLookupByLibrary.simpleMessage(
      "SITE APPROVAL",
    ),
    "attendanceApprovalThisRequest": MessageLookupByLibrary.simpleMessage(
      "This request",
    ),
    "attendanceApproveOnlyQuestion": MessageLookupByLibrary.simpleMessage(
      "Do you want to approve this attendance record?",
    ),
    "attendanceAwaitingCompanyCount": m26,
    "attendanceDays": MessageLookupByLibrary.simpleMessage("Attendance Days"),
    "attendanceDeductPenalty": MessageLookupByLibrary.simpleMessage(
      "Deduct penalty from salary",
    ),
    "attendanceDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attendance deleted successfully.",
    ),
    "attendanceFilterStatus": MessageLookupByLibrary.simpleMessage(
      "Select Status",
    ),
    "attendanceFollowupQuestion": MessageLookupByLibrary.simpleMessage(
      "Do you want to approve this attendance, or should the previous action apply for this attendance record?",
    ),
    "attendanceFromEarlyCheckOut": MessageLookupByLibrary.simpleMessage(
      "From early check-out",
    ),
    "attendanceFromLateCheckIn": MessageLookupByLibrary.simpleMessage(
      "From late check-in",
    ),
    "attendanceFromManualEntry": MessageLookupByLibrary.simpleMessage(
      "From manual entry",
    ),
    "attendanceFromMissedSelfie": MessageLookupByLibrary.simpleMessage(
      "From missed selfie",
    ),
    "attendanceFullDayOff": MessageLookupByLibrary.simpleMessage(
      "Full Day Off",
    ),
    "attendanceGraceSettings": MessageLookupByLibrary.simpleMessage(
      "Attendance Grace Settings",
    ),
    "attendanceInfo": MessageLookupByLibrary.simpleMessage("Attendance Info"),
    "attendanceRecorded": MessageLookupByLibrary.simpleMessage(
      "Your attendance has been recorded successfully.",
    ),
    "attendanceSitePendingCount": m27,
    "attendanceUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attendance updated successfully.",
    ),
    "attendanceWarning": MessageLookupByLibrary.simpleMessage(
      "Please upload your attendance image within 5 minutes. If not uploaded, the system will mark you absent automatically.",
    ),
    "august": MessageLookupByLibrary.simpleMessage("August"),
    "autoCalculated": MessageLookupByLibrary.simpleMessage("Auto calculated"),
    "autoCheckOut": MessageLookupByLibrary.simpleMessage("Auto Check-out"),
    "autoCheckOutUpper": MessageLookupByLibrary.simpleMessage("AUTO CHECK-OUT"),
    "autoEscalatedToCompany": MessageLookupByLibrary.simpleMessage(
      "Auto Escalated to Company",
    ),
    "availability": MessageLookupByLibrary.simpleMessage("Availability"),
    "availabilitySetting": MessageLookupByLibrary.simpleMessage(
      "Availability Setting",
    ),
    "availabilitySettingUpdatedSuccessfully":
        MessageLookupByLibrary.simpleMessage(
          "Availability setting updated successfully.",
        ),
    "available": MessageLookupByLibrary.simpleMessage("Available"),
    "availableSlots": MessageLookupByLibrary.simpleMessage("Available Slots"),
    "availableThisWeek": MessageLookupByLibrary.simpleMessage(
      "Available This Week",
    ),
    "awaitingReviewDesc": MessageLookupByLibrary.simpleMessage(
      "Awaiting review from supervisor or admin",
    ),
    "backToHome": MessageLookupByLibrary.simpleMessage("Back to Home"),
    "backupKey": MessageLookupByLibrary.simpleMessage("Backup key"),
    "bankAccountHolderName": MessageLookupByLibrary.simpleMessage(
      "Account Holder Name",
    ),
    "bankAccountName": m28,
    "bankAccountNumber": MessageLookupByLibrary.simpleMessage(
      "Bank Account Number",
    ),
    "bankDetails": MessageLookupByLibrary.simpleMessage("Bank Details"),
    "bankDetailsNextLineTitle": MessageLookupByLibrary.simpleMessage(
      "Bank \nDetails",
    ),
    "bankDetailsTitle": MessageLookupByLibrary.simpleMessage("Bank Details"),
    "bankDetailsUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Bank details updated successfully.",
    ),
    "bankName": MessageLookupByLibrary.simpleMessage("Bank Name"),
    "bankNameMax": MessageLookupByLibrary.simpleMessage(
      "Bank name must be at most 55 characters.",
    ),
    "bankNameMin": MessageLookupByLibrary.simpleMessage(
      "Bank name must be at least 2 characters.",
    ),
    "bankNameTitle": MessageLookupByLibrary.simpleMessage("Bank Name"),
    "bankSwiftCode": MessageLookupByLibrary.simpleMessage("Bank IBAN Code"),
    "bankTransfer": MessageLookupByLibrary.simpleMessage("Bank\nTransfer"),
    "basicInformation": MessageLookupByLibrary.simpleMessage(
      "Basic Information",
    ),
    "basicWage": MessageLookupByLibrary.simpleMessage("Basic Wage"),
    "basicWageData": m29,
    "basicWageTitle": MessageLookupByLibrary.simpleMessage("Basic Wage"),
    "bonus": MessageLookupByLibrary.simpleMessage("Bonus"),
    "bonusAndOvertime": MessageLookupByLibrary.simpleMessage(
      "Bonus and \nOvertime",
    ),
    "bonusAndOvertimeTitle": MessageLookupByLibrary.simpleMessage(
      "Bonus and Overtime",
    ),
    "bonusAndPenaltyDeductions": MessageLookupByLibrary.simpleMessage(
      "Bonus and Penalty Deductions",
    ),
    "bonusData": m30,
    "bonusNote": MessageLookupByLibrary.simpleMessage("Bonus note"),
    "bonusNoteIssuesDismiss": MessageLookupByLibrary.simpleMessage("Dismiss"),
    "bonusNoteIssuesSummary": m31,
    "bonusNoteRequired": MessageLookupByLibrary.simpleMessage(
      "A note is required when the bonus is greater than 0",
    ),
    "bonusUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Overtime and bonus updated successfully.",
    ),
    "both": MessageLookupByLibrary.simpleMessage("Both"),
    "bug": MessageLookupByLibrary.simpleMessage("Bug"),
    "calculate": MessageLookupByLibrary.simpleMessage("Calculate"),
    "calculating": MessageLookupByLibrary.simpleMessage("Calculating…"),
    "calendarPolicyAlreadyExists": MessageLookupByLibrary.simpleMessage(
      "A Calendar year policy already exists.",
    ),
    "calendarYear": MessageLookupByLibrary.simpleMessage("Calendar year"),
    "camera": MessageLookupByLibrary.simpleMessage("Camera"),
    "cameraPermissionLabel": MessageLookupByLibrary.simpleMessage("Camera"),
    "cameraPermissionRequired": MessageLookupByLibrary.simpleMessage(
      "Camera permission is required to scan QR codes",
    ),
    "canReturnAssets": MessageLookupByLibrary.simpleMessage(
      "Can return assets",
    ),
    "canReturnAssetsNote": MessageLookupByLibrary.simpleMessage(
      "When enabled, this employee can return assets assigned to them from the mobile app.",
    ),
    "cancel": MessageLookupByLibrary.simpleMessage("Cancel"),
    "cancelLeave": MessageLookupByLibrary.simpleMessage("Cancel Leave"),
    "cancelManualEntryRequestDesc": MessageLookupByLibrary.simpleMessage(
      "This will withdraw your pending request. Company approval is not required.",
    ),
    "cancelManualEntryRequestTitle": MessageLookupByLibrary.simpleMessage(
      "Cancel manual entry request?",
    ),
    "cancelScheduleConfirmText": MessageLookupByLibrary.simpleMessage(
      "You want to cancel this scheduling?",
    ),
    "cancelScheduleDesc": m32,
    "cancelScheduleSuccessfully": MessageLookupByLibrary.simpleMessage(
      "This scheduling has been cancelled successfully.",
    ),
    "canceled": MessageLookupByLibrary.simpleMessage("CANCELED"),
    "cancelled": MessageLookupByLibrary.simpleMessage("Cancelled"),
    "cancelledLeave": MessageLookupByLibrary.simpleMessage("Cancelled Leave"),
    "cancelledTaskImages": MessageLookupByLibrary.simpleMessage(
      "Cancelled Task Images",
    ),
    "cannotChangeLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Cannot change leave policy at this time.",
    ),
    "cannotChangePastPeriod": MessageLookupByLibrary.simpleMessage(
      "Cannot change a past period",
    ),
    "cannotChangeStartedScheduling": MessageLookupByLibrary.simpleMessage(
      "Cannot change a schedule that has already started.",
    ),
    "cannotChangeToPastTime": MessageLookupByLibrary.simpleMessage(
      "Cannot change the schedule to a past time.",
    ),
    "cannotReactivateCancelledScheduling": MessageLookupByLibrary.simpleMessage(
      "Cannot reactivate schedule once it is cancelled.",
    ),
    "captureSelfie": MessageLookupByLibrary.simpleMessage("Capture Selfie"),
    "carryForward": MessageLookupByLibrary.simpleMessage(
      "Carry forward (days)",
    ),
    "carryForwardDays": MessageLookupByLibrary.simpleMessage(
      "Carry forward (days)",
    ),
    "carryForwardDaysLabel": m33,
    "ceoRoleAssignmentRequiredMessage": MessageLookupByLibrary.simpleMessage(
      "No user is currently assigned to the CEO role. Please assign a user to the CEO role to ensure support tickets can escalate correctly.",
    ),
    "change": MessageLookupByLibrary.simpleMessage("Change"),
    "changeLanguage": MessageLookupByLibrary.simpleMessage("Change Language"),
    "changeLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Change Leave Policy",
    ),
    "changeLeavePolicyDesc": m34,
    "changePassword": MessageLookupByLibrary.simpleMessage("Change Password"),
    "changePasswordDesc": MessageLookupByLibrary.simpleMessage(
      "Enter your current password and choose a new one to keep your account secure.",
    ),
    "changePasswordScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Change Password",
    ),
    "changePasswordSuccessDescription": MessageLookupByLibrary.simpleMessage(
      "Your password has been updated successfully.",
    ),
    "changePasswordSuccessTitle": MessageLookupByLibrary.simpleMessage(
      "Password Updated",
    ),
    "changePeriod": MessageLookupByLibrary.simpleMessage("Change Period"),
    "changePeriodWithinHint": MessageLookupByLibrary.simpleMessage(
      "Choose dates within this schedule. A day whose shift has already started stays unchanged; later days can still be changed.",
    ),
    "changeTheme": MessageLookupByLibrary.simpleMessage("Change Theme"),
    "chat": MessageLookupByLibrary.simpleMessage("Chat"),
    "chatAccurateTo": m35,
    "chatAudio": MessageLookupByLibrary.simpleMessage("Audio"),
    "chatClear": MessageLookupByLibrary.simpleMessage("Clear Chat"),
    "chatClearConfirm": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to clear this conversation history?",
    ),
    "chatClearTitle": MessageLookupByLibrary.simpleMessage("Clear chat?"),
    "chatCompany": MessageLookupByLibrary.simpleMessage("Company"),
    "chatCompanyRoles": MessageLookupByLibrary.simpleMessage("Company Roles"),
    "chatConnecting": MessageLookupByLibrary.simpleMessage("Connecting…"),
    "chatCreateGroup": MessageLookupByLibrary.simpleMessage("Create group"),
    "chatDelete": MessageLookupByLibrary.simpleMessage("Delete Chat"),
    "chatDeleteConfirm": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this conversation?",
    ),
    "chatDeleteTitle": MessageLookupByLibrary.simpleMessage("Delete chat?"),
    "chatDocument": MessageLookupByLibrary.simpleMessage("Document"),
    "chatEdited": MessageLookupByLibrary.simpleMessage("Edited"),
    "chatFileTooLarge": m36,
    "chatGoToMessage": MessageLookupByLibrary.simpleMessage(
      "Go to original message",
    ),
    "chatGroupAddMembers": MessageLookupByLibrary.simpleMessage("Add members"),
    "chatGroupAdmin": MessageLookupByLibrary.simpleMessage("Admin"),
    "chatGroupCreated": MessageLookupByLibrary.simpleMessage("Group created."),
    "chatGroupDelete": MessageLookupByLibrary.simpleMessage("Delete group"),
    "chatGroupDeleteConfirm": MessageLookupByLibrary.simpleMessage(
      "This will delete the group for all members.",
    ),
    "chatGroupDeleteTitle": MessageLookupByLibrary.simpleMessage(
      "Delete group?",
    ),
    "chatGroupDescription": MessageLookupByLibrary.simpleMessage(
      "Description (optional)",
    ),
    "chatGroupDescriptionMax": MessageLookupByLibrary.simpleMessage(
      "Description must be at most 500 characters.",
    ),
    "chatGroupEdit": MessageLookupByLibrary.simpleMessage("Edit group"),
    "chatGroupInfo": MessageLookupByLibrary.simpleMessage("Group info"),
    "chatGroupLeave": MessageLookupByLibrary.simpleMessage("Leave group"),
    "chatGroupLeaveConfirm": MessageLookupByLibrary.simpleMessage(
      "You will no longer receive messages from this group.",
    ),
    "chatGroupLeaveTitle": MessageLookupByLibrary.simpleMessage("Leave group?"),
    "chatGroupLeft": MessageLookupByLibrary.simpleMessage(
      "You left the group.",
    ),
    "chatGroupMemberCount": m37,
    "chatGroupMemberNotEligible": MessageLookupByLibrary.simpleMessage(
      "One or more people cannot be added to this group.",
    ),
    "chatGroupMembers": MessageLookupByLibrary.simpleMessage("Members"),
    "chatGroupMinMembers": MessageLookupByLibrary.simpleMessage(
      "Select at least one member.",
    ),
    "chatGroupName": MessageLookupByLibrary.simpleMessage("Group name"),
    "chatGroupNameMax": MessageLookupByLibrary.simpleMessage(
      "Group name must be at most 100 characters.",
    ),
    "chatGroupNameMin": MessageLookupByLibrary.simpleMessage(
      "Group name must be at least 3 characters.",
    ),
    "chatGroupNameRequired": MessageLookupByLibrary.simpleMessage(
      "Group name is required.",
    ),
    "chatGroupNoDescription": MessageLookupByLibrary.simpleMessage(
      "No description",
    ),
    "chatGroupNotAdmin": MessageLookupByLibrary.simpleMessage(
      "Only the group admin can do this.",
    ),
    "chatGroupNotAllowed": MessageLookupByLibrary.simpleMessage(
      "You cannot create a group.",
    ),
    "chatGroupNotFound": MessageLookupByLibrary.simpleMessage(
      "This group is no longer available.",
    ),
    "chatGroupNotMember": MessageLookupByLibrary.simpleMessage(
      "You are not a member of this group.",
    ),
    "chatGroupRemoveConfirm": m38,
    "chatGroupRemovePhoto": MessageLookupByLibrary.simpleMessage(
      "Remove photo",
    ),
    "chatGroupRemoveTitle": MessageLookupByLibrary.simpleMessage(
      "Remove member?",
    ),
    "chatGroupUpdated": MessageLookupByLibrary.simpleMessage("Group updated."),
    "chatGroups": MessageLookupByLibrary.simpleMessage("Groups"),
    "chatGuards": MessageLookupByLibrary.simpleMessage("Employees"),
    "chatInvalidDocument": MessageLookupByLibrary.simpleMessage(
      "Only DOC and DOCX files are allowed.",
    ),
    "chatInvalidMedia": MessageLookupByLibrary.simpleMessage(
      "Only image, video, or audio files are allowed.",
    ),
    "chatInvalidPdf": MessageLookupByLibrary.simpleMessage(
      "Only PDF files are allowed.",
    ),
    "chatLoadConversationsFailed": MessageLookupByLibrary.simpleMessage(
      "We couldn\'t load your conversations. Please try again.",
    ),
    "chatLoadMessagesFailed": MessageLookupByLibrary.simpleMessage(
      "Couldn\'t load messages",
    ),
    "chatLoadRecipientsFailed": MessageLookupByLibrary.simpleMessage(
      "We couldn\'t load the recipients. Please try again.",
    ),
    "chatMaxFiles": MessageLookupByLibrary.simpleMessage(
      "You can upload up to 5 files.",
    ),
    "chatMedia": MessageLookupByLibrary.simpleMessage("Media"),
    "chatMessageTooLong": MessageLookupByLibrary.simpleMessage(
      "Message cannot exceed 2000 characters.",
    ),
    "chatNew": MessageLookupByLibrary.simpleMessage("New Chat"),
    "chatNoConversations": MessageLookupByLibrary.simpleMessage(
      "No conversations yet",
    ),
    "chatNoConversationsHint": MessageLookupByLibrary.simpleMessage(
      "Start a new chat with your team members.",
    ),
    "chatNoGroups": MessageLookupByLibrary.simpleMessage("No groups yet"),
    "chatNoGroupsHint": MessageLookupByLibrary.simpleMessage(
      "Create a group to message several people at once.",
    ),
    "chatNoMatches": MessageLookupByLibrary.simpleMessage(
      "No conversations match your search.",
    ),
    "chatNoMessages": MessageLookupByLibrary.simpleMessage("No messages yet"),
    "chatNoPeople": MessageLookupByLibrary.simpleMessage("No people found"),
    "chatNoPeopleHint": MessageLookupByLibrary.simpleMessage(
      "Try a different search or check again later.",
    ),
    "chatOriginalUnavailable": MessageLookupByLibrary.simpleMessage(
      "Original message is unavailable.",
    ),
    "chatPdf": MessageLookupByLibrary.simpleMessage("PDF"),
    "chatPhoto": MessageLookupByLibrary.simpleMessage("Photo"),
    "chatReply": MessageLookupByLibrary.simpleMessage("Reply"),
    "chatRoleGuard": MessageLookupByLibrary.simpleMessage("Employee"),
    "chatSearchConversations": MessageLookupByLibrary.simpleMessage(
      "Search conversations",
    ),
    "chatSearchMembers": MessageLookupByLibrary.simpleMessage("Search members"),
    "chatSearchPeople": MessageLookupByLibrary.simpleMessage(
      "Search people...",
    ),
    "chatSelectMembers": MessageLookupByLibrary.simpleMessage("Select members"),
    "chatSendCurrentLocation": MessageLookupByLibrary.simpleMessage(
      "Send current location",
    ),
    "chatSiteSupervisors": MessageLookupByLibrary.simpleMessage(
      "Site Supervisors",
    ),
    "chatSomethingWrong": MessageLookupByLibrary.simpleMessage(
      "Something went wrong",
    ),
    "chatStartWith": m39,
    "chatStopDeactivated": MessageLookupByLibrary.simpleMessage(
      "This user has been deactivated. Messaging is no longer available.",
    ),
    "chatStopDeleted": MessageLookupByLibrary.simpleMessage(
      "This user has been deleted. Messaging is no longer available.",
    ),
    "chatStopGuard": MessageLookupByLibrary.simpleMessage(
      "Conversation stopped because the employee site changed.",
    ),
    "chatStopGuardSelf": MessageLookupByLibrary.simpleMessage(
      "You are no longer assigned to this site. Messaging is no longer available.",
    ),
    "chatStopSupervisor": MessageLookupByLibrary.simpleMessage(
      "This supervisor is no longer part of this site.",
    ),
    "chatStopSupervisorSelf": MessageLookupByLibrary.simpleMessage(
      "You are no longer part of this site.",
    ),
    "chatSupervisors": MessageLookupByLibrary.simpleMessage("Supervisors"),
    "chatSystemMemberAdded": m40,
    "chatSystemMemberLeft": m41,
    "chatSystemMemberRemoved": m42,
    "chatTryAgain": MessageLookupByLibrary.simpleMessage("Please try again."),
    "chatUnknown": MessageLookupByLibrary.simpleMessage("Unknown"),
    "chatUnread": MessageLookupByLibrary.simpleMessage("Unread"),
    "chatUploadFailed": MessageLookupByLibrary.simpleMessage(
      "Failed to upload files.",
    ),
    "chatVideo": MessageLookupByLibrary.simpleMessage("Video"),
    "chatViewProfile": MessageLookupByLibrary.simpleMessage("View Profile"),
    "chatWriteMessage": MessageLookupByLibrary.simpleMessage(
      "Write a message...",
    ),
    "chatYou": MessageLookupByLibrary.simpleMessage("You"),
    "checkIn": MessageLookupByLibrary.simpleMessage("Check In"),
    "checkInGreaterDes": MessageLookupByLibrary.simpleMessage(
      "check In time not greater than check out time",
    ),
    "checkOut": MessageLookupByLibrary.simpleMessage("Check Out"),
    "checkOutLowerDes": MessageLookupByLibrary.simpleMessage(
      "check out time not lower than check in time",
    ),
    "checkin": MessageLookupByLibrary.simpleMessage("Check-in"),
    "checkinTime": MessageLookupByLibrary.simpleMessage("Check-In Time"),
    "checkingIn": MessageLookupByLibrary.simpleMessage("Verifying check-in..."),
    "checkout": MessageLookupByLibrary.simpleMessage("Check-out"),
    "checkoutDateCannotBeEarlierThanCheckinDate":
        MessageLookupByLibrary.simpleMessage(
          "Check-Out date cannot be earlier than Check-In date.",
        ),
    "checkoutTime": MessageLookupByLibrary.simpleMessage("Check-Out Time"),
    "city": MessageLookupByLibrary.simpleMessage("City"),
    "cityList": MessageLookupByLibrary.simpleMessage("City List"),
    "civilId": MessageLookupByLibrary.simpleMessage("Civil Id"),
    "civilIdDocumentImageRequired": MessageLookupByLibrary.simpleMessage(
      "Civil ID Document Image is required",
    ),
    "civilIdExpiryDateLabel": MessageLookupByLibrary.simpleMessage(
      "Civil ID Expiry Date",
    ),
    "civilIdExpiryRequired": MessageLookupByLibrary.simpleMessage(
      "Civil ID expiry date is required",
    ),
    "civilIdFormat": MessageLookupByLibrary.simpleMessage(
      "Civil ID must be 12 digits",
    ),
    "civilIdLabel": MessageLookupByLibrary.simpleMessage("Civil ID"),
    "civilIdOrPassportRequiredError": MessageLookupByLibrary.simpleMessage(
      "Please enter either a Civil ID or a Passport Number.",
    ),
    "cleaningMaintenance": MessageLookupByLibrary.simpleMessage(
      "Cleaning & Maintenance",
    ),
    "clear": MessageLookupByLibrary.simpleMessage("Clear"),
    "clearFilters": MessageLookupByLibrary.simpleMessage("Clear Filters"),
    "clockIn": MessageLookupByLibrary.simpleMessage("CLOCK IN"),
    "clockInAndOutWithPrecisionManageYourDailyShifts":
        MessageLookupByLibrary.simpleMessage(
          "Clock in and out with precision, manage your daily shifts, and maintain a flawless attendance record with real-time GPS.",
        ),
    "clockOut": MessageLookupByLibrary.simpleMessage("CLOCK OUT"),
    "close": MessageLookupByLibrary.simpleMessage("Close"),
    "closed": MessageLookupByLibrary.simpleMessage("Closed"),
    "commentsLabel": MessageLookupByLibrary.simpleMessage("Comments"),
    "commonSetting": MessageLookupByLibrary.simpleMessage("Common Setting"),
    "compOff": MessageLookupByLibrary.simpleMessage("Comp Off"),
    "compOffPolicy": MessageLookupByLibrary.simpleMessage(
      "Comp Off Leave Policy",
    ),
    "compOffs": MessageLookupByLibrary.simpleMessage("Comp Off Leave"),
    "compOffsData": m43,
    "company": MessageLookupByLibrary.simpleMessage("Company"),
    "companyApplied": MessageLookupByLibrary.simpleMessage("Company applied"),
    "companyAppliedUpper": MessageLookupByLibrary.simpleMessage(
      "COMPANY APPLIED",
    ),
    "companyApproval": MessageLookupByLibrary.simpleMessage("Company Approval"),
    "companyDefaultSettings": MessageLookupByLibrary.simpleMessage(
      "Company Default Settings",
    ),
    "companyHasNotAddedLeavePolicyYet": MessageLookupByLibrary.simpleMessage(
      "The company has not added any leave policy yet.",
    ),
    "companyLabel": MessageLookupByLibrary.simpleMessage("Company"),
    "companyLogo": MessageLookupByLibrary.simpleMessage(
      "Company Logo (upload only svg image)",
    ),
    "companyManagement": MessageLookupByLibrary.simpleMessage(
      "Company Management",
    ),
    "companyName": MessageLookupByLibrary.simpleMessage("Company Name"),
    "companyNameTitle": MessageLookupByLibrary.simpleMessage("Company Name"),
    "companyRejectReason": MessageLookupByLibrary.simpleMessage(
      "Company Reject Reason",
    ),
    "companyReply": MessageLookupByLibrary.simpleMessage("Company\'s Reply"),
    "companyRespondedToIncidentReport": m44,
    "companyRole": MessageLookupByLibrary.simpleMessage("Company Role"),
    "companySettings": MessageLookupByLibrary.simpleMessage("Company Settings"),
    "companySettingsUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Company settings updated successfully",
    ),
    "companyStatus": MessageLookupByLibrary.simpleMessage("Company Status"),
    "companyStatusCaps": MessageLookupByLibrary.simpleMessage("COMPANY STATUS"),
    "complainAssigned": MessageLookupByLibrary.simpleMessage(
      "Complain Assigned",
    ),
    "complainDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Complain deleted successfully.",
    ),
    "complainEscalated": MessageLookupByLibrary.simpleMessage(
      "Complain Escalated",
    ),
    "complainReminder": MessageLookupByLibrary.simpleMessage(
      "Complain Reminder",
    ),
    "complainReply": MessageLookupByLibrary.simpleMessage("Complain Reply"),
    "complainStatusUpdate": MessageLookupByLibrary.simpleMessage(
      "Complain Status Update",
    ),
    "complainTitle": MessageLookupByLibrary.simpleMessage("Complain"),
    "complaintAdded": MessageLookupByLibrary.simpleMessage("Complaint Raised"),
    "complaintApproveAssignmentHelper": MessageLookupByLibrary.simpleMessage(
      "This ticket will be assigned to the role selected at creation. Change it below if needed.",
    ),
    "complaintAssignedDesc": m45,
    "complaintClosedMessage": MessageLookupByLibrary.simpleMessage(
      "This complaint has been closed",
    ),
    "complaintCreated": MessageLookupByLibrary.simpleMessage(
      "Complaint Created",
    ),
    "complaintDeleted": MessageLookupByLibrary.simpleMessage(
      "Complaint Deleted",
    ),
    "complaintDetails": MessageLookupByLibrary.simpleMessage(
      "Complaint Details",
    ),
    "complaintDetailsWereUpdated": MessageLookupByLibrary.simpleMessage(
      "Complaint details were updated.",
    ),
    "complaintEscalated": MessageLookupByLibrary.simpleMessage(
      "Complaint Escalated",
    ),
    "complaintEscalation": MessageLookupByLibrary.simpleMessage(
      "Complaint Escalation (Minutes)",
    ),
    "complaintEscalationDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes before an unresolved complaint is automatically escalated.",
    ),
    "complaintHistory": MessageLookupByLibrary.simpleMessage(
      "Complaint history",
    ),
    "complaintList": MessageLookupByLibrary.simpleMessage("Complaint List"),
    "complaintReminder": MessageLookupByLibrary.simpleMessage(
      "Complaint Reminder (Minutes)",
    ),
    "complaintReminderDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes before reminder notifications are sent for assigned complaints.",
    ),
    "complaintReminderNotificationDesc": m46,
    "complaintRepliedStatusUpdated": MessageLookupByLibrary.simpleMessage(
      "Complaint Replied & Status Updated",
    ),
    "complaintReplyAndStatusUpdate": MessageLookupByLibrary.simpleMessage(
      "Complaint Reply and Status Update",
    ),
    "complaintStatus": MessageLookupByLibrary.simpleMessage("Complaint Status"),
    "complaintSubjectHasBeenMarkedAsStatusTextBySenderName": m47,
    "complaintUpdated": MessageLookupByLibrary.simpleMessage(
      "Complaint Updated",
    ),
    "complaintUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Complaint updated successfully",
    ),
    "complaintWasApprovedAndAssignedToActionAssignName": m48,
    "complaintWasAssignedToActionAssignName": m49,
    "complaintWasAutomaticallyEscalatedToTheCeo":
        MessageLookupByLibrary.simpleMessage(
          "Complaint was automatically escalated to the CEO.",
        ),
    "complaintWasAutomaticallyEscalatedToTheCompany":
        MessageLookupByLibrary.simpleMessage(
          "Complaint was automatically escalated to the company.",
        ),
    "complaintWasClosed": MessageLookupByLibrary.simpleMessage(
      "Complaint was closed.",
    ),
    "complaintWasDeleted": MessageLookupByLibrary.simpleMessage(
      "Complaint was deleted.",
    ),
    "complaintWasReassignedToActionAssignName": m50,
    "complaintWasSubmittedAndAssignedToActionAssignNameForReview": m51,
    "complaintWasSubmittedAndIsWaitingForReview":
        MessageLookupByLibrary.simpleMessage(
          "Complaint was submitted and is waiting for review.",
        ),
    "complaints": MessageLookupByLibrary.simpleMessage("Complaints"),
    "complete": MessageLookupByLibrary.simpleMessage("Complete"),
    "completedTaskImages": MessageLookupByLibrary.simpleMessage(
      "Completed Task Images",
    ),
    "confirmDeleteSiteOverride": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this site override?",
    ),
    "confirmPasswordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your confirm password...",
    ),
    "confirmPasswordFieldLabel": MessageLookupByLibrary.simpleMessage(
      "Confirm Password",
    ),
    "confirmPolicyChange": MessageLookupByLibrary.simpleMessage(
      "Confirm Policy Change",
    ),
    "confirmScan": MessageLookupByLibrary.simpleMessage("Confirm Scan"),
    "consumed": m52,
    "consumedTitle": MessageLookupByLibrary.simpleMessage("Consumed"),
    "contentByLanguage": MessageLookupByLibrary.simpleMessage(
      "Content by language",
    ),
    "contentByLanguageHelper": MessageLookupByLibrary.simpleMessage(
      "Title and description are required for all languages (EN, AR, HI, UR). Each recipient receives content in their preferred language.",
    ),
    "continueButtonLabel": MessageLookupByLibrary.simpleMessage("Continue"),
    "continueLabel": MessageLookupByLibrary.simpleMessage("Continue"),
    "continueLoginButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Continue Login",
    ),
    "coordinates": MessageLookupByLibrary.simpleMessage("Coordinates"),
    "copiedToClipboard": MessageLookupByLibrary.simpleMessage(
      "Copied to clipboard",
    ),
    "copiedToClipboardHint": MessageLookupByLibrary.simpleMessage(
      "Copied to Clipboard",
    ),
    "country": MessageLookupByLibrary.simpleMessage("Country"),
    "countryList": MessageLookupByLibrary.simpleMessage("Country List"),
    "create": MessageLookupByLibrary.simpleMessage("Create"),
    "createAnnouncement": MessageLookupByLibrary.simpleMessage(
      "Create Announcement",
    ),
    "createEmployeeType": MessageLookupByLibrary.simpleMessage(
      "Add Employee Type",
    ),
    "createNewTicket": MessageLookupByLibrary.simpleMessage(
      "Create New Ticket",
    ),
    "createNews": MessageLookupByLibrary.simpleMessage("Create News"),
    "createPaySlip": MessageLookupByLibrary.simpleMessage("Create Pay Slip"),
    "createPolicy": MessageLookupByLibrary.simpleMessage("Create Policy"),
    "createShifting": MessageLookupByLibrary.simpleMessage("Create Shifting"),
    "createSiteList": MessageLookupByLibrary.simpleMessage("Create Site List"),
    "createdAt": MessageLookupByLibrary.simpleMessage("Created At"),
    "createdBy": m53,
    "createdByLabel": MessageLookupByLibrary.simpleMessage("Created By"),
    "createdDate": MessageLookupByLibrary.simpleMessage("Created Date"),
    "createdSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Created successfully.",
    ),
    "cropImageTitle": MessageLookupByLibrary.simpleMessage("Crop Image"),
    "currentBalances": MessageLookupByLibrary.simpleMessage("Current balances"),
    "currentLabel": MessageLookupByLibrary.simpleMessage("Current:"),
    "currentPasswordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your current password...",
    ),
    "currentPasswordFieldLabel": MessageLookupByLibrary.simpleMessage(
      "Current Password",
    ),
    "currentSalary": MessageLookupByLibrary.simpleMessage("Current Salary"),
    "custom": MessageLookupByLibrary.simpleMessage("Custom"),
    "daily": MessageLookupByLibrary.simpleMessage("Daily"),
    "darkMode": MessageLookupByLibrary.simpleMessage("Dark Mode"),
    "dashboardTitle": MessageLookupByLibrary.simpleMessage("Dashboard"),
    "dataNotFound": MessageLookupByLibrary.simpleMessage("Data Not Found"),
    "date": MessageLookupByLibrary.simpleMessage("Date"),
    "dateJoined": MessageLookupByLibrary.simpleMessage("Date Joined"),
    "dateNotChangeText": m54,
    "dateOfBirth": MessageLookupByLibrary.simpleMessage("Date of Birth"),
    "dateOfBirthPast": MessageLookupByLibrary.simpleMessage(
      "Date of birth must be in the past",
    ),
    "dateRange": MessageLookupByLibrary.simpleMessage("Date Range"),
    "day": MessageLookupByLibrary.simpleMessage("day"),
    "day1": MessageLookupByLibrary.simpleMessage("1 Day"),
    "day2": MessageLookupByLibrary.simpleMessage("2 Days"),
    "day3": MessageLookupByLibrary.simpleMessage("3 Days"),
    "day4": MessageLookupByLibrary.simpleMessage("4 Days"),
    "day5": MessageLookupByLibrary.simpleMessage("5 Days"),
    "day6": MessageLookupByLibrary.simpleMessage("6 Days"),
    "day7": MessageLookupByLibrary.simpleMessage("7 Days"),
    "daynavailable": MessageLookupByLibrary.simpleMessage("day\navailable"),
    "days": MessageLookupByLibrary.simpleMessage("days"),
    "daysOf": MessageLookupByLibrary.simpleMessage("day/s of"),
    "daysOff": MessageLookupByLibrary.simpleMessage("days off"),
    "daysPerYear": MessageLookupByLibrary.simpleMessage(
      "Number of days per year",
    ),
    "daysSelected": MessageLookupByLibrary.simpleMessage("days selected"),
    "deactivateAccountConfirmButton": MessageLookupByLibrary.simpleMessage(
      "Deactivate",
    ),
    "deactiveAccount": MessageLookupByLibrary.simpleMessage("Delete Account"),
    "deadline": MessageLookupByLibrary.simpleMessage("Deadline"),
    "december": MessageLookupByLibrary.simpleMessage("December"),
    "decidedByLabel": MessageLookupByLibrary.simpleMessage("Decided By"),
    "deduction": m55,
    "delete": MessageLookupByLibrary.simpleMessage("Delete"),
    "deleteAllLabel": MessageLookupByLibrary.simpleMessage("Delete All"),
    "deleteDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete?",
    ),
    "deleteLabelText": MessageLookupByLibrary.simpleMessage("Delete"),
    "deleteNoteConfirmLabel": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this note?",
    ),
    "deleteNoteTitle": MessageLookupByLibrary.simpleMessage("Delete Note"),
    "deleteScheduleConfirmText": MessageLookupByLibrary.simpleMessage(
      "You want to delete this scheduling?",
    ),
    "deleteScheduleSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Delete schedule successfully.",
    ),
    "deleteScheduleTasksInactive": MessageLookupByLibrary.simpleMessage(
      "All assigned tasks for this schedule will be deactivated.",
    ),
    "deleteSiteOverride": MessageLookupByLibrary.simpleMessage(
      "Delete Site Override",
    ),
    "deleteallValue": MessageLookupByLibrary.simpleMessage("deleteAll"),
    "deletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Deleted successfully.",
    ),
    "deliveryAccept": MessageLookupByLibrary.simpleMessage("Accept"),
    "deliveryAcceptHint": MessageLookupByLibrary.simpleMessage(
      "Accept this delivery. If you leave it, it stays waiting for another guard at the site.",
    ),
    "deliveryAcceptedMessage": MessageLookupByLibrary.simpleMessage(
      "Delivery accepted.",
    ),
    "deliveryActionAccepted": MessageLookupByLibrary.simpleMessage("Accepted"),
    "deliveryActionApproved": MessageLookupByLibrary.simpleMessage("Approved"),
    "deliveryActionAssigned": MessageLookupByLibrary.simpleMessage("Assigned"),
    "deliveryActionClosed": MessageLookupByLibrary.simpleMessage("Completed"),
    "deliveryActionCreated": MessageLookupByLibrary.simpleMessage("Created"),
    "deliveryActionReceived": MessageLookupByLibrary.simpleMessage("Received"),
    "deliveryActionReminded": MessageLookupByLibrary.simpleMessage("Reminder"),
    "deliveryActivity": MessageLookupByLibrary.simpleMessage("Update"),
    "deliveryAddType": MessageLookupByLibrary.simpleMessage("Add type"),
    "deliveryAllSites": MessageLookupByLibrary.simpleMessage("All sites"),
    "deliveryAllStatuses": MessageLookupByLibrary.simpleMessage("All statuses"),
    "deliveryAllTypes": MessageLookupByLibrary.simpleMessage("All types"),
    "deliveryApprove": MessageLookupByLibrary.simpleMessage("Approve"),
    "deliveryApprovedMessage": MessageLookupByLibrary.simpleMessage(
      "Delivery approved.",
    ),
    "deliveryAttachmentRequired": MessageLookupByLibrary.simpleMessage(
      "Photo or file is required",
    ),
    "deliveryAttachments": MessageLookupByLibrary.simpleMessage("Attachments"),
    "deliveryClientWillClose": MessageLookupByLibrary.simpleMessage(
      "Only site management can approve or complete this delivery.",
    ),
    "deliveryClose": MessageLookupByLibrary.simpleMessage("Complete"),
    "deliveryClosedMessage": MessageLookupByLibrary.simpleMessage(
      "Delivery completed.",
    ),
    "deliveryComment": MessageLookupByLibrary.simpleMessage("Comment"),
    "deliveryCommentHint": MessageLookupByLibrary.simpleMessage(
      "Add a comment",
    ),
    "deliveryCommentRequired": MessageLookupByLibrary.simpleMessage(
      "Comment is required",
    ),
    "deliveryDetails": MessageLookupByLibrary.simpleMessage("Delivery details"),
    "deliveryEditType": MessageLookupByLibrary.simpleMessage("Edit type"),
    "deliveryEmptyDesc": MessageLookupByLibrary.simpleMessage(
      "Parcel and delivery updates will appear here.",
    ),
    "deliveryEmptyTitle": MessageLookupByLibrary.simpleMessage("No deliveries"),
    "deliveryEnterTypeName": m56,
    "deliveryExpect": MessageLookupByLibrary.simpleMessage("Expect delivery"),
    "deliveryExpectedClock": MessageLookupByLibrary.simpleMessage(
      "Expected time",
    ),
    "deliveryExpectedClockRequired": MessageLookupByLibrary.simpleMessage(
      "Time is required",
    ),
    "deliveryExpectedDate": MessageLookupByLibrary.simpleMessage(
      "Expected date",
    ),
    "deliveryExpectedDateRequired": MessageLookupByLibrary.simpleMessage(
      "Expected date is required",
    ),
    "deliveryExpectedOrigin": MessageLookupByLibrary.simpleMessage("Expected"),
    "deliveryExpectedPast": MessageLookupByLibrary.simpleMessage(
      "Expected date and time must be in the future for the company timezone",
    ),
    "deliveryExpectedRequired": MessageLookupByLibrary.simpleMessage(
      "Choose when the parcel is expected.",
    ),
    "deliveryExpectedTime": MessageLookupByLibrary.simpleMessage(
      "Expected time",
    ),
    "deliveryGuard": MessageLookupByLibrary.simpleMessage("Employee"),
    "deliveryHandlingComment": MessageLookupByLibrary.simpleMessage(
      "Handling instructions",
    ),
    "deliveryHandlingHint": MessageLookupByLibrary.simpleMessage(
      "Example: Deliver to Room 49, 5th floor",
    ),
    "deliveryHandlingRequired": MessageLookupByLibrary.simpleMessage(
      "Handling instructions are required",
    ),
    "deliveryHistory": MessageLookupByLibrary.simpleMessage("History"),
    "deliveryKind": MessageLookupByLibrary.simpleMessage("Type"),
    "deliveryMarkReceived": MessageLookupByLibrary.simpleMessage("Received"),
    "deliveryMenu": MessageLookupByLibrary.simpleMessage("Deliveries"),
    "deliveryNoHistory": MessageLookupByLibrary.simpleMessage(
      "No history yet.",
    ),
    "deliveryNoTypes": MessageLookupByLibrary.simpleMessage(
      "No delivery types are available.",
    ),
    "deliveryNoTypesFound": MessageLookupByLibrary.simpleMessage(
      "No types found",
    ),
    "deliveryNoTypesFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Add a delivery type to get started.",
    ),
    "deliveryNotificationAccepted": MessageLookupByLibrary.simpleMessage(
      "Delivery accepted",
    ),
    "deliveryNotificationApproved": MessageLookupByLibrary.simpleMessage(
      "Delivery approved",
    ),
    "deliveryNotificationAssigned": MessageLookupByLibrary.simpleMessage(
      "Delivery assigned",
    ),
    "deliveryNotificationClosed": MessageLookupByLibrary.simpleMessage(
      "Delivery completed",
    ),
    "deliveryNotificationExpected": MessageLookupByLibrary.simpleMessage(
      "Expected delivery",
    ),
    "deliveryNotificationReceived": MessageLookupByLibrary.simpleMessage(
      "Delivery received",
    ),
    "deliveryNotificationReminder": MessageLookupByLibrary.simpleMessage(
      "Delivery reminder",
    ),
    "deliveryNotificationSubmitted": MessageLookupByLibrary.simpleMessage(
      "Delivery received",
    ),
    "deliveryOptionalComment": MessageLookupByLibrary.simpleMessage(
      "Comment (optional)",
    ),
    "deliveryOrigin": MessageLookupByLibrary.simpleMessage("Source"),
    "deliveryProofRequired": MessageLookupByLibrary.simpleMessage(
      "A comment and a photo or file are required.",
    ),
    "deliveryReceivedMessage": MessageLookupByLibrary.simpleMessage(
      "Delivery marked as received.",
    ),
    "deliveryReceivedProofHint": MessageLookupByLibrary.simpleMessage(
      "Add a comment and a photo or file of the parcel you received.",
    ),
    "deliveryReminderHint": MessageLookupByLibrary.simpleMessage(
      "A reminder is sent about every 30 minutes during your shift until the parcel is marked received. Reminders pause when your shift ends.",
    ),
    "deliveryReport": MessageLookupByLibrary.simpleMessage("Report delivery"),
    "deliverySave": MessageLookupByLibrary.simpleMessage("Save"),
    "deliverySaved": MessageLookupByLibrary.simpleMessage("Delivery saved."),
    "deliverySelectType": MessageLookupByLibrary.simpleMessage("Delivery type"),
    "deliverySite": MessageLookupByLibrary.simpleMessage("Site"),
    "deliveryStatus": MessageLookupByLibrary.simpleMessage("Status"),
    "deliveryStatusApproved": MessageLookupByLibrary.simpleMessage("Approved"),
    "deliveryStatusClosed": MessageLookupByLibrary.simpleMessage("Completed"),
    "deliveryStatusExpected": MessageLookupByLibrary.simpleMessage(
      "Awaiting delivery",
    ),
    "deliveryStatusReceived": MessageLookupByLibrary.simpleMessage("Received"),
    "deliveryStatusWaiting": MessageLookupByLibrary.simpleMessage(
      "Waiting for guard",
    ),
    "deliveryTakePhoto": MessageLookupByLibrary.simpleMessage("Take photo"),
    "deliveryTitle": MessageLookupByLibrary.simpleMessage("Delivery"),
    "deliveryTooManyFiles": MessageLookupByLibrary.simpleMessage(
      "You can attach up to 5 files.",
    ),
    "deliveryTransfer": MessageLookupByLibrary.simpleMessage("Transfer"),
    "deliveryTransferGuardRequired": MessageLookupByLibrary.simpleMessage(
      "Choose an employee",
    ),
    "deliveryTransferHint": MessageLookupByLibrary.simpleMessage(
      "After your shift ends, you can transfer this delivery to another employee at this site.",
    ),
    "deliveryTransferNoGuards": MessageLookupByLibrary.simpleMessage(
      "No other employee is assigned to this site.",
    ),
    "deliveryTransferTitle": MessageLookupByLibrary.simpleMessage(
      "Transfer delivery",
    ),
    "deliveryTransferredMessage": MessageLookupByLibrary.simpleMessage(
      "Delivery transferred.",
    ),
    "deliveryTypeActiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to activate this type?",
    ),
    "deliveryTypeActiveTitle": MessageLookupByLibrary.simpleMessage(
      "Activate type",
    ),
    "deliveryTypeInactiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to deactivate this type?",
    ),
    "deliveryTypeInactiveTitle": MessageLookupByLibrary.simpleMessage(
      "Deactivate type",
    ),
    "deliveryTypeName": MessageLookupByLibrary.simpleMessage("Type name"),
    "deliveryTypeNameFormat": MessageLookupByLibrary.simpleMessage(
      "Type name must include a letter and may contain numbers, spaces, and . - _",
    ),
    "deliveryTypeNameMax": MessageLookupByLibrary.simpleMessage(
      "Type name cannot exceed 50 characters",
    ),
    "deliveryTypeNameMin": MessageLookupByLibrary.simpleMessage(
      "Type name must be at least 2 characters",
    ),
    "deliveryTypeNameRequired": m57,
    "deliveryTypeRequired": MessageLookupByLibrary.simpleMessage(
      "Type is required",
    ),
    "deliveryTypeSaved": MessageLookupByLibrary.simpleMessage(
      "Delivery type saved.",
    ),
    "deliveryTypes": MessageLookupByLibrary.simpleMessage("Types"),
    "deliveryUploadFile": MessageLookupByLibrary.simpleMessage("Upload file"),
    "deliveryViewOnly": MessageLookupByLibrary.simpleMessage(
      "You can view this delivery. Only site management can complete it.",
    ),
    "deliveryWalkIn": MessageLookupByLibrary.simpleMessage("Already received"),
    "department": MessageLookupByLibrary.simpleMessage("Department"),
    "describeYourLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Describe your leave policy",
    ),
    "describeYourLegalData": MessageLookupByLibrary.simpleMessage(
      "Describe your legal data",
    ),
    "description": MessageLookupByLibrary.simpleMessage("Description"),
    "descriptionMinLengthError": m58,
    "descriptionMinLengthParam": m59,
    "descriptionRequiredParam": m60,
    "didntReceivedCode": MessageLookupByLibrary.simpleMessage(
      "Didn’t receive code?",
    ),
    "disable": MessageLookupByLibrary.simpleMessage("Disable"),
    "disable2faAuthentication": MessageLookupByLibrary.simpleMessage(
      "Disable 2FA Authentication",
    ),
    "displayName": MessageLookupByLibrary.simpleMessage("Display Name"),
    "doNotApplyPenaltyButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Do not apply",
    ),
    "doYouWantToReleasePayslipsForSelectedEmployees":
        MessageLookupByLibrary.simpleMessage(
          "Do you want to release payslips for selected employees?",
        ),
    "documentExpiredReminder": MessageLookupByLibrary.simpleMessage(
      "Document Expired Reminder",
    ),
    "documentExpiryReminder": MessageLookupByLibrary.simpleMessage(
      "Document Expiry Reminder",
    ),
    "documentImageLabel": MessageLookupByLibrary.simpleMessage(
      "Document Image",
    ),
    "documentImageRequiredErrorHint": MessageLookupByLibrary.simpleMessage(
      "Document Image is required when both Civil ID and Passport are provided",
    ),
    "documents": MessageLookupByLibrary.simpleMessage("Documents"),
    "documentsAttachments": MessageLookupByLibrary.simpleMessage(
      "Documents/Attachments",
    ),
    "doneLabel": MessageLookupByLibrary.simpleMessage("Done"),
    "download": MessageLookupByLibrary.simpleMessage("Download"),
    "downloadAndInstallTheGoogleAuthenticatorApp":
        MessageLookupByLibrary.simpleMessage(
          "Download and install the Google Authenticator app.",
        ),
    "downloadApp": MessageLookupByLibrary.simpleMessage("Download App"),
    "downloadFailed": MessageLookupByLibrary.simpleMessage("Download failed."),
    "downloadPaySlip": MessageLookupByLibrary.simpleMessage(
      "Download Pay Slip",
    ),
    "downloadQrCode": MessageLookupByLibrary.simpleMessage("Download QR Code"),
    "drivingLicenceExpiryDate": MessageLookupByLibrary.simpleMessage(
      "Driving Licence Expiry Date",
    ),
    "drivingLicenceExpiryRequired": MessageLookupByLibrary.simpleMessage(
      "Driving licence expiry date is required",
    ),
    "drivingLicenceFormat": MessageLookupByLibrary.simpleMessage(
      "Driving licence must be 5 to 30 letters, numbers, or hyphens",
    ),
    "drivingLicenceNumber": MessageLookupByLibrary.simpleMessage(
      "Driving Licence Number",
    ),
    "duplicateCheckIn": MessageLookupByLibrary.simpleMessage(
      "You already checked in recently. Please wait before scanning again.",
    ),
    "durationLabel": MessageLookupByLibrary.simpleMessage("DURATION"),
    "dutyInformation": MessageLookupByLibrary.simpleMessage("Duty Information"),
    "dutyType": MessageLookupByLibrary.simpleMessage("Duty Type"),
    "earlyCheckInAllowance": MessageLookupByLibrary.simpleMessage(
      "Early Check-In Allowance (Minutes)",
    ),
    "earlyCheckInAllowanceDesc": MessageLookupByLibrary.simpleMessage(
      "Minutes before shift start when check-in is allowed (e.g. 30 min → check-in from 07:30 for 08:00 shift)",
    ),
    "earlyCheckOutDesc": MessageLookupByLibrary.simpleMessage(
      "Time allowed before shift end before a penalty is applied",
    ),
    "earlyCheckOutEscalated": MessageLookupByLibrary.simpleMessage(
      "Early Check-out Escalated",
    ),
    "earlyCheckOutTime": MessageLookupByLibrary.simpleMessage(
      "Early Check-Out Time (Minutes)",
    ),
    "earlyCheckoutApproval": MessageLookupByLibrary.simpleMessage(
      "Early Check-out Approval",
    ),
    "earlyCheckoutApproved": MessageLookupByLibrary.simpleMessage(
      "Early Check-out Approved",
    ),
    "earning": MessageLookupByLibrary.simpleMessage("Earning"),
    "earnings": MessageLookupByLibrary.simpleMessage("Earnings"),
    "edit": MessageLookupByLibrary.simpleMessage("Edit"),
    "editAsset": MessageLookupByLibrary.simpleMessage("Edit Asset"),
    "editAssetCategory": MessageLookupByLibrary.simpleMessage("Edit Category"),
    "editAttendance": MessageLookupByLibrary.simpleMessage("Edit Attendance"),
    "editCheckIn": MessageLookupByLibrary.simpleMessage("Edit Check-in"),
    "editCheckOut": MessageLookupByLibrary.simpleMessage("Edit Check-out"),
    "editCompanyNoteLabel": MessageLookupByLibrary.simpleMessage("Edit Note"),
    "editDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to edit?",
    ),
    "editEmployee": MessageLookupByLibrary.simpleMessage("Edit Employee"),
    "editInstruction": MessageLookupByLibrary.simpleMessage("Edit Instruction"),
    "editLabelText": MessageLookupByLibrary.simpleMessage("Edit"),
    "editLeave": MessageLookupByLibrary.simpleMessage("Edit leave"),
    "editLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Edit Leave Policy",
    ),
    "editLeaveType": MessageLookupByLibrary.simpleMessage("Edit Leave Type"),
    "editMarkOrNote": MessageLookupByLibrary.simpleMessage("Edit Mark or Note"),
    "editPayroll": MessageLookupByLibrary.simpleMessage("Edit Payroll"),
    "editPenaltyOption": MessageLookupByLibrary.simpleMessage(
      "Edit Penalty Option",
    ),
    "editPolicy": MessageLookupByLibrary.simpleMessage("Edit Policy"),
    "editProfile": MessageLookupByLibrary.simpleMessage("Edit Profile"),
    "editProfilePicture": MessageLookupByLibrary.simpleMessage(
      "Edit Profile Picture",
    ),
    "editReport": MessageLookupByLibrary.simpleMessage("Edit Report"),
    "editRole": MessageLookupByLibrary.simpleMessage("Edit Role"),
    "editScheduleErrorDes": MessageLookupByLibrary.simpleMessage(
      "You can not edit schedule after To date is past date.",
    ),
    "editShifting": MessageLookupByLibrary.simpleMessage("Edit Shifting"),
    "editSite": MessageLookupByLibrary.simpleMessage("Edit Site"),
    "editSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Edit Site Supervisor",
    ),
    "editSuccessful": MessageLookupByLibrary.simpleMessage("Edit Successful"),
    "editSupervisor": MessageLookupByLibrary.simpleMessage("Edit Member"),
    "editTask": MessageLookupByLibrary.simpleMessage("Edit Task"),
    "effectiveDate": MessageLookupByLibrary.simpleMessage("Effective Date"),
    "effectiveFrom": MessageLookupByLibrary.simpleMessage("Effective from"),
    "effectiveHours": MessageLookupByLibrary.simpleMessage("Effective hours"),
    "eg1": MessageLookupByLibrary.simpleMessage("e.g. 1"),
    "eg12": MessageLookupByLibrary.simpleMessage("e.g. 12"),
    "eg3": MessageLookupByLibrary.simpleMessage("e.g. 3"),
    "eg5": MessageLookupByLibrary.simpleMessage("e.g. 5"),
    "eg90": MessageLookupByLibrary.simpleMessage("e.g. 90"),
    "egBikeCar": MessageLookupByLibrary.simpleMessage("e.g., Bike, Car"),
    "egMh12ab1234": MessageLookupByLibrary.simpleMessage("e.g., MH12AB1234"),
    "egSickLeave": MessageLookupByLibrary.simpleMessage("e.g. Sick Leave"),
    "egSl": MessageLookupByLibrary.simpleMessage("e.g. SL"),
    "eligibleAfter": MessageLookupByLibrary.simpleMessage(
      "Eligible after (days)",
    ),
    "eligibleAfterDays": MessageLookupByLibrary.simpleMessage(
      "Eligible after (days)",
    ),
    "eligibleAfterDaysLabel": m61,
    "email": MessageLookupByLibrary.simpleMessage("Email"),
    "emailAddress": MessageLookupByLibrary.simpleMessage("Email Address"),
    "emailAddressTitle": MessageLookupByLibrary.simpleMessage("E-Mail Address"),
    "emailCannotBeEmpty": MessageLookupByLibrary.simpleMessage(
      "Email cannot be empty",
    ),
    "emailFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your email address...",
    ),
    "emailInvalid": MessageLookupByLibrary.simpleMessage("Enter a valid email"),
    "emailLabel": MessageLookupByLibrary.simpleMessage("Email Address"),
    "emailMobileTitle": MessageLookupByLibrary.simpleMessage("E-Mail / Mobile"),
    "emailOrMobileRequired": MessageLookupByLibrary.simpleMessage(
      "Enter an email or a mobile number",
    ),
    "emailPhoneNumberHint": MessageLookupByLibrary.simpleMessage(
      "Enter Email / Mobile Number",
    ),
    "emailSent": MessageLookupByLibrary.simpleMessage("Email Sent"),
    "emailSentSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Email sent successfully",
    ),
    "emergency": MessageLookupByLibrary.simpleMessage("Emergency"),
    "emergencyNote": MessageLookupByLibrary.simpleMessage("Emergency Note"),
    "empNumber": MessageLookupByLibrary.simpleMessage("EMP Number"),
    "employee": MessageLookupByLibrary.simpleMessage("Employee"),
    "employeeAttachDocument": MessageLookupByLibrary.simpleMessage(
      "Employee Attach Document",
    ),
    "employeeAvailability": MessageLookupByLibrary.simpleMessage(
      "Availability",
    ),
    "employeeChangePasswordDesc": m62,
    "employeeChangePasswordDescGeneric": MessageLookupByLibrary.simpleMessage(
      "Enter a new password for this employee and confirm it below.",
    ),
    "employeeChangePasswordRequires2faMessage":
        MessageLookupByLibrary.simpleMessage(
          "Two-factor authentication must be enabled on your account before you can change a password. You can set it up now, then return to this list.",
        ),
    "employeeComplaint": MessageLookupByLibrary.simpleMessage(
      "Employee Complaint",
    ),
    "employeeCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee created successfully.",
    ),
    "employeeDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee deleted successfully.",
    ),
    "employeeDetails": MessageLookupByLibrary.simpleMessage("Employee Details"),
    "employeeDocuments": MessageLookupByLibrary.simpleMessage(
      "Employee Documents",
    ),
    "employeeEntryTitle": MessageLookupByLibrary.simpleMessage(
      "Employee Entry",
    ),
    "employeeIdLabel": MessageLookupByLibrary.simpleMessage("Employee ID"),
    "employeeJoiningDate": MessageLookupByLibrary.simpleMessage(
      "Employee Joining Date: ",
    ),
    "employeeJoiningDateIsAfterTodayDateDesc": m63,
    "employeeList": MessageLookupByLibrary.simpleMessage("Employee List"),
    "employeeListTitle": MessageLookupByLibrary.simpleMessage("Employee List"),
    "employeeName": m64,
    "employeeNameTitle": MessageLookupByLibrary.simpleMessage("Employee Name"),
    "employeeNotes": MessageLookupByLibrary.simpleMessage("Employee Notes"),
    "employeePayables": MessageLookupByLibrary.simpleMessage(
      "Employee Payables",
    ),
    "employeeRequests": MessageLookupByLibrary.simpleMessage(
      "Employee Requests",
    ),
    "employeeTonbePaid": MessageLookupByLibrary.simpleMessage(
      "Employee to\nbe paid",
    ),
    "employeeType": MessageLookupByLibrary.simpleMessage("Employee Type"),
    "employeeTypeCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee Type created successfully",
    ),
    "employeeTypeDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee Type deleted successfully",
    ),
    "employeeTypeList": MessageLookupByLibrary.simpleMessage(
      "Employee Type List",
    ),
    "employeeTypeTitle": MessageLookupByLibrary.simpleMessage("Employee Type"),
    "employeeTypeUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee Type updated successfully",
    ),
    "employeeUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee updated successfully.",
    ),
    "employeeWeekOffHint": MessageLookupByLibrary.simpleMessage(
      "Select the days of week when this employee will be off.",
    ),
    "employeeWillBeFree": MessageLookupByLibrary.simpleMessage(
      "Employee will be free",
    ),
    "employees": MessageLookupByLibrary.simpleMessage("Employees"),
    "emptyEmployeeDescription": MessageLookupByLibrary.simpleMessage(
      "Please add employees",
    ),
    "emptyEmployeeTitle": MessageLookupByLibrary.simpleMessage(
      "No employee list found!",
    ),
    "emptyNotificationsDescription": MessageLookupByLibrary.simpleMessage(
      "You don’t have any notifications at the moment. Stay tuned for updates and important alerts.",
    ),
    "emptyNotificationsTitle": MessageLookupByLibrary.simpleMessage(
      "No Notifications Yet!",
    ),
    "emptyVisitorDescription": MessageLookupByLibrary.simpleMessage(
      "Add visitors using the top right button",
    ),
    "emptyVisitorTitle": MessageLookupByLibrary.simpleMessage(
      "No visitors yet",
    ),
    "enable2faAuthentication": MessageLookupByLibrary.simpleMessage(
      "Enable 2FA Authentication",
    ),
    "enableSelfieReminders": MessageLookupByLibrary.simpleMessage(
      "Enable Selfie Reminders",
    ),
    "enableSelfieRemindersDesc": MessageLookupByLibrary.simpleMessage(
      "When enabled, guards will receive random mid-shift selfie reminders during their shifts.",
    ),
    "endDate": MessageLookupByLibrary.simpleMessage("End Date"),
    "endDateAuto": MessageLookupByLibrary.simpleMessage("End date (auto)"),
    "endDateCannotBeEarlierThanStartDate": MessageLookupByLibrary.simpleMessage(
      "End date cannot be earlier than Start date",
    ),
    "endDateTitle": MessageLookupByLibrary.simpleMessage("End Date :"),
    "endTime": MessageLookupByLibrary.simpleMessage("End Time"),
    "endUserLicense": MessageLookupByLibrary.simpleMessage("End User License"),
    "endsToday": MessageLookupByLibrary.simpleMessage("Ends Today"),
    "enterAccountHolderName": MessageLookupByLibrary.simpleMessage(
      "Enter account holder name",
    ),
    "enterAccountNumber": MessageLookupByLibrary.simpleMessage(
      "Enter account number",
    ),
    "enterAmount": MessageLookupByLibrary.simpleMessage("Enter amount"),
    "enterAssetCategoryName": MessageLookupByLibrary.simpleMessage(
      "Enter category name",
    ),
    "enterAssignmentNotesOptional": MessageLookupByLibrary.simpleMessage(
      "Enter assignment notes (optional)",
    ),
    "enterBankName": MessageLookupByLibrary.simpleMessage("Enter bank name"),
    "enterBonus": MessageLookupByLibrary.simpleMessage("Enter Bonus"),
    "enterBonusNote": MessageLookupByLibrary.simpleMessage(
      "Why is this bonus given?",
    ),
    "enterCivilId": MessageLookupByLibrary.simpleMessage("Enter Civil ID"),
    "enterCivilIdHint": MessageLookupByLibrary.simpleMessage("Enter Civil ID"),
    "enterComplaintEscalationTime": MessageLookupByLibrary.simpleMessage(
      "Enter complaint escalation time",
    ),
    "enterComplaintReminderTime": MessageLookupByLibrary.simpleMessage(
      "Enter complaint reminder time",
    ),
    "enterDescription": MessageLookupByLibrary.simpleMessage(
      "Enter description",
    ),
    "enterDescriptionParam": m65,
    "enterDrivingLicenceNumber": MessageLookupByLibrary.simpleMessage(
      "Enter Driving Licence Number",
    ),
    "enterEmailAddressHint": MessageLookupByLibrary.simpleMessage(
      "Enter email address",
    ),
    "enterEmployeeId": MessageLookupByLibrary.simpleMessage(
      "Enter Employee ID",
    ),
    "enterEmployeeType": MessageLookupByLibrary.simpleMessage(
      "Enter Employee Type",
    ),
    "enterExperience": MessageLookupByLibrary.simpleMessage("Enter Experience"),
    "enterFirstName": MessageLookupByLibrary.simpleMessage("Enter full name"),
    "enterFullName": MessageLookupByLibrary.simpleMessage("Enter full name"),
    "enterGuardDailyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Enter employee daily task reminder",
    ),
    "enterGuardOneTimeTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Enter employee one-time task reminder",
    ),
    "enterGuardWeeklyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Enter employee weekly task reminder",
    ),
    "enterHeight": MessageLookupByLibrary.simpleMessage("Enter Height"),
    "enterIncidentReportEscalationTime": MessageLookupByLibrary.simpleMessage(
      "Enter incident report escalation time",
    ),
    "enterIncidentReportReminderTime": MessageLookupByLibrary.simpleMessage(
      "Enter incident report reminder time",
    ),
    "enterKilometers": MessageLookupByLibrary.simpleMessage("Enter kilometers"),
    "enterLastName": MessageLookupByLibrary.simpleMessage("Enter last name"),
    "enterMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Enter mobile number",
    ),
    "enterNationality": MessageLookupByLibrary.simpleMessage(
      "Enter Nationality",
    ),
    "enterNotes": MessageLookupByLibrary.simpleMessage("Enter Notes"),
    "enterNoticeRulePrompt": MessageLookupByLibrary.simpleMessage(
      "Enter leave duration and notice period to see rule.",
    ),
    "enterPassportNumber": MessageLookupByLibrary.simpleMessage(
      "Enter Passport Number",
    ),
    "enterPassportNumberHint": MessageLookupByLibrary.simpleMessage(
      "Enter Passport Number",
    ),
    "enterPassword": MessageLookupByLibrary.simpleMessage("Enter Password"),
    "enterPasswordLeaveEmptyIfUnchanged": MessageLookupByLibrary.simpleMessage(
      "Enter password (leave empty if unchanged)",
    ),
    "enterPenaltyAmount": MessageLookupByLibrary.simpleMessage("Enter amount"),
    "enterPenaltyOptionName": m66,
    "enterPendingLeaveReminderTime": MessageLookupByLibrary.simpleMessage(
      "Enter pending leave reminder time",
    ),
    "enterPolicyName": MessageLookupByLibrary.simpleMessage(
      "Enter policy name",
    ),
    "enterPurpose": MessageLookupByLibrary.simpleMessage("Enter purpose"),
    "enterQualification": MessageLookupByLibrary.simpleMessage(
      "Enter Qualification",
    ),
    "enterRejectReason": MessageLookupByLibrary.simpleMessage(
      "Enter reject reason",
    ),
    "enterRevokeReason": MessageLookupByLibrary.simpleMessage(
      "Enter revoke reason",
    ),
    "enterSelfieReminderInterval": MessageLookupByLibrary.simpleMessage(
      "Enter Interval (mins)",
    ),
    "enterSiteDailyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Enter site daily task reminder",
    ),
    "enterSiteId": MessageLookupByLibrary.simpleMessage("Enter Site ID"),
    "enterSiteOneTimeTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Enter site one-time task reminder",
    ),
    "enterSiteSupervisorId": MessageLookupByLibrary.simpleMessage(
      "Enter site supervisor ID",
    ),
    "enterSiteWeeklyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Enter site weekly task reminder",
    ),
    "enterSubject": MessageLookupByLibrary.simpleMessage("Enter subject"),
    "enterSwiftCode": MessageLookupByLibrary.simpleMessage("Enter IBAN code"),
    "enterTitle": MessageLookupByLibrary.simpleMessage("Enter title"),
    "enterTitleParam": m67,
    "enterValidDays": MessageLookupByLibrary.simpleMessage("Enter valid days"),
    "enterVerificationCode": MessageLookupByLibrary.simpleMessage(
      "Enter verification code",
    ),
    "enterVisitorLocation": MessageLookupByLibrary.simpleMessage(
      "Enter visitor location",
    ),
    "enterWeight": MessageLookupByLibrary.simpleMessage("Enter Weight"),
    "enterYourEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Enter your email address",
    ),
    "enterYourPassword": MessageLookupByLibrary.simpleMessage(
      "Enter Your Password",
    ),
    "errorAddressInputMinLength": MessageLookupByLibrary.simpleMessage(
      "Address should be at least of 3 characters",
    ),
    "errorConfirmPasswordNotMatch": MessageLookupByLibrary.simpleMessage(
      "Password and confirm password must be same!",
    ),
    "errorConfirmPasswordRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter confirm password!",
    ),
    "errorCurrentPasswordRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter your current password",
    ),
    "errorEmailAddressInvalidFormat": MessageLookupByLibrary.simpleMessage(
      "Please enter valid email address!",
    ),
    "errorEmailAddressRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter email address!",
    ),
    "errorEmailMobileRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter email address or mobile!",
    ),
    "errorExpiryDatePastDate": m68,
    "errorExpiryDateRequired": m69,
    "errorExtraInputRequired": MessageLookupByLibrary.simpleMessage(
      "This field is required",
    ),
    "errorFullNameRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter full name!",
    ),
    "errorInvalidFullName": MessageLookupByLibrary.simpleMessage(
      "Please enter valid name",
    ),
    "errorMobileInvalidFormat": MessageLookupByLibrary.simpleMessage(
      "Please enter valid mobile number!",
    ),
    "errorNewPasswordSameAsCurrent": MessageLookupByLibrary.simpleMessage(
      "New password must be different from the current password",
    ),
    "errorOtpCodeInvalid": MessageLookupByLibrary.simpleMessage(
      "Please enter valid otp code!",
    ),
    "errorOtpCodeRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter otp code!",
    ),
    "errorPasswordInvalidLength": MessageLookupByLibrary.simpleMessage(
      "Password must be at least 8 characters",
    ),
    "errorPasswordInvalidPattern": MessageLookupByLibrary.simpleMessage(
      "Password must be 8–20 characters with uppercase, lowercase, number, and special character (!@#\$%^&*_,.?’:;).",
    ),
    "errorPasswordRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter password!",
    ),
    "escalated": MessageLookupByLibrary.simpleMessage("Escalated"),
    "evening": MessageLookupByLibrary.simpleMessage("Evening"),
    "exNeedToAttendAFamilyFunction": MessageLookupByLibrary.simpleMessage(
      "Ex: Need to attend a family function",
    ),
    "existingActionsFound": MessageLookupByLibrary.simpleMessage(
      "Existing Actions Found",
    ),
    "experience": MessageLookupByLibrary.simpleMessage("Experience (in years)"),
    "experienceRange": MessageLookupByLibrary.simpleMessage(
      "Experience must be between 0 and 60 years",
    ),
    "faceNotDetectedPleaseUploadAProfileWithYourFace":
        MessageLookupByLibrary.simpleMessage(
          "Face not detected. Please upload a profile with your face.",
        ),
    "failedToLoadPdf": MessageLookupByLibrary.simpleMessage(
      "Failed to load PDF",
    ),
    "failedToSavePolicy": m70,
    "feature": MessageLookupByLibrary.simpleMessage("Feature"),
    "february": MessageLookupByLibrary.simpleMessage("February"),
    "feedbackError": MessageLookupByLibrary.simpleMessage(
      "Failed to submit feedback",
    ),
    "feedbackSubtitle": MessageLookupByLibrary.simpleMessage(
      "We\'d love to hear from you",
    ),
    "feedbackSuccess": MessageLookupByLibrary.simpleMessage(
      "Feedback submitted successfully",
    ),
    "female": MessageLookupByLibrary.simpleMessage("Female"),
    "fileCountLimit": m71,
    "fileDownloadedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "File downloaded successfully.",
    ),
    "fileExceedsMaximumSizeOfMb": m72,
    "fileSizeLimit": m73,
    "filesSupported": m74,
    "filesUnsupportedTypeDesc": MessageLookupByLibrary.simpleMessage(
      "Some files were not added because they are of unsupported type.",
    ),
    "filter": MessageLookupByLibrary.simpleMessage("Filter"),
    "financialPolicyAlreadyExists": MessageLookupByLibrary.simpleMessage(
      "A Financial year policy already exists.",
    ),
    "financialYear": MessageLookupByLibrary.simpleMessage("Financial year"),
    "firstHalf": MessageLookupByLibrary.simpleMessage("First Half"),
    "firstName": MessageLookupByLibrary.simpleMessage("First Name"),
    "floaterLeave": MessageLookupByLibrary.simpleMessage("Floater Leave"),
    "floaterLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Floater Leave Policy",
    ),
    "floaterLeaves": m75,
    "forgotPassword": MessageLookupByLibrary.simpleMessage("Forgot Password?"),
    "forgotPasswordScreenDescription": MessageLookupByLibrary.simpleMessage(
      "Get reset link with your email or mobile",
    ),
    "forgotPasswordScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Forgot Password",
    ),
    "freeDayBeforeNextScheduling": m76,
    "freeDaysBeforeNextScheduling": m77,
    "freeEmployee": MessageLookupByLibrary.simpleMessage("Free Employee"),
    "freeEmployees": MessageLookupByLibrary.simpleMessage("Free Employees"),
    "freeSiteSupervisors": MessageLookupByLibrary.simpleMessage(
      "Free site supervisors",
    ),
    "fri": MessageLookupByLibrary.simpleMessage("Fri"),
    "friday": MessageLookupByLibrary.simpleMessage("Friday"),
    "from": MessageLookupByLibrary.simpleMessage("From"),
    "fromAndToTimeCannotBeTheSame": MessageLookupByLibrary.simpleMessage(
      "From and To time cannot be the same.",
    ),
    "fromDate": MessageLookupByLibrary.simpleMessage("From Date"),
    "fromDateMustBeBeforeToDate": MessageLookupByLibrary.simpleMessage(
      "From date must be on or before to date",
    ),
    "fromDateRequired": MessageLookupByLibrary.simpleMessage(
      "From date is required",
    ),
    "fromTime": MessageLookupByLibrary.simpleMessage("From Time"),
    "fromTimeMustBeEarlierThanToTime": MessageLookupByLibrary.simpleMessage(
      "From Time must be earlier than To Time.",
    ),
    "fromdate": MessageLookupByLibrary.simpleMessage("FromDate"),
    "fullAddress": MessageLookupByLibrary.simpleMessage("Full Address"),
    "fullDay": MessageLookupByLibrary.simpleMessage("Full Day"),
    "fullName": MessageLookupByLibrary.simpleMessage("Full Name"),
    "gallery": MessageLookupByLibrary.simpleMessage("Gallery"),
    "gender": MessageLookupByLibrary.simpleMessage("Gender"),
    "general": MessageLookupByLibrary.simpleMessage("General:"),
    "generalShift": MessageLookupByLibrary.simpleMessage("General Shift"),
    "generateQrCode": MessageLookupByLibrary.simpleMessage("Generate QR Code"),
    "generateQrCodeDesc": MessageLookupByLibrary.simpleMessage(
      "Generate a unique QR code for the visitor to scan at checkpoints.",
    ),
    "generatedAt": MessageLookupByLibrary.simpleMessage("GENERATED AT"),
    "getStarted": MessageLookupByLibrary.simpleMessage("Get Started"),
    "giveFeedback": MessageLookupByLibrary.simpleMessage("Give Feedback"),
    "goBack": MessageLookupByLibrary.simpleMessage("Go back"),
    "graceAddGroupGraceTitle": MessageLookupByLibrary.simpleMessage(
      "Add Employee Group Grace Override",
    ),
    "graceAddGuardGraceTitle": MessageLookupByLibrary.simpleMessage(
      "Add Employee Grace Override",
    ),
    "graceAddGuardOverride": MessageLookupByLibrary.simpleMessage(
      "Add Employee Override",
    ),
    "graceAddGuardOverrideSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Add Site Supervisor Override",
    ),
    "graceAddSiteGraceTitle": MessageLookupByLibrary.simpleMessage(
      "Add Site Grace Override",
    ),
    "graceAddSiteOverride": MessageLookupByLibrary.simpleMessage(
      "Add Site Override",
    ),
    "graceAssignedTo": m78,
    "graceBanner": MessageLookupByLibrary.simpleMessage(
      "Employee settings are separate from Site Supervisors. Most specific wins: individual employee, then employee group, then the site on their schedule, then this track\'s company default.",
    ),
    "graceBannerSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Site Supervisor settings are separate from Employees. Most specific wins: individual site supervisor, then site supervisor group, then the site on their schedule, then this track\'s company default.",
    ),
    "graceCalculate": MessageLookupByLibrary.simpleMessage(
      "Calculate Effective Policy",
    ),
    "graceCascadeBadge": MessageLookupByLibrary.simpleMessage(
      "Cascading resolution",
    ),
    "graceCompanyDefault": MessageLookupByLibrary.simpleMessage(
      "Company default",
    ),
    "graceCompanyDescription": MessageLookupByLibrary.simpleMessage(
      "These minutes apply to every shift and employee unless a site, group, or employee override exists.",
    ),
    "graceCompanyDescriptionSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "These minutes apply to site supervisors unless a site or individual site supervisor override exists.",
    ),
    "graceCompanyFallbackDescription": MessageLookupByLibrary.simpleMessage(
      "No company grace has been saved. The numbers below are only the system fallback until you save a company default.",
    ),
    "graceCompanyPolicyTitle": MessageLookupByLibrary.simpleMessage(
      "Company Default Grace Policy",
    ),
    "graceCompanyTitle": MessageLookupByLibrary.simpleMessage(
      "Company-Wide Default Grace Periods",
    ),
    "graceCompanyTitleSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Company Default Grace (Site Supervisors)",
    ),
    "graceCreateFirstGroup": MessageLookupByLibrary.simpleMessage(
      "Create First Group",
    ),
    "graceCreateGroup": MessageLookupByLibrary.simpleMessage(
      "Create Employee Group",
    ),
    "graceCreateGroupSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Create Site Supervisor Group",
    ),
    "graceCreateGroupTitle": MessageLookupByLibrary.simpleMessage(
      "Create New Employee Group",
    ),
    "graceDeleteGroupBody": MessageLookupByLibrary.simpleMessage(
      "This group and its member assignments will be deleted. Any group-level grace override will revert to site or company defaults.",
    ),
    "graceDeleteGroupTitle": m79,
    "graceDescriptionOptional": MessageLookupByLibrary.simpleMessage(
      "Description (Optional)",
    ),
    "graceEarlyCheckout": MessageLookupByLibrary.simpleMessage(
      "Early Checkout",
    ),
    "graceEarlyField": MessageLookupByLibrary.simpleMessage(
      "Early Check-Out Grace (Minutes)",
    ),
    "graceEarlyFieldHelp": MessageLookupByLibrary.simpleMessage(
      "Employees checking out within this period before scheduled shift end will not trigger an early departure warning (0–240 mins).",
    ),
    "graceEarlyHint": MessageLookupByLibrary.simpleMessage(
      "Check-outs before shift end within this period do not count as early.",
    ),
    "graceEarlyLabel": MessageLookupByLibrary.simpleMessage(
      "Early Check-Out Grace",
    ),
    "graceEditDefault": MessageLookupByLibrary.simpleMessage(
      "Edit Default Policy",
    ),
    "graceEditGrace": MessageLookupByLibrary.simpleMessage("Edit Grace"),
    "graceEditGroupTitle": MessageLookupByLibrary.simpleMessage(
      "Edit Employee Group",
    ),
    "graceEditGroupTitleSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Edit Site Supervisor Group",
    ),
    "graceEffectivePolicy": MessageLookupByLibrary.simpleMessage(
      "Effective policy",
    ),
    "graceExplainCompany": MessageLookupByLibrary.simpleMessage(
      "No employee, group, or site override. The rule comes from the company default.",
    ),
    "graceExplainGroup": m80,
    "graceExplainGuard": MessageLookupByLibrary.simpleMessage(
      "This employee has an individual override. It replaces group, site, and company rules.",
    ),
    "graceExplainGuardSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "This site supervisor has an individual override. It replaces group, site, and company rules.",
    ),
    "graceExplainLegacy": MessageLookupByLibrary.simpleMessage(
      "No employee, group, site, or company grace default. These minutes come from the previous attendance setting.",
    ),
    "graceExplainSite": m81,
    "graceFallbackNote": MessageLookupByLibrary.simpleMessage(
      "No company grace has been saved. 15 and 15 are only the system fallback until you save a company default.",
    ),
    "graceGraceCreated": MessageLookupByLibrary.simpleMessage(
      "Grace configuration created successfully.",
    ),
    "graceGraceUpdated": MessageLookupByLibrary.simpleMessage(
      "Grace configuration updated successfully.",
    ),
    "graceGroup": MessageLookupByLibrary.simpleMessage("Group"),
    "graceGroupCreated": MessageLookupByLibrary.simpleMessage(
      "Employee group created successfully.",
    ),
    "graceGroupDeleted": MessageLookupByLibrary.simpleMessage(
      "Employee group deleted successfully.",
    ),
    "graceGroupDescriptionHint": MessageLookupByLibrary.simpleMessage(
      "Brief description of this group...",
    ),
    "graceGroupName": MessageLookupByLibrary.simpleMessage("Group Name"),
    "graceGroupNameHint": MessageLookupByLibrary.simpleMessage(
      "e.g. Night Shift Patrol Team",
    ),
    "graceGroupOverrideNamed": m82,
    "graceGroupUpdated": MessageLookupByLibrary.simpleMessage(
      "Employee group updated successfully.",
    ),
    "graceGroupUsed": m83,
    "graceGroupsDescription": MessageLookupByLibrary.simpleMessage(
      "Group employees that share the same grace rule. Each employee can belong to one group.",
    ),
    "graceGroupsDescriptionSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Group site supervisors that share the same grace rule. Each site supervisor can belong to one group.",
    ),
    "graceGroupsTitle": MessageLookupByLibrary.simpleMessage("Employee Groups"),
    "graceGroupsTitleSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Site Supervisor Groups",
    ),
    "graceGuardOverride": MessageLookupByLibrary.simpleMessage(
      "Employee override",
    ),
    "graceGuardOverrideNamed": m84,
    "graceGuardOverrideSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Site supervisor override",
    ),
    "graceGuardsDescription": MessageLookupByLibrary.simpleMessage(
      "An employee override has the highest priority and replaces group, site, and company rules.",
    ),
    "graceGuardsDescriptionSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "A site supervisor override has the highest priority and replaces group, site, and company rules.",
    ),
    "graceGuardsTitle": MessageLookupByLibrary.simpleMessage(
      "Individual Employee Overrides",
    ),
    "graceGuardsTitleSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Individual Site Supervisor Overrides",
    ),
    "graceInherited": MessageLookupByLibrary.simpleMessage("Inherited"),
    "graceInheritsParent": MessageLookupByLibrary.simpleMessage(
      "Inherits site or company default",
    ),
    "graceLateEarly": m85,
    "graceLateField": MessageLookupByLibrary.simpleMessage(
      "Late Check-In Grace (Minutes)",
    ),
    "graceLateFieldHelp": MessageLookupByLibrary.simpleMessage(
      "Employees checking in within this period after shift start will not be marked late (0–240 mins).",
    ),
    "graceLateGrace": MessageLookupByLibrary.simpleMessage("Late Grace"),
    "graceLateHint": MessageLookupByLibrary.simpleMessage(
      "Check-ins after shift start within this period are not counted late.",
    ),
    "graceLateLabel": MessageLookupByLibrary.simpleMessage(
      "Late Check-In Grace",
    ),
    "graceLegacyNote": MessageLookupByLibrary.simpleMessage(
      "No grace default has been saved yet. These minutes come from the previous attendance setting.",
    ),
    "graceLoadMore": MessageLookupByLibrary.simpleMessage("Load more"),
    "graceManageMembers": m86,
    "graceMembers": MessageLookupByLibrary.simpleMessage("Members"),
    "graceMembersSaved": m87,
    "graceMinutesRange": MessageLookupByLibrary.simpleMessage(
      "Enter a whole number from 0 to 240.",
    ),
    "graceMinutesUnit": MessageLookupByLibrary.simpleMessage("minutes"),
    "graceNameRequired": MessageLookupByLibrary.simpleMessage(
      "Group name is required.",
    ),
    "graceNoGroup": MessageLookupByLibrary.simpleMessage(
      "This employee is not in a group.",
    ),
    "graceNoGroupSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "This site supervisor is not in a group.",
    ),
    "graceNoGroupsMatch": MessageLookupByLibrary.simpleMessage(
      "No groups match your search.",
    ),
    "graceNoGroupsText": MessageLookupByLibrary.simpleMessage(
      "Create a group to apply one grace policy to a team of employees.",
    ),
    "graceNoGroupsTextSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Create a group to apply one grace policy to a team of site supervisors.",
    ),
    "graceNoGroupsTitle": MessageLookupByLibrary.simpleMessage(
      "No employee groups created yet",
    ),
    "graceNoGroupsTitleSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "No site supervisor groups created yet",
    ),
    "graceNoGuards": MessageLookupByLibrary.simpleMessage(
      "No employees match your search.",
    ),
    "graceNoGuardsFound": MessageLookupByLibrary.simpleMessage(
      "No employees found",
    ),
    "graceNoGuardsSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "No site supervisors match your search.",
    ),
    "graceNoSites": MessageLookupByLibrary.simpleMessage(
      "No sites match your search.",
    ),
    "graceOneGroupNote": MessageLookupByLibrary.simpleMessage(
      "An employee can belong to only one group. Employees already assigned to another group cannot be selected.",
    ),
    "graceOneGroupNoteSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "A site supervisor can belong to only one group. Site supervisors already assigned to another group cannot be selected.",
    ),
    "graceOverride": MessageLookupByLibrary.simpleMessage("Override"),
    "graceOverrideRemoved": MessageLookupByLibrary.simpleMessage(
      "Override removed. Policy now inherits from the parent level.",
    ),
    "gracePreviewDescription": MessageLookupByLibrary.simpleMessage(
      "Choose an employee to see the grace minutes that employee will receive on today\'s schedule.",
    ),
    "gracePreviewDescriptionSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Choose a site supervisor to see the grace minutes that site supervisor will receive on today\'s schedule.",
    ),
    "gracePreviewTitle": MessageLookupByLibrary.simpleMessage("Policy Preview"),
    "graceRemove": MessageLookupByLibrary.simpleMessage("Remove"),
    "graceRemoveOverrideBody": m88,
    "graceRemoveOverrideTitle": MessageLookupByLibrary.simpleMessage(
      "Remove Grace Override?",
    ),
    "graceResolving": MessageLookupByLibrary.simpleMessage("Resolving..."),
    "graceSearchGroups": MessageLookupByLibrary.simpleMessage("Search groups"),
    "graceSearchGuard": MessageLookupByLibrary.simpleMessage(
      "Search by name, email, or badge number",
    ),
    "graceSearchGuardSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Search by name, email, or supervisor number",
    ),
    "graceSearchGuards": MessageLookupByLibrary.simpleMessage(
      "Search employees",
    ),
    "graceSearchGuardsSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Search site supervisors",
    ),
    "graceSearchMembers": MessageLookupByLibrary.simpleMessage(
      "Search employees by name, email, or badge number",
    ),
    "graceSearchMembersSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Search site supervisors by name, email, or supervisor number",
    ),
    "graceSearchSites": MessageLookupByLibrary.simpleMessage("Search sites"),
    "graceSelectGuardFirst": MessageLookupByLibrary.simpleMessage(
      "Select an employee, then calculate the effective policy.",
    ),
    "graceSelectGuardFirstSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Select a site supervisor, then calculate the effective policy.",
    ),
    "graceSelectTarget": m89,
    "graceSelectedCount": m90,
    "graceSetDefault": MessageLookupByLibrary.simpleMessage(
      "Set Company Default",
    ),
    "graceSetGrace": MessageLookupByLibrary.simpleMessage("Set Grace"),
    "graceSiteFromNone": MessageLookupByLibrary.simpleMessage(
      "No schedule today and no profile site, so site rules were not applied.",
    ),
    "graceSiteFromProfile": m91,
    "graceSiteFromSchedule": m92,
    "graceSiteOverrideNamed": m93,
    "graceSitesDescription": MessageLookupByLibrary.simpleMessage(
      "Custom grace rules for a site. An employee or group override still takes priority.",
    ),
    "graceSitesTitle": MessageLookupByLibrary.simpleMessage(
      "Site-Level Grace Overrides",
    ),
    "graceSource": MessageLookupByLibrary.simpleMessage("Source"),
    "graceTabCompany": MessageLookupByLibrary.simpleMessage("Company"),
    "graceTabGroups": MessageLookupByLibrary.simpleMessage("Groups"),
    "graceTabGuards": MessageLookupByLibrary.simpleMessage("Employees"),
    "graceTabPreview": MessageLookupByLibrary.simpleMessage("Preview"),
    "graceTabSites": MessageLookupByLibrary.simpleMessage("Sites"),
    "graceTargetRequired": MessageLookupByLibrary.simpleMessage(
      "Select a target before saving.",
    ),
    "graceYesDeleteGroup": MessageLookupByLibrary.simpleMessage(
      "Yes, Delete Group",
    ),
    "graceYesRemove": MessageLookupByLibrary.simpleMessage(
      "Yes, Remove Override",
    ),
    "grossHours": MessageLookupByLibrary.simpleMessage("Gross hours"),
    "grossWage": MessageLookupByLibrary.simpleMessage("Gross Wage"),
    "grossWageTitle": MessageLookupByLibrary.simpleMessage("Gross Wage"),
    "guard": MessageLookupByLibrary.simpleMessage("Guard"),
    "guardDailyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Employee Daily Task Reminder (Minutes)",
    ),
    "guardOneTimeTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Employee One-Time Task Reminder (Minutes)",
    ),
    "guardPrerequisiteAddEmployeeType": MessageLookupByLibrary.simpleMessage(
      "Add Employee Type",
    ),
    "guardPrerequisiteAddLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Add Leave Policy",
    ),
    "guardPrerequisiteAddSite": MessageLookupByLibrary.simpleMessage(
      "Add at least one Site",
    ),
    "guardPrerequisiteBannerFooter": MessageLookupByLibrary.simpleMessage(
      "Once these are added, you can create an employee.",
    ),
    "guardPrerequisiteBannerFooterEdit": MessageLookupByLibrary.simpleMessage(
      "Once these are resolved, you can update the employee.",
    ),
    "guardPrerequisiteBannerIntro": MessageLookupByLibrary.simpleMessage(
      "Please complete the following before adding an employee:",
    ),
    "guardPrerequisiteBannerIntroEdit": MessageLookupByLibrary.simpleMessage(
      "Please resolve the following before updating this employee:",
    ),
    "guardPrerequisiteBannerTitle": MessageLookupByLibrary.simpleMessage(
      "Some required settings are missing",
    ),
    "guardPrerequisiteInactiveSite": MessageLookupByLibrary.simpleMessage(
      "Assigned site is inactive",
    ),
    "guardWeeklyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Employee Weekly Task Reminder (Minutes)",
    ),
    "happy": MessageLookupByLibrary.simpleMessage("Happy"),
    "hasVehicleDesc": MessageLookupByLibrary.simpleMessage(
      "Enable this to record vehicle number and vehicle photo for security verification.",
    ),
    "hasVehicleLabel": MessageLookupByLibrary.simpleMessage(
      "Is the visitor arriving with a vehicle?",
    ),
    "height": MessageLookupByLibrary.simpleMessage("Height (in cm)"),
    "heightFormat": MessageLookupByLibrary.simpleMessage(
      "Enter a valid height up to 300 cm",
    ),
    "helpLegal": MessageLookupByLibrary.simpleMessage("Help & Legal"),
    "hideEmployees": MessageLookupByLibrary.simpleMessage("Hide employees"),
    "hintJoinDate": MessageLookupByLibrary.simpleMessage("Enter Join Date"),
    "historyNote": MessageLookupByLibrary.simpleMessage("Note:"),
    "holidayDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Holiday deleted successfully.",
    ),
    "holidayList": MessageLookupByLibrary.simpleMessage("Holiday List"),
    "holidaySetting": MessageLookupByLibrary.simpleMessage("Holiday Setting"),
    "holidaySuccess": MessageLookupByLibrary.simpleMessage(
      "Holiday added successfully.",
    ),
    "holidayTitle": MessageLookupByLibrary.simpleMessage("Holiday Title"),
    "holidays": MessageLookupByLibrary.simpleMessage("Holidays"),
    "home": MessageLookupByLibrary.simpleMessage("Home"),
    "hourlyWage": MessageLookupByLibrary.simpleMessage("Hourly Wage"),
    "hourlyWageDesc": MessageLookupByLibrary.simpleMessage("Hourly Wage"),
    "identificationDocuments": MessageLookupByLibrary.simpleMessage(
      "Identification Documents",
    ),
    "ifYouAreUnableToScanTheQrCodePlease": MessageLookupByLibrary.simpleMessage(
      "If you are unable to scan the QR code, please enter this code manually into the app.",
    ),
    "inActive": MessageLookupByLibrary.simpleMessage("Inactive"),
    "inActiveThisEmployee": MessageLookupByLibrary.simpleMessage(
      "inactive this employee",
    ),
    "inActiveThisShift": MessageLookupByLibrary.simpleMessage(
      "inactive this shift",
    ),
    "inActiveThisSite": MessageLookupByLibrary.simpleMessage(
      "inactive this site",
    ),
    "inActiveThisSupervisor": MessageLookupByLibrary.simpleMessage(
      "inactive this supervisor",
    ),
    "inProgressTaskImages": MessageLookupByLibrary.simpleMessage(
      "In Progress Task Images",
    ),
    "inactive": MessageLookupByLibrary.simpleMessage("Inactive"),
    "inactiveEmployee": MessageLookupByLibrary.simpleMessage(
      "Inactive Employee",
    ),
    "inactiveEmployeeTypeTitle": MessageLookupByLibrary.simpleMessage(
      "Inactive Employee Type",
    ),
    "inactiveRole": MessageLookupByLibrary.simpleMessage("Inactive Role"),
    "inactiveRoleDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to inactive role?",
    ),
    "inactiveShift": MessageLookupByLibrary.simpleMessage("Inactive Shift"),
    "inactiveSite": MessageLookupByLibrary.simpleMessage("Inactive Site"),
    "inactiveSupervisor": MessageLookupByLibrary.simpleMessage(
      "Inactive supervisor",
    ),
    "incidentAssignSiteHint": MessageLookupByLibrary.simpleMessage(
      "This incident will be assigned to its site management. The pending count moves to that site management panel.",
    ),
    "incidentAssignTypeHint": MessageLookupByLibrary.simpleMessage(
      "Assign this incident to a company role or to site management.",
    ),
    "incidentAssignmentHistory": MessageLookupByLibrary.simpleMessage(
      "Assignment History",
    ),
    "incidentAutoUnassigned": MessageLookupByLibrary.simpleMessage(
      "Incident Auto Unassigned",
    ),
    "incidentAutoUnassignedDesc": MessageLookupByLibrary.simpleMessage(
      "An incident was automatically unassigned.",
    ),
    "incidentDateTime": MessageLookupByLibrary.simpleMessage("Date & Time"),
    "incidentReminder": MessageLookupByLibrary.simpleMessage(
      "Incident Reminder",
    ),
    "incidentReminderDesc": MessageLookupByLibrary.simpleMessage(
      "Reminder for an incident.",
    ),
    "incidentReport": MessageLookupByLibrary.simpleMessage("Incident Report"),
    "incidentReportAdded": MessageLookupByLibrary.simpleMessage(
      "Incident report added successfully",
    ),
    "incidentReportAssigned": MessageLookupByLibrary.simpleMessage(
      "Incident Report Assigned",
    ),
    "incidentReportAssignedDesc": MessageLookupByLibrary.simpleMessage(
      "An incident report was assigned to you.",
    ),
    "incidentReportClosedAssignError": MessageLookupByLibrary.simpleMessage(
      "This incident report is closed. No further assignment can be made.",
    ),
    "incidentReportCompanyResponse": MessageLookupByLibrary.simpleMessage(
      "Incident Report Company Response",
    ),
    "incidentReportCreated": MessageLookupByLibrary.simpleMessage(
      "Incident Report Created",
    ),
    "incidentReportDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Incident report deleted successfully",
    ),
    "incidentReportDetails": MessageLookupByLibrary.simpleMessage(
      "Incident Report Details",
    ),
    "incidentReportEscalation": MessageLookupByLibrary.simpleMessage(
      "Incident Report Escalation (Minutes)",
    ),
    "incidentReportEscalationDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes after assignment before the assigned person is unassigned and the company is notified to re-assign (e.g. 2880 = 48 hours).",
    ),
    "incidentReportList": MessageLookupByLibrary.simpleMessage(
      "Incident Reports",
    ),
    "incidentReportLoadError": MessageLookupByLibrary.simpleMessage(
      "Unable to load incident reports",
    ),
    "incidentReportLocationWarning": MessageLookupByLibrary.simpleMessage(
      "Location permission was denied. You can still submit the report without location data.",
    ),
    "incidentReportReminder": MessageLookupByLibrary.simpleMessage(
      "Incident Report Reminder (Minutes)",
    ),
    "incidentReportReminderDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes after assignment before a reminder is sent to the assigned person if no action is taken (e.g. 1440 = 24 hours).",
    ),
    "incidentReportResponseAddedSuccessfully":
        MessageLookupByLibrary.simpleMessage("Response added successfully"),
    "incidentReportResponseDetails": MessageLookupByLibrary.simpleMessage(
      "Response Details",
    ),
    "incidentReportResponseUpdated": MessageLookupByLibrary.simpleMessage(
      "Incident Report Response Updated",
    ),
    "incidentReportResponseUpdatedSuccessfully":
        MessageLookupByLibrary.simpleMessage("Response updated successfully"),
    "incidentReportSiteResponse": MessageLookupByLibrary.simpleMessage(
      "Incident Report Site Response",
    ),
    "incidentReportSiteResponseUpdated": MessageLookupByLibrary.simpleMessage(
      "Incident Report Site Response Updated",
    ),
    "incidentReportStatusClose": MessageLookupByLibrary.simpleMessage("Close"),
    "incidentReportStatusPending": MessageLookupByLibrary.simpleMessage(
      "Pending",
    ),
    "incidentReportStatusRejected": MessageLookupByLibrary.simpleMessage(
      "Rejected",
    ),
    "incidentReportStatusResolved": MessageLookupByLibrary.simpleMessage(
      "Resolved",
    ),
    "incidentReportStatusUnderInvestigation":
        MessageLookupByLibrary.simpleMessage("Under Investigation"),
    "incidentReportUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Incident report updated successfully",
    ),
    "incidentReports": MessageLookupByLibrary.simpleMessage("Incident Reports"),
    "incidentReportsEmptyViewDesc": MessageLookupByLibrary.simpleMessage(
      "Incident reports will be displayed once they are generated by an employee.",
    ),
    "incidentReportsWillBeDisplayedOnceTheyAreGeneratedBy":
        MessageLookupByLibrary.simpleMessage(
          "Incident reports will be displayed once they are generated by a site or an employee.",
        ),
    "incidentType": MessageLookupByLibrary.simpleMessage("Incident Type"),
    "incomplete": MessageLookupByLibrary.simpleMessage("Incomplete"),
    "incompleteTaskPenaltiesDescription": MessageLookupByLibrary.simpleMessage(
      "Choose Apply or Skip for each incomplete task. Applied penalties need an amount and comment. Skipped choices are saved and locked after salary release.",
    ),
    "incompleteTaskPenaltiesTitle": MessageLookupByLibrary.simpleMessage(
      "Incomplete Task Penalties",
    ),
    "incompleteTasksPendingCount": m94,
    "inprogress": MessageLookupByLibrary.simpleMessage("In-progress"),
    "insertURL": MessageLookupByLibrary.simpleMessage("Insert URL"),
    "instruction": MessageLookupByLibrary.simpleMessage("Instruction"),
    "instructionCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction created successfully.",
    ),
    "instructionDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction deleted successfully.",
    ),
    "instructionList": MessageLookupByLibrary.simpleMessage("Instruction List"),
    "instructionPrerequisiteBannerFooter": MessageLookupByLibrary.simpleMessage(
      "Once these are added, you can create an instruction.",
    ),
    "instructionPrerequisiteBannerFooterEdit":
        MessageLookupByLibrary.simpleMessage(
          "Once these are resolved, you can update the instruction.",
        ),
    "instructionPrerequisiteBannerIntro": MessageLookupByLibrary.simpleMessage(
      "Please complete the following before adding an instruction:",
    ),
    "instructionPrerequisiteBannerIntroEdit":
        MessageLookupByLibrary.simpleMessage(
          "Please resolve the following before updating this instruction:",
        ),
    "instructionUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction updated successfully.",
    ),
    "internetErrorDescription": MessageLookupByLibrary.simpleMessage(
      "Looks like you are not connected to internet right now. Please check your internet connection and try again.",
    ),
    "internetErrorTitle": MessageLookupByLibrary.simpleMessage(
      "No Internet Connection!",
    ),
    "invalidCivilIdLength": MessageLookupByLibrary.simpleMessage(
      "Civil ID must be 12 digits",
    ),
    "isEarlyCheckOutApprovedDesc": m95,
    "isEarlyCheckOutDesc": m96,
    "isLateCheckInApprovedDesc": m97,
    "isLateCheckInDesc": m98,
    "january": MessageLookupByLibrary.simpleMessage("January"),
    "jobTitle": MessageLookupByLibrary.simpleMessage("Job Title"),
    "joinDate": MessageLookupByLibrary.simpleMessage("Join Date"),
    "joinDateInvalid": MessageLookupByLibrary.simpleMessage(
      "Enter a valid join date",
    ),
    "july": MessageLookupByLibrary.simpleMessage("July"),
    "june": MessageLookupByLibrary.simpleMessage("June"),
    "keepPreviousAttendanceAction": MessageLookupByLibrary.simpleMessage(
      "Keep previous action for this attendance record",
    ),
    "keepPreviousAttendanceActionNamed": m99,
    "language": MessageLookupByLibrary.simpleMessage("Language"),
    "languagePreference": MessageLookupByLibrary.simpleMessage(
      "Language Preference",
    ),
    "languageScreenTitle": MessageLookupByLibrary.simpleMessage("Language"),
    "lastLogin": MessageLookupByLibrary.simpleMessage("Last Login"),
    "lastName": MessageLookupByLibrary.simpleMessage("Last Name"),
    "lastProcessed": MessageLookupByLibrary.simpleMessage("Last Processed"),
    "lastSevenDays": MessageLookupByLibrary.simpleMessage("Last 7 Days"),
    "lastThirtyDays": MessageLookupByLibrary.simpleMessage("Last 30 Days"),
    "lateCheckInApproval": MessageLookupByLibrary.simpleMessage(
      "Late Check-in Approval",
    ),
    "lateCheckInApproved": MessageLookupByLibrary.simpleMessage(
      "Late Check-in Approved",
    ),
    "lateCheckInDesc": MessageLookupByLibrary.simpleMessage(
      "Time allowed after shift start before a penalty is applied",
    ),
    "lateCheckInEscalated": MessageLookupByLibrary.simpleMessage(
      "Late Check-in Escalated",
    ),
    "lateCheckInTime": MessageLookupByLibrary.simpleMessage(
      "Late Check-In Time (Minutes)",
    ),
    "lateCheckins": MessageLookupByLibrary.simpleMessage("Late check-ins"),
    "leave": MessageLookupByLibrary.simpleMessage("Leave"),
    "leaveApplied": MessageLookupByLibrary.simpleMessage("Leave Applied"),
    "leaveAppliedOnBehalf": MessageLookupByLibrary.simpleMessage(
      "Leave Applied On Behalf",
    ),
    "leaveAppliedOnBehalfOfEmployee": m100,
    "leaveAppliedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave applied successfully!",
    ),
    "leaveApproved": MessageLookupByLibrary.simpleMessage("Leave Approved"),
    "leaveApprovedBy": m101,
    "leaveApprovedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave approved successfully.",
    ),
    "leaveAssigned": MessageLookupByLibrary.simpleMessage("Leave Assigned"),
    "leaveBalance": MessageLookupByLibrary.simpleMessage("Leave Balance"),
    "leaveBalanceAllocated": MessageLookupByLibrary.simpleMessage("Allocated"),
    "leaveBalanceAndHistory": MessageLookupByLibrary.simpleMessage(
      "Leave Balance and History",
    ),
    "leaveBalanceRemaining": MessageLookupByLibrary.simpleMessage("Remaining"),
    "leaveBalanceTaken": MessageLookupByLibrary.simpleMessage("Taken"),
    "leaveBalances": MessageLookupByLibrary.simpleMessage("Leave Balances"),
    "leaveBeforeJoinDate": m102,
    "leaveCancelled": MessageLookupByLibrary.simpleMessage("Leave Cancelled"),
    "leaveCancelledDesc": m103,
    "leaveCancelledSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave cancelled successfully.",
    ),
    "leaveCodeLettersOnly": MessageLookupByLibrary.simpleMessage(
      "Leave code (letters only)",
    ),
    "leaveDate": MessageLookupByLibrary.simpleMessage("Leave Date"),
    "leaveDateLabel": MessageLookupByLibrary.simpleMessage("LEAVE DATE"),
    "leaveDatesNotInSchedule": m104,
    "leaveDays": MessageLookupByLibrary.simpleMessage("Leave days"),
    "leaveDeduction": MessageLookupByLibrary.simpleMessage("Leave Deduction"),
    "leaveDeductions": m105,
    "leaveDetails": MessageLookupByLibrary.simpleMessage("Leave Details"),
    "leaveDocuments": MessageLookupByLibrary.simpleMessage("Leave Documents"),
    "leaveDurationDays": MessageLookupByLibrary.simpleMessage(
      "Leave duration (days)",
    ),
    "leaveEmptyToAssignAllUsersOfRole": MessageLookupByLibrary.simpleMessage(
      "Leave empty to assign to all users of this role.",
    ),
    "leaveEscalatedDesc": m106,
    "leaveEscalationThreshold": MessageLookupByLibrary.simpleMessage(
      "Leave Escalation Threshold (Minutes)",
    ),
    "leaveEscalationThresholdDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes before a site-pending leave is automatically escalated to the company.",
    ),
    "leaveHistory": MessageLookupByLibrary.simpleMessage("Leave History"),
    "leaveInformation": MessageLookupByLibrary.simpleMessage(
      "Leave Information",
    ),
    "leaveList": MessageLookupByLibrary.simpleMessage("Leave List"),
    "leaveManagementTitle": MessageLookupByLibrary.simpleMessage(
      "Leave Management",
    ),
    "leaveName": MessageLookupByLibrary.simpleMessage("Leave name"),
    "leaveNoticeRuleValue": m107,
    "leaveOnYourBehalf": m108,
    "leavePaidShort": MessageLookupByLibrary.simpleMessage("Paid"),
    "leavePendingReminder": MessageLookupByLibrary.simpleMessage(
      "Leave Pending Reminder",
    ),
    "leavePendingReminderDesc": m109,
    "leavePolicy": MessageLookupByLibrary.simpleMessage("Leave Policy"),
    "leavePolicyAddSuccess": MessageLookupByLibrary.simpleMessage(
      "Leave policy has been successfully changed.",
    ),
    "leavePolicyDetails": MessageLookupByLibrary.simpleMessage(
      "Leave Policy Details",
    ),
    "leavePolicyEffectiveSentence": m110,
    "leavePolicyIntro": MessageLookupByLibrary.simpleMessage(
      "Below are the details of your leave policy.",
    ),
    "leavePolicySavedSuccess": MessageLookupByLibrary.simpleMessage(
      "Leave policy saved successfully!",
    ),
    "leavePolicyYearTypeSentence": m111,
    "leaveReasonHeader": MessageLookupByLibrary.simpleMessage("Leave Reason"),
    "leaveRejected": MessageLookupByLibrary.simpleMessage("Leave Rejected"),
    "leaveRejectedBy": m112,
    "leaveRejectedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave rejected successfully.",
    ),
    "leaveRequest": MessageLookupByLibrary.simpleMessage("Leave Request"),
    "leaveRequestCancelled": MessageLookupByLibrary.simpleMessage(
      "Leave request cancelled",
    ),
    "leaveRequestCancelledDesc": MessageLookupByLibrary.simpleMessage(
      "This leave request has been cancelled",
    ),
    "leaveRequestEscalated": MessageLookupByLibrary.simpleMessage(
      "Leave Request Escalated",
    ),
    "leaveRequestIncludesNonWorkingDays": MessageLookupByLibrary.simpleMessage(
      "Leave Request includes non-working days.",
    ),
    "leaveRequestRaised": MessageLookupByLibrary.simpleMessage(
      "Leave request raised",
    ),
    "leaveRequestRejected": MessageLookupByLibrary.simpleMessage(
      "Leave request rejected",
    ),
    "leaveRequestRejectedDesc": MessageLookupByLibrary.simpleMessage(
      "Leave request rejected",
    ),
    "leaveRequestSubmitted": m113,
    "leaveRequestedOn": m114,
    "leaveSetting": MessageLookupByLibrary.simpleMessage("Leave Setting"),
    "leaveSettingDescription": MessageLookupByLibrary.simpleMessage(
      "Leave setting has been successfully changed.",
    ),
    "leaveStatus": MessageLookupByLibrary.simpleMessage("(name)"),
    "leaveStatusLabel": MessageLookupByLibrary.simpleMessage("LEAVE STATUS"),
    "leaveSummary": MessageLookupByLibrary.simpleMessage("Leave \nSummary"),
    "leaveSummaryLabel": MessageLookupByLibrary.simpleMessage("Leave Summary"),
    "leaveType": MessageLookupByLibrary.simpleMessage("Leave Type"),
    "leaveTypeAdvanceNoticeNotRequiredSentence":
        MessageLookupByLibrary.simpleMessage(
          "Advance notice is not required before you apply for this leave.",
        ),
    "leaveTypeAdvanceNoticeRequiredSentence":
        MessageLookupByLibrary.simpleMessage(
          "Advance notice is required before you apply for this leave.",
        ),
    "leaveTypeBalance": m115,
    "leaveTypeBalanceSentence": m116,
    "leaveTypeCarryForwardSentence": m117,
    "leaveTypeDocumentNotRequiredSentence": MessageLookupByLibrary.simpleMessage(
      "A supporting document is not required when you apply for this leave.",
    ),
    "leaveTypeDocumentRequiredSentence": MessageLookupByLibrary.simpleMessage(
      "A supporting document is required when you apply for this leave.",
    ),
    "leaveTypeEligibleAfterSentence": m118,
    "leaveTypeEligibleImmediatelySentence":
        MessageLookupByLibrary.simpleMessage(
          "You are eligible for this leave immediately.",
        ),
    "leaveTypeLabel": MessageLookupByLibrary.simpleMessage("LEAVE TYPE"),
    "leaveTypeNoCarryForwardSentence": MessageLookupByLibrary.simpleMessage(
      "This leave cannot be carried forward.",
    ),
    "leaveTypeNoticeRuleSentence": m119,
    "leaveTypePaidAllocationSentence": m120,
    "leaveTypeStatusUpdated": MessageLookupByLibrary.simpleMessage(
      "Leave type status updated successfully",
    ),
    "leaveTypeTitle": MessageLookupByLibrary.simpleMessage("Leave Type"),
    "leaveTypeUnpaidAllocationSentence": m121,
    "leaveTypes": MessageLookupByLibrary.simpleMessage("Leave Types"),
    "leaveTypesInThisPolicy": MessageLookupByLibrary.simpleMessage(
      "Leave types in this policy",
    ),
    "leaveUnpaidShort": MessageLookupByLibrary.simpleMessage("Unpaid"),
    "leaveUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave updated successfully!",
    ),
    "leaveYearType": MessageLookupByLibrary.simpleMessage("Leave year type"),
    "leaves": MessageLookupByLibrary.simpleMessage("Leaves"),
    "legal": MessageLookupByLibrary.simpleMessage("Legal"),
    "legalData": MessageLookupByLibrary.simpleMessage("Legal Data"),
    "legalDataPlaceholder": m122,
    "lightMode": MessageLookupByLibrary.simpleMessage("Light Mode"),
    "linkRequired": MessageLookupByLibrary.simpleMessage("Link is required"),
    "list": MessageLookupByLibrary.simpleMessage("List"),
    "listOfDates": MessageLookupByLibrary.simpleMessage("List of Dates"),
    "localDownload": MessageLookupByLibrary.simpleMessage("Local Download"),
    "location": MessageLookupByLibrary.simpleMessage("Location"),
    "locationHint": MessageLookupByLibrary.simpleMessage(
      "Enter scanning location (e.g. Front Gate, Lobby)",
    ),
    "locationInformation": MessageLookupByLibrary.simpleMessage(
      "Location Information",
    ),
    "locationRequired": MessageLookupByLibrary.simpleMessage(
      "Location Required",
    ),
    "log": MessageLookupByLibrary.simpleMessage("LOG"),
    "logAndMonitorVisitorCheckinsDigitallyKeepDetailedRecordsWith":
        MessageLookupByLibrary.simpleMessage(
          "Log and monitor visitor check-ins digitally. Keep detailed records with instant access and accountability.",
        ),
    "login": MessageLookupByLibrary.simpleMessage("Login"),
    "logout": MessageLookupByLibrary.simpleMessage("Logout"),
    "logoutDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to logout?",
    ),
    "logs": MessageLookupByLibrary.simpleMessage("Logs"),
    "lossOfPayDays": MessageLookupByLibrary.simpleMessage("Loss of Pay Days"),
    "mainFeatures": MessageLookupByLibrary.simpleMessage("Main Features"),
    "male": MessageLookupByLibrary.simpleMessage("Male"),
    "managePayslips": MessageLookupByLibrary.simpleMessage("Manage Payslips"),
    "manageYourWeeklySchedule": MessageLookupByLibrary.simpleMessage(
      "Manage your weekly schedule",
    ),
    "manual": MessageLookupByLibrary.simpleMessage("Manual"),
    "manualAttendanceCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Manual attendance created successfully.",
    ),
    "manualEntryActionCompareText": MessageLookupByLibrary.simpleMessage(
      "The company approved this request with a different action than the site requested.",
    ),
    "manualEntryApproved": MessageLookupByLibrary.simpleMessage(
      "Manual Entry Approved",
    ),
    "manualEntryApprovedDesc": m123,
    "manualEntryAttendanceEdited": MessageLookupByLibrary.simpleMessage(
      "Attendance edited",
    ),
    "manualEntryCancelledSuccess": MessageLookupByLibrary.simpleMessage(
      "Manual entry request cancelled successfully.",
    ),
    "manualEntryCardDate": MessageLookupByLibrary.simpleMessage("Date"),
    "manualEntryCardEntryAction": MessageLookupByLibrary.simpleMessage(
      "Entry Action",
    ),
    "manualEntryCardRequestTime": MessageLookupByLibrary.simpleMessage(
      "Request Time",
    ),
    "manualEntryCardSessionTime": MessageLookupByLibrary.simpleMessage(
      "Session time",
    ),
    "manualEntryCardShiftTime": MessageLookupByLibrary.simpleMessage(
      "Shift Time",
    ),
    "manualEntryRejected": MessageLookupByLibrary.simpleMessage(
      "Manual Entry Rejected",
    ),
    "manualEntryRejectedDesc": m124,
    "manualEntryRequest": MessageLookupByLibrary.simpleMessage(
      "Manual Entry Request",
    ),
    "manualEntryRequestDesc": m125,
    "mapView": MessageLookupByLibrary.simpleMessage("MAP VIEW"),
    "march": MessageLookupByLibrary.simpleMessage("March"),
    "markOrNote": MessageLookupByLibrary.simpleMessage("Mark or Note"),
    "maxCivilIdImagesLimit": MessageLookupByLibrary.simpleMessage(
      "You can upload a maximum of 2 Civil ID images.",
    ),
    "maxFiles": m126,
    "maxPassportImagesLimit": MessageLookupByLibrary.simpleMessage(
      "You can upload a maximum of 2 Passport images.",
    ),
    "maximumMaxlengthCharactersOnlyAllowed": m127,
    "maximumMinutesAllowed": m128,
    "maximumValueAllowed": m129,
    "may": MessageLookupByLibrary.simpleMessage("May"),
    "medicalDoc": MessageLookupByLibrary.simpleMessage("Documents required"),
    "medicalDocumentRequired": MessageLookupByLibrary.simpleMessage(
      "Document required",
    ),
    "member": MessageLookupByLibrary.simpleMessage("Member"),
    "minimum2CharacterRequired": MessageLookupByLibrary.simpleMessage(
      "Minimum 2 character required",
    ),
    "minimumMinlengthCharactersRequired": m130,
    "minimumMinutesRequired": m131,
    "minimumValueRequired": m132,
    "missedSelfieActions": MessageLookupByLibrary.simpleMessage(
      "Selfie Request",
    ),
    "missing": MessageLookupByLibrary.simpleMessage("MISSING"),
    "mobile": MessageLookupByLibrary.simpleMessage("Mobile"),
    "mobileLength": MessageLookupByLibrary.simpleMessage(
      "Mobile number must be between 8 and 20 characters",
    ),
    "mobileNumber": MessageLookupByLibrary.simpleMessage("Mobile Number"),
    "mobileOrEmailRequiredError": MessageLookupByLibrary.simpleMessage(
      "Please enter either a mobile number or an email address.",
    ),
    "moduleType": m133,
    "mon": MessageLookupByLibrary.simpleMessage("Mon"),
    "monday": MessageLookupByLibrary.simpleMessage("Monday"),
    "month": MessageLookupByLibrary.simpleMessage("Month"),
    "monthlySalarySummary": MessageLookupByLibrary.simpleMessage(
      "Monthly Salary Summary",
    ),
    "morning": MessageLookupByLibrary.simpleMessage("Morning"),
    "multipleSchedulesOverlapPeriod": MessageLookupByLibrary.simpleMessage(
      "More than one schedule overlaps this period. Change them one at a time.",
    ),
    "multipleSchedulesSelectHint": MessageLookupByLibrary.simpleMessage(
      "Multiple schedules overlap this period for the employee. Select which schedule to update.",
    ),
    "myAnnouncements": MessageLookupByLibrary.simpleMessage("My Announcements"),
    "myNews": MessageLookupByLibrary.simpleMessage("My News"),
    "myNote": MessageLookupByLibrary.simpleMessage("My Note"),
    "myPolicy": MessageLookupByLibrary.simpleMessage("My Policy"),
    "name": MessageLookupByLibrary.simpleMessage("Name"),
    "nameLength": MessageLookupByLibrary.simpleMessage(
      "Name must be between 2 and 50 characters",
    ),
    "nameLettersOnly": MessageLookupByLibrary.simpleMessage(
      "Name must contain only letters.",
    ),
    "nameMax": MessageLookupByLibrary.simpleMessage(
      "Name cannot exceed 50 characters",
    ),
    "nameMin": MessageLookupByLibrary.simpleMessage(
      "Name must be at least 2 characters long",
    ),
    "nameOnlyLetters": MessageLookupByLibrary.simpleMessage(
      "Name can contain letters and spaces only",
    ),
    "nationalityLabel": MessageLookupByLibrary.simpleMessage("Nationality"),
    "netPay": MessageLookupByLibrary.simpleMessage("Net pay"),
    "netPayHint": MessageLookupByLibrary.simpleMessage(
      "Net pay = present-days wage + overtime + bonus − unpaid leave − absences − penalties − tax",
    ),
    "netSalary": MessageLookupByLibrary.simpleMessage("Net Salary"),
    "netSalaryData": m134,
    "netWage": MessageLookupByLibrary.simpleMessage("Net Wage"),
    "netWageMissingMany": m135,
    "netWageMissingOne": m136,
    "netWageTitle": MessageLookupByLibrary.simpleMessage("Net Wage"),
    "neutral": MessageLookupByLibrary.simpleMessage("Neutral"),
    "newAllocations": MessageLookupByLibrary.simpleMessage("New allocations"),
    "newAnnouncement": MessageLookupByLibrary.simpleMessage("New Announcement"),
    "newEmployeesAssetReturnDesc": MessageLookupByLibrary.simpleMessage(
      "Keep each existing employee’s current return permission and use this value only for employees created in the future.",
    ),
    "newEmployeesOnly": MessageLookupByLibrary.simpleMessage(
      "New Employees Only",
    ),
    "newEmployeesOnlyDesc": MessageLookupByLibrary.simpleMessage(
      "Keep the current interval for existing employees and use the new value only for employees created in the future.",
    ),
    "newIncidentReportCreated": MessageLookupByLibrary.simpleMessage(
      "New Incident Report Created",
    ),
    "newLabel": MessageLookupByLibrary.simpleMessage("New:"),
    "newLeaveType": MessageLookupByLibrary.simpleMessage("New leave type"),
    "newPasswordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your new password...",
    ),
    "newPasswordFieldLabel": MessageLookupByLibrary.simpleMessage(
      "New Password",
    ),
    "newReplyOnComplaint": MessageLookupByLibrary.simpleMessage(
      "New Reply on Complaint",
    ),
    "newsActiveConfirmDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to activate this news?",
    ),
    "newsAdded": MessageLookupByLibrary.simpleMessage(
      "News added successfully",
    ),
    "newsAndAnnouncement": MessageLookupByLibrary.simpleMessage(
      "News & Announcement",
    ),
    "newsDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "News deleted successfully",
    ),
    "newsInactiveConfirmDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to deactivate this news?",
    ),
    "newsLoadError": MessageLookupByLibrary.simpleMessage(
      "Unable to load news",
    ),
    "newsTitle": MessageLookupByLibrary.simpleMessage("News"),
    "newsUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "News updated successfully",
    ),
    "next": MessageLookupByLibrary.simpleMessage("Next"),
    "night": MessageLookupByLibrary.simpleMessage("Night"),
    "noAccountDeletionRequestsFound": MessageLookupByLibrary.simpleMessage(
      "No account deletion requests found.",
    ),
    "noActiveScheduleForLeaveDates": m137,
    "noAnnouncementsFound": MessageLookupByLibrary.simpleMessage(
      "No announcements found",
    ),
    "noAnnouncementsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Announcements will be displayed here.",
    ),
    "noAssetCategoriesFound": MessageLookupByLibrary.simpleMessage(
      "No categories found",
    ),
    "noAssetCategoriesFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Add a category to get started.",
    ),
    "noAssetsFound": MessageLookupByLibrary.simpleMessage("No assets found"),
    "noAssetsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Add an asset to get started.",
    ),
    "noAssignedAssetsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "No assets are currently assigned to you.",
    ),
    "noAssignmentHistoryFound": MessageLookupByLibrary.simpleMessage(
      "No assignment history found",
    ),
    "noAttendanceApprovals": MessageLookupByLibrary.simpleMessage(
      "No Attendance Approvals",
    ),
    "noAttendanceApprovalsDesc": MessageLookupByLibrary.simpleMessage(
      "Late attendance requests will appear here.",
    ),
    "noAttendanceDataFoundForThisMonth": MessageLookupByLibrary.simpleMessage(
      "No attendance data found for this month.",
    ),
    "noAttendanceListFound": MessageLookupByLibrary.simpleMessage(
      "No attendance list found!",
    ),
    "noAttendanceRecordsFound": MessageLookupByLibrary.simpleMessage(
      "No attendance records found",
    ),
    "noBankBonusDetailsDesc": MessageLookupByLibrary.simpleMessage(
      "Please try selecting a different month or year",
    ),
    "noBankDetails": MessageLookupByLibrary.simpleMessage(
      "No Bank details found for selected month and year",
    ),
    "noBankDetailsCaps": MessageLookupByLibrary.simpleMessage(
      "NO BANK DETAILS!",
    ),
    "noBonusDetails": MessageLookupByLibrary.simpleMessage(
      "No Bonus/Overtime details found for selected month and year",
    ),
    "noComplaintListFound": MessageLookupByLibrary.simpleMessage(
      "No complaint list found!",
    ),
    "noComplaintListFoundDesc": MessageLookupByLibrary.simpleMessage(
      "You are doing a really great job indeed.",
    ),
    "noDataFound": MessageLookupByLibrary.simpleMessage("No Data Found"),
    "noEmployeeAvailable": MessageLookupByLibrary.simpleMessage(
      "No employee available",
    ),
    "noEmployeeTypeYet": MessageLookupByLibrary.simpleMessage(
      "No employee type list found!",
    ),
    "noEmployeesFound": MessageLookupByLibrary.simpleMessage(
      "No employees found",
    ),
    "noEmployeesMatchTheAvailabilityCriteria":
        MessageLookupByLibrary.simpleMessage(
          "No employees match the availability criteria.",
        ),
    "noGuard": MessageLookupByLibrary.simpleMessage("No employee"),
    "noHistoryFound": MessageLookupByLibrary.simpleMessage("No history found!"),
    "noHolidayListFound": MessageLookupByLibrary.simpleMessage(
      "No holiday list found!",
    ),
    "noIncidentReportsFound": MessageLookupByLibrary.simpleMessage(
      "No incident reports found",
    ),
    "noIncidentReportsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Add your first incident report using the button below.",
    ),
    "noIncidentTypesAvailable": MessageLookupByLibrary.simpleMessage(
      "No incident types available",
    ),
    "noInstructionText": MessageLookupByLibrary.simpleMessage(
      "No instruction list found!",
    ),
    "noLabel": MessageLookupByLibrary.simpleMessage("No"),
    "noLeaveBalancesFound": MessageLookupByLibrary.simpleMessage(
      "No leave balances found.",
    ),
    "noLeaveHistoryFound": MessageLookupByLibrary.simpleMessage(
      "No leave history found!",
    ),
    "noLeaveListFound": MessageLookupByLibrary.simpleMessage(
      "No leave list found!",
    ),
    "noLeavePolicyAssigned": MessageLookupByLibrary.simpleMessage(
      "No leave policy is assigned to this guard. Leave applications cannot be submitted.",
    ),
    "noLeavePolicyCreatedYet": MessageLookupByLibrary.simpleMessage(
      "Add leave policy using the bottom right button.",
    ),
    "noLeavePolicyFound": MessageLookupByLibrary.simpleMessage(
      "No Leave Policy Found",
    ),
    "noLeaveTypesAddedYet": MessageLookupByLibrary.simpleMessage(
      "No leave types added yet.",
    ),
    "noLeaveTypesFound": MessageLookupByLibrary.simpleMessage(
      "No leave types found.",
    ),
    "noListFound": MessageLookupByLibrary.simpleMessage("No List Found!"),
    "noLogsListFound": MessageLookupByLibrary.simpleMessage(
      "No logs list found!",
    ),
    "noMarkOrNoteListFound": MessageLookupByLibrary.simpleMessage(
      "No mark or note list found!",
    ),
    "noMissedSelfieActionsAvailable": MessageLookupByLibrary.simpleMessage(
      "There are no missed selfie actions available.",
    ),
    "noMonthlySalarySummaryFound": MessageLookupByLibrary.simpleMessage(
      "No monthly salary summary found!",
    ),
    "noNewsFound": MessageLookupByLibrary.simpleMessage("No news found"),
    "noNewsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "News and announcements will be displayed here.",
    ),
    "noNotesFound": MessageLookupByLibrary.simpleMessage("No notes found"),
    "noOfDays": MessageLookupByLibrary.simpleMessage("No of day/s"),
    "noPaySlipFound": MessageLookupByLibrary.simpleMessage("No Pay Slip Found"),
    "noPayrollListFound": MessageLookupByLibrary.simpleMessage(
      "No payroll list found",
    ),
    "noPayslipsData": MessageLookupByLibrary.simpleMessage("No Payslips Data"),
    "noPeerVerificationAssignments": MessageLookupByLibrary.simpleMessage(
      "You have no Peer Verification assignments.",
    ),
    "noPeerVerificationsFound": MessageLookupByLibrary.simpleMessage(
      "No peer verifications found",
    ),
    "noPenaltiesFound": MessageLookupByLibrary.simpleMessage(
      "No penalties found",
    ),
    "noPenaltiesFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Penalties will appear here once they are created.",
    ),
    "noPenaltyOptionsFound": MessageLookupByLibrary.simpleMessage(
      "No penalty options found",
    ),
    "noPenaltyOptionsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Add a penalty option to get started.",
    ),
    "noPendingLeaveFound": MessageLookupByLibrary.simpleMessage(
      "No pending leave found!",
    ),
    "noPolicyAssigned": MessageLookupByLibrary.simpleMessage(
      "No policies have been assigned to you yet.",
    ),
    "noPolicyFound": MessageLookupByLibrary.simpleMessage(
      "No policy list found!",
    ),
    "noProcessPayroll": MessageLookupByLibrary.simpleMessage(
      "No employees found for payroll for the selected month and year",
    ),
    "noRecordFound": MessageLookupByLibrary.simpleMessage("No Record Found"),
    "noRequestsFoundDescription": MessageLookupByLibrary.simpleMessage(
      "Profile update requests from employees will appear here.",
    ),
    "noRequestsFoundTitle": MessageLookupByLibrary.simpleMessage(
      "No Requests Found",
    ),
    "noRoleListFound": MessageLookupByLibrary.simpleMessage(
      "No role list found!",
    ),
    "noRolesAvailable": MessageLookupByLibrary.simpleMessage(
      "No roles available",
    ),
    "noSalaryData": MessageLookupByLibrary.simpleMessage("No Salary Data"),
    "noScanHistoryAvailable": MessageLookupByLibrary.simpleMessage(
      "No scan history available",
    ),
    "noScheduleDesc": MessageLookupByLibrary.simpleMessage(
      "Add schedule using the bottom right button.",
    ),
    "noScheduleFoundForToday": MessageLookupByLibrary.simpleMessage(
      "No schedule found for today!",
    ),
    "noScheduleListFound": MessageLookupByLibrary.simpleMessage(
      "No schedule list found!",
    ),
    "noScheduleToChange": MessageLookupByLibrary.simpleMessage(
      "No schedule overlaps this period for the selected person.",
    ),
    "noSchedulingAvailable": MessageLookupByLibrary.simpleMessage(
      "No scheduling available",
    ),
    "noSendEmailsFound": MessageLookupByLibrary.simpleMessage(
      "No emails sent yet",
    ),
    "noSendEmailsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Emails you send will be displayed here.",
    ),
    "noSendNotificationsFound": MessageLookupByLibrary.simpleMessage(
      "No notifications sent yet",
    ),
    "noSendNotificationsFoundDesc": MessageLookupByLibrary.simpleMessage(
      "Notifications you send will be displayed here.",
    ),
    "noShiftAvailableForThisSite": MessageLookupByLibrary.simpleMessage(
      "No shift available for this site",
    ),
    "noShiftListFound": MessageLookupByLibrary.simpleMessage(
      "No shift list found!",
    ),
    "noShiftingListFound": MessageLookupByLibrary.simpleMessage(
      "No shifting list found!",
    ),
    "noShiftsFound": MessageLookupByLibrary.simpleMessage("No shifts found"),
    "noSite": MessageLookupByLibrary.simpleMessage("No Site"),
    "noSiteAvailable": MessageLookupByLibrary.simpleMessage(
      "No site available",
    ),
    "noSiteFoundPleaseAddSite": MessageLookupByLibrary.simpleMessage(
      "No site found. Please add a site first before assigning or adding an employee.",
    ),
    "noSiteOverridesConfigured": MessageLookupByLibrary.simpleMessage(
      "No site overrides configured.",
    ),
    "noSiteSupervisorDesc": MessageLookupByLibrary.simpleMessage(
      "Site supervisors you add will appear here.",
    ),
    "noSiteSupervisorForEmployeeSite": MessageLookupByLibrary.simpleMessage(
      "No Site Supervisor found for this employee\'s site.",
    ),
    "noSiteSupervisorListFound": MessageLookupByLibrary.simpleMessage(
      "No site supervisor found!",
    ),
    "noSiteSupervisorsMatchAvailability": MessageLookupByLibrary.simpleMessage(
      "No site supervisors match the availability criteria.",
    ),
    "noSiteYet": MessageLookupByLibrary.simpleMessage("No site list found!"),
    "noSupervisor": MessageLookupByLibrary.simpleMessage("No supervisor"),
    "noSupervisorDesc": MessageLookupByLibrary.simpleMessage(
      "Add supervisor using the bottom right button.",
    ),
    "noSupervisorListFound": MessageLookupByLibrary.simpleMessage(
      "No supervisor list found!",
    ),
    "noTaskDetailsFound": MessageLookupByLibrary.simpleMessage(
      "No task details found!",
    ),
    "noTaskListFound": MessageLookupByLibrary.simpleMessage(
      "No task list found!",
    ),
    "noTaskPenaltiesFound": MessageLookupByLibrary.simpleMessage(
      "No task penalties found",
    ),
    "noTasksListFound": MessageLookupByLibrary.simpleMessage(
      "No tasks list found!",
    ),
    "noTicketsCreatedYet": MessageLookupByLibrary.simpleMessage(
      "No Tickets Created Yet",
    ),
    "noTicketsFound": MessageLookupByLibrary.simpleMessage("No tickets found!"),
    "noTitle": MessageLookupByLibrary.simpleMessage("No Title"),
    "noUsersFoundForSelectedRole": MessageLookupByLibrary.simpleMessage(
      "No users found for the selected role. Please add a user with this role before assigning the ticket.",
    ),
    "noUsersFoundForSelectedRoleBeforeAssigningComplain":
        MessageLookupByLibrary.simpleMessage(
          "No users found for this role. Please choose another role or add a user for this role.",
        ),
    "noVisitorFound": MessageLookupByLibrary.simpleMessage(
      "No visitor list found!",
    ),
    "notAvailable": MessageLookupByLibrary.simpleMessage("Not available"),
    "note": MessageLookupByLibrary.simpleMessage("Note"),
    "noteAddedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Note added successfully",
    ),
    "noteDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Note deleted successfully.",
    ),
    "noteDetailsLabel": MessageLookupByLibrary.simpleMessage("Note Details"),
    "notePleaseTapOnSosButtonToCancelEmergencyAlert":
        MessageLookupByLibrary.simpleMessage(
          "Note: Please tap on sos button to cancel emergency alert.",
        ),
    "noteTitle": MessageLookupByLibrary.simpleMessage("Note :"),
    "noteToApprover": MessageLookupByLibrary.simpleMessage("Note to approver"),
    "noteUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Note updated successfully",
    ),
    "notes": MessageLookupByLibrary.simpleMessage("Notes"),
    "notesLength": MessageLookupByLibrary.simpleMessage(
      "Notes must be between 2 and 255 characters",
    ),
    "nothingChanged": MessageLookupByLibrary.simpleMessage(
      "Nothing has changed.",
    ),
    "noticeRuleCardTitle": m138,
    "noticeRulePreviewText": m139,
    "noticeRules": MessageLookupByLibrary.simpleMessage("Notice rules"),
    "noticeRulesColon": MessageLookupByLibrary.simpleMessage("Notice rules:"),
    "notificationDeleteSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Notification delete successfully",
    ),
    "notificationPermissionLabel": MessageLookupByLibrary.simpleMessage(
      "Notification",
    ),
    "notificationReadSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Notification read successfully",
    ),
    "notificationResentSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Notification resent successfully",
    ),
    "notificationScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Notification",
    ),
    "notificationSentSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Notification sent successfully",
    ),
    "november": MessageLookupByLibrary.simpleMessage("November"),
    "numberOfDaysPerYear": MessageLookupByLibrary.simpleMessage(
      "Number of days per year",
    ),
    "october": MessageLookupByLibrary.simpleMessage("October"),
    "ok": MessageLookupByLibrary.simpleMessage("Ok"),
    "okay": MessageLookupByLibrary.simpleMessage("Okay"),
    "oldShift": MessageLookupByLibrary.simpleMessage("Old Shift"),
    "older": MessageLookupByLibrary.simpleMessage("Older"),
    "onTimeGuards": MessageLookupByLibrary.simpleMessage("On Time Guards"),
    "onceCreatedPolicyCannotBeEdited": MessageLookupByLibrary.simpleMessage(
      "Once created, a policy cannot be edited or deleted. Review carefully before saving.",
    ),
    "open": MessageLookupByLibrary.simpleMessage("Open"),
    "openAgain": MessageLookupByLibrary.simpleMessage("Open again"),
    "openLink": MessageLookupByLibrary.simpleMessage("Open link"),
    "openSettings": MessageLookupByLibrary.simpleMessage("Open Settings"),
    "openSettingsButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Open Settings",
    ),
    "optional": MessageLookupByLibrary.simpleMessage("Optional"),
    "originallyRequestedRoleDoesNotHavePermission": m140,
    "other": MessageLookupByLibrary.simpleMessage("Other"),
    "otpVerificationScreenDescriptionEmail":
        MessageLookupByLibrary.simpleMessage(
          "We’ve just sent you a 6 digit code to your email",
        ),
    "otpVerificationScreenDescriptionMobile":
        MessageLookupByLibrary.simpleMessage(
          "We’ve just sent you a 6 digit code to your mobile number",
        ),
    "otpVerificationScreenTitle": MessageLookupByLibrary.simpleMessage(
      "OTP Verification",
    ),
    "otpVerifiedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "OTP verified successfully",
    ),
    "outMissing": MessageLookupByLibrary.simpleMessage("OUT missing"),
    "overTimeWage": MessageLookupByLibrary.simpleMessage("Overtime Wage"),
    "overTimeWageTitle": MessageLookupByLibrary.simpleMessage(
      "Overtime Wage (Hourly Wage Multiplier for overtime, e.g 1.5 means 150%)",
    ),
    "overtime": MessageLookupByLibrary.simpleMessage("Overtime"),
    "overtimeAmount": MessageLookupByLibrary.simpleMessage("OverTime Amount"),
    "overtimeHours": MessageLookupByLibrary.simpleMessage("OverTime Hours"),
    "overtimeMin": m141,
    "overtimeMinutes": MessageLookupByLibrary.simpleMessage("OverTime Minutes"),
    "overtimeWage": MessageLookupByLibrary.simpleMessage("OverTime Wage"),
    "overtimeWages": m142,
    "paid": m143,
    "paidLabel": MessageLookupByLibrary.simpleMessage("Paid"),
    "paidLeave": MessageLookupByLibrary.simpleMessage("Paid Leave"),
    "paidLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Paid Leave Policy",
    ),
    "paidUnpaid": MessageLookupByLibrary.simpleMessage("Paid/Unpaid"),
    "passIdLabel": MessageLookupByLibrary.simpleMessage("Pass ID"),
    "passport": MessageLookupByLibrary.simpleMessage("Passport"),
    "passportDocumentImageRequired": MessageLookupByLibrary.simpleMessage(
      "Passport Document Image is required",
    ),
    "passportExpiryDate": MessageLookupByLibrary.simpleMessage(
      "Passport Expiry Date",
    ),
    "passportExpiryRequired": MessageLookupByLibrary.simpleMessage(
      "Passport expiry date is required",
    ),
    "passportFormat": MessageLookupByLibrary.simpleMessage(
      "Passport number must be 5 to 20 letters or numbers",
    ),
    "passportNumber": MessageLookupByLibrary.simpleMessage("Passport Number"),
    "passportNumberFormat": MessageLookupByLibrary.simpleMessage(
      "Passport number must contain only letters and numbers.",
    ),
    "passportNumberLabel": MessageLookupByLibrary.simpleMessage(
      "Passport Number",
    ),
    "passportNumberMax": MessageLookupByLibrary.simpleMessage(
      "Passport number cannot exceed 20 characters.",
    ),
    "passportNumberMin": MessageLookupByLibrary.simpleMessage(
      "Passport number must be at least 5 characters.",
    ),
    "password": MessageLookupByLibrary.simpleMessage("Password"),
    "passwordCannotBeEmpty": MessageLookupByLibrary.simpleMessage(
      "Password cannot be empty",
    ),
    "passwordComplexity": MessageLookupByLibrary.simpleMessage(
      "Password must include uppercase, lowercase, a number, and a special character",
    ),
    "passwordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your password...",
    ),
    "passwordFieldLabel": MessageLookupByLibrary.simpleMessage("Password"),
    "passwordLength": MessageLookupByLibrary.simpleMessage(
      "Password must be between 8 and 20 characters",
    ),
    "passwordMustBeAtLeast6Characters": MessageLookupByLibrary.simpleMessage(
      "Password must be at least 6 characters",
    ),
    "pastDatesNotAllowed": MessageLookupByLibrary.simpleMessage(
      "Past dates are not allowed.",
    ),
    "patrolling": MessageLookupByLibrary.simpleMessage("Patrolling"),
    "paySlip": MessageLookupByLibrary.simpleMessage("Pay Slip"),
    "payableSalary": MessageLookupByLibrary.simpleMessage("Payable Salary"),
    "payroll": MessageLookupByLibrary.simpleMessage("Payroll"),
    "payrollAttendanceApprovals": MessageLookupByLibrary.simpleMessage(
      "Attendance Approvals",
    ),
    "payrollCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Payroll created successfully",
    ),
    "payrollHistory": MessageLookupByLibrary.simpleMessage("Payroll History"),
    "payrollList": MessageLookupByLibrary.simpleMessage("Payroll List"),
    "payrollManualAttendanceEntry": MessageLookupByLibrary.simpleMessage(
      "Manual Attendance Entry",
    ),
    "payrollPenaltyListHint": MessageLookupByLibrary.simpleMessage(
      "Pending and approved penalties for this payroll month. Review each tab before releasing salary.",
    ),
    "payrollUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Payroll updated successfully",
    ),
    "payslip": MessageLookupByLibrary.simpleMessage("Payslip"),
    "payslipReleased": MessageLookupByLibrary.simpleMessage("Payslip Released"),
    "payslipWillBeAvailableOnceTheSalaryIsReleased":
        MessageLookupByLibrary.simpleMessage(
          "Payslip will be available once the salary is released.",
        ),
    "payslips": MessageLookupByLibrary.simpleMessage("Payslips"),
    "payslipsFor": MessageLookupByLibrary.simpleMessage("Payslips for"),
    "peerVerification": MessageLookupByLibrary.simpleMessage(
      "Peer Verification",
    ),
    "peerVerificationAllSites": MessageLookupByLibrary.simpleMessage(
      "All sites",
    ),
    "peerVerificationAllStatuses": MessageLookupByLibrary.simpleMessage(
      "All statuses",
    ),
    "peerVerificationAssigned": MessageLookupByLibrary.simpleMessage(
      "Peer Verification Assigned",
    ),
    "peerVerificationAssignedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Peer Verification assigned. The selected colleagues have been notified.",
    ),
    "peerVerificationCameraRequired": MessageLookupByLibrary.simpleMessage(
      "A live camera is required. Open the camera and take the photo now.",
    ),
    "peerVerificationCaptureHint": MessageLookupByLibrary.simpleMessage(
      "Take a live photo of the employee named below.",
    ),
    "peerVerificationColleague": MessageLookupByLibrary.simpleMessage(
      "Colleague",
    ),
    "peerVerificationColleaguesRequired": MessageLookupByLibrary.simpleMessage(
      "Select at least one colleague.",
    ),
    "peerVerificationDeadlineMinutes": MessageLookupByLibrary.simpleMessage(
      "Deadline (minutes)",
    ),
    "peerVerificationDeadlineRange": MessageLookupByLibrary.simpleMessage(
      "Deadline must be between 5 and 240 minutes.",
    ),
    "peerVerificationEmployeeNotFound": MessageLookupByLibrary.simpleMessage(
      "No guard found",
    ),
    "peerVerificationFailed": MessageLookupByLibrary.simpleMessage("Failed"),
    "peerVerificationLocationRequired": MessageLookupByLibrary.simpleMessage(
      "Location is required before you can submit.",
    ),
    "peerVerificationNoCheckedInEmployees":
        MessageLookupByLibrary.simpleMessage(
          "No guards are checked in right now.",
        ),
    "peerVerificationNoColleagues": MessageLookupByLibrary.simpleMessage(
      "No other guards are available at this site.",
    ),
    "peerVerificationPhoto": MessageLookupByLibrary.simpleMessage("Photo"),
    "peerVerificationPhotoOrNoteRequired": MessageLookupByLibrary.simpleMessage(
      "Submit a photo or a note.",
    ),
    "peerVerificationPhotoTime": MessageLookupByLibrary.simpleMessage(
      "Photo time",
    ),
    "peerVerificationReasonCheckedOut": MessageLookupByLibrary.simpleMessage(
      "Employee had already checked out",
    ),
    "peerVerificationReasonDeadline": MessageLookupByLibrary.simpleMessage(
      "Deadline passed with no accepted photo",
    ),
    "peerVerificationReasonOutside": MessageLookupByLibrary.simpleMessage(
      "Photo was taken outside the site",
    ),
    "peerVerificationReassignedSuccessfully":
        MessageLookupByLibrary.simpleMessage(
          "Peer Verification assigned again.",
        ),
    "peerVerificationReviewNote": MessageLookupByLibrary.simpleMessage(
      "Review note",
    ),
    "peerVerificationSearchSite": MessageLookupByLibrary.simpleMessage(
      "Search site",
    ),
    "peerVerificationSelectColleagues": MessageLookupByLibrary.simpleMessage(
      "Select colleagues",
    ),
    "peerVerificationSelectEmployee": MessageLookupByLibrary.simpleMessage(
      "Select guard",
    ),
    "peerVerificationSelectSite": MessageLookupByLibrary.simpleMessage(
      "Select site",
    ),
    "peerVerificationSubmitNote": MessageLookupByLibrary.simpleMessage(
      "Submit note",
    ),
    "peerVerificationSubmitNoteHint": MessageLookupByLibrary.simpleMessage(
      "Only add a note if you are not able to submit the image.",
    ),
    "peerVerificationSubmitNotePlaceholder":
        MessageLookupByLibrary.simpleMessage(
          "Explain why the photo could not be taken...",
        ),
    "peerVerificationSubmitPhoto": MessageLookupByLibrary.simpleMessage(
      "Submit photo",
    ),
    "peerVerificationTakePhoto": MessageLookupByLibrary.simpleMessage(
      "Take photo",
    ),
    "peerVerificationVerified": MessageLookupByLibrary.simpleMessage(
      "Peer Verified",
    ),
    "penalties": MessageLookupByLibrary.simpleMessage("Penalties"),
    "penaltyAddedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Penalty added successfully",
    ),
    "penaltyAmountLabel": MessageLookupByLibrary.simpleMessage(
      "Penalty Amount",
    ),
    "penaltyAmountRangeError": MessageLookupByLibrary.simpleMessage(
      "Amount must be between 0 and 99999.99",
    ),
    "penaltyApplied": MessageLookupByLibrary.simpleMessage("Penalty Applied"),
    "penaltyApprovedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Penalty approved successfully",
    ),
    "penaltyComments": MessageLookupByLibrary.simpleMessage("Comments"),
    "penaltyCommentsMinLength": MessageLookupByLibrary.simpleMessage(
      "Comments must be at least 5 characters.",
    ),
    "penaltyCompanyApprovedAmount": MessageLookupByLibrary.simpleMessage(
      "Company Approved Amount",
    ),
    "penaltyDeduction": MessageLookupByLibrary.simpleMessage(
      "Penalty Deductions",
    ),
    "penaltyDeductions": m144,
    "penaltyDetails": MessageLookupByLibrary.simpleMessage("Penalty Details"),
    "penaltyEnterValidAmount": MessageLookupByLibrary.simpleMessage(
      "Please enter a valid numeric amount",
    ),
    "penaltyEnterValidPositiveAmount": MessageLookupByLibrary.simpleMessage(
      "Amount must be a positive number",
    ),
    "penaltyInformation": MessageLookupByLibrary.simpleMessage(
      "Penalty Information",
    ),
    "penaltyIssued": MessageLookupByLibrary.simpleMessage("Penalty Issued"),
    "penaltyIssuedDesc": m145,
    "penaltyList": MessageLookupByLibrary.simpleMessage("Penalty List"),
    "penaltyOption": MessageLookupByLibrary.simpleMessage("Penalty Option"),
    "penaltyOptionActiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to active this penalty option?",
    ),
    "penaltyOptionActiveTitle": MessageLookupByLibrary.simpleMessage(
      "Active Penalty Option",
    ),
    "penaltyOptionAmount": MessageLookupByLibrary.simpleMessage("Amount"),
    "penaltyOptionCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Penalty option created successfully",
    ),
    "penaltyOptionDeleteDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this penalty option?",
    ),
    "penaltyOptionDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Penalty option deleted successfully",
    ),
    "penaltyOptionInactiveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to inactive this penalty option?",
    ),
    "penaltyOptionInactiveTitle": MessageLookupByLibrary.simpleMessage(
      "Inactive Penalty Option",
    ),
    "penaltyOptionNameMaxLength": m146,
    "penaltyOptionNameMinLength": m147,
    "penaltyOptionNameRequired": m148,
    "penaltyOptionUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Penalty option updated successfully",
    ),
    "penaltyOptions": MessageLookupByLibrary.simpleMessage("Penalty Options"),
    "penaltyPleaseChooseApplyOrSkip": MessageLookupByLibrary.simpleMessage(
      "Please choose Apply penalty or Do not apply.",
    ),
    "penaltyPleaseEnterAmount": MessageLookupByLibrary.simpleMessage(
      "Please enter penalty amount",
    ),
    "penaltyPleaseEnterComments": MessageLookupByLibrary.simpleMessage(
      "Please enter comments",
    ),
    "penaltyPleaseSelectGuard": MessageLookupByLibrary.simpleMessage(
      "Please select an employee",
    ),
    "penaltyPleaseSelectOption": MessageLookupByLibrary.simpleMessage(
      "Please select a penalty option",
    ),
    "penaltyRejectedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Penalty rejected successfully",
    ),
    "penaltyRequestRevoked": MessageLookupByLibrary.simpleMessage(
      "Penalty Request Revoked",
    ),
    "penaltyRevokedDesc": m149,
    "penaltyRevokedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Penalty revoked successfully",
    ),
    "penaltyRevokedWithReasonDesc": m150,
    "penaltySiteAmount": MessageLookupByLibrary.simpleMessage(
      "Site Penalty Amount",
    ),
    "penaltySkipped": MessageLookupByLibrary.simpleMessage("Penalty Skipped"),
    "penaltySkippedNotice": MessageLookupByLibrary.simpleMessage(
      "No penalty will be added for this task. This choice will be locked after salary release.",
    ),
    "penaltyStatusApproved": MessageLookupByLibrary.simpleMessage("Approved"),
    "penaltyStatusPending": MessageLookupByLibrary.simpleMessage("Pending"),
    "penaltyStatusRejected": MessageLookupByLibrary.simpleMessage("Rejected"),
    "penaltyStatusRevoked": MessageLookupByLibrary.simpleMessage("Revoked"),
    "penaltyWaived": MessageLookupByLibrary.simpleMessage("Penalty Waived"),
    "pending": MessageLookupByLibrary.simpleMessage("Pending"),
    "pendingApproval": MessageLookupByLibrary.simpleMessage("Pending Approval"),
    "pendingLeaveList": MessageLookupByLibrary.simpleMessage(
      "Pending Leave List",
    ),
    "pendingLeaveReminder": MessageLookupByLibrary.simpleMessage(
      "Pending Leave Reminder",
    ),
    "pendingLeaveReminderInterval": MessageLookupByLibrary.simpleMessage(
      "Pending Leave Reminder (Minutes)",
    ),
    "pendingLeaveReminderIntervalDesc": MessageLookupByLibrary.simpleMessage(
      "How often (in minutes) to remind site supervisors and company admins about pending leave requests.",
    ),
    "pendingReview": MessageLookupByLibrary.simpleMessage("Pending Review"),
    "pendingTaskImages": MessageLookupByLibrary.simpleMessage(
      "Pending Task Images",
    ),
    "perDay": m151,
    "periodChangeFailed": MessageLookupByLibrary.simpleMessage(
      "Could not change the schedule period.",
    ),
    "periodChangedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Schedule period updated successfully.",
    ),
    "periodMustBeWithinSchedule": MessageLookupByLibrary.simpleMessage(
      "Date must be within the selected schedule range",
    ),
    "permanentAddress": MessageLookupByLibrary.simpleMessage(
      "Permanent Address",
    ),
    "permanentPleaseEnterAddress": MessageLookupByLibrary.simpleMessage(
      "Please enter permanent address",
    ),
    "permanentPleaseSelectCity": MessageLookupByLibrary.simpleMessage(
      "Please select permanent city",
    ),
    "permanentPleaseSelectCountry": MessageLookupByLibrary.simpleMessage(
      "Please select permanent country",
    ),
    "permanentPleaseSelectState": MessageLookupByLibrary.simpleMessage(
      "Please select permanent state",
    ),
    "permissionDeniedDescription": m152,
    "permissionDeniedModalTitle": MessageLookupByLibrary.simpleMessage(
      "Permission Denied",
    ),
    "permissionPermanentlyDeniedDescription": m153,
    "personalDetails": MessageLookupByLibrary.simpleMessage("Personal Details"),
    "personalInformation": MessageLookupByLibrary.simpleMessage(
      "Personal Information",
    ),
    "phoneNumber": MessageLookupByLibrary.simpleMessage("Phone Number"),
    "photosPermissionLabel": MessageLookupByLibrary.simpleMessage("Photos"),
    "physicalDetails": MessageLookupByLibrary.simpleMessage("Physical Details"),
    "plateNumber": MessageLookupByLibrary.simpleMessage("Plate Number"),
    "pleaseActiveRoleToDelete": MessageLookupByLibrary.simpleMessage(
      "Please active role to delete.",
    ),
    "pleaseActiveShiftingToDelete": MessageLookupByLibrary.simpleMessage(
      "Please active Shifting to delete.",
    ),
    "pleaseActiveSiteToDelete": MessageLookupByLibrary.simpleMessage(
      "Please active site to delete.",
    ),
    "pleaseAddEmployeeType": MessageLookupByLibrary.simpleMessage(
      "Please add employee type",
    ),
    "pleaseAddLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Please add leave policy",
    ),
    "pleaseAddNotes": MessageLookupByLibrary.simpleMessage("Please add notes"),
    "pleaseAddTicketsUsingTheTopRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Please add tickets using the top right button!",
        ),
    "pleaseAddTitle": MessageLookupByLibrary.simpleMessage("Please add title"),
    "pleaseCaptureYourSelfieFirst": MessageLookupByLibrary.simpleMessage(
      "Please capture your selfie first.",
    ),
    "pleaseEnableLocationServicesInSettings":
        MessageLookupByLibrary.simpleMessage(
          "Please enable location services in settings.",
        ),
    "pleaseEnableLocationServicesOrGrantPermissionInAppSettings":
        MessageLookupByLibrary.simpleMessage(
          "Please enable location services or grant permission in app settings.",
        ),
    "pleaseEnterAValidDrivingLicence": MessageLookupByLibrary.simpleMessage(
      "Please enter a valid driving licence number (5-20 alphanumeric characters).",
    ),
    "pleaseEnterAValidEmail": MessageLookupByLibrary.simpleMessage(
      "Please enter a valid email",
    ),
    "pleaseEnterAValidInput": MessageLookupByLibrary.simpleMessage(
      "Please enter a valid input.",
    ),
    "pleaseEnterAValidPassportNumber": MessageLookupByLibrary.simpleMessage(
      "Please enter a valid passport number (5-20 alphanumeric characters).",
    ),
    "pleaseEnterAValueLessThanTheMaximumNumberOf":
        MessageLookupByLibrary.simpleMessage(
          "Please enter a value less than the maximum number of days in a year (e.g., 1-365 for a common year, 1-366 for a leap year).",
        ),
    "pleaseEnterAccountHolderName": MessageLookupByLibrary.simpleMessage(
      "Please enter the account holder name",
    ),
    "pleaseEnterAccountNumber": MessageLookupByLibrary.simpleMessage(
      "Please enter account number",
    ),
    "pleaseEnterAddress": MessageLookupByLibrary.simpleMessage(
      "Please enter address",
    ),
    "pleaseEnterAttendanceDays": MessageLookupByLibrary.simpleMessage(
      "Please enter attendance days",
    ),
    "pleaseEnterBankAccountNumber": MessageLookupByLibrary.simpleMessage(
      "Please enter the bank account number",
    ),
    "pleaseEnterBankName": MessageLookupByLibrary.simpleMessage(
      "Please enter the bank name",
    ),
    "pleaseEnterBasicWage": MessageLookupByLibrary.simpleMessage(
      "Please enter the basic wage",
    ),
    "pleaseEnterBonus": MessageLookupByLibrary.simpleMessage(
      "Please enter bonus",
    ),
    "pleaseEnterCompanyName": MessageLookupByLibrary.simpleMessage(
      "Please enter company name",
    ),
    "pleaseEnterDescription": MessageLookupByLibrary.simpleMessage(
      "Please enter description",
    ),
    "pleaseEnterEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Please enter email address",
    ),
    "pleaseEnterEmergencyNote": MessageLookupByLibrary.simpleMessage(
      "Please enter emergency note",
    ),
    "pleaseEnterFirstName": MessageLookupByLibrary.simpleMessage(
      "Please enter first name",
    ),
    "pleaseEnterFullName": MessageLookupByLibrary.simpleMessage(
      "Please enter full name",
    ),
    "pleaseEnterGrossWage": MessageLookupByLibrary.simpleMessage(
      "Please enter the gross wage",
    ),
    "pleaseEnterHourlyWage": MessageLookupByLibrary.simpleMessage(
      "Please enter the hourly wage",
    ),
    "pleaseEnterLastName": MessageLookupByLibrary.simpleMessage(
      "Please enter last name",
    ),
    "pleaseEnterLeaveCode": MessageLookupByLibrary.simpleMessage(
      "Please enter leave code",
    ),
    "pleaseEnterLeaveDay": MessageLookupByLibrary.simpleMessage(
      "Please enter leave day",
    ),
    "pleaseEnterMessageHere": MessageLookupByLibrary.simpleMessage(
      "Please enter message Here",
    ),
    "pleaseEnterMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Please enter mobile number",
    ),
    "pleaseEnterNetWage": MessageLookupByLibrary.simpleMessage(
      "Please enter the net wage",
    ),
    "pleaseEnterNotes": MessageLookupByLibrary.simpleMessage(
      "Please enter notes",
    ),
    "pleaseEnterOverTimeHours": MessageLookupByLibrary.simpleMessage(
      "Please enter overTime hours",
    ),
    "pleaseEnterOvertimeMinutes": MessageLookupByLibrary.simpleMessage(
      "Please enter overTime minutes",
    ),
    "pleaseEnterOvertimeWage": MessageLookupByLibrary.simpleMessage(
      "Please enter the overtime wage",
    ),
    "pleaseEnterPassword": MessageLookupByLibrary.simpleMessage(
      "Please enter password",
    ),
    "pleaseEnterPolicy": MessageLookupByLibrary.simpleMessage(
      "Please enter policy",
    ),
    "pleaseEnterReason": MessageLookupByLibrary.simpleMessage(
      "Please enter reason",
    ),
    "pleaseEnterRescheduledReason": MessageLookupByLibrary.simpleMessage(
      "Please enter rescheduled reason",
    ),
    "pleaseEnterRoleName": MessageLookupByLibrary.simpleMessage(
      "Please enter role name",
    ),
    "pleaseEnterSickLeave": MessageLookupByLibrary.simpleMessage(
      "Please enter leave name",
    ),
    "pleaseEnterSiteEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Please enter site email address",
    ),
    "pleaseEnterSiteMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Please enter site mobile number",
    ),
    "pleaseEnterSiteName": MessageLookupByLibrary.simpleMessage(
      "Please enter site name",
    ),
    "pleaseEnterSwiftCode": MessageLookupByLibrary.simpleMessage(
      "Please enter the IBAN code",
    ),
    "pleaseEnterTaskDescription": MessageLookupByLibrary.simpleMessage(
      "Please enter task description",
    ),
    "pleaseEnterTextForYourLink": MessageLookupByLibrary.simpleMessage(
      "Please enter text for your link",
    ),
    "pleaseEnterTheInstructions": MessageLookupByLibrary.simpleMessage(
      "Please enter the instruction/s (min 10 characters)",
    ),
    "pleaseEnterTheLinkURL": MessageLookupByLibrary.simpleMessage(
      "Please enter the link URL",
    ),
    "pleaseEnterTheVerificationCodeFromYourGoogleAuthenticatorApp":
        MessageLookupByLibrary.simpleMessage(
          "Please enter the verification code from your Google Authenticator app.",
        ),
    "pleaseEnterTicketTitle": MessageLookupByLibrary.simpleMessage(
      "Please enter ticket title",
    ),
    "pleaseEnterTitle": MessageLookupByLibrary.simpleMessage(
      "Please enter title",
    ),
    "pleaseEnterTotalEffectiveHours": MessageLookupByLibrary.simpleMessage(
      "Please enter total effective hours",
    ),
    "pleaseEnterTotalGrossTime": MessageLookupByLibrary.simpleMessage(
      "Please enter total gross time",
    ),
    "pleaseEnterTotalHolidays": MessageLookupByLibrary.simpleMessage(
      "Please enter total holidays",
    ),
    "pleaseEnterTotalLeave": MessageLookupByLibrary.simpleMessage(
      "Please enter total leave",
    ),
    "pleaseEnterTotalPresentDays": MessageLookupByLibrary.simpleMessage(
      "Please enter total present days",
    ),
    "pleaseEnterTotalWorkingDays": MessageLookupByLibrary.simpleMessage(
      "Please enter total working days",
    ),
    "pleaseEnterValidDay": MessageLookupByLibrary.simpleMessage(
      "Please enter valid day",
    ),
    "pleaseEnterValidLink": MessageLookupByLibrary.simpleMessage(
      "Please enter the valid link",
    ),
    "pleaseEnterValidVerificationCode": MessageLookupByLibrary.simpleMessage(
      "Please enter valid verification code!",
    ),
    "pleaseEnterVehicleNumber": MessageLookupByLibrary.simpleMessage(
      "Please enter vehicle number",
    ),
    "pleaseEnterVerificationCode": MessageLookupByLibrary.simpleMessage(
      "Please enter verification code!",
    ),
    "pleaseEnterYourMobileNumberYouWillReceiveA6digit":
        MessageLookupByLibrary.simpleMessage(
          "Please enter your mobile number. You will receive a 6-digit code via SMS.",
        ),
    "pleaseEnterYourReply": MessageLookupByLibrary.simpleMessage(
      "Please enter your reply",
    ),
    "pleaseEnterYourTitle": m154,
    "pleaseEnterZipcode": MessageLookupByLibrary.simpleMessage(
      "Please enter zipcode",
    ),
    "pleaseFirstSelectCheckInDate": MessageLookupByLibrary.simpleMessage(
      "Please first select check in date.",
    ),
    "pleaseFirstSelectCheckOutDate": MessageLookupByLibrary.simpleMessage(
      "Please first select check out date.",
    ),
    "pleaseRetryAfterSomeTime": MessageLookupByLibrary.simpleMessage(
      "Please retry after some time",
    ),
    "pleaseSaveThisKeyOnPaperThisKeyWillAllow":
        MessageLookupByLibrary.simpleMessage(
          "Please save this key on paper. This Key will allow you to recover your Google Authenticator in case of phone loss.",
        ),
    "pleaseScheduleYourAssignmentBeforeAddingAVisitor":
        MessageLookupByLibrary.simpleMessage(
          "Please schedule your assignment before adding a visitor.",
        ),
    "pleaseSelectAssignmentType": MessageLookupByLibrary.simpleMessage(
      "Please select assignment type",
    ),
    "pleaseSelectBothCheckInAndCheckOutTimes":
        MessageLookupByLibrary.simpleMessage(
          "Please select both Check-In and Check-Out times",
        ),
    "pleaseSelectCity": MessageLookupByLibrary.simpleMessage(
      "Please select city",
    ),
    "pleaseSelectCountry": MessageLookupByLibrary.simpleMessage(
      "Please select country",
    ),
    "pleaseSelectCountryFirst": MessageLookupByLibrary.simpleMessage(
      "Please select country first",
    ),
    "pleaseSelectDate": MessageLookupByLibrary.simpleMessage(
      "Please select date",
    ),
    "pleaseSelectDocument": MessageLookupByLibrary.simpleMessage(
      "Please select document",
    ),
    "pleaseSelectFromDateFirst": MessageLookupByLibrary.simpleMessage(
      "Please select From Date first",
    ),
    "pleaseSelectInstruction": MessageLookupByLibrary.simpleMessage(
      "Please select instruction",
    ),
    "pleaseSelectLocation": MessageLookupByLibrary.simpleMessage(
      "Please select location",
    ),
    "pleaseSelectPurpose": MessageLookupByLibrary.simpleMessage(
      "Please select purpose",
    ),
    "pleaseSelectPurposeOfVisit": MessageLookupByLibrary.simpleMessage(
      "Please select purpose of visit",
    ),
    "pleaseSelectSite": MessageLookupByLibrary.simpleMessage(
      "Please select site",
    ),
    "pleaseSelectSiteFirst": MessageLookupByLibrary.simpleMessage(
      "Please select site first",
    ),
    "pleaseSelectSiteManagement": MessageLookupByLibrary.simpleMessage(
      "Please select Site Management",
    ),
    "pleaseSelectSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Please select Site Supervisor",
    ),
    "pleaseSelectStartDateFirst": MessageLookupByLibrary.simpleMessage(
      "Please select Start Date first",
    ),
    "pleaseSelectState": MessageLookupByLibrary.simpleMessage(
      "Please select state",
    ),
    "pleaseSelectStateFirst": MessageLookupByLibrary.simpleMessage(
      "Please select state first",
    ),
    "pleaseSelectSupervisorRole": MessageLookupByLibrary.simpleMessage(
      "Please select supervisor role",
    ),
    "pleaseSelectTaskStatus": MessageLookupByLibrary.simpleMessage(
      "Please select task status",
    ),
    "pleaseSelectTaskType": MessageLookupByLibrary.simpleMessage(
      "Please select task type",
    ),
    "pleaseSelectTime": m155,
    "pleaseSelectTimezone": MessageLookupByLibrary.simpleMessage(
      "Please select timezone",
    ),
    "pleaseSelectVehicleType": MessageLookupByLibrary.simpleMessage(
      "Please select vehicle type",
    ),
    "pleaseTryAgainLater": MessageLookupByLibrary.simpleMessage(
      "Please try again later!",
    ),
    "pleaseUploadProfileImageFirstToCheckIn":
        MessageLookupByLibrary.simpleMessage(
          "Please upload profile image first to check-in.",
        ),
    "pleaseUploadVehicleImage": MessageLookupByLibrary.simpleMessage(
      "Please upload vehicle image",
    ),
    "policy": MessageLookupByLibrary.simpleMessage("Policy"),
    "policyAlreadyExists": MessageLookupByLibrary.simpleMessage(
      "A policy with this leave year type already exists.",
    ),
    "policyCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Policy created successfully.",
    ),
    "policyDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Policy deleted successfully.",
    ),
    "policyDetails": MessageLookupByLibrary.simpleMessage("Policy Details"),
    "policyName": MessageLookupByLibrary.simpleMessage("Policy name"),
    "policyOverview": MessageLookupByLibrary.simpleMessage("Policy Overview"),
    "policyTemplate": MessageLookupByLibrary.simpleMessage("Policy Template"),
    "policyUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Policy updated successfully.",
    ),
    "presentAddressLabel": MessageLookupByLibrary.simpleMessage(
      "Present Address",
    ),
    "presentDayWage": m156,
    "presentDays": m157,
    "presentDaysWage": MessageLookupByLibrary.simpleMessage(
      "Present Days Wage",
    ),
    "presentPleaseEnterAddress": MessageLookupByLibrary.simpleMessage(
      "Please enter present address",
    ),
    "presentPleaseSelectCity": MessageLookupByLibrary.simpleMessage(
      "Please select present city",
    ),
    "presentPleaseSelectCountry": MessageLookupByLibrary.simpleMessage(
      "Please select present country",
    ),
    "presentPleaseSelectState": MessageLookupByLibrary.simpleMessage(
      "Please select present state",
    ),
    "presentdaysWage": MessageLookupByLibrary.simpleMessage("PresentDays Wage"),
    "previous": MessageLookupByLibrary.simpleMessage("Previous"),
    "priority": MessageLookupByLibrary.simpleMessage("Priority"),
    "privacyPolicy": MessageLookupByLibrary.simpleMessage("Privacy Policy"),
    "privacySecurity": MessageLookupByLibrary.simpleMessage(
      "Privacy & Security",
    ),
    "processPayroll": MessageLookupByLibrary.simpleMessage("Process Payroll"),
    "professionalDetails": MessageLookupByLibrary.simpleMessage(
      "Professional Details",
    ),
    "profileImageUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Profile Image Updated Successfully!",
    ),
    "profileUpdateApproved": MessageLookupByLibrary.simpleMessage(
      "Profile Update Approved",
    ),
    "profileUpdateApprovedDesc": MessageLookupByLibrary.simpleMessage(
      "Your profile update request has been approved and successfully updated.",
    ),
    "profileUpdateDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes before a profile update request is automatically transferred to the company.",
    ),
    "profileUpdateEscalated": MessageLookupByLibrary.simpleMessage(
      "Profile Update Escalated",
    ),
    "profileUpdateEscalatedDesc": m158,
    "profileUpdateRejected": MessageLookupByLibrary.simpleMessage(
      "Profile Update Rejected",
    ),
    "profileUpdateRejectedByCompanyDesc": m159,
    "profileUpdateRejectedBySiteDesc": m160,
    "profileUpdateRequestSentSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Profile update request sent successfully. Waiting for company approval.",
    ),
    "profileUpdateRequested": MessageLookupByLibrary.simpleMessage(
      "Profile Update Requested",
    ),
    "profileUpdateRequestedByEmployeeDesc": m161,
    "profileUpdateRequestedDesc": m162,
    "profileUpdateRequests": MessageLookupByLibrary.simpleMessage(
      "Profile Update Requests",
    ),
    "profileUpdateThreshold": MessageLookupByLibrary.simpleMessage(
      "Profile Update Threshold (Minutes)",
    ),
    "profileUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Profile updated successfully.",
    ),
    "purpose": MessageLookupByLibrary.simpleMessage("Purpose"),
    "purposeOfVisit": MessageLookupByLibrary.simpleMessage("Purpose of Visit"),
    "qrRegeneratedSuccess": MessageLookupByLibrary.simpleMessage(
      "QR Code regenerated successfully.",
    ),
    "qrScanError": MessageLookupByLibrary.simpleMessage(
      "Invalid QR code. Please try again.",
    ),
    "qrScanHint": MessageLookupByLibrary.simpleMessage(
      "Align the site QR code within the frame",
    ),
    "qrScanSuccess": MessageLookupByLibrary.simpleMessage(
      "Check-in successful!",
    ),
    "qrScanTitle": MessageLookupByLibrary.simpleMessage("Scan Site QR Code"),
    "qualification": MessageLookupByLibrary.simpleMessage("Qualification"),
    "qualificationLength": MessageLookupByLibrary.simpleMessage(
      "Qualification must be between 2 and 100 characters",
    ),
    "radiusDistanceDescription": MessageLookupByLibrary.simpleMessage(
      "Distance from the site center in kilometers (required). Valid range: 0.001 km to 100 km.",
    ),
    "raisedAComplaint": m163,
    "rating": MessageLookupByLibrary.simpleMessage("Rating"),
    "readAllLabel": MessageLookupByLibrary.simpleMessage("Read All"),
    "readLess": MessageLookupByLibrary.simpleMessage(" read less"),
    "readMore": MessageLookupByLibrary.simpleMessage(" read more"),
    "readallValue": MessageLookupByLibrary.simpleMessage("readAll"),
    "reason": MessageLookupByLibrary.simpleMessage("Reason"),
    "reasonRejection": m164,
    "reassign": MessageLookupByLibrary.simpleMessage("Reassign"),
    "reassignAsset": MessageLookupByLibrary.simpleMessage("Reassign"),
    "reassigned": MessageLookupByLibrary.simpleMessage("Reassigned"),
    "receivedNews": MessageLookupByLibrary.simpleMessage("Received"),
    "recipients": MessageLookupByLibrary.simpleMessage("Recipients"),
    "recipientsCount": m165,
    "regenerateQr": MessageLookupByLibrary.simpleMessage("Regenerate QR"),
    "regenerateQrConfirmTitle": MessageLookupByLibrary.simpleMessage(
      "Regenerate Site QR Code",
    ),
    "regenerateQrWarning": MessageLookupByLibrary.simpleMessage(
      "Regenerating the QR code will immediately invalidate the current code. Guards will need to scan the new code.",
    ),
    "reject": MessageLookupByLibrary.simpleMessage("Reject"),
    "rejectLeave": MessageLookupByLibrary.simpleMessage("Reject Leave"),
    "rejectProfileRequestTitle": MessageLookupByLibrary.simpleMessage(
      "Reject Profile Request",
    ),
    "rejectReason": MessageLookupByLibrary.simpleMessage("Reject Reason"),
    "rejectReasonCannotBeEmpty": MessageLookupByLibrary.simpleMessage(
      "Reject Reason cannot be empty!",
    ),
    "rejectTaskConfirm": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to reject this task?",
    ),
    "rejectTaskTitle": MessageLookupByLibrary.simpleMessage("Reject Task?"),
    "rejected": MessageLookupByLibrary.simpleMessage("Rejected"),
    "rejectedBy": m166,
    "rejectionReason": MessageLookupByLibrary.simpleMessage("Rejection Reason"),
    "rejectionReasonDetail": m167,
    "rejectionReasonEmptyError": MessageLookupByLibrary.simpleMessage(
      "Rejection reason cannot be empty.",
    ),
    "rejectionReasonHint": MessageLookupByLibrary.simpleMessage(
      "Please provide a clear reason for rejection...",
    ),
    "rejectionReasonMinLengthError": MessageLookupByLibrary.simpleMessage(
      "Rejection reason must be at least 10 characters.",
    ),
    "rejectionReasonRequired": MessageLookupByLibrary.simpleMessage(
      "Rejection Reason *",
    ),
    "releasePayslips": MessageLookupByLibrary.simpleMessage("Release Payslips"),
    "releaseSalary": MessageLookupByLibrary.simpleMessage("Release salary"),
    "remainingTotal": MessageLookupByLibrary.simpleMessage("Remaining / Total"),
    "reminderCount": MessageLookupByLibrary.simpleMessage("Reminder Count"),
    "reminderCountDesc": MessageLookupByLibrary.simpleMessage(
      "Number of selfie reminders per shift (1-20).",
    ),
    "reminderNumber": m168,
    "reminderSentStatus": MessageLookupByLibrary.simpleMessage("REMINDER SENT"),
    "remove": MessageLookupByLibrary.simpleMessage("Remove"),
    "removeRule": MessageLookupByLibrary.simpleMessage("Remove rule"),
    "removedFromNewPolicy": MessageLookupByLibrary.simpleMessage(
      "Removed from new policy",
    ),
    "removedFromNewPolicyDesc": MessageLookupByLibrary.simpleMessage(
      "These leave types from the current policy are not included in the new policy.",
    ),
    "repeatOn": MessageLookupByLibrary.simpleMessage("Repeat On"),
    "replaced": MessageLookupByLibrary.simpleMessage("Replaced"),
    "reply": MessageLookupByLibrary.simpleMessage("Reply"),
    "replyAdded": MessageLookupByLibrary.simpleMessage("Reply Added"),
    "replyAndStatusChanged": MessageLookupByLibrary.simpleMessage(
      "Reply and Status Changed",
    ),
    "replyAttachments": m169,
    "replyComplaint": MessageLookupByLibrary.simpleMessage("Reply Complaint"),
    "report": MessageLookupByLibrary.simpleMessage("Report"),
    "reportsTitle": MessageLookupByLibrary.simpleMessage("Reports"),
    "requestApprovedSuccess": MessageLookupByLibrary.simpleMessage(
      "Profile update request approved successfully.",
    ),
    "requestDetails": MessageLookupByLibrary.simpleMessage("Request Details"),
    "requestRejectedSuccess": MessageLookupByLibrary.simpleMessage(
      "Profile update request rejected successfully.",
    ),
    "requestType": MessageLookupByLibrary.simpleMessage("Request Type"),
    "requestedChangesCaps": MessageLookupByLibrary.simpleMessage(
      "REQUESTED CHANGES",
    ),
    "requestedOn": MessageLookupByLibrary.simpleMessage("Requested On"),
    "required": MessageLookupByLibrary.simpleMessage("Required"),
    "reschedule": MessageLookupByLibrary.simpleMessage("Reschedule"),
    "rescheduled": MessageLookupByLibrary.simpleMessage("Rescheduled"),
    "rescheduledReason": MessageLookupByLibrary.simpleMessage(
      "Rescheduled Reason",
    ),
    "rescheduledTaskImages": MessageLookupByLibrary.simpleMessage(
      "Rescheduled Task Images",
    ),
    "resendCodeLink": MessageLookupByLibrary.simpleMessage("Resend Code"),
    "resendIn": MessageLookupByLibrary.simpleMessage("Resend in "),
    "resendNotification": MessageLookupByLibrary.simpleMessage(
      "Resend Notification",
    ),
    "resendNotificationConfirmationDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to resend this notification?",
    ),
    "resendNotificationConfirmationTitle": MessageLookupByLibrary.simpleMessage(
      "Resend Notification",
    ),
    "resendTimer": m170,
    "reset": MessageLookupByLibrary.simpleMessage("Reset"),
    "resetPasswordDesc": MessageLookupByLibrary.simpleMessage(
      "Your new password must be unique from those previously used.",
    ),
    "resetPasswordScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Create New Password",
    ),
    "resetPasswordSuccessDescription": MessageLookupByLibrary.simpleMessage(
      "Your password has been updated securely, You can now use your new password to log in.",
    ),
    "resetPasswordSuccessTitle": MessageLookupByLibrary.simpleMessage(
      "Reset Password Successful",
    ),
    "resettingYourGoogleAuthenticationRequiresOpeningASupportTicketAnd":
        MessageLookupByLibrary.simpleMessage(
          "Resetting your Google Authentication requires opening a support ticket and takes at least 7 days to process.",
        ),
    "resolved": MessageLookupByLibrary.simpleMessage("Resolved"),
    "responded": MessageLookupByLibrary.simpleMessage("Responded"),
    "responseLabel": MessageLookupByLibrary.simpleMessage("Response"),
    "responses": MessageLookupByLibrary.simpleMessage("Responses"),
    "retry": MessageLookupByLibrary.simpleMessage("Retry"),
    "returnAsset": MessageLookupByLibrary.simpleMessage("Return"),
    "reviewAllEmployees": MessageLookupByLibrary.simpleMessage(
      "Review All Employees",
    ),
    "reviewAllSiteSupervisors": MessageLookupByLibrary.simpleMessage(
      "Review All Site Supervisors",
    ),
    "reviewRequest": MessageLookupByLibrary.simpleMessage("Review Request"),
    "reviewStatus": MessageLookupByLibrary.simpleMessage("Review status"),
    "revoke": MessageLookupByLibrary.simpleMessage("Revoke"),
    "revokeDetails": MessageLookupByLibrary.simpleMessage(
      "Revoke Audit Information",
    ),
    "revokePenalty": MessageLookupByLibrary.simpleMessage("Revoke Penalty"),
    "revokePenaltyConfirm": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to revoke this approved penalty? The amount will be removed from salary deductions.",
    ),
    "revokeReason": MessageLookupByLibrary.simpleMessage("Revoke Reason"),
    "revokeReasonInvalid": MessageLookupByLibrary.simpleMessage(
      "Only digits and special characters are not allowed.",
    ),
    "revokeReasonRequired": MessageLookupByLibrary.simpleMessage(
      "Revoke reason is required.",
    ),
    "revokedAt": MessageLookupByLibrary.simpleMessage("Revoked At"),
    "revokedByLabel": MessageLookupByLibrary.simpleMessage("Revoked By"),
    "role": MessageLookupByLibrary.simpleMessage("Role"),
    "roleCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Role created successfully.",
    ),
    "roleDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Role deleted successfully.",
    ),
    "roleDoesNotHaveComplainPermission": MessageLookupByLibrary.simpleMessage(
      "This role does not have complain permission",
    ),
    "roleDoesNotHaveSupportTicketPermission":
        MessageLookupByLibrary.simpleMessage(
          "This role does not have support ticket permission",
        ),
    "roleIsRequired": MessageLookupByLibrary.simpleMessage("Role is required"),
    "roleList": MessageLookupByLibrary.simpleMessage("Role List"),
    "roleName": MessageLookupByLibrary.simpleMessage("Role Name"),
    "rolePermission": MessageLookupByLibrary.simpleMessage("Role & Permission"),
    "roleUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Role updated successfully.",
    ),
    "roles": MessageLookupByLibrary.simpleMessage("Roles"),
    "rulesRequirements": MessageLookupByLibrary.simpleMessage(
      "Rules & Requirements",
    ),
    "sad": MessageLookupByLibrary.simpleMessage("Sad"),
    "salaryDetails": MessageLookupByLibrary.simpleMessage("Salary Details"),
    "salaryRecalculationRequiredDesc": MessageLookupByLibrary.simpleMessage(
      "Salary calculations are not up to date for all guards. Some payroll-related changes have been made and the salaries need to be recalculated before release. Please calculate the salaries first and then proceed with the release.",
    ),
    "salaryRevision": MessageLookupByLibrary.simpleMessage("Salary Revision"),
    "salarySlipNotFound": MessageLookupByLibrary.simpleMessage(
      "Salary slip not found.",
    ),
    "salarySummary": MessageLookupByLibrary.simpleMessage("Salary Summary"),
    "sameAsPermanentAddress": MessageLookupByLibrary.simpleMessage(
      "Same as permanent address",
    ),
    "sameVehicleNoNotAllowed": MessageLookupByLibrary.simpleMessage(
      "Same vehicle number is not allowed",
    ),
    "sat": MessageLookupByLibrary.simpleMessage("Sat"),
    "saturday": MessageLookupByLibrary.simpleMessage("Saturday"),
    "save": MessageLookupByLibrary.simpleMessage("Save"),
    "saveAndContinueReleaseButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Save & continue release",
    ),
    "saveAvailability": MessageLookupByLibrary.simpleMessage(
      "Save Availability",
    ),
    "saveChanges": MessageLookupByLibrary.simpleMessage("Save Changes"),
    "savePolicy": MessageLookupByLibrary.simpleMessage("Save Policy"),
    "saveType": MessageLookupByLibrary.simpleMessage("Save Type"),
    "scanHistoryTitle": MessageLookupByLibrary.simpleMessage("Scan History"),
    "scanQr": MessageLookupByLibrary.simpleMessage("Scan QR"),
    "scanQrCode": MessageLookupByLibrary.simpleMessage("Scan QR Code"),
    "scanSuccessful": MessageLookupByLibrary.simpleMessage("Scan successful"),
    "scanThisQrCodeInTheGoogleAuthenticatorApp":
        MessageLookupByLibrary.simpleMessage(
          "Scan this QR code in the Google Authenticator App",
        ),
    "scanVisitorQr": MessageLookupByLibrary.simpleMessage("Scan Visitor QR"),
    "scannedBy": m171,
    "schedule": MessageLookupByLibrary.simpleMessage("Schedule"),
    "scheduleCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Schedule created successfully",
    ),
    "scheduleList": MessageLookupByLibrary.simpleMessage("Schedule List"),
    "scheduleUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Schedule updated successfully",
    ),
    "scheduled": MessageLookupByLibrary.simpleMessage("Scheduled"),
    "schedulingAssigned": m172,
    "schedulingCreated": MessageLookupByLibrary.simpleMessage(
      "Scheduling Created",
    ),
    "schedulingListTitle": MessageLookupByLibrary.simpleMessage(
      "Scheduling List",
    ),
    "schedulingTitle": MessageLookupByLibrary.simpleMessage("Scheduling"),
    "search": MessageLookupByLibrary.simpleMessage("Search"),
    "searchCountryByNameOrCode": MessageLookupByLibrary.simpleMessage(
      "Search country by name or code",
    ),
    "searchHere": MessageLookupByLibrary.simpleMessage("Search Here"),
    "searchLocation": MessageLookupByLibrary.simpleMessage("Search Location"),
    "secondHalf": MessageLookupByLibrary.simpleMessage("Second Half"),
    "secureEveryEntry": MessageLookupByLibrary.simpleMessage(
      "Secure Every Entry",
    ),
    "securingTheWorldDigitally": MessageLookupByLibrary.simpleMessage(
      "Securing the world, Digitally",
    ),
    "securityEmployee": MessageLookupByLibrary.simpleMessage(
      "Security Employee",
    ),
    "select": MessageLookupByLibrary.simpleMessage("Select"),
    "selectAll": MessageLookupByLibrary.simpleMessage("Select All"),
    "selectAllPermission": MessageLookupByLibrary.simpleMessage(
      "Select All Permission",
    ),
    "selectAppliesTo": MessageLookupByLibrary.simpleMessage(
      "Select applies to",
    ),
    "selectAssigneeType": MessageLookupByLibrary.simpleMessage(
      "Select assignee type",
    ),
    "selectAtLeastOneSite": MessageLookupByLibrary.simpleMessage(
      "Select at least one site",
    ),
    "selectAvailability": MessageLookupByLibrary.simpleMessage(
      "Select Availability",
    ),
    "selectCheckinDate": MessageLookupByLibrary.simpleMessage(
      "Select check-in date",
    ),
    "selectCheckoutDate": MessageLookupByLibrary.simpleMessage(
      "Select check-out date",
    ),
    "selectCompanyStatus": MessageLookupByLibrary.simpleMessage(
      "Select Company Status",
    ),
    "selectDate": MessageLookupByLibrary.simpleMessage("Select Date"),
    "selectDutyType": MessageLookupByLibrary.simpleMessage("Select Duty Type"),
    "selectEffectiveDate": MessageLookupByLibrary.simpleMessage(
      "Select effective date",
    ),
    "selectEmployee": MessageLookupByLibrary.simpleMessage("Select Employee"),
    "selectEmployeeFirst": MessageLookupByLibrary.simpleMessage(
      "Select employee first",
    ),
    "selectEmployeeType": MessageLookupByLibrary.simpleMessage(
      "Select Employee Type",
    ),
    "selectEmployees": MessageLookupByLibrary.simpleMessage("Select Employees"),
    "selectEmployeesRequired": MessageLookupByLibrary.simpleMessage(
      "Select Employees*",
    ),
    "selectEndTime": MessageLookupByLibrary.simpleMessage("Select end time"),
    "selectFile": MessageLookupByLibrary.simpleMessage("Select file"),
    "selectFromDate": MessageLookupByLibrary.simpleMessage("Select From Date"),
    "selectGender": MessageLookupByLibrary.simpleMessage("Select Gender"),
    "selectIncidentType": MessageLookupByLibrary.simpleMessage(
      "Select incident type",
    ),
    "selectLeaveType": MessageLookupByLibrary.simpleMessage(
      "Select leave type",
    ),
    "selectLocation": MessageLookupByLibrary.simpleMessage("Select Location"),
    "selectMonth": MessageLookupByLibrary.simpleMessage("Select month"),
    "selectNationality": MessageLookupByLibrary.simpleMessage(
      "Select Nationality",
    ),
    "selectOption": MessageLookupByLibrary.simpleMessage("Select option"),
    "selectPenaltyOption": MessageLookupByLibrary.simpleMessage(
      "Select a penalty option...",
    ),
    "selectPolicyTemplate": MessageLookupByLibrary.simpleMessage(
      "Select Policy Template",
    ),
    "selectPriority": MessageLookupByLibrary.simpleMessage("Select priority"),
    "selectRequestType": MessageLookupByLibrary.simpleMessage(
      "Select Request Type",
    ),
    "selectRole": MessageLookupByLibrary.simpleMessage("Select role..."),
    "selectRoles": MessageLookupByLibrary.simpleMessage("Select roles"),
    "selectSchedule": MessageLookupByLibrary.simpleMessage("Select Schedule"),
    "selectScheduling": MessageLookupByLibrary.simpleMessage(
      "Select scheduling",
    ),
    "selectShift": MessageLookupByLibrary.simpleMessage("Select Shift"),
    "selectShiftName": MessageLookupByLibrary.simpleMessage(
      "Select Shift Name",
    ),
    "selectSite": MessageLookupByLibrary.simpleMessage("Select Site"),
    "selectSiteManagement": MessageLookupByLibrary.simpleMessage(
      "Select Site Management",
    ),
    "selectSiteStatus": MessageLookupByLibrary.simpleMessage(
      "Select Site Status",
    ),
    "selectSiteSupervisor": MessageLookupByLibrary.simpleMessage(
      "Select Site Supervisor",
    ),
    "selectSites": MessageLookupByLibrary.simpleMessage("Select sites"),
    "selectSitesRequired": MessageLookupByLibrary.simpleMessage(
      "Select sites*",
    ),
    "selectSpecificUsers": MessageLookupByLibrary.simpleMessage(
      "Select specific users...",
    ),
    "selectStartTime": MessageLookupByLibrary.simpleMessage(
      "Select start time",
    ),
    "selectStatus": MessageLookupByLibrary.simpleMessage("Select Status"),
    "selectTime": MessageLookupByLibrary.simpleMessage("Select Time"),
    "selectToDate": MessageLookupByLibrary.simpleMessage("Select To Date"),
    "selectType": MessageLookupByLibrary.simpleMessage("Select type"),
    "selectVisibleTo": MessageLookupByLibrary.simpleMessage(
      "Select visible to",
    ),
    "selectWeekOff": MessageLookupByLibrary.simpleMessage("Select Week Off"),
    "selectWeekOffDays": MessageLookupByLibrary.simpleMessage(
      "Select Week Off Days",
    ),
    "selectYear": MessageLookupByLibrary.simpleMessage("Select Year"),
    "selectYearType": MessageLookupByLibrary.simpleMessage("Select year type"),
    "selectedSlots": MessageLookupByLibrary.simpleMessage("Selected Slots"),
    "self": MessageLookupByLibrary.simpleMessage("Self"),
    "selfieActionTimeoutDesc": MessageLookupByLibrary.simpleMessage(
      "Minutes a guard has to upload a selfie after receiving a reminder (3-120).",
    ),
    "selfieActionTimeoutMinutes": MessageLookupByLibrary.simpleMessage(
      "Action Timeout (Minutes)",
    ),
    "selfieDescription": MessageLookupByLibrary.simpleMessage(
      "Take a live selfie from the assigned site location.",
    ),
    "selfieExistingActionActualTime": MessageLookupByLibrary.simpleMessage(
      "Actual Time",
    ),
    "selfieExistingActionBy": MessageLookupByLibrary.simpleMessage("By"),
    "selfieExistingActionColumnId": MessageLookupByLibrary.simpleMessage("Id"),
    "selfieExistingActionDateTime": MessageLookupByLibrary.simpleMessage(
      "Date/Time",
    ),
    "selfieExistingActionMissedSelfie": MessageLookupByLibrary.simpleMessage(
      "Missed Selfie",
    ),
    "selfieExistingActionScheduledTime": MessageLookupByLibrary.simpleMessage(
      "Scheduled Time",
    ),
    "selfieExistingActionWarningMultiple": MessageLookupByLibrary.simpleMessage(
      "You have already taken actions on this Employee\'s shift. Please review the existing actions before taking a new action.",
    ),
    "selfieExistingActionWarningSingle": MessageLookupByLibrary.simpleMessage(
      "An action has already been taken for this Employee, Shift and Date. Please review the existing actions before proceeding.",
    ),
    "selfieExistingActionsLoading": MessageLookupByLibrary.simpleMessage(
      "Loading existing actions…",
    ),
    "selfiePenalties": MessageLookupByLibrary.simpleMessage("Selfie"),
    "selfieReminderAcceptReason": MessageLookupByLibrary.simpleMessage(
      "Accept reason",
    ),
    "selfieReminderActionAbsent": MessageLookupByLibrary.simpleMessage(
      "Absent",
    ),
    "selfieReminderActionHalfDay": MessageLookupByLibrary.simpleMessage(
      "Half day",
    ),
    "selfieReminderActionHistory": MessageLookupByLibrary.simpleMessage(
      "Action history",
    ),
    "selfieReminderActionHistoryEmpty": MessageLookupByLibrary.simpleMessage(
      "No action history yet.",
    ),
    "selfieReminderActionPenalty": MessageLookupByLibrary.simpleMessage(
      "Penalty",
    ),
    "selfieReminderApplyPenalty": MessageLookupByLibrary.simpleMessage(
      "Apply Penalty",
    ),
    "selfieReminderApproveReasonPlaceholder":
        MessageLookupByLibrary.simpleMessage("Enter reason for approval"),
    "selfieReminderApproveReasonRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter an approval reason of at least 5 characters.",
    ),
    "selfieReminderAttendanceAtRisk": MessageLookupByLibrary.simpleMessage(
      "Your attendance for today may be at risk if you do not confirm your presence.",
    ),
    "selfieReminderChangedBy": MessageLookupByLibrary.simpleMessage("by"),
    "selfieReminderCompanyReviewReason": MessageLookupByLibrary.simpleMessage(
      "Company reason",
    ),
    "selfieReminderDecision": MessageLookupByLibrary.simpleMessage("Decision"),
    "selfieReminderDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes before a reminder notification is send to guards for selfie attendance submission.",
    ),
    "selfieReminderDetails": MessageLookupByLibrary.simpleMessage(
      "Selfie reminder details",
    ),
    "selfieReminderEnterReason": MessageLookupByLibrary.simpleMessage(
      "Enter reason",
    ),
    "selfieReminderEscalatedNotification": MessageLookupByLibrary.simpleMessage(
      "Selfie reminder escalated",
    ),
    "selfieReminderEscalatedToCompany": MessageLookupByLibrary.simpleMessage(
      "Escalated to company",
    ),
    "selfieReminderExistingActions": MessageLookupByLibrary.simpleMessage(
      "Existing actions found",
    ),
    "selfieReminderExistingActionsHelp": MessageLookupByLibrary.simpleMessage(
      "Please review the existing actions before taking a new action.",
    ),
    "selfieReminderGuardReason": MessageLookupByLibrary.simpleMessage(
      "Guard reason",
    ),
    "selfieReminderHistoryApproved": MessageLookupByLibrary.simpleMessage(
      "Approved",
    ),
    "selfieReminderHistoryEscalated": MessageLookupByLibrary.simpleMessage(
      "Escalated to company",
    ),
    "selfieReminderHistoryRejected": MessageLookupByLibrary.simpleMessage(
      "Rejected",
    ),
    "selfieReminderHistoryRevoked": MessageLookupByLibrary.simpleMessage(
      "Revoked",
    ),
    "selfieReminderHistorySuperseded": MessageLookupByLibrary.simpleMessage(
      "Superseded by later attendance action",
    ),
    "selfieReminderHistoryThisReminder": MessageLookupByLibrary.simpleMessage(
      "This selfie reminder",
    ),
    "selfieReminderHistoryUpdated": MessageLookupByLibrary.simpleMessage(
      "Action updated",
    ),
    "selfieReminderIntervalLabel": MessageLookupByLibrary.simpleMessage(
      "Selfie Reminder Interval",
    ),
    "selfieReminderMarkAbsent": MessageLookupByLibrary.simpleMessage(
      "Mark as Absent",
    ),
    "selfieReminderMarkHalfDay": MessageLookupByLibrary.simpleMessage(
      "Mark as Half Day",
    ),
    "selfieReminderNeedsReviewNotification":
        MessageLookupByLibrary.simpleMessage("Selfie reminder needs review"),
    "selfieReminderNoCheckedInGuards": MessageLookupByLibrary.simpleMessage(
      "No employees are checked in right now.",
    ),
    "selfieReminderNotification": MessageLookupByLibrary.simpleMessage(
      "Selfie Reminder",
    ),
    "selfieReminderPenaltyAmount": MessageLookupByLibrary.simpleMessage(
      "Penalty amount",
    ),
    "selfieReminderPenaltyAmountRequired": MessageLookupByLibrary.simpleMessage(
      "Enter a penalty amount greater than 0.",
    ),
    "selfieReminderPenaltyOptionRequired": MessageLookupByLibrary.simpleMessage(
      "Select a penalty option.",
    ),
    "selfieReminderProvideReasonHint": MessageLookupByLibrary.simpleMessage(
      "If you are unable to submit the geotagged selfie, provide a reason. It will be sent to your supervisor and the security company for review.",
    ),
    "selfieReminderReasonLabel": MessageLookupByLibrary.simpleMessage("Reason"),
    "selfieReminderReasonMaxLength": MessageLookupByLibrary.simpleMessage(
      "Reason must be at most 2000 characters.",
    ),
    "selfieReminderReasonRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter a reason of at least 5 characters.",
    ),
    "selfieReminderReasonSubmitted": MessageLookupByLibrary.simpleMessage(
      "Your reason was sent for review.",
    ),
    "selfieReminderRejectReasonRequired": MessageLookupByLibrary.simpleMessage(
      "Please enter a reason of at least 5 characters.",
    ),
    "selfieReminderReviewAction": MessageLookupByLibrary.simpleMessage(
      "Action",
    ),
    "selfieReminderReviewedAt": MessageLookupByLibrary.simpleMessage(
      "Reviewed at",
    ),
    "selfieReminderReviewedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Review submitted.",
    ),
    "selfieReminderSelectGuard": MessageLookupByLibrary.simpleMessage(
      "Select employee",
    ),
    "selfieReminderSelectGuards": MessageLookupByLibrary.simpleMessage(
      "Select employees",
    ),
    "selfieReminderSelectSite": MessageLookupByLibrary.simpleMessage(
      "Select site",
    ),
    "selfieReminderSelectSites": MessageLookupByLibrary.simpleMessage(
      "Select sites",
    ),
    "selfieReminderSelectTarget": MessageLookupByLibrary.simpleMessage(
      "Please select a target",
    ),
    "selfieReminderSend": MessageLookupByLibrary.simpleMessage("Send Reminder"),
    "selfieReminderSentBySystem": MessageLookupByLibrary.simpleMessage(
      "System (Scheduled)",
    ),
    "selfieReminderSentSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Selfie reminder sent.",
    ),
    "selfieReminderSentTo": m173,
    "selfieReminderSettings": MessageLookupByLibrary.simpleMessage(
      "Selfie Reminder Settings",
    ),
    "selfieReminderSiteRecommendation": MessageLookupByLibrary.simpleMessage(
      "Recommendation",
    ),
    "selfieReminderSiteReviewReason": MessageLookupByLibrary.simpleMessage(
      "Site supervisor reason",
    ),
    "selfieReminderStatusMissed": MessageLookupByLibrary.simpleMessage(
      "Missed",
    ),
    "selfieReminderStatusResolved": MessageLookupByLibrary.simpleMessage(
      "Resolved",
    ),
    "selfieReminderStatusResponded": MessageLookupByLibrary.simpleMessage(
      "On time",
    ),
    "selfieReminderStatusReview": MessageLookupByLibrary.simpleMessage(
      "Reason submitted",
    ),
    "selfieReminderStatusSent": MessageLookupByLibrary.simpleMessage("Sent"),
    "selfieReminderStatusWarning": MessageLookupByLibrary.simpleMessage(
      "Warning",
    ),
    "selfieReminderTabMissed": MessageLookupByLibrary.simpleMessage("Missed"),
    "selfieReminderTabResolved": MessageLookupByLibrary.simpleMessage(
      "Resolved",
    ),
    "selfieReminderTabResponded": MessageLookupByLibrary.simpleMessage(
      "On time",
    ),
    "selfieReminderTabReview": MessageLookupByLibrary.simpleMessage(
      "Needs review",
    ),
    "selfieReminderTabSent": MessageLookupByLibrary.simpleMessage(
      "Sent reminder",
    ),
    "selfieReminderTargetGuard": MessageLookupByLibrary.simpleMessage(
      "One employee",
    ),
    "selfieReminderTargetGuardGroup": MessageLookupByLibrary.simpleMessage(
      "Employee group",
    ),
    "selfieReminderTargetSite": MessageLookupByLibrary.simpleMessage(
      "One site",
    ),
    "selfieReminderTargetSites": MessageLookupByLibrary.simpleMessage(
      "Multiple sites",
    ),
    "selfieReminderTargetType": MessageLookupByLibrary.simpleMessage("Send to"),
    "selfieReminderTime": MessageLookupByLibrary.simpleMessage(
      "Selfie Reminder Time (Minutes)",
    ),
    "selfieReminderUnableNow": MessageLookupByLibrary.simpleMessage(
      "Unable to upload selfie right now",
    ),
    "selfieReminderUploadedSelfie": MessageLookupByLibrary.simpleMessage(
      "Uploaded selfie",
    ),
    "selfieReminderWarningNotification": MessageLookupByLibrary.simpleMessage(
      "Selfie Reminder Warning",
    ),
    "selfieReminderWarningTitle": MessageLookupByLibrary.simpleMessage(
      "Confirm your presence",
    ),
    "selfieResendCooldownDesc": MessageLookupByLibrary.simpleMessage(
      "After company or site supervisor sends a reminder, they can send again only after this many minutes (1-1440).",
    ),
    "selfieResendCooldownMinutes": MessageLookupByLibrary.simpleMessage(
      "Resend Wait (Minutes)",
    ),
    "selfieVerification": MessageLookupByLibrary.simpleMessage(
      "Selfie Verification",
    ),
    "selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance":
        MessageLookupByLibrary.simpleMessage(
          "Selfie verification not submitted within 15 minutes. Marked as non-compliance.",
        ),
    "selfieVerificationSubmittedSuccessfully":
        MessageLookupByLibrary.simpleMessage(
          "Selfie verification submitted successfully.",
        ),
    "selfieWarningUploadDesc": MessageLookupByLibrary.simpleMessage(
      "Minutes allowed to upload a selfie after the warning notification (3-120 when enabled).",
    ),
    "selfieWarningUploadMinutes": MessageLookupByLibrary.simpleMessage(
      "Upload After Warning (Minutes)",
    ),
    "send": MessageLookupByLibrary.simpleMessage("Send"),
    "sendEmail": MessageLookupByLibrary.simpleMessage("Send Email"),
    "sendEmailLoadError": MessageLookupByLibrary.simpleMessage(
      "Unable to load emails",
    ),
    "sendNotification": MessageLookupByLibrary.simpleMessage(
      "Send Notification",
    ),
    "sendNotificationLoadError": MessageLookupByLibrary.simpleMessage(
      "Unable to load notifications",
    ),
    "sendNotificationMultiLangHint": MessageLookupByLibrary.simpleMessage(
      "Title and description are required for all languages (EN, AR, HI, UR). Each recipient receives content in their preferred language.",
    ),
    "sendPayslipsByEmail": MessageLookupByLibrary.simpleMessage(
      "Send Payslips by Email",
    ),
    "sendSelfieReminderDescription": m174,
    "sendSelfieReminderTitle": MessageLookupByLibrary.simpleMessage(
      "Send selfie reminder?",
    ),
    "sendSelfieReminderTooltip": MessageLookupByLibrary.simpleMessage(
      "Send Selfie Reminder",
    ),
    "sendTo": MessageLookupByLibrary.simpleMessage("Send To"),
    "senderNameRepliedToYourComplaintSubject": m175,
    "senderNameRepliedToYourComplaintSubjectAndMarkedItAs": m176,
    "sentAt": MessageLookupByLibrary.simpleMessage("Sent At"),
    "sentBy": MessageLookupByLibrary.simpleMessage("Sent by"),
    "sentNews": MessageLookupByLibrary.simpleMessage("Sent"),
    "september": MessageLookupByLibrary.simpleMessage("September"),
    "serverErrorDescription": MessageLookupByLibrary.simpleMessage(
      "We are experiencing some server issues, we apologises for inconvenience. Please try again after few minutes.",
    ),
    "serverErrorTitle": MessageLookupByLibrary.simpleMessage(
      "Something went wrong!",
    ),
    "setting": MessageLookupByLibrary.simpleMessage("Setting"),
    "settingUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Setting updated successfully",
    ),
    "settings": MessageLookupByLibrary.simpleMessage("Settings"),
    "shift": MessageLookupByLibrary.simpleMessage("Shift"),
    "shiftDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Shift deleted successfully.",
    ),
    "shiftDetails": MessageLookupByLibrary.simpleMessage("Shift Details"),
    "shiftName": MessageLookupByLibrary.simpleMessage("Shift Name"),
    "shifting": MessageLookupByLibrary.simpleMessage("Shifting"),
    "shiftingCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Shifting Created Successfully",
    ),
    "shiftingList": MessageLookupByLibrary.simpleMessage("Shifting List"),
    "shiftingPrerequisiteBannerFooter": MessageLookupByLibrary.simpleMessage(
      "Once these are added, you can create a shift.",
    ),
    "shiftingPrerequisiteBannerFooterEdit":
        MessageLookupByLibrary.simpleMessage(
          "Once these are resolved, you can update the shift.",
        ),
    "shiftingPrerequisiteBannerIntro": MessageLookupByLibrary.simpleMessage(
      "Please complete the following before adding a shift:",
    ),
    "shiftingPrerequisiteBannerIntroEdit": MessageLookupByLibrary.simpleMessage(
      "Please resolve the following before updating this shift:",
    ),
    "shiftingUpdateSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Shifting Update Successfully",
    ),
    "showLeavePolicyToEmployees": MessageLookupByLibrary.simpleMessage(
      "Show leave policy to employees",
    ),
    "showLeavePolicyToEmployeesNote": MessageLookupByLibrary.simpleMessage(
      "Applies to all employees. When enabled, every employee can view their assigned leave policy.",
    ),
    "showVisitorListDesc": MessageLookupByLibrary.simpleMessage(
      "Show visitor list when employee add visitor data.",
    ),
    "signInDesc": MessageLookupByLibrary.simpleMessage(
      "Sign in to access your account",
    ),
    "site": MessageLookupByLibrary.simpleMessage("Site"),
    "siteApproval": MessageLookupByLibrary.simpleMessage("Site Approval"),
    "siteComplaint": MessageLookupByLibrary.simpleMessage(
      "Site Management Complaint",
    ),
    "siteCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site created successfully",
    ),
    "siteDailyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Site Daily Task Reminder (Minutes)",
    ),
    "siteDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site deleted successfully.",
    ),
    "siteDetails": MessageLookupByLibrary.simpleMessage("Site Details"),
    "siteEditedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site edited successfully",
    ),
    "siteEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Site Email Address",
    ),
    "siteIdLabel": MessageLookupByLibrary.simpleMessage("Site ID"),
    "siteList": MessageLookupByLibrary.simpleMessage("Site List"),
    "siteMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Site Mobile Number",
    ),
    "siteName": MessageLookupByLibrary.simpleMessage("Site Name"),
    "siteNameTitle": MessageLookupByLibrary.simpleMessage("Site Name"),
    "siteOneTimeTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Site One-Time Task Reminder (Minutes)",
    ),
    "siteOverrideSettings": MessageLookupByLibrary.simpleMessage(
      "Site Override Settings",
    ),
    "siteOverrideSettingsDesc": MessageLookupByLibrary.simpleMessage(
      "Configure specific selfie reminder settings for individual sites. Sites without overrides will use company default settings.",
    ),
    "siteQrCode": MessageLookupByLibrary.simpleMessage("Site QR Code"),
    "siteRejectReason": MessageLookupByLibrary.simpleMessage(
      "Site Reject Reason",
    ),
    "siteRequested": MessageLookupByLibrary.simpleMessage("Site requested"),
    "siteRequestedUpper": MessageLookupByLibrary.simpleMessage(
      "SITE REQUESTED",
    ),
    "siteRespondedToIncidentReport": m177,
    "siteResponse": MessageLookupByLibrary.simpleMessage("Site Response"),
    "siteStatus": MessageLookupByLibrary.simpleMessage("Site Status"),
    "siteStatusCaps": MessageLookupByLibrary.simpleMessage("SITE STATUS"),
    "siteSupervisor": MessageLookupByLibrary.simpleMessage("Site Supervisor"),
    "siteSupervisorApproval": MessageLookupByLibrary.simpleMessage(
      "Site Supervisor Approval",
    ),
    "siteSupervisorComplaint": MessageLookupByLibrary.simpleMessage(
      "Site Supervisor Complaint",
    ),
    "siteSupervisorCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site supervisor created successfully",
    ),
    "siteSupervisorDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site supervisor deleted successfully",
    ),
    "siteSupervisorDetails": MessageLookupByLibrary.simpleMessage(
      "Site Supervisor Details",
    ),
    "siteSupervisorDocument": MessageLookupByLibrary.simpleMessage(
      "Site Supervisor Document",
    ),
    "siteSupervisorId": MessageLookupByLibrary.simpleMessage(
      "Site Supervisor ID",
    ),
    "siteSupervisorList": MessageLookupByLibrary.simpleMessage(
      "Site Supervisors",
    ),
    "siteSupervisorPrerequisiteBannerFooter":
        MessageLookupByLibrary.simpleMessage(
          "Once these are added, you can create a site supervisor.",
        ),
    "siteSupervisorPrerequisiteBannerFooterEdit":
        MessageLookupByLibrary.simpleMessage(
          "Once these are resolved, you can update the site supervisor.",
        ),
    "siteSupervisorPrerequisiteBannerIntro":
        MessageLookupByLibrary.simpleMessage(
          "Please complete the following before adding a site supervisor:",
        ),
    "siteSupervisorPrerequisiteBannerIntroEdit":
        MessageLookupByLibrary.simpleMessage(
          "Please resolve the following before updating this site supervisor:",
        ),
    "siteSupervisorUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site supervisor updated successfully",
    ),
    "siteSupervisorWeekOffHint": MessageLookupByLibrary.simpleMessage(
      "Select the days of week when this supervisor will be off.",
    ),
    "siteSupervisors": MessageLookupByLibrary.simpleMessage("Site Supervisors"),
    "siteWeeklyTaskReminder": MessageLookupByLibrary.simpleMessage(
      "Site Weekly Task Reminder (Minutes)",
    ),
    "sitesManagement": MessageLookupByLibrary.simpleMessage("Site Management"),
    "sitesWithoutGuard": MessageLookupByLibrary.simpleMessage(
      "Sites without employee",
    ),
    "sitesWithoutGuardEmpty": MessageLookupByLibrary.simpleMessage(
      "Every active site has an employee scheduled today.",
    ),
    "sitesWithoutGuardError": MessageLookupByLibrary.simpleMessage(
      "Unable to load sites without an assigned employee.",
    ),
    "sitesWithoutSupervisor": MessageLookupByLibrary.simpleMessage(
      "Sites without supervisor",
    ),
    "sitesWithoutSupervisorEmpty": MessageLookupByLibrary.simpleMessage(
      "Every active site management has a supervisor.",
    ),
    "sitesWithoutSupervisorError": MessageLookupByLibrary.simpleMessage(
      "Unable to load site managements without a supervisor.",
    ),
    "skip": MessageLookupByLibrary.simpleMessage("Skip"),
    "someSalariesWereNotReleased": MessageLookupByLibrary.simpleMessage(
      "Some salaries were not released",
    ),
    "someone": MessageLookupByLibrary.simpleMessage("Someone"),
    "somethingWentWrongInUploadingDocumentPleaseTryAgain":
        MessageLookupByLibrary.simpleMessage(
          "Something went wrong in uploading document, please try again!",
        ),
    "sorryYouDontHavePermissionToViewTheDashboard":
        MessageLookupByLibrary.simpleMessage(
          "Sorry, you don\'t have permission to view the dashboard.",
        ),
    "sorryYouDontHavePermissionToViewTheInstruction":
        MessageLookupByLibrary.simpleMessage(
          "Sorry, you don\'t have permission to view the instruction.",
        ),
    "sorryYouDontHavePermissionToViewTheInstructionList":
        MessageLookupByLibrary.simpleMessage(
          "Sorry, you don\'t have permission to view the instruction list.",
        ),
    "sos": MessageLookupByLibrary.simpleMessage("SOS"),
    "sosAlertAddress": m178,
    "sosAlertDesc": MessageLookupByLibrary.simpleMessage(
      "SOS alert sent successfully.",
    ),
    "sosAlertDetailsLoadErrorDescription": MessageLookupByLibrary.simpleMessage(
      "Go back to alert history and try again.",
    ),
    "sosAlertDetailsLoadErrorTitle": MessageLookupByLibrary.simpleMessage(
      "Could not open this alert",
    ),
    "sosAlertDetailsNoResponsesHint": MessageLookupByLibrary.simpleMessage(
      "No responses yet.",
    ),
    "sosAlertDetailsOpenInMaps": MessageLookupByLibrary.simpleMessage(
      "Open in Google Maps",
    ),
    "sosAlertDetailsReplyHint": MessageLookupByLibrary.simpleMessage(
      "Type your response",
    ),
    "sosAlertDetailsReplySubmitted": MessageLookupByLibrary.simpleMessage(
      "Response sent.",
    ),
    "sosAlertDetailsTitle": MessageLookupByLibrary.simpleMessage(
      "Alert details",
    ),
    "sosAlertHistoryEmptyDescription": MessageLookupByLibrary.simpleMessage(
      "When you send an SOS, it will appear here with time and any location details returned by the server.",
    ),
    "sosAlertHistoryEmptyTitle": MessageLookupByLibrary.simpleMessage(
      "No SOS alerts yet",
    ),
    "sosAlertHistoryTitle": MessageLookupByLibrary.simpleMessage("SOS history"),
    "sosAlertMessage": MessageLookupByLibrary.simpleMessage(
      "To send an SOS alert, please ensure you have checked in first.",
    ),
    "sosAlertTriggered": MessageLookupByLibrary.simpleMessage(
      "SOS Alert Triggered",
    ),
    "sosAlertsTitle": MessageLookupByLibrary.simpleMessage("SOS Alerts"),
    "sosInfoDesc": MessageLookupByLibrary.simpleMessage(
      "Press the SOS button or shake the device three times in case of an emergency. On pressing the button, an SOS message along with the link to your current location on Google Maps will be sent as an SMS and a notification.",
    ),
    "sosLabel": MessageLookupByLibrary.simpleMessage("SOS"),
    "sosNotification": MessageLookupByLibrary.simpleMessage("SOS Notification"),
    "sosRespondMessage": m179,
    "sosRespondTitle": MessageLookupByLibrary.simpleMessage("SOS Respond"),
    "startDate": MessageLookupByLibrary.simpleMessage("Start Date"),
    "startDateCannotBeAfterEndDate": MessageLookupByLibrary.simpleMessage(
      "Start date cannot be after end date",
    ),
    "startDateTitle": MessageLookupByLibrary.simpleMessage("Start Date :"),
    "startMustBeBeforeEnd": MessageLookupByLibrary.simpleMessage(
      "Start time must be before end time",
    ),
    "startTime": MessageLookupByLibrary.simpleMessage("Start Time"),
    "state": MessageLookupByLibrary.simpleMessage("State"),
    "stateList": MessageLookupByLibrary.simpleMessage("State List"),
    "status": MessageLookupByLibrary.simpleMessage("Status"),
    "statusChanged": MessageLookupByLibrary.simpleMessage("Status Changed"),
    "statusChangedFromFromStatusToToStatus": m180,
    "statusCompleted": MessageLookupByLibrary.simpleMessage("COMPLETED"),
    "statusCurrent": MessageLookupByLibrary.simpleMessage("CURRENT"),
    "statusHistory": MessageLookupByLibrary.simpleMessage("Status History"),
    "statusNoEmployees": MessageLookupByLibrary.simpleMessage("NO EMPLOYEES"),
    "statusPartial": MessageLookupByLibrary.simpleMessage("PARTIAL"),
    "statusPending": MessageLookupByLibrary.simpleMessage("PENDING"),
    "statusTitle": MessageLookupByLibrary.simpleMessage("Status :"),
    "statusUpcoming": MessageLookupByLibrary.simpleMessage("UPCOMING"),
    "stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned":
        MessageLookupByLibrary.simpleMessage(
          "Stay connected, organized, and in control with powerful tools designed for today’s security personnel.",
        ),
    "storagePermissionLabel": MessageLookupByLibrary.simpleMessage("Storage"),
    "street": MessageLookupByLibrary.simpleMessage("Street"),
    "subAdmin": MessageLookupByLibrary.simpleMessage("Sub Admin"),
    "subject": MessageLookupByLibrary.simpleMessage("Subject"),
    "subjectMinLengthError": m181,
    "submit": MessageLookupByLibrary.simpleMessage("Submit"),
    "submitFeedback": MessageLookupByLibrary.simpleMessage("Submit Feedback"),
    "submitVerification": MessageLookupByLibrary.simpleMessage(
      "Submit Verification",
    ),
    "success": MessageLookupByLibrary.simpleMessage("Success"),
    "successfullyResentCode": MessageLookupByLibrary.simpleMessage(
      "Successfully resent code!",
    ),
    "successfullyUpdatedData": MessageLookupByLibrary.simpleMessage(
      "Successfully updated data",
    ),
    "suggestion": MessageLookupByLibrary.simpleMessage("Suggestion"),
    "summary": MessageLookupByLibrary.simpleMessage("Summary"),
    "sun": MessageLookupByLibrary.simpleMessage("Sun"),
    "sunday": MessageLookupByLibrary.simpleMessage("Sunday"),
    "supervisor": MessageLookupByLibrary.simpleMessage("Supervisor"),
    "supervisorCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Supervisor created successfully.",
    ),
    "supervisorDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Supervisor deleted successfully.",
    ),
    "supervisorList": MessageLookupByLibrary.simpleMessage("Member List"),
    "supervisorNumberFormat": MessageLookupByLibrary.simpleMessage(
      "ID can contain letters, numbers, and hyphens only",
    ),
    "supervisorRole": MessageLookupByLibrary.simpleMessage("Supervisor Role"),
    "supervisorUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Supervisor updated successfully.",
    ),
    "supervisorWillBeFree": MessageLookupByLibrary.simpleMessage(
      "Site supervisor will be free",
    ),
    "supervisorsList": MessageLookupByLibrary.simpleMessage("Member List"),
    "support": MessageLookupByLibrary.simpleMessage("Support"),
    "supportTicket": MessageLookupByLibrary.simpleMessage("Support Ticket"),
    "supportTicketAssigned": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Assigned",
    ),
    "supportTicketAssignedYou": m182,
    "supportTicketChat": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Chat",
    ),
    "supportTicketClose": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Close",
    ),
    "supportTicketClosed": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Closed",
    ),
    "supportTicketCreated": m183,
    "supportTicketEscalated": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Escalated",
    ),
    "supportTicketEscalatedDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes before a support ticket is automatically escalated to the CEO.",
    ),
    "supportTicketEscalatedYou": m184,
    "supportTicketEscalation": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Escalation (Minutes)",
    ),
    "supportTicketHasBeenClosed": m185,
    "supportTicketReminder": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Reminder (Minutes)",
    ),
    "supportTicketReminderDesc": MessageLookupByLibrary.simpleMessage(
      "Time in minutes after which interval a reminder notification is send to company stakeholders.",
    ),
    "supportTicketReminderLabel": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Reminder",
    ),
    "supportTicketReminderNotificationDesc": m186,
    "swift": m187,
    "swiftCode": MessageLookupByLibrary.simpleMessage("IBAN Code"),
    "swiftCodeMax": MessageLookupByLibrary.simpleMessage(
      "IBAN code must be at most 16 characters.",
    ),
    "swiftCodeMin": MessageLookupByLibrary.simpleMessage(
      "IBAN code must be at least 8 characters.",
    ),
    "tapPlusToCreateNote": MessageLookupByLibrary.simpleMessage(
      "Tap \'+\' button to create a new note.",
    ),
    "tapToCaptureSelfie": MessageLookupByLibrary.simpleMessage(
      "Tap to capture selfie",
    ),
    "tapToShowHideQr": MessageLookupByLibrary.simpleMessage(
      "Tap to show / hide QR code",
    ),
    "tapToViewDocument": MessageLookupByLibrary.simpleMessage(
      "Tap to view document",
    ),
    "targets": MessageLookupByLibrary.simpleMessage("Targets"),
    "task": MessageLookupByLibrary.simpleMessage("Task"),
    "taskApprovedOn": m188,
    "taskCancelDay": MessageLookupByLibrary.simpleMessage("Cancel day"),
    "taskCancelSkippedConfirm": MessageLookupByLibrary.simpleMessage(
      "Cancel this skipped day? The task stays on record and will not be worked.",
    ),
    "taskCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Task created successfully",
    ),
    "taskDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Task deleted successfully.",
    ),
    "taskDetailDeleteSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Task detail delete successfully",
    ),
    "taskDetails": MessageLookupByLibrary.simpleMessage("Task Details"),
    "taskDocuments": MessageLookupByLibrary.simpleMessage("Task Documents"),
    "taskHalfDayLeave": MessageLookupByLibrary.simpleMessage("Half-day leave"),
    "taskImages": MessageLookupByLibrary.simpleMessage("Task Images"),
    "taskList": MessageLookupByLibrary.simpleMessage("Task List"),
    "taskPenalties": MessageLookupByLibrary.simpleMessage("Task Penalties"),
    "taskPenalty": MessageLookupByLibrary.simpleMessage("Task Penalty"),
    "taskReminder": MessageLookupByLibrary.simpleMessage("Task Reminder"),
    "taskRescheduled": MessageLookupByLibrary.simpleMessage("Task Rescheduled"),
    "taskRescheduledDesc": m189,
    "taskRescheduledFrom": m190,
    "taskRescheduledFromWithReason": m191,
    "taskRescheduledOn": m192,
    "taskScheduled": MessageLookupByLibrary.simpleMessage("Task Scheduled"),
    "taskScheduledCanceled": MessageLookupByLibrary.simpleMessage(
      "Task canceled successfully",
    ),
    "taskSkipHoliday": MessageLookupByLibrary.simpleMessage("Holiday"),
    "taskSkipOnLeave": MessageLookupByLibrary.simpleMessage("On leave"),
    "taskSkipWeekOff": MessageLookupByLibrary.simpleMessage("Week-off"),
    "taskStatusUpdate": MessageLookupByLibrary.simpleMessage(
      "Task Status Update",
    ),
    "taskStatusUpdated": MessageLookupByLibrary.simpleMessage(
      "Task Status Updated",
    ),
    "taskTitleDesc": MessageLookupByLibrary.simpleMessage("Enter task title"),
    "taskType": MessageLookupByLibrary.simpleMessage("Task Type"),
    "taskTypeTitle": MessageLookupByLibrary.simpleMessage("Task Type :"),
    "taskUpdatedByUser": m193,
    "taskUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Task updated successfully",
    ),
    "tasks": MessageLookupByLibrary.simpleMessage("Tasks and Logs"),
    "tasksAndnlogs": MessageLookupByLibrary.simpleMessage("Tasks And\nLogs"),
    "tasksTitle": MessageLookupByLibrary.simpleMessage("Tasks"),
    "taskslogs": MessageLookupByLibrary.simpleMessage("Tasks/Logs"),
    "template": MessageLookupByLibrary.simpleMessage("Template"),
    "termsAndConditions": MessageLookupByLibrary.simpleMessage(
      "Terms and Conditions",
    ),
    "theEmployeeWasDeletedAfterCompletingJustStatedDataDeletedDayOfMonthOf":
        m194,
    "thePayslipForThisMonthIsNotAvailable":
        MessageLookupByLibrary.simpleMessage(
          "The payslip for this month is not available.",
        ),
    "theUserIsNotCurrentlyJoined": MessageLookupByLibrary.simpleMessage(
      "The user is not currently joined.",
    ),
    "thirtyDays": MessageLookupByLibrary.simpleMessage("30 DAYS"),
    "thisCountryHasNoState": MessageLookupByLibrary.simpleMessage(
      "This country has no state",
    ),
    "thisEmployeeHasNotJoinedYetSoNoSalaryData": m195,
    "thisEmployeeJoinedRecentlySoNoSalaryDataIsAvailable":
        MessageLookupByLibrary.simpleMessage(
          "This employee joined recently, so no salary data is available.",
        ),
    "thisStateHasNoCity": MessageLookupByLibrary.simpleMessage(
      "This state has no city",
    ),
    "thisUserHasNotLoggedInThroughTheApp": MessageLookupByLibrary.simpleMessage(
      "This user has not logged in through the app.",
    ),
    "thu": MessageLookupByLibrary.simpleMessage("Thu"),
    "thursday": MessageLookupByLibrary.simpleMessage("Thursday"),
    "ticketApprovedHistory": MessageLookupByLibrary.simpleMessage("Approved"),
    "ticketApprovedHistoryDesc": m196,
    "ticketApprovedViewOnly": MessageLookupByLibrary.simpleMessage(
      "This ticket has been approved. You can only view the history.",
    ),
    "ticketCreatedHistory": MessageLookupByLibrary.simpleMessage(
      "Ticket Created",
    ),
    "ticketCreatedHistoryDesc": MessageLookupByLibrary.simpleMessage(
      "Ticket has been created.",
    ),
    "ticketEscalatedHistoryDesc": MessageLookupByLibrary.simpleMessage(
      "Ticket has been escalated.",
    ),
    "ticketHistory": MessageLookupByLibrary.simpleMessage("Ticket History"),
    "ticketNo": MessageLookupByLibrary.simpleMessage("Ticket no"),
    "ticketReassignedHistoryDesc": m197,
    "ticketResolvedHistoryDesc": MessageLookupByLibrary.simpleMessage(
      "Ticket has been closed.",
    ),
    "ticketTitle": MessageLookupByLibrary.simpleMessage("Ticket Title"),
    "timeLeft": MessageLookupByLibrary.simpleMessage("Time left"),
    "timeLogs": MessageLookupByLibrary.simpleMessage("Time Logs"),
    "timeoutErrorMessage": MessageLookupByLibrary.simpleMessage(
      "Request timeout! Please try again.",
    ),
    "timezone": MessageLookupByLibrary.simpleMessage("Timezone"),
    "timezoneList": MessageLookupByLibrary.simpleMessage("Timezone List"),
    "title": MessageLookupByLibrary.simpleMessage("Title"),
    "titleMinLengthError": m198,
    "titleMinLengthParam": m199,
    "titleRequiredParam": m200,
    "to": MessageLookupByLibrary.simpleMessage("To"),
    "toChangeTaskStatusPleaseEnsureYouHaveCheckedIn":
        MessageLookupByLibrary.simpleMessage(
          "To change Task Status, please ensure you have checked in first.",
        ),
    "toDate": MessageLookupByLibrary.simpleMessage("To Date"),
    "toDateRequired": MessageLookupByLibrary.simpleMessage(
      "To date is required",
    ),
    "toPayemployee": MessageLookupByLibrary.simpleMessage("To\npay(Employee)"),
    "toTime": MessageLookupByLibrary.simpleMessage("To Time"),
    "toTimeMustBeLaterThanFromTime": MessageLookupByLibrary.simpleMessage(
      "To Time must be later than From Time.",
    ),
    "todate": MessageLookupByLibrary.simpleMessage("ToDate"),
    "today": MessageLookupByLibrary.simpleMessage("Today"),
    "todayEmployees": MessageLookupByLibrary.simpleMessage("Today employees"),
    "todaySchedule": MessageLookupByLibrary.simpleMessage("Today\'s Schedule"),
    "todaySites": MessageLookupByLibrary.simpleMessage("Today sites"),
    "todayTotalShift": MessageLookupByLibrary.simpleMessage(
      "Today Total Shift:",
    ),
    "topic": MessageLookupByLibrary.simpleMessage("Topic"),
    "total": m201,
    "totalDays": MessageLookupByLibrary.simpleMessage("Total Days"),
    "totalDaysData": m202,
    "totalDaysLabel": MessageLookupByLibrary.simpleMessage("TOTAL DAYS"),
    "totalDaysLeaveRequestSubmitted": m203,
    "totalDaysYr": MessageLookupByLibrary.simpleMessage("Total days/yr"),
    "totalEffectiveHours": MessageLookupByLibrary.simpleMessage(
      "Total Effective Hours",
    ),
    "totalEmployees": MessageLookupByLibrary.simpleMessage("Total\nEmployees"),
    "totalGrossTime": MessageLookupByLibrary.simpleMessage("Total Gross Time"),
    "totalHolidays": MessageLookupByLibrary.simpleMessage("Total Holidays"),
    "totalHours": MessageLookupByLibrary.simpleMessage("Total Hours"),
    "totalLeave": MessageLookupByLibrary.simpleMessage("Total Leave"),
    "totalLeaveTypes": MessageLookupByLibrary.simpleMessage(
      "Total leave types",
    ),
    "totalPresentDays": MessageLookupByLibrary.simpleMessage(
      "Total Present Days",
    ),
    "totalSites": MessageLookupByLibrary.simpleMessage("Total Sites"),
    "totalWorkingDays": MessageLookupByLibrary.simpleMessage(
      "Total Working Days",
    ),
    "trackManageYourDuty": MessageLookupByLibrary.simpleMessage(
      "Track & Manage Your Duty",
    ),
    "transactionInvoiceDownloaded": MessageLookupByLibrary.simpleMessage(
      "Transaction invoice downloaded.",
    ),
    "tryAgainButtonLabel": MessageLookupByLibrary.simpleMessage("Try Again"),
    "tue": MessageLookupByLibrary.simpleMessage("Tue"),
    "tuesday": MessageLookupByLibrary.simpleMessage("Tuesday"),
    "twoFactorAuthentication": MessageLookupByLibrary.simpleMessage(
      "Two-Factor Authentication",
    ),
    "twoFactorAuthenticatorHasBeenSetUpSuccessfully":
        MessageLookupByLibrary.simpleMessage(
          "Two-Factor Authenticator has been set up successfully.",
        ),
    "typeSomething": MessageLookupByLibrary.simpleMessage("Type something.."),
    "unableToSubmitSelfiePleaseRetry": MessageLookupByLibrary.simpleMessage(
      "Unable to submit selfie. Please retry.",
    ),
    "unavailableSlots": MessageLookupByLibrary.simpleMessage(
      "Unavailable Slots",
    ),
    "underMaintenanceDescription": MessageLookupByLibrary.simpleMessage(
      "Our platform is currently under maintenance to bring you a better experience. We\'ll be back shortly - thank you for your patience!",
    ),
    "underMaintenanceTitle": MessageLookupByLibrary.simpleMessage(
      "We\'re Improving Things for You!",
    ),
    "unknown": MessageLookupByLibrary.simpleMessage("Unknown"),
    "unknownErrorDescription": MessageLookupByLibrary.simpleMessage(
      "It seems we have faced an error. Don\'t worry we will fix it as soon as possible. We\'ll see you in a moment.",
    ),
    "unknownErrorTitle": MessageLookupByLibrary.simpleMessage(
      "Something went wrong!",
    ),
    "unknownGuard": MessageLookupByLibrary.simpleMessage("Unknown Guard"),
    "unknownLocation": MessageLookupByLibrary.simpleMessage("Unknown location"),
    "unknownSite": MessageLookupByLibrary.simpleMessage("Unknown Site"),
    "unpaid": m204,
    "unpaidLabel": MessageLookupByLibrary.simpleMessage("Unpaid"),
    "unpaidLeave": MessageLookupByLibrary.simpleMessage("Unpaid Leave"),
    "unpaidLeaveCut": MessageLookupByLibrary.simpleMessage("Unpaid Leave Cut"),
    "unpaidLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Unpaid Leave Policy",
    ),
    "update": MessageLookupByLibrary.simpleMessage("Update"),
    "updateAnnouncement": MessageLookupByLibrary.simpleMessage(
      "Update Announcement",
    ),
    "updateAvailableDescription": MessageLookupByLibrary.simpleMessage(
      "We have added lots of new feature and fixed some bugs to make your experience smooth.",
    ),
    "updateAvailableTitle": m205,
    "updateComplaint": MessageLookupByLibrary.simpleMessage("Update Complaint"),
    "updateEmployeeType": MessageLookupByLibrary.simpleMessage(
      "Edit Employee Type",
    ),
    "updateIncidentReport": MessageLookupByLibrary.simpleMessage(
      "Update Incident Report",
    ),
    "updateIncidentReportResponse": MessageLookupByLibrary.simpleMessage(
      "Update Response",
    ),
    "updateLaterButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Update later",
    ),
    "updateNews": MessageLookupByLibrary.simpleMessage("Update News"),
    "updateNoteLabel": MessageLookupByLibrary.simpleMessage("Update Note"),
    "updateNowButtonLabel": MessageLookupByLibrary.simpleMessage("Update Now"),
    "updateReleaseSalary": MessageLookupByLibrary.simpleMessage(
      "Update & Release Salary",
    ),
    "updateSalaryBeforePayroll": MessageLookupByLibrary.simpleMessage(
      "Update the salary package before running payroll",
    ),
    "updateSchedule": MessageLookupByLibrary.simpleMessage("Edit Schedule"),
    "updateStatus": MessageLookupByLibrary.simpleMessage("Update status"),
    "updateTask": MessageLookupByLibrary.simpleMessage("Update Task"),
    "updateVisitorEntry": MessageLookupByLibrary.simpleMessage(
      "Edit Visitor Entry",
    ),
    "updated": MessageLookupByLibrary.simpleMessage("Updated"),
    "updatedDate": MessageLookupByLibrary.simpleMessage("Updated Date"),
    "updatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Updated successfully.",
    ),
    "uploadDocumentImageHint": MessageLookupByLibrary.simpleMessage(
      "Upload document image",
    ),
    "uploadDocuments": MessageLookupByLibrary.simpleMessage("Upload documents"),
    "uploadFile": MessageLookupByLibrary.simpleMessage("Upload File"),
    "uploadFileText": MessageLookupByLibrary.simpleMessage("Upload File"),
    "uploadPdfJpegPngJpgWebpMp4MovOrMkv": MessageLookupByLibrary.simpleMessage(
      "Upload PDF, JPEG, PNG, JPG, WEBP, MP4, MOV or MKV format only.",
    ),
    "uploadedDocument": MessageLookupByLibrary.simpleMessage(
      "Uploaded Document",
    ),
    "uploadedDocuments": MessageLookupByLibrary.simpleMessage(
      "Uploaded Documents",
    ),
    "uploadedStatus": MessageLookupByLibrary.simpleMessage("UPLOADED"),
    "usd": MessageLookupByLibrary.simpleMessage("KWD"),
    "userEmailLabel": MessageLookupByLibrary.simpleMessage("USER EMAIL"),
    "userInformation": MessageLookupByLibrary.simpleMessage("User Information"),
    "userNameLabel": MessageLookupByLibrary.simpleMessage("USER NAME"),
    "userProfile": MessageLookupByLibrary.simpleMessage("User Profile"),
    "userRole": MessageLookupByLibrary.simpleMessage("User Role"),
    "vehicleImageLabel": MessageLookupByLibrary.simpleMessage("Vehicle Image"),
    "vehicleNo": MessageLookupByLibrary.simpleMessage("Vehicle no"),
    "vehicleNumber": MessageLookupByLibrary.simpleMessage("Vehicle Number"),
    "vehicleNumberDetected": m206,
    "vehicleNumberLabel": MessageLookupByLibrary.simpleMessage(
      "Vehicle Number",
    ),
    "vehicleNumberNotDetected": MessageLookupByLibrary.simpleMessage(
      "Could not detect vehicle number. Please enter it manually.",
    ),
    "vehicleType": MessageLookupByLibrary.simpleMessage("Vehicle Type"),
    "vehiclesLabel": MessageLookupByLibrary.simpleMessage("Vehicles"),
    "verified": MessageLookupByLibrary.simpleMessage("Verified"),
    "verify": MessageLookupByLibrary.simpleMessage("Verify"),
    "verifyIdentityForEmployeePasswordTitle":
        MessageLookupByLibrary.simpleMessage("Verify your identity"),
    "verifying": MessageLookupByLibrary.simpleMessage("Verifying"),
    "veryHappy": MessageLookupByLibrary.simpleMessage("Very Happy"),
    "verySad": MessageLookupByLibrary.simpleMessage("Very Sad"),
    "viewAnnouncement": MessageLookupByLibrary.simpleMessage(
      "View Announcement",
    ),
    "viewAttendanceInfo": MessageLookupByLibrary.simpleMessage(
      "View Attendance Info",
    ),
    "viewDetails": MessageLookupByLibrary.simpleMessage("View Details"),
    "viewDetailsTapped": MessageLookupByLibrary.simpleMessage(
      "View details tapped",
    ),
    "viewEmail": MessageLookupByLibrary.simpleMessage("View Email"),
    "viewEmployees": MessageLookupByLibrary.simpleMessage("View employees"),
    "viewHistory": MessageLookupByLibrary.simpleMessage("View History"),
    "viewInfo": MessageLookupByLibrary.simpleMessage("View Info"),
    "viewLabelText": MessageLookupByLibrary.simpleMessage("View"),
    "viewLeaveBalance": MessageLookupByLibrary.simpleMessage(
      "View Leave Balance",
    ),
    "viewMore": MessageLookupByLibrary.simpleMessage("View More"),
    "viewNews": MessageLookupByLibrary.simpleMessage("View News"),
    "viewNoticeRulesFor": m207,
    "viewNotification": MessageLookupByLibrary.simpleMessage(
      "View Notification",
    ),
    "viewPaymentHistory": MessageLookupByLibrary.simpleMessage(
      "View Payment History",
    ),
    "viewPenaltyOption": MessageLookupByLibrary.simpleMessage(
      "View Penalty Option",
    ),
    "viewYourLeaveBalancesAndHistory": MessageLookupByLibrary.simpleMessage(
      "View your leave balances and history",
    ),
    "visibleTo": MessageLookupByLibrary.simpleMessage("Visible To"),
    "visibleToIsRequired": MessageLookupByLibrary.simpleMessage(
      "Visible To is required",
    ),
    "visibleToRequired": MessageLookupByLibrary.simpleMessage("Visible To *"),
    "visitorDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Visitor deleted successfully",
    ),
    "visitorDetail": MessageLookupByLibrary.simpleMessage("Visitor Detail"),
    "visitorDocument": MessageLookupByLibrary.simpleMessage("Visitor Document"),
    "visitorEntrySuccess": MessageLookupByLibrary.simpleMessage(
      "Visitor Added Successfully",
    ),
    "visitorEntryTitle": MessageLookupByLibrary.simpleMessage("Visitor Entry"),
    "visitorIdDetected": MessageLookupByLibrary.simpleMessage(
      "Visitor ID Detected",
    ),
    "visitorIdLabel": MessageLookupByLibrary.simpleMessage("Visitor ID"),
    "visitorList": MessageLookupByLibrary.simpleMessage("Visitor List"),
    "visitorLog": MessageLookupByLibrary.simpleMessage("Visitor"),
    "visitorPassQrScanDesc": MessageLookupByLibrary.simpleMessage(
      "Security employees scan this QR Code to record entry, check-in, or track locations.",
    ),
    "visitorPassQrTitle": MessageLookupByLibrary.simpleMessage(
      "Visitor Pass QR",
    ),
    "visitorQrScanHint": MessageLookupByLibrary.simpleMessage(
      "Align the visitor QR code within the frame",
    ),
    "visitorQrScanTitle": MessageLookupByLibrary.simpleMessage(
      "Scan Visitor QR Code",
    ),
    "visitorScanConfirmTitle": MessageLookupByLibrary.simpleMessage(
      "Confirm Visitor Scan",
    ),
    "visitorScanSuccess": MessageLookupByLibrary.simpleMessage(
      "Visitor scanned successfully",
    ),
    "visitorScreenTitle": MessageLookupByLibrary.simpleMessage("Visitor"),
    "visitorUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Visitor Updated Successfully",
    ),
    "visitornlog": MessageLookupByLibrary.simpleMessage("Visitor\nLog"),
    "waivePenalty": MessageLookupByLibrary.simpleMessage("Waive Penalty"),
    "warning": MessageLookupByLibrary.simpleMessage("Warning"),
    "wed": MessageLookupByLibrary.simpleMessage("Wed"),
    "wednesday": MessageLookupByLibrary.simpleMessage("Wednesday"),
    "weekOff": MessageLookupByLibrary.simpleMessage("Week Off"),
    "weekOffDaysMax": MessageLookupByLibrary.simpleMessage(
      "You can select up to 5 week off days",
    ),
    "weekly": MessageLookupByLibrary.simpleMessage("Weekly"),
    "weeklySchedule": MessageLookupByLibrary.simpleMessage("Weekly Schedule"),
    "weight": MessageLookupByLibrary.simpleMessage("Weight (in kg)"),
    "weightFormat": MessageLookupByLibrary.simpleMessage(
      "Enter a valid weight up to 500 kg",
    ),
    "welcome": MessageLookupByLibrary.simpleMessage("Welcome,"),
    "whenSomeoneCreatesANewSupportTicketItWillAppear":
        MessageLookupByLibrary.simpleMessage(
          "When someone creates a new support ticket, it will appear here.",
        ),
    "whoopsThisInformationIsNotAvailableForAMoment":
        MessageLookupByLibrary.simpleMessage(
          "Whoops ... This information is not available for a moment",
        ),
    "workLocation": MessageLookupByLibrary.simpleMessage("Work Location"),
    "writeFeedbackPlaceholder": MessageLookupByLibrary.simpleMessage(
      "Write your feedback here...",
    ),
    "writeMessage": MessageLookupByLibrary.simpleMessage("Write Message"),
    "year": MessageLookupByLibrary.simpleMessage("Year"),
    "yesLabel": MessageLookupByLibrary.simpleMessage("Yes"),
    "yesRelease": MessageLookupByLibrary.simpleMessage("Yes, release"),
    "yesterday": MessageLookupByLibrary.simpleMessage("Yesterday"),
    "you": MessageLookupByLibrary.simpleMessage("you"),
    "youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain":
        MessageLookupByLibrary.simpleMessage(
          "You already checked in recently. Please wait before scanning again.",
        ),
    "youAreOutsideTheAllowedSiteLocationRadiusForSelfie":
        MessageLookupByLibrary.simpleMessage(
          "You are outside the allowed site location radius for selfie verification.",
        ),
    "youAreRequestingFor": MessageLookupByLibrary.simpleMessage(
      "You are requesting for ",
    ),
    "youCannotActiveRunningOrPastSchedules":
        MessageLookupByLibrary.simpleMessage(
          "You cannot active running or past schedules.",
        ),
    "youCannotCancelRunningOrPastSchedules":
        MessageLookupByLibrary.simpleMessage(
          "You cannot cancel running or past schedules.",
        ),
    "youCannotEditRunningOrPastSchedules": MessageLookupByLibrary.simpleMessage(
      "You cannot edit running or past schedules.",
    ),
    "youDoNotHaveAnActiveScheduleAtTheMoment": MessageLookupByLibrary.simpleMessage(
      "You do not have an active schedule at the moment, so check-in is not allowed.",
    ),
    "youDontHavePermissionToAccessThisPage": MessageLookupByLibrary.simpleMessage(
      "You do not have permission to access this screen. Please contact your administrator for permission.",
    ),
    "youHaveSuccessfullyEnabledTwoFactorAuthenticatorForYourAccount":
        MessageLookupByLibrary.simpleMessage(
          "You have successfully enabled two-factor authenticator for your account.",
        ),
    "youMustCheckInFirstBeforeYouCanAddA": MessageLookupByLibrary.simpleMessage(
      "You must check in first before you can add a visitor entry.",
    ),
    "yourAccountDeletionRequestHasBeenApproved":
        MessageLookupByLibrary.simpleMessage(
          "Your account deletion request has been approved.",
        ),
    "yourAccountDeletionRequestHasBeenRejected":
        MessageLookupByLibrary.simpleMessage(
          "Your account deletion request has been rejected.",
        ),
    "yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate":
        MessageLookupByLibrary.simpleMessage(
          "Your account is currently inactive. Please contact support to reactivate your account or for further assistance",
        ),
    "yourComplaint": MessageLookupByLibrary.simpleMessage("your complaint"),
    "yourComplaintSubjectHasBeenEscalatedToHigherAuthorityBy": m208,
    "yourEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Your E-Mail Address",
    ),
    "yourSmartSecurityCompanion": MessageLookupByLibrary.simpleMessage(
      "Your Smart Security Companion",
    ),
    "yourSupervisor": MessageLookupByLibrary.simpleMessage("your supervisor"),
    "zeroLeaveBalance": MessageLookupByLibrary.simpleMessage(
      "This employee has no leave balance available.",
    ),
    "zipCode": MessageLookupByLibrary.simpleMessage("Zip Code"),
  };
}
