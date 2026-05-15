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

  static String m0(fromStatus, toStatus) =>
      "A reply was added and status changed from ${fromStatus} to ${toStatus}.";

  static String m1(accountNumber) => "Acc: ${accountNumber}";

  static String m2(accountHolderName) => "Name: ${accountHolderName}";

  static String m3(value) => "Are you sure want to ${value}?";

  static String m4(name) => "Approved by ${name}";

  static String m5(senderName, taskTitle, taskDescription, schedulingDate) =>
      "${senderName} has assigned the task ${taskTitle} to you — ${taskDescription} on ${schedulingDate}.";

  static String m6(guardName) => "Assigned to: ${guardName}";

  static String m7(count) => "Attachments (${count})";

  static String m8(bankName) => "Bank: ${bankName}";

  static String m9(basicWage) => "Basic Wage: ${basicWage}";

  static String m10(bonus) => "Bonus: ${bonus}";

  static String m11(value) =>
      "Are you sure you want to ${value} this schedule?";

  static String m12(compsOff) => "Comp offs: ${compsOff}";

  static String m13(actionAssignName) =>
      "Complaint was reassigned to ${actionAssignName}.";

  static String m14(actionAssignName) =>
      "Complaint was submitted and assigned to ${actionAssignName} for review.";

  static String m15(consumed) => "${consumed} Consumed";

  static String m16(name) => "Created by ${name}";

  static String m17(name) => "You can not change ${name} from date.";

  static String m18(deduction) => "Deduction: ${deduction}";

  static String m19(count) => "You can select a maximum of ${count} files.";

  static String m20(size) =>
      "Some files were not added because they exceeded the maximum size of ${size} MB.";

  static String m21(floaterLeave) => "Floater Leaves: ${floaterLeave}";

  static String m22(deleteDate, joinDate) =>
      "The employee was remove on ${deleteDate}, before their joining date of ${joinDate}.";

  static String m23(guardName) => "${guardName} Employee";

  static String m24(approvedByName) =>
      "Your leave has been approved by ${approvedByName}.";

  static String m25(senderName, totalDays) =>
      "${senderName} has applied leave on Your behalf for ${totalDays} days.";

  static String m26(rejectedByName) =>
      "Your leave has been Rejected by ${rejectedByName}.";

  static String m27(senderName, totalDays) =>
      "${senderName} has submitted a leave request for ${totalDays} days.";

  static String m28(date) => "Leave requested on ${date}";

  static String m29(leaveType) => "${leaveType} Balance";

  static String m30(title) =>
      "${title} not available at the moment. Please check back later.";

  static String m31(maxLength) =>
      "Maximum ${maxLength} characters only allowed.";

  static String m32(minLength) => "Minimum ${minLength} characters required.";

  static String m33(moduleType) => "Module Type: ${moduleType}";

  static String m34(netSalary) => "Net Salary: ${netSalary}";

  static String m35(overtime) => "Overtime: ${overtime}";

  static String m36(overtimeMinutes) => " (${overtimeMinutes})";

  static String m37(paid) => "Paid: ${paid}";

  static String m38(perDay) => "(Per Day: ${perDay})";

  static String m39(permissionName) =>
      "You have denied the ${permissionName} permission. Please go to device settings to enable ${permissionName} permissions.";

  static String m40(permissionName) =>
      "It looks like ${permissionName} access has been permanently disabled. Please go to your device settings to manually enable ${permissionName} permissions.";

  static String m41(title) => "Please enter your ${title}";

  static String m42(value) => "Please select ${value}";

  static String m43(presentDaysWage) => "Present Days Wage: ${presentDaysWage}";

  static String m44(totalPresentDays) => "(${totalPresentDays} days)";

  static String m45(senderName, complainsSubject) =>
      "${senderName} raised a complaint titled ${complainsSubject}. Please review it.";

  static String m46(rejectionReason) => "Reason: ${rejectionReason}";

  static String m47(rejectionReason) => "Rejected: ${rejectionReason}";

  static String m48(count) => "Reply Attachments (${count})";

  static String m49(seconds) => "${seconds} seconds";

  static String m50(fromDate, toDate) =>
      "A new scheduling has been assigned to you from ${fromDate} to ${toDate}.";

  static String m51(senderName, message, fullAddress) =>
      "SOS Alert from ${senderName}: ${message} — Please respond immediately at ${fullAddress}.";

  static String m52(fromStatus, toStatus) =>
      "Status changed from ${fromStatus} to ${toStatus}.";

  static String m53(senderName, supportTicketDetailsSubject) =>
      "A new support ticket has been created by ${senderName}: ${supportTicketDetailsSubject}. Please review.";

  static String m54(supportTicketDetailsSubject, senderName) =>
      "Support ticket ${supportTicketDetailsSubject} from \$${senderName} has been closed.";

  static String m55(swiftCode) => "IBAN: ${swiftCode}";

  static String m56(taskTitle, statusTextName, senderName) =>
      "Task ${taskTitle} updated to ${statusTextName} by ${senderName}.";

  static String m57(deletedDayOfMonth, salarySettingDays) =>
      "The employee was deleted after completing just ${deletedDayOfMonth} of the minimum ${salarySettingDays} working days needed for salary eligibility.";

  static String m58(joiningDate) =>
      "This employee\'s joining date is ${joiningDate}, so no salary data is available.";

  static String m59(total) => "Total: ${total}";

  static String m60(totalDays) => "Total Days: ${totalDays}";

  static String m61(senderName, totalDays) =>
      "${senderName} has submitted a leave request for ${totalDays} days. Please review the request and take appropriate action.";

  static String m62(unpaid) => "Unpaid: ${unpaid}";

  static String m63(version) => "v${version} Available!";

  final messages = _notInlinedMessages(_notInlinedMessages);
  static Map<String, Function> _notInlinedMessages(_) => <String, Function>{
    "aNewReplyWasAdded": MessageLookupByLibrary.simpleMessage(
      "A new reply was added.",
    ),
    "aReplyWasAddedAndStatusChangedFromFromStatusToToStatus": m0,
    "account": m1,
    "accountDetails": MessageLookupByLibrary.simpleMessage("Account Details"),
    "accountHolder": MessageLookupByLibrary.simpleMessage(
      "Account Holder Name",
    ),
    "accountHolderName": MessageLookupByLibrary.simpleMessage(
      "Account Holder Name",
    ),
    "accountName": m2,
    "accountNo": MessageLookupByLibrary.simpleMessage("Account No"),
    "accountNumber": MessageLookupByLibrary.simpleMessage("Account Number"),
    "accountStatus": MessageLookupByLibrary.simpleMessage("Account Status"),
    "accountVerification": MessageLookupByLibrary.simpleMessage(
      "Account Verification",
    ),
    "accruedSoFar": MessageLookupByLibrary.simpleMessage("Accrued so far"),
    "active": MessageLookupByLibrary.simpleMessage("Active"),
    "activeGuard": MessageLookupByLibrary.simpleMessage("Active Employee"),
    "activeGuardDesc": MessageLookupByLibrary.simpleMessage(
      "Please active the employee in order to delete",
    ),
    "activeGuardTypeTitle": MessageLookupByLibrary.simpleMessage(
      "Active Employee Type",
    ),
    "activeInactiveGuardDesc": m3,
    "activeRole": MessageLookupByLibrary.simpleMessage("Active Role"),
    "activeRoleDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to active role?",
    ),
    "activeShift": MessageLookupByLibrary.simpleMessage("Active Shift"),
    "activeSite": MessageLookupByLibrary.simpleMessage("Active Site"),
    "activeSupervisor": MessageLookupByLibrary.simpleMessage(
      "Active Supervisor",
    ),
    "activeThisGuard": MessageLookupByLibrary.simpleMessage(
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
    "addAttendance": MessageLookupByLibrary.simpleMessage("Add Attendance"),
    "addGuard": MessageLookupByLibrary.simpleMessage("Add Employee"),
    "addGuardDesc": MessageLookupByLibrary.simpleMessage(
      "Add employee using the bottom right button.",
    ),
    "addGuardTypeUsingTheBottomRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Add employee type using the bottom right button.",
        ),
    "addHoliday": MessageLookupByLibrary.simpleMessage("Add Holiday"),
    "addHolidayUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add holiday using the bottom right button.",
    ),
    "addInstruction": MessageLookupByLibrary.simpleMessage("Add Instruction"),
    "addInstructionText": MessageLookupByLibrary.simpleMessage(
      "Add Instruction Using The Bottom Right Button",
    ),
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
    "addNoteDes": MessageLookupByLibrary.simpleMessage(
      "Add mark or note using the bottom right button.",
    ),
    "addPayroll": MessageLookupByLibrary.simpleMessage("Add Payroll"),
    "addPayrollDesc": MessageLookupByLibrary.simpleMessage(
      "Add payroll using the bottom right button.",
    ),
    "addPolicy": MessageLookupByLibrary.simpleMessage("Add policy"),
    "addRole": MessageLookupByLibrary.simpleMessage("Add Role"),
    "addRoleUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add role using the bottom right button.",
    ),
    "addSchedule": MessageLookupByLibrary.simpleMessage("Add Schedule"),
    "addShifting": MessageLookupByLibrary.simpleMessage("Add Shifting"),
    "addShiftingUsingTheBottomRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Add shifting using the bottom right button.",
        ),
    "addSite": MessageLookupByLibrary.simpleMessage("Add Site"),
    "addSiteUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add site using the bottom right button.",
    ),
    "addSupervisor": MessageLookupByLibrary.simpleMessage("Add Supervisor"),
    "addTask": MessageLookupByLibrary.simpleMessage("Add Task"),
    "addTaskDesc": MessageLookupByLibrary.simpleMessage(
      "Add task using the bottom right button.",
    ),
    "addVisitorEntry": MessageLookupByLibrary.simpleMessage(
      "Add Visitor Entry",
    ),
    "addVisitorUsingBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add visitor using the bottom right button.",
    ),
    "address": MessageLookupByLibrary.simpleMessage("Address"),
    "addressDetails": MessageLookupByLibrary.simpleMessage("Address Details"),
    "addressLabel": MessageLookupByLibrary.simpleMessage("Address"),
    "admin": MessageLookupByLibrary.simpleMessage("Admin"),
    "afternoon": MessageLookupByLibrary.simpleMessage("Afternoon"),
    "all": MessageLookupByLibrary.simpleMessage("All"),
    "allAmountsDisplayedInThisPayslipAreIn":
        MessageLookupByLibrary.simpleMessage(
          "All amounts displayed in this payslip are in",
        ),
    "allNotificationDeleteSuccessfully": MessageLookupByLibrary.simpleMessage(
      "All notification delete successfully",
    ),
    "allNotificationReadSuccessfully": MessageLookupByLibrary.simpleMessage(
      "All notification read successfully",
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
    "apply": MessageLookupByLibrary.simpleMessage("Apply"),
    "applyForYourNextLeaveHere": MessageLookupByLibrary.simpleMessage(
      "Apply for your next leave here",
    ),
    "applyLeave": MessageLookupByLibrary.simpleMessage("Apply Leave"),
    "applynleave": MessageLookupByLibrary.simpleMessage("Apply\nLeave"),
    "approve": MessageLookupByLibrary.simpleMessage("Approve"),
    "approveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to approve this leave?",
    ),
    "approveLeave": MessageLookupByLibrary.simpleMessage("Approve Leave"),
    "approved": MessageLookupByLibrary.simpleMessage("approved"),
    "approvedBy": m4,
    "approvedDate": MessageLookupByLibrary.simpleMessage("Approved Date"),
    "april": MessageLookupByLibrary.simpleMessage("April"),
    "areYouSureWantToActiveGuardTypeDesc": MessageLookupByLibrary.simpleMessage(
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
    "areYouSureWantToInactiveGuardTypeDesc":
        MessageLookupByLibrary.simpleMessage(
          "Are you sure want to inactive employee type?",
        ),
    "areYouSureYouWantToCancelThisLeave": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to cancel this leave?",
    ),
    "areYouSureYouWantToCloseThisTicket": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to close this ticket?",
    ),
    "areYouSureYouWantToDeactiveAccount": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to deactive account?",
    ),
    "areYouSureYouWantToRejectTheLeaveIf": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to reject the leave? If so, please give a valid reason.",
    ),
    "arrival": MessageLookupByLibrary.simpleMessage("ARRIVAL"),
    "assignGuard": MessageLookupByLibrary.simpleMessage("Assign Employee"),
    "assignGuardScheduling": MessageLookupByLibrary.simpleMessage(
      "Assign Employee (Scheduling)",
    ),
    "assignedTheTask": m5,
    "assignedTo": m6,
    "attach": MessageLookupByLibrary.simpleMessage("Attach"),
    "attachNotesAndDocuments": MessageLookupByLibrary.simpleMessage(
      "Attach Notes and Documents",
    ),
    "attachedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attached successfully",
    ),
    "attachments": m7,
    "attendance": MessageLookupByLibrary.simpleMessage("Attendance"),
    "attendanceAlert": MessageLookupByLibrary.simpleMessage("Attendance Alert"),
    "attendanceDays": MessageLookupByLibrary.simpleMessage("Attendance Days"),
    "attendanceDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attendance deleted successfully.",
    ),
    "attendanceInfo": MessageLookupByLibrary.simpleMessage("Attendance Info"),
    "attendanceRecorded": MessageLookupByLibrary.simpleMessage(
      "Your attendance has been recorded successfully.",
    ),
    "attendanceUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attendance updated successfully.",
    ),
    "attendanceWarning": MessageLookupByLibrary.simpleMessage(
      "Please upload your attendance image within 5 minutes. If not uploaded, the system will mark you absent automatically.",
    ),
    "august": MessageLookupByLibrary.simpleMessage("August"),
    "autoEscalatedToCompany": MessageLookupByLibrary.simpleMessage(
      "Auto Escalated to Company",
    ),
    "availabilitySetting": MessageLookupByLibrary.simpleMessage(
      "Availability Setting",
    ),
    "availabilitySettingUpdatedSuccessfully":
        MessageLookupByLibrary.simpleMessage(
          "Availability setting updated successfully.",
        ),
    "available": MessageLookupByLibrary.simpleMessage("Available"),
    "availableSlots": MessageLookupByLibrary.simpleMessage("Available Slots"),
    "backToHome": MessageLookupByLibrary.simpleMessage("Back to Home"),
    "bankAccountHolderName": MessageLookupByLibrary.simpleMessage(
      "Account Holder Name",
    ),
    "bankAccountName": m8,
    "bankAccountNumber": MessageLookupByLibrary.simpleMessage(
      "Bank Account Number",
    ),
    "bankDetails": MessageLookupByLibrary.simpleMessage("Bank Details"),
    "bankDetailsNextLineTitle": MessageLookupByLibrary.simpleMessage(
      "Bank \nDetails",
    ),
    "bankDetailsTitle": MessageLookupByLibrary.simpleMessage("Bank Details"),
    "bankName": MessageLookupByLibrary.simpleMessage("Bank Name"),
    "bankNameTitle": MessageLookupByLibrary.simpleMessage("Bank Name"),
    "bankSwiftCode": MessageLookupByLibrary.simpleMessage("Bank IBAN Code"),
    "bankTransfer": MessageLookupByLibrary.simpleMessage("Bank\nTransfer"),
    "basicWage": MessageLookupByLibrary.simpleMessage("Basic Wage"),
    "basicWageData": m9,
    "basicWageTitle": MessageLookupByLibrary.simpleMessage("Basic Wage"),
    "bonus": MessageLookupByLibrary.simpleMessage("Bonus"),
    "bonusAndOvertime": MessageLookupByLibrary.simpleMessage(
      "Bonus and \nOvertime",
    ),
    "bonusAndOvertimeTitle": MessageLookupByLibrary.simpleMessage(
      "Bonus and Overtime",
    ),
    "bonusData": m10,
    "camera": MessageLookupByLibrary.simpleMessage("Camera"),
    "cameraPermissionLabel": MessageLookupByLibrary.simpleMessage("Camera"),
    "cameraPermissionRequired": MessageLookupByLibrary.simpleMessage(
      "Camera permission is required to scan QR codes",
    ),
    "cancel": MessageLookupByLibrary.simpleMessage("Cancel"),
    "cancelLeave": MessageLookupByLibrary.simpleMessage("Cancel Leave"),
    "cancelScheduleDesc": m11,
    "canceled": MessageLookupByLibrary.simpleMessage("CANCELED"),
    "cancelled": MessageLookupByLibrary.simpleMessage("Cancelled"),
    "cancelledLeave": MessageLookupByLibrary.simpleMessage("Cancelled Leave"),
    "captureSelfie": MessageLookupByLibrary.simpleMessage("Capture Selfie"),
    "changeLanguage": MessageLookupByLibrary.simpleMessage("Change Language"),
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
    "changeTheme": MessageLookupByLibrary.simpleMessage("Change Theme"),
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
    "cleaningMaintenance": MessageLookupByLibrary.simpleMessage(
      "Cleaning & Maintenance",
    ),
    "clearFilters": MessageLookupByLibrary.simpleMessage("Clear Filters"),
    "clockIn": MessageLookupByLibrary.simpleMessage("CLOCK IN"),
    "clockInAndOutWithPrecisionManageYourDailyShifts":
        MessageLookupByLibrary.simpleMessage(
          "Clock in and out with precision, manage your daily shifts, and maintain a flawless attendance record with real-time GPS.",
        ),
    "clockOut": MessageLookupByLibrary.simpleMessage("CLOCK OUT"),
    "close": MessageLookupByLibrary.simpleMessage("Close"),
    "closed": MessageLookupByLibrary.simpleMessage("Closed"),
    "commonSetting": MessageLookupByLibrary.simpleMessage("Common Setting"),
    "compOff": MessageLookupByLibrary.simpleMessage("Comp Off"),
    "compOffPolicy": MessageLookupByLibrary.simpleMessage(
      "Comp Off Leave Policy",
    ),
    "compOffs": MessageLookupByLibrary.simpleMessage("Comp Off Leave"),
    "compOffsData": m12,
    "companyLogo": MessageLookupByLibrary.simpleMessage(
      "Company Logo (upload only svg image)",
    ),
    "companyManagement": MessageLookupByLibrary.simpleMessage(
      "Company Management",
    ),
    "companyName": MessageLookupByLibrary.simpleMessage("Company Name"),
    "companyReply": MessageLookupByLibrary.simpleMessage("Company\'s Reply"),
    "companySettings": MessageLookupByLibrary.simpleMessage("Company Settings"),
    "companySettingsUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Company settings updated successfully",
    ),
    "complainDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Complain deleted successfully.",
    ),
    "complainEscalated": MessageLookupByLibrary.simpleMessage(
      "Complain Escalated",
    ),
    "complainReply": MessageLookupByLibrary.simpleMessage("Complain Reply"),
    "complainStatusUpdate": MessageLookupByLibrary.simpleMessage(
      "Complain Status Update",
    ),
    "complaintAdded": MessageLookupByLibrary.simpleMessage("Complaint Raised"),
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
    "complaintHistory": MessageLookupByLibrary.simpleMessage(
      "Complaint history",
    ),
    "complaintList": MessageLookupByLibrary.simpleMessage("Complaint List"),
    "complaintReplyAndStatusUpdate": MessageLookupByLibrary.simpleMessage(
      "Complaint Reply and Status Update",
    ),
    "complaintStatus": MessageLookupByLibrary.simpleMessage("Complaint Status"),
    "complaintUpdated": MessageLookupByLibrary.simpleMessage(
      "Complaint Updated",
    ),
    "complaintUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Complaint updated successfully",
    ),
    "complaintWasAutomaticallyEscalatedToTheCompany":
        MessageLookupByLibrary.simpleMessage(
          "Complaint was automatically escalated to the company.",
        ),
    "complaintWasDeleted": MessageLookupByLibrary.simpleMessage(
      "Complaint was deleted.",
    ),
    "complaintWasReassignedToActionAssignName": m13,
    "complaintWasSubmittedAndAssignedToActionAssignNameForReview": m14,
    "complaintWasSubmittedAndIsWaitingForReview":
        MessageLookupByLibrary.simpleMessage(
          "Complaint was submitted and is waiting for review.",
        ),
    "complaints": MessageLookupByLibrary.simpleMessage("Complaints"),
    "complete": MessageLookupByLibrary.simpleMessage("Complete"),
    "confirmPasswordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your confirm password...",
    ),
    "confirmPasswordFieldLabel": MessageLookupByLibrary.simpleMessage(
      "Confirm Password",
    ),
    "consumed": m15,
    "consumedTitle": MessageLookupByLibrary.simpleMessage("Consumed"),
    "continueButtonLabel": MessageLookupByLibrary.simpleMessage("Continue"),
    "continueLabel": MessageLookupByLibrary.simpleMessage("Continue"),
    "continueLoginButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Continue Login",
    ),
    "coordinates": MessageLookupByLibrary.simpleMessage("Coordinates"),
    "copiedToClipboardHint": MessageLookupByLibrary.simpleMessage(
      "Copied to Clipboard",
    ),
    "country": MessageLookupByLibrary.simpleMessage("Country"),
    "countryList": MessageLookupByLibrary.simpleMessage("Country List"),
    "create": MessageLookupByLibrary.simpleMessage("Create"),
    "createGuardType": MessageLookupByLibrary.simpleMessage(
      "Add Employee Type",
    ),
    "createNewTicket": MessageLookupByLibrary.simpleMessage(
      "Create New Ticket",
    ),
    "createPaySlip": MessageLookupByLibrary.simpleMessage("Create Pay Slip"),
    "createShifting": MessageLookupByLibrary.simpleMessage("Create Shifting"),
    "createSiteList": MessageLookupByLibrary.simpleMessage("Create Site List"),
    "createdAt": MessageLookupByLibrary.simpleMessage("Created At"),
    "createdBy": m16,
    "currentPasswordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your current password...",
    ),
    "currentPasswordFieldLabel": MessageLookupByLibrary.simpleMessage(
      "Current Password",
    ),
    "custom": MessageLookupByLibrary.simpleMessage("Custom"),
    "daily": MessageLookupByLibrary.simpleMessage("Daily"),
    "darkMode": MessageLookupByLibrary.simpleMessage("Dark Mode"),
    "dataNotFound": MessageLookupByLibrary.simpleMessage("Data Not Found"),
    "date": MessageLookupByLibrary.simpleMessage("Date"),
    "dateJoined": MessageLookupByLibrary.simpleMessage("Date Joined"),
    "dateNotChangeText": m17,
    "dateOfBirth": MessageLookupByLibrary.simpleMessage("Date of Birth"),
    "dateRange": MessageLookupByLibrary.simpleMessage("Date Range"),
    "day": MessageLookupByLibrary.simpleMessage("day"),
    "daynavailable": MessageLookupByLibrary.simpleMessage("day\navailable"),
    "days": MessageLookupByLibrary.simpleMessage("days"),
    "daysOf": MessageLookupByLibrary.simpleMessage("day/s of"),
    "daysOff": MessageLookupByLibrary.simpleMessage("days off"),
    "daysSelected": MessageLookupByLibrary.simpleMessage("days selected"),
    "deactiveAccount": MessageLookupByLibrary.simpleMessage("Deactive Account"),
    "december": MessageLookupByLibrary.simpleMessage("December"),
    "deduction": m18,
    "delete": MessageLookupByLibrary.simpleMessage("Delete"),
    "deleteAllLabel": MessageLookupByLibrary.simpleMessage("Delete All"),
    "deleteDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete?",
    ),
    "deleteScheduleSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Delete schedule successfully.",
    ),
    "deleteallValue": MessageLookupByLibrary.simpleMessage("deleteAll"),
    "department": MessageLookupByLibrary.simpleMessage("Department"),
    "describeYourLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Describe your leave policy",
    ),
    "describeYourLegalData": MessageLookupByLibrary.simpleMessage(
      "Describe your legal data",
    ),
    "description": MessageLookupByLibrary.simpleMessage("Description"),
    "didntReceivedCode": MessageLookupByLibrary.simpleMessage(
      "Didn’t receive code?",
    ),
    "displayName": MessageLookupByLibrary.simpleMessage("Display Name"),
    "documents": MessageLookupByLibrary.simpleMessage("Documents"),
    "download": MessageLookupByLibrary.simpleMessage("Download"),
    "downloadFailed": MessageLookupByLibrary.simpleMessage("Download failed."),
    "downloadPaySlip": MessageLookupByLibrary.simpleMessage(
      "Download Pay Slip",
    ),
    "duplicateCheckIn": MessageLookupByLibrary.simpleMessage(
      "You already checked in recently. Please wait before scanning again.",
    ),
    "dutyType": MessageLookupByLibrary.simpleMessage("Duty Type"),
    "earning": MessageLookupByLibrary.simpleMessage("Earning"),
    "earnings": MessageLookupByLibrary.simpleMessage("Earnings"),
    "edit": MessageLookupByLibrary.simpleMessage("Edit"),
    "editDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to edit?",
    ),
    "editGuard": MessageLookupByLibrary.simpleMessage("Edit Employee"),
    "editInstruction": MessageLookupByLibrary.simpleMessage("Edit Instruction"),
    "editLeave": MessageLookupByLibrary.simpleMessage("Edit leave"),
    "editMarkOrNote": MessageLookupByLibrary.simpleMessage("Edit Mark or Note"),
    "editPayroll": MessageLookupByLibrary.simpleMessage("Edit Payroll"),
    "editProfile": MessageLookupByLibrary.simpleMessage("Edit Profile"),
    "editProfilePicture": MessageLookupByLibrary.simpleMessage(
      "Edit Profile Picture",
    ),
    "editRole": MessageLookupByLibrary.simpleMessage("Edit Role"),
    "editScheduleErrorDes": MessageLookupByLibrary.simpleMessage(
      "You can not edit schedule after To date is past date.",
    ),
    "editShifting": MessageLookupByLibrary.simpleMessage("Edit Shifting"),
    "editSite": MessageLookupByLibrary.simpleMessage("Edit Site"),
    "editSuccessful": MessageLookupByLibrary.simpleMessage("Edit Successful"),
    "editSupervisor": MessageLookupByLibrary.simpleMessage("Edit Supervisor"),
    "editTask": MessageLookupByLibrary.simpleMessage("Edit Task"),
    "effectiveHours": MessageLookupByLibrary.simpleMessage("Effective hours"),
    "egBikeCar": MessageLookupByLibrary.simpleMessage("e.g., Bike, Car"),
    "egMh12ab1234": MessageLookupByLibrary.simpleMessage("e.g., MH12AB1234"),
    "email": MessageLookupByLibrary.simpleMessage("Email"),
    "emailAddress": MessageLookupByLibrary.simpleMessage("Email Address"),
    "emailAddressTitle": MessageLookupByLibrary.simpleMessage("E-Mail Address"),
    "emailCannotBeEmpty": MessageLookupByLibrary.simpleMessage(
      "Email cannot be empty",
    ),
    "emailFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your email address...",
    ),
    "emailMobileTitle": MessageLookupByLibrary.simpleMessage("E-Mail / Mobile"),
    "emailPhoneNumberHint": MessageLookupByLibrary.simpleMessage(
      "Enter Email / Mobile Number",
    ),
    "emailSent": MessageLookupByLibrary.simpleMessage("Email Sent"),
    "emergency": MessageLookupByLibrary.simpleMessage("Emergency"),
    "emergencyNote": MessageLookupByLibrary.simpleMessage("Emergency Note"),
    "empNumber": MessageLookupByLibrary.simpleMessage("EMP Number"),
    "emptyGuardDescription": MessageLookupByLibrary.simpleMessage(
      "Please add employees",
    ),
    "emptyGuardTitle": MessageLookupByLibrary.simpleMessage(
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
    "endDate": MessageLookupByLibrary.simpleMessage("End Date"),
    "endDateCannotBeEarlierThanStartDate": MessageLookupByLibrary.simpleMessage(
      "End date cannot be earlier than Start date",
    ),
    "endDateTitle": MessageLookupByLibrary.simpleMessage("End Date :"),
    "endUserLicense": MessageLookupByLibrary.simpleMessage("End User License"),
    "enterEmployeeId": MessageLookupByLibrary.simpleMessage(
      "Enter Employee ID",
    ),
    "enterFirstName": MessageLookupByLibrary.simpleMessage("Enter full name"),
    "enterFullName": MessageLookupByLibrary.simpleMessage("Enter full name"),
    "enterGuardType": MessageLookupByLibrary.simpleMessage(
      "Enter Employee Type",
    ),
    "enterHeight": MessageLookupByLibrary.simpleMessage("Enter Height"),
    "enterLastName": MessageLookupByLibrary.simpleMessage("Enter last name"),
    "enterMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Enter mobile number",
    ),
    "enterNotes": MessageLookupByLibrary.simpleMessage("Enter Notes"),
    "enterPassword": MessageLookupByLibrary.simpleMessage("Enter Password"),
    "enterPasswordLeaveEmptyIfUnchanged": MessageLookupByLibrary.simpleMessage(
      "Enter password (leave empty if unchanged)",
    ),
    "enterPurpose": MessageLookupByLibrary.simpleMessage("Enter purpose"),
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
    "evening": MessageLookupByLibrary.simpleMessage("Evening"),
    "exNeedToAttendAFamilyFunction": MessageLookupByLibrary.simpleMessage(
      "Ex: Need to attend a family function",
    ),
    "failedToLoadPdf": MessageLookupByLibrary.simpleMessage(
      "Failed to load PDF",
    ),
    "february": MessageLookupByLibrary.simpleMessage("February"),
    "female": MessageLookupByLibrary.simpleMessage("Female"),
    "fileCountLimit": m19,
    "fileSizeLimit": m20,
    "filesUnsupportedTypeDesc": MessageLookupByLibrary.simpleMessage(
      "Some files were not added because they are of unsupported type.",
    ),
    "filter": MessageLookupByLibrary.simpleMessage("Filter"),
    "firstHalf": MessageLookupByLibrary.simpleMessage("First Half"),
    "firstName": MessageLookupByLibrary.simpleMessage("First Name"),
    "floaterLeave": MessageLookupByLibrary.simpleMessage("Floater Leave"),
    "floaterLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Floater Leave Policy",
    ),
    "floaterLeaves": m21,
    "forgotPassword": MessageLookupByLibrary.simpleMessage("Forgot Password?"),
    "forgotPasswordScreenDescription": MessageLookupByLibrary.simpleMessage(
      "Get reset link with your email or mobile",
    ),
    "forgotPasswordScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Forgot Password",
    ),
    "fri": MessageLookupByLibrary.simpleMessage("Fri"),
    "friday": MessageLookupByLibrary.simpleMessage("Friday"),
    "from": MessageLookupByLibrary.simpleMessage("From"),
    "fromAndToTimeCannotBeTheSame": MessageLookupByLibrary.simpleMessage(
      "From and To time cannot be the same.",
    ),
    "fromDate": MessageLookupByLibrary.simpleMessage("From Date"),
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
    "getStarted": MessageLookupByLibrary.simpleMessage("Get Started"),
    "goBack": MessageLookupByLibrary.simpleMessage("Go back"),
    "grossHours": MessageLookupByLibrary.simpleMessage("Gross hours"),
    "grossWage": MessageLookupByLibrary.simpleMessage("Gross Wage"),
    "grossWageTitle": MessageLookupByLibrary.simpleMessage("Gross Wage"),
    "guard": MessageLookupByLibrary.simpleMessage("Employee"),
    "guardAttachDocument": MessageLookupByLibrary.simpleMessage(
      "Employee Attach Document",
    ),
    "guardComplaint": MessageLookupByLibrary.simpleMessage(
      "Employee Complaint",
    ),
    "guardCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee created successfully.",
    ),
    "guardDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee deleted successfully.",
    ),
    "guardDetails": MessageLookupByLibrary.simpleMessage("Employee Details"),
    "guardDocuments": MessageLookupByLibrary.simpleMessage(
      "Employee Documents",
    ),
    "guardEntryTitle": MessageLookupByLibrary.simpleMessage("Employee Entry"),
    "guardJoiningDate": MessageLookupByLibrary.simpleMessage(
      "Employee Joining Date: ",
    ),
    "guardJoiningDateIsAfterTodayDateDesc": m22,
    "guardList": MessageLookupByLibrary.simpleMessage("Employee List"),
    "guardListTitle": MessageLookupByLibrary.simpleMessage("Employee List"),
    "guardName": m23,
    "guardPayables": MessageLookupByLibrary.simpleMessage("Employee Payables"),
    "guardTonbePaid": MessageLookupByLibrary.simpleMessage(
      "Employee to\nbe paid",
    ),
    "guardType": MessageLookupByLibrary.simpleMessage("Employee Type"),
    "guardTypeCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee Type created successfully",
    ),
    "guardTypeDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee Type deleted successfully",
    ),
    "guardTypeList": MessageLookupByLibrary.simpleMessage("Employee Type List"),
    "guardTypeTitle": MessageLookupByLibrary.simpleMessage("Employee Type"),
    "guardTypeUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee Type updated successfully",
    ),
    "guardUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Employee updated successfully.",
    ),
    "height": MessageLookupByLibrary.simpleMessage("Height (in cm)"),
    "helpLegal": MessageLookupByLibrary.simpleMessage("Help & Legal"),
    "hintJoinDate": MessageLookupByLibrary.simpleMessage("Enter Join Date"),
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
    "inActive": MessageLookupByLibrary.simpleMessage("Inactive"),
    "inActiveThisGuard": MessageLookupByLibrary.simpleMessage(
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
    "inactive": MessageLookupByLibrary.simpleMessage("Inactive"),
    "inactiveGuard": MessageLookupByLibrary.simpleMessage("Inactive Employee"),
    "inactiveGuardTypeTitle": MessageLookupByLibrary.simpleMessage(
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
    "inprogress": MessageLookupByLibrary.simpleMessage("In-progress"),
    "instruction": MessageLookupByLibrary.simpleMessage("Instruction"),
    "instructionCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction created successfully.",
    ),
    "instructionDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction deleted successfully.",
    ),
    "instructionList": MessageLookupByLibrary.simpleMessage("Instruction List"),
    "instructionUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction updated successfully.",
    ),
    "internetErrorDescription": MessageLookupByLibrary.simpleMessage(
      "Looks like you are not connected to internet right now. Please check your internet connection and try again.",
    ),
    "internetErrorTitle": MessageLookupByLibrary.simpleMessage(
      "No Internet Connection!",
    ),
    "january": MessageLookupByLibrary.simpleMessage("January"),
    "jobTitle": MessageLookupByLibrary.simpleMessage("Job Title"),
    "joinDate": MessageLookupByLibrary.simpleMessage("Join Date"),
    "july": MessageLookupByLibrary.simpleMessage("July"),
    "june": MessageLookupByLibrary.simpleMessage("June"),
    "language": MessageLookupByLibrary.simpleMessage("Language"),
    "languagePreference": MessageLookupByLibrary.simpleMessage(
      "Language Preference",
    ),
    "languageScreenTitle": MessageLookupByLibrary.simpleMessage("Language"),
    "lastLogin": MessageLookupByLibrary.simpleMessage("Last Login"),
    "lastName": MessageLookupByLibrary.simpleMessage("Last Name"),
    "leave": MessageLookupByLibrary.simpleMessage("Leave"),
    "leaveApplied": MessageLookupByLibrary.simpleMessage("Leave Applied"),
    "leaveAppliedOnBehalf": MessageLookupByLibrary.simpleMessage(
      "Leave Applied On Behalf",
    ),
    "leaveAppliedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave applied successfully!",
    ),
    "leaveApproved": MessageLookupByLibrary.simpleMessage("Leave Approved"),
    "leaveApprovedBy": m24,
    "leaveAssigned": MessageLookupByLibrary.simpleMessage("Leave Assigned"),
    "leaveBalance": MessageLookupByLibrary.simpleMessage("Leave Balance"),
    "leaveBalanceAndHistory": MessageLookupByLibrary.simpleMessage(
      "Leave Balance and History",
    ),
    "leaveBalances": MessageLookupByLibrary.simpleMessage("Leave Balances"),
    "leaveCancelledSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave cancelled successfully.",
    ),
    "leaveDate": MessageLookupByLibrary.simpleMessage("Leave Date"),
    "leaveDeduction": MessageLookupByLibrary.simpleMessage("Leave Deduction"),
    "leaveDetails": MessageLookupByLibrary.simpleMessage("Leave Details"),
    "leaveDocuments": MessageLookupByLibrary.simpleMessage("Leave Documents"),
    "leaveHistory": MessageLookupByLibrary.simpleMessage("Leave History"),
    "leaveList": MessageLookupByLibrary.simpleMessage("Leave List"),
    "leaveOnYourBehalf": m25,
    "leavePolicy": MessageLookupByLibrary.simpleMessage("Leave Policy"),
    "leavePolicyAddSuccess": MessageLookupByLibrary.simpleMessage(
      "Leave policy has been successfully changed.",
    ),
    "leaveRejected": MessageLookupByLibrary.simpleMessage("Leave Rejected"),
    "leaveRejectedBy": m26,
    "leaveRequest": MessageLookupByLibrary.simpleMessage("Leave Request"),
    "leaveRequestCancelled": MessageLookupByLibrary.simpleMessage(
      "Leave request cancelled",
    ),
    "leaveRequestRaised": MessageLookupByLibrary.simpleMessage(
      "Leave request raised",
    ),
    "leaveRequestRejected": MessageLookupByLibrary.simpleMessage(
      "Leave request rejected",
    ),
    "leaveRequestSubmitted": m27,
    "leaveRequestedOn": m28,
    "leaveSetting": MessageLookupByLibrary.simpleMessage("Leave Setting"),
    "leaveSettingDescription": MessageLookupByLibrary.simpleMessage(
      "Leave setting has been successfully changed.",
    ),
    "leaveStatus": MessageLookupByLibrary.simpleMessage("(name)"),
    "leaveSummary": MessageLookupByLibrary.simpleMessage("Leave \nSummary"),
    "leaveSummaryLabel": MessageLookupByLibrary.simpleMessage("Leave Summary"),
    "leaveType": MessageLookupByLibrary.simpleMessage("Leave Type"),
    "leaveTypeBalance": m29,
    "leaveTypeTitle": MessageLookupByLibrary.simpleMessage("Leave Type"),
    "leaveTypes": MessageLookupByLibrary.simpleMessage("Leave Types"),
    "leaveUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave updated successfully!",
    ),
    "leaves": MessageLookupByLibrary.simpleMessage("Leaves"),
    "legal": MessageLookupByLibrary.simpleMessage("Legal"),
    "legalData": MessageLookupByLibrary.simpleMessage("Legal Data"),
    "legalDataPlaceholder": m30,
    "lightMode": MessageLookupByLibrary.simpleMessage("Light Mode"),
    "list": MessageLookupByLibrary.simpleMessage("List"),
    "listOfDates": MessageLookupByLibrary.simpleMessage("List of Dates"),
    "location": MessageLookupByLibrary.simpleMessage("Location"),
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
    "manualAttendanceCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Manual attendance created successfully.",
    ),
    "mapView": MessageLookupByLibrary.simpleMessage("MAP VIEW"),
    "march": MessageLookupByLibrary.simpleMessage("March"),
    "markOrNote": MessageLookupByLibrary.simpleMessage("Mark or Note"),
    "maximumMaxlengthCharactersOnlyAllowed": m31,
    "may": MessageLookupByLibrary.simpleMessage("May"),
    "minimum2CharacterRequired": MessageLookupByLibrary.simpleMessage(
      "Minimum 2 character required",
    ),
    "minimumMinlengthCharactersRequired": m32,
    "missing": MessageLookupByLibrary.simpleMessage("MISSING"),
    "mobile": MessageLookupByLibrary.simpleMessage("Mobile"),
    "mobileNumber": MessageLookupByLibrary.simpleMessage("Mobile Number"),
    "moduleType": m33,
    "mon": MessageLookupByLibrary.simpleMessage("Mon"),
    "monday": MessageLookupByLibrary.simpleMessage("Monday"),
    "month": MessageLookupByLibrary.simpleMessage("Month"),
    "monthlySalarySummary": MessageLookupByLibrary.simpleMessage(
      "Monthly Salary Summary",
    ),
    "morning": MessageLookupByLibrary.simpleMessage("Morning"),
    "name": MessageLookupByLibrary.simpleMessage("Name"),
    "netSalary": MessageLookupByLibrary.simpleMessage("Net Salary"),
    "netSalaryData": m34,
    "netWage": MessageLookupByLibrary.simpleMessage("Net Wage"),
    "netWageTitle": MessageLookupByLibrary.simpleMessage("Net Wage"),
    "newPasswordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your new password...",
    ),
    "newPasswordFieldLabel": MessageLookupByLibrary.simpleMessage(
      "New Password",
    ),
    "night": MessageLookupByLibrary.simpleMessage("Night"),
    "noAttendanceDataFoundForThisMonth": MessageLookupByLibrary.simpleMessage(
      "No attendance data found for this month.",
    ),
    "noAttendanceListFound": MessageLookupByLibrary.simpleMessage(
      "No attendance list found!",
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
    "noGuardAvailable": MessageLookupByLibrary.simpleMessage(
      "No employee available",
    ),
    "noGuardTypeYet": MessageLookupByLibrary.simpleMessage(
      "No employee type list found!",
    ),
    "noHistoryFound": MessageLookupByLibrary.simpleMessage("No history found!"),
    "noHolidayListFound": MessageLookupByLibrary.simpleMessage(
      "No holiday list found!",
    ),
    "noInstructionText": MessageLookupByLibrary.simpleMessage(
      "No instruction list found!",
    ),
    "noLabel": MessageLookupByLibrary.simpleMessage("No"),
    "noLeaveHistoryFound": MessageLookupByLibrary.simpleMessage(
      "No leave history found!",
    ),
    "noLeaveListFound": MessageLookupByLibrary.simpleMessage(
      "No leave list found!",
    ),
    "noListFound": MessageLookupByLibrary.simpleMessage("No List Found!"),
    "noLogsListFound": MessageLookupByLibrary.simpleMessage(
      "No logs list found!",
    ),
    "noMarkOrNoteListFound": MessageLookupByLibrary.simpleMessage(
      "No mark or note list found!",
    ),
    "noMonthlySalarySummaryFound": MessageLookupByLibrary.simpleMessage(
      "No monthly salary summary found!",
    ),
    "noOfDays": MessageLookupByLibrary.simpleMessage("No of day/s"),
    "noPaySlipFound": MessageLookupByLibrary.simpleMessage("No Pay Slip Found"),
    "noPayrollListFound": MessageLookupByLibrary.simpleMessage(
      "No payroll list found",
    ),
    "noPayslipsData": MessageLookupByLibrary.simpleMessage("No Payslips Data"),
    "noProcessPayroll": MessageLookupByLibrary.simpleMessage(
      "No employees found for payroll for the selected month and year",
    ),
    "noRoleListFound": MessageLookupByLibrary.simpleMessage(
      "No role list found!",
    ),
    "noSalaryData": MessageLookupByLibrary.simpleMessage("No Salary Data"),
    "noScheduleDesc": MessageLookupByLibrary.simpleMessage(
      "Add schedule using the bottom right button.",
    ),
    "noScheduleFoundForToday": MessageLookupByLibrary.simpleMessage(
      "No schedule found for today!",
    ),
    "noScheduleListFound": MessageLookupByLibrary.simpleMessage(
      "No schedule list found!",
    ),
    "noSchedulingAvailable": MessageLookupByLibrary.simpleMessage(
      "No scheduling available",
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
    "noSiteAvailable": MessageLookupByLibrary.simpleMessage(
      "No site available",
    ),
    "noSiteYet": MessageLookupByLibrary.simpleMessage("No site list found!"),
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
    "noTasksListFound": MessageLookupByLibrary.simpleMessage(
      "No tasks list found!",
    ),
    "noTicketsCreatedYet": MessageLookupByLibrary.simpleMessage(
      "No Tickets Created Yet",
    ),
    "noTicketsFound": MessageLookupByLibrary.simpleMessage("No tickets found!"),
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
    "notificationDeleteSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Notification delete successfully",
    ),
    "notificationPermissionLabel": MessageLookupByLibrary.simpleMessage(
      "Notification",
    ),
    "notificationReadSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Notification read successfully",
    ),
    "notificationScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Notification",
    ),
    "november": MessageLookupByLibrary.simpleMessage("November"),
    "october": MessageLookupByLibrary.simpleMessage("October"),
    "ok": MessageLookupByLibrary.simpleMessage("Ok"),
    "openAgain": MessageLookupByLibrary.simpleMessage("Open again"),
    "openLink": MessageLookupByLibrary.simpleMessage("Open link"),
    "openSettings": MessageLookupByLibrary.simpleMessage("Open Settings"),
    "openSettingsButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Open Settings",
    ),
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
    "overtimeMin": m35,
    "overtimeMinutes": MessageLookupByLibrary.simpleMessage("OverTime Minutes"),
    "overtimeWage": MessageLookupByLibrary.simpleMessage("OverTime Wage"),
    "overtimeWages": m36,
    "paid": m37,
    "paidLeave": MessageLookupByLibrary.simpleMessage("Paid Leave"),
    "paidLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Paid Leave Policy",
    ),
    "passportNumber": MessageLookupByLibrary.simpleMessage("Passport Number"),
    "password": MessageLookupByLibrary.simpleMessage("Password"),
    "passwordCannotBeEmpty": MessageLookupByLibrary.simpleMessage(
      "Password cannot be empty",
    ),
    "passwordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your password...",
    ),
    "passwordFieldLabel": MessageLookupByLibrary.simpleMessage("Password"),
    "passwordMustBeAtLeast6Characters": MessageLookupByLibrary.simpleMessage(
      "Password must be at least 6 characters",
    ),
    "patrolling": MessageLookupByLibrary.simpleMessage("Patrolling"),
    "paySlip": MessageLookupByLibrary.simpleMessage("Pay Slip"),
    "payableSalary": MessageLookupByLibrary.simpleMessage("Payable Salary"),
    "payroll": MessageLookupByLibrary.simpleMessage("Payroll"),
    "payrollCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Payroll created successfully",
    ),
    "payrollHistory": MessageLookupByLibrary.simpleMessage("Payroll History"),
    "payrollList": MessageLookupByLibrary.simpleMessage("Payroll List"),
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
    "pending": MessageLookupByLibrary.simpleMessage("Pending"),
    "perDay": m38,
    "permissionDeniedDescription": m39,
    "permissionDeniedModalTitle": MessageLookupByLibrary.simpleMessage(
      "Permission Denied",
    ),
    "permissionPermanentlyDeniedDescription": m40,
    "personalDetails": MessageLookupByLibrary.simpleMessage("Personal Details"),
    "phoneNumber": MessageLookupByLibrary.simpleMessage("Phone Number"),
    "photosPermissionLabel": MessageLookupByLibrary.simpleMessage("Photos"),
    "pleaseActiveRoleToDelete": MessageLookupByLibrary.simpleMessage(
      "Please active role to delete.",
    ),
    "pleaseActiveSiteToDelete": MessageLookupByLibrary.simpleMessage(
      "Please active site to delete.",
    ),
    "pleaseAddGuardType": MessageLookupByLibrary.simpleMessage(
      "Please add employee type",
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
    "pleaseEnterAValidEmail": MessageLookupByLibrary.simpleMessage(
      "Please enter a valid email",
    ),
    "pleaseEnterAValidInput": MessageLookupByLibrary.simpleMessage(
      "Please enter a valid input.",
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
    "pleaseEnterRoleName": MessageLookupByLibrary.simpleMessage(
      "Please enter role name",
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
    "pleaseEnterTheInstructions": MessageLookupByLibrary.simpleMessage(
      "Please enter the instruction/s (min 10 characters)",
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
    "pleaseEnterYourMobileNumberYouWillReceiveA6digit":
        MessageLookupByLibrary.simpleMessage(
          "Please enter your mobile number. You will receive a 6-digit code via SMS.",
        ),
    "pleaseEnterYourReply": MessageLookupByLibrary.simpleMessage(
      "Please enter your reply",
    ),
    "pleaseEnterYourTitle": m41,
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
    "pleaseScheduleYourAssignmentBeforeAddingAVisitor":
        MessageLookupByLibrary.simpleMessage(
          "Please schedule your assignment before adding a visitor.",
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
    "pleaseSelectStartDateFirst": MessageLookupByLibrary.simpleMessage(
      "Please select Start Date first",
    ),
    "pleaseSelectState": MessageLookupByLibrary.simpleMessage(
      "Please select state",
    ),
    "pleaseSelectStateFirst": MessageLookupByLibrary.simpleMessage(
      "Please select state first",
    ),
    "pleaseSelectTaskStatus": MessageLookupByLibrary.simpleMessage(
      "Please select task status",
    ),
    "pleaseSelectTaskType": MessageLookupByLibrary.simpleMessage(
      "Please select task type",
    ),
    "pleaseSelectTime": m42,
    "pleaseSelectTimezone": MessageLookupByLibrary.simpleMessage(
      "Please select timezone",
    ),
    "pleaseSelectVehicleType": MessageLookupByLibrary.simpleMessage(
      "Please select vehicle type",
    ),
    "pleaseTryAgainLater": MessageLookupByLibrary.simpleMessage(
      "Please try again later!",
    ),
    "presentDayWage": m43,
    "presentDays": m44,
    "presentDaysWage": MessageLookupByLibrary.simpleMessage(
      "Present Days Wage",
    ),
    "presentdaysWage": MessageLookupByLibrary.simpleMessage("PresentDays Wage"),
    "privacyPolicy": MessageLookupByLibrary.simpleMessage("Privacy Policy"),
    "processPayroll": MessageLookupByLibrary.simpleMessage("Process Payroll"),
    "profileImageUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Profile Image Updated Successfully!",
    ),
    "purpose": MessageLookupByLibrary.simpleMessage("Purpose"),
    "purposeOfVisit": MessageLookupByLibrary.simpleMessage("Purpose of Visit"),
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
    "raisedAComplaint": m45,
    "readAllLabel": MessageLookupByLibrary.simpleMessage("Read All"),
    "readLess": MessageLookupByLibrary.simpleMessage(" read less"),
    "readMore": MessageLookupByLibrary.simpleMessage(" read more"),
    "readallValue": MessageLookupByLibrary.simpleMessage("readAll"),
    "reason": MessageLookupByLibrary.simpleMessage("Reason"),
    "reasonRejection": m46,
    "reject": MessageLookupByLibrary.simpleMessage("Reject"),
    "rejectLeave": MessageLookupByLibrary.simpleMessage("Reject Leave"),
    "rejectReason": MessageLookupByLibrary.simpleMessage("Reject Reason"),
    "rejectReasonCannotBeEmpty": MessageLookupByLibrary.simpleMessage(
      "Reject Reason cannot be empty!",
    ),
    "rejected": MessageLookupByLibrary.simpleMessage("REJECTED"),
    "rejectionReason": MessageLookupByLibrary.simpleMessage("Rejection Reason"),
    "rejectionReasonDetail": m47,
    "releasePayslips": MessageLookupByLibrary.simpleMessage("Release Payslips"),
    "releaseSalary": MessageLookupByLibrary.simpleMessage("Release salary"),
    "reply": MessageLookupByLibrary.simpleMessage("Reply"),
    "replyAdded": MessageLookupByLibrary.simpleMessage("Reply Added"),
    "replyAndStatusChanged": MessageLookupByLibrary.simpleMessage(
      "Reply and Status Changed",
    ),
    "replyAttachments": m48,
    "report": MessageLookupByLibrary.simpleMessage("Report"),
    "reportsTitle": MessageLookupByLibrary.simpleMessage("Reports"),
    "resendCodeLink": MessageLookupByLibrary.simpleMessage("Resend Code"),
    "resendIn": MessageLookupByLibrary.simpleMessage("Resend in "),
    "resendTimer": m49,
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
    "responded": MessageLookupByLibrary.simpleMessage("Responded"),
    "reviewAllEmployees": MessageLookupByLibrary.simpleMessage(
      "Review All Employees",
    ),
    "role": MessageLookupByLibrary.simpleMessage("Role"),
    "roleCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Role created successfully.",
    ),
    "roleDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Role deleted successfully.",
    ),
    "roleList": MessageLookupByLibrary.simpleMessage("Role List"),
    "roleName": MessageLookupByLibrary.simpleMessage("Role Name"),
    "rolePermission": MessageLookupByLibrary.simpleMessage("Role & Permission"),
    "roleUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Role updated successfully.",
    ),
    "salaryDetails": MessageLookupByLibrary.simpleMessage("Salary Details"),
    "salarySlipNotFound": MessageLookupByLibrary.simpleMessage(
      "Salary slip not found.",
    ),
    "salarySummary": MessageLookupByLibrary.simpleMessage("Salary Summary"),
    "sat": MessageLookupByLibrary.simpleMessage("Sat"),
    "saturday": MessageLookupByLibrary.simpleMessage("Saturday"),
    "save": MessageLookupByLibrary.simpleMessage("Save"),
    "saveAvailability": MessageLookupByLibrary.simpleMessage(
      "Save Availability",
    ),
    "saveChanges": MessageLookupByLibrary.simpleMessage("Save Changes"),
    "scanQr": MessageLookupByLibrary.simpleMessage("Scan QR"),
    "schedule": MessageLookupByLibrary.simpleMessage("Schedule"),
    "scheduleCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Schedule created successfully",
    ),
    "scheduleList": MessageLookupByLibrary.simpleMessage("Schedule List"),
    "scheduleUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Schedule updated successfully",
    ),
    "schedulingAssigned": m50,
    "schedulingCreated": MessageLookupByLibrary.simpleMessage(
      "Scheduling Created",
    ),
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
    "securityGuard": MessageLookupByLibrary.simpleMessage("Security Employee"),
    "select": MessageLookupByLibrary.simpleMessage("Select"),
    "selectAllPermission": MessageLookupByLibrary.simpleMessage(
      "Select All Permission",
    ),
    "selectCheckinDate": MessageLookupByLibrary.simpleMessage(
      "Select check-in date",
    ),
    "selectCheckoutDate": MessageLookupByLibrary.simpleMessage(
      "Select check-out date",
    ),
    "selectDate": MessageLookupByLibrary.simpleMessage("Select Date"),
    "selectDutyType": MessageLookupByLibrary.simpleMessage("Select Duty Type"),
    "selectFromDate": MessageLookupByLibrary.simpleMessage("Select From Date"),
    "selectGender": MessageLookupByLibrary.simpleMessage("Select Gender"),
    "selectGuard": MessageLookupByLibrary.simpleMessage("Select Employee"),
    "selectGuardFirst": MessageLookupByLibrary.simpleMessage(
      "Select employee first",
    ),
    "selectGuardType": MessageLookupByLibrary.simpleMessage(
      "Select Employee Type",
    ),
    "selectLeaveType": MessageLookupByLibrary.simpleMessage(
      "Select leave type",
    ),
    "selectLocation": MessageLookupByLibrary.simpleMessage("Select Location"),
    "selectMonth": MessageLookupByLibrary.simpleMessage("Select month"),
    "selectRole": MessageLookupByLibrary.simpleMessage("Select Role"),
    "selectScheduling": MessageLookupByLibrary.simpleMessage(
      "Select scheduling",
    ),
    "selectShift": MessageLookupByLibrary.simpleMessage("Select Shift"),
    "selectSite": MessageLookupByLibrary.simpleMessage("Select Site"),
    "selectStatus": MessageLookupByLibrary.simpleMessage("Select Status"),
    "selectTime": MessageLookupByLibrary.simpleMessage("Select Time"),
    "selectToDate": MessageLookupByLibrary.simpleMessage("Select To Date"),
    "selectWeekOff": MessageLookupByLibrary.simpleMessage("Select Week Off"),
    "selectWeekOffDays": MessageLookupByLibrary.simpleMessage(
      "Select Week Off Days",
    ),
    "selectYear": MessageLookupByLibrary.simpleMessage("Select Year"),
    "selectedSlots": MessageLookupByLibrary.simpleMessage("Selected Slots"),
    "selfieDescription": MessageLookupByLibrary.simpleMessage(
      "Take a live selfie from the assigned site location.",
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
    "sendPayslipsByEmail": MessageLookupByLibrary.simpleMessage(
      "Send Payslips by Email",
    ),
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
    "shiftingUpdateSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Shifting Update Successfully",
    ),
    "showVisitorListDesc": MessageLookupByLibrary.simpleMessage(
      "Show visitor list when employee add visitor data.",
    ),
    "signInDesc": MessageLookupByLibrary.simpleMessage(
      "Sign in to access your account",
    ),
    "site": MessageLookupByLibrary.simpleMessage("Site"),
    "siteComplaint": MessageLookupByLibrary.simpleMessage("Site Complaint"),
    "siteCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site created successfully",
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
    "siteList": MessageLookupByLibrary.simpleMessage("Site List"),
    "siteMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Site Mobile Number",
    ),
    "siteName": MessageLookupByLibrary.simpleMessage("Site Name"),
    "sitesManagement": MessageLookupByLibrary.simpleMessage("Sites Management"),
    "skip": MessageLookupByLibrary.simpleMessage("Skip"),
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
    "sosAlertAddress": m51,
    "sosAlertDesc": MessageLookupByLibrary.simpleMessage(
      "SOS alert sent successfully.",
    ),
    "sosAlertMessage": MessageLookupByLibrary.simpleMessage(
      "To send an SOS alert, please ensure you have checked in first.",
    ),
    "sosAlertTriggered": MessageLookupByLibrary.simpleMessage(
      "SOS Alert Triggered",
    ),
    "sosInfoDesc": MessageLookupByLibrary.simpleMessage(
      "Press the SOS button or shake the device three times in case of an emergency. On pressing the button, an SOS message along with the link to your current location on Google Maps will be sent as an SMS and a notification.",
    ),
    "sosLabel": MessageLookupByLibrary.simpleMessage("SOS"),
    "sosNotification": MessageLookupByLibrary.simpleMessage("SOS Notification"),
    "startDate": MessageLookupByLibrary.simpleMessage("Start Date"),
    "startDateCannotBeAfterEndDate": MessageLookupByLibrary.simpleMessage(
      "Start date cannot be after end date",
    ),
    "startDateTitle": MessageLookupByLibrary.simpleMessage("Start Date :"),
    "state": MessageLookupByLibrary.simpleMessage("State"),
    "stateList": MessageLookupByLibrary.simpleMessage("State List"),
    "status": MessageLookupByLibrary.simpleMessage("Status"),
    "statusChanged": MessageLookupByLibrary.simpleMessage("Status Changed"),
    "statusChangedFromFromStatusToToStatus": m52,
    "statusTitle": MessageLookupByLibrary.simpleMessage("Status :"),
    "stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned":
        MessageLookupByLibrary.simpleMessage(
          "Stay connected, organized, and in control with powerful tools designed for today’s security personnel.",
        ),
    "storagePermissionLabel": MessageLookupByLibrary.simpleMessage("Storage"),
    "street": MessageLookupByLibrary.simpleMessage("Street"),
    "subAdmin": MessageLookupByLibrary.simpleMessage("Sub Admin"),
    "submit": MessageLookupByLibrary.simpleMessage("Submit"),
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
    "supervisorList": MessageLookupByLibrary.simpleMessage("Supervisor List"),
    "supervisorUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Supervisor updated successfully.",
    ),
    "supervisorsList": MessageLookupByLibrary.simpleMessage("Supervisors List"),
    "support": MessageLookupByLibrary.simpleMessage("Support"),
    "supportTicket": MessageLookupByLibrary.simpleMessage("Support Ticket"),
    "supportTicketChat": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Chat",
    ),
    "supportTicketClose": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Close",
    ),
    "supportTicketClosed": MessageLookupByLibrary.simpleMessage(
      "Support Ticket Closed",
    ),
    "supportTicketCreated": m53,
    "supportTicketHasBeenClosed": m54,
    "swift": m55,
    "swiftCode": MessageLookupByLibrary.simpleMessage("IBAN Code"),
    "tapToCaptureSelfie": MessageLookupByLibrary.simpleMessage(
      "Tap to capture selfie",
    ),
    "task": MessageLookupByLibrary.simpleMessage("Task"),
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
    "taskList": MessageLookupByLibrary.simpleMessage("Task List"),
    "taskScheduled": MessageLookupByLibrary.simpleMessage("Task Scheduled"),
    "taskStatusUpdate": MessageLookupByLibrary.simpleMessage(
      "Task Status Update",
    ),
    "taskStatusUpdated": MessageLookupByLibrary.simpleMessage(
      "Task Status Updated",
    ),
    "taskTitleDesc": MessageLookupByLibrary.simpleMessage("Enter task title"),
    "taskType": MessageLookupByLibrary.simpleMessage("Task Type"),
    "taskTypeTitle": MessageLookupByLibrary.simpleMessage("Task Type :"),
    "taskUpdatedByUser": m56,
    "taskUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Task updated successfully",
    ),
    "tasks": MessageLookupByLibrary.simpleMessage("Tasks and Logs"),
    "tasksAndnlogs": MessageLookupByLibrary.simpleMessage("Tasks And\nLogs"),
    "tasksTitle": MessageLookupByLibrary.simpleMessage("Tasks"),
    "taskslogs": MessageLookupByLibrary.simpleMessage("Tasks/Logs"),
    "termsAndConditions": MessageLookupByLibrary.simpleMessage(
      "Terms and Conditions",
    ),
    "theGuardWasDeletedAfterCompletingJustStatedDataDeletedDayOfMonthOf": m57,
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
    "thisGuardHasNotJoinedYetSoNoSalaryData": m58,
    "thisGuardJoinedRecentlySoNoSalaryDataIsAvailable":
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
    "ticketTitle": MessageLookupByLibrary.simpleMessage("Ticket Title"),
    "timeLeft": MessageLookupByLibrary.simpleMessage("Time left"),
    "timeLogs": MessageLookupByLibrary.simpleMessage("Time Logs"),
    "timeoutErrorMessage": MessageLookupByLibrary.simpleMessage(
      "Request timeout! Please try again.",
    ),
    "timezone": MessageLookupByLibrary.simpleMessage("Timezone"),
    "timezoneList": MessageLookupByLibrary.simpleMessage("Timezone List"),
    "title": MessageLookupByLibrary.simpleMessage("Title"),
    "toChangeTaskStatusPleaseEnsureYouHaveCheckedIn":
        MessageLookupByLibrary.simpleMessage(
          "To change Task Status, please ensure you have checked in first.",
        ),
    "toDate": MessageLookupByLibrary.simpleMessage("To Date"),
    "toPayguard": MessageLookupByLibrary.simpleMessage("To\npay(Employee)"),
    "toTime": MessageLookupByLibrary.simpleMessage("To Time"),
    "toTimeMustBeLaterThanFromTime": MessageLookupByLibrary.simpleMessage(
      "To Time must be later than From Time.",
    ),
    "todate": MessageLookupByLibrary.simpleMessage("ToDate"),
    "today": MessageLookupByLibrary.simpleMessage("Today"),
    "todayGuards": MessageLookupByLibrary.simpleMessage("Today employees"),
    "todaySchedule": MessageLookupByLibrary.simpleMessage("Today\'s Schedule"),
    "todaySites": MessageLookupByLibrary.simpleMessage("Today sites"),
    "todayTotalShift": MessageLookupByLibrary.simpleMessage(
      "Today Total Shift:",
    ),
    "total": m59,
    "totalDays": MessageLookupByLibrary.simpleMessage("Total Days"),
    "totalDaysData": m60,
    "totalDaysLeaveRequestSubmitted": m61,
    "totalEffectiveHours": MessageLookupByLibrary.simpleMessage(
      "Total Effective Hours",
    ),
    "totalGrossTime": MessageLookupByLibrary.simpleMessage("Total Gross Time"),
    "totalGuards": MessageLookupByLibrary.simpleMessage("Total\nEmployees"),
    "totalHolidays": MessageLookupByLibrary.simpleMessage("Total Holidays"),
    "totalHours": MessageLookupByLibrary.simpleMessage("Total Hours"),
    "totalLeave": MessageLookupByLibrary.simpleMessage("Total Leave"),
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
    "unknownErrorDescription": MessageLookupByLibrary.simpleMessage(
      "It seems we have faced an error. Don\'t worry we will fix it as soon as possible. We\'ll see you in a moment.",
    ),
    "unknownErrorTitle": MessageLookupByLibrary.simpleMessage(
      "Something went wrong!",
    ),
    "unknownLocation": MessageLookupByLibrary.simpleMessage("Unknown location"),
    "unpaid": m62,
    "unpaidLeave": MessageLookupByLibrary.simpleMessage("Unpaid Leave"),
    "unpaidLeaveCut": MessageLookupByLibrary.simpleMessage("Unpaid Leave Cut"),
    "unpaidLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Unpaid Leave Policy",
    ),
    "update": MessageLookupByLibrary.simpleMessage("Update"),
    "updateAvailableDescription": MessageLookupByLibrary.simpleMessage(
      "We have added lots of new feature and fixed some bugs to make your experience smooth.",
    ),
    "updateAvailableTitle": m63,
    "updateComplaint": MessageLookupByLibrary.simpleMessage("Update Complaint"),
    "updateGuardType": MessageLookupByLibrary.simpleMessage(
      "Edit Employee Type",
    ),
    "updateLaterButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Update later",
    ),
    "updateNowButtonLabel": MessageLookupByLibrary.simpleMessage("Update Now"),
    "updateReleaseSalary": MessageLookupByLibrary.simpleMessage(
      "Update & Release Salary",
    ),
    "updateSchedule": MessageLookupByLibrary.simpleMessage("Edit Schedule"),
    "updateStatus": MessageLookupByLibrary.simpleMessage("Update status"),
    "updateTask": MessageLookupByLibrary.simpleMessage("Update Task"),
    "updateVisitorEntry": MessageLookupByLibrary.simpleMessage(
      "Edit Visitor Entry",
    ),
    "updated": MessageLookupByLibrary.simpleMessage("Updated"),
    "uploadDocuments": MessageLookupByLibrary.simpleMessage("Upload documents"),
    "uploadFile": MessageLookupByLibrary.simpleMessage("Upload File"),
    "uploadFileText": MessageLookupByLibrary.simpleMessage("Upload File"),
    "uploadPdfJpegPngJpgWebpMp4MovOrMkv": MessageLookupByLibrary.simpleMessage(
      "Upload PDF, JPEG, PNG, JPG, WEBP, MP4, MOV or MKV format only.",
    ),
    "uploadedDocuments": MessageLookupByLibrary.simpleMessage(
      "Uploaded Documents",
    ),
    "usd": MessageLookupByLibrary.simpleMessage("USD(\$)"),
    "userProfile": MessageLookupByLibrary.simpleMessage("User Profile"),
    "userRole": MessageLookupByLibrary.simpleMessage("User Role"),
    "vehicleNo": MessageLookupByLibrary.simpleMessage("Vehicle no"),
    "vehicleNumber": MessageLookupByLibrary.simpleMessage("Vehicle Number"),
    "vehicleType": MessageLookupByLibrary.simpleMessage("Vehicle Type"),
    "verified": MessageLookupByLibrary.simpleMessage("Verified"),
    "verify": MessageLookupByLibrary.simpleMessage("Verify"),
    "viewAttendanceInfo": MessageLookupByLibrary.simpleMessage(
      "View Attendance Info",
    ),
    "viewInfo": MessageLookupByLibrary.simpleMessage("View Info"),
    "viewPaymentHistory": MessageLookupByLibrary.simpleMessage(
      "View Payment History",
    ),
    "viewYourLeaveBalancesAndHistory": MessageLookupByLibrary.simpleMessage(
      "View your leave balances and history",
    ),
    "visitorDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Visitor deleted successfully",
    ),
    "visitorEntrySuccess": MessageLookupByLibrary.simpleMessage(
      "Visitor Added Successfully",
    ),
    "visitorEntryTitle": MessageLookupByLibrary.simpleMessage("Visitor Entry"),
    "visitorLog": MessageLookupByLibrary.simpleMessage("Visitor Log"),
    "visitorScreenTitle": MessageLookupByLibrary.simpleMessage("Visitor List"),
    "visitorUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Visitor Updated Successfully",
    ),
    "visitornlog": MessageLookupByLibrary.simpleMessage("Visitor\nLog"),
    "wed": MessageLookupByLibrary.simpleMessage("Wed"),
    "wednesday": MessageLookupByLibrary.simpleMessage("Wednesday"),
    "weekOff": MessageLookupByLibrary.simpleMessage("Week Off"),
    "weekly": MessageLookupByLibrary.simpleMessage("Weekly"),
    "weeklySchedule": MessageLookupByLibrary.simpleMessage("Weekly Schedule"),
    "weight": MessageLookupByLibrary.simpleMessage("Weight (in kg)"),
    "welcome": MessageLookupByLibrary.simpleMessage("Welcome,"),
    "whoopsThisInformationIsNotAvailableForAMoment":
        MessageLookupByLibrary.simpleMessage(
          "Whoops ... This information is not available for a moment",
        ),
    "workLocation": MessageLookupByLibrary.simpleMessage("Work Location"),
    "writeMessage": MessageLookupByLibrary.simpleMessage("Write Message"),
    "year": MessageLookupByLibrary.simpleMessage("Year"),
    "yesLabel": MessageLookupByLibrary.simpleMessage("Yes"),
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
    "yourEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Your E-Mail Address",
    ),
    "yourSmartSecurityCompanion": MessageLookupByLibrary.simpleMessage(
      "Your Smart Security Companion",
    ),
    "zipCode": MessageLookupByLibrary.simpleMessage("Zip Code"),
  };
}
