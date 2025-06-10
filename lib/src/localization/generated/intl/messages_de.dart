// DO NOT EDIT. This is code generated via package:intl/generate_localized.dart
// This is a library that provides messages for a de locale. All the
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
  String get localeName => 'de';

  static String m0(accountHolder) => "Holder: ${accountHolder}";

  static String m1(accountNumber) => "A/C: ${accountNumber}";

  static String m2(value) => "Are you sure want to ${value}?";

  static String m3(name) => "Approved by ${name}";

  static String m4(guardName) => "Assigned to: ${guardName}";

  static String m5(bankName) => "Bank Name: ${bankName}";

  static String m6(basicWage) => "Basic Wage: ₹${basicWage}";

  static String m7(value) => "Are you sure you want to ${value} this schedule?";

  static String m8(consumed) => "${consumed} Consumed";

  static String m9(dateRange) => "Date/s: ${dateRange}";

  static String m10(count) => "You can select a maximum of ${count} files.";

  static String m11(size) =>
      "Some files were not added because they exceeded the maximum size of ${size} MB.";

  static String m12(grossWage) => "Gross Wage: ₹${grossWage}";

  static String m13(date) => "Leave requested on ${date}";

  static String m14(leaveType) => "Type: ${leaveType}";

  static String m15(leaveType) => "${leaveType} Balance";

  static String m16(moduleType) => "Module Type: ${moduleType}";

  static String m17(netWage) => "Net Wage: ₹${netWage}";

  static String m18(overTimeWage) => "Overtime Wage: ₹${overTimeWage}";

  static String m19(permissionName) =>
      "Sie haben die Berechtigung ${permissionName} verweigert. Bitte gehen Sie zu den Geräteeinstellungen, um die Berechtigung ${permissionName} zu aktivieren.";

  static String m20(permissionName) =>
      "Der Zugriff auf ${permissionName} wurde dauerhaft deaktiviert. Bitte aktivieren Sie die Berechtigung ${permissionName} manuell in den Geräteeinstellungen.";

  static String m21(value) => "Please select ${value}";

  static String m22(rejectionReason) => "Rejected: ${rejectionReason}";

  static String m23(seconds) => "${seconds} seconds";

  static String m24(totalDays) => "Total Days: ${totalDays}";

  static String m25(version) => "v${version} verfügbar!";

  final messages = _notInlinedMessages(_notInlinedMessages);
  static Map<String, Function> _notInlinedMessages(_) => <String, Function>{
    "accountHolder": m0,
    "accountNumber": m1,
    "accruedSoFar": MessageLookupByLibrary.simpleMessage("Accrued so far"),
    "active": MessageLookupByLibrary.simpleMessage("Active"),
    "activeGuard": MessageLookupByLibrary.simpleMessage("Active guard"),
    "activeGuardDesc": MessageLookupByLibrary.simpleMessage(
      "Please active the guard in order to delete",
    ),
    "activeGuardType": MessageLookupByLibrary.simpleMessage("Active guard"),
    "activeGuardTypeTitle": MessageLookupByLibrary.simpleMessage(
      "Active guard type",
    ),
    "activeInactiveGuardDesc": m2,
    "activeShift": MessageLookupByLibrary.simpleMessage("Active shift"),
    "activeSite": MessageLookupByLibrary.simpleMessage("Active site"),
    "activeThisGuard": MessageLookupByLibrary.simpleMessage(
      "Active this guard",
    ),
    "activeThisShift": MessageLookupByLibrary.simpleMessage(
      "Active this shift",
    ),
    "activeThisSite": MessageLookupByLibrary.simpleMessage("Active this site"),
    "activity": MessageLookupByLibrary.simpleMessage("Activity"),
    "addAttendance": MessageLookupByLibrary.simpleMessage("Add Attendance"),
    "addGuard": MessageLookupByLibrary.simpleMessage("Add Guard"),
    "addGuardDesc": MessageLookupByLibrary.simpleMessage(
      "Add guard using the bottom right button.",
    ),
    "addGuardTypeUsingTheBottomRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Add guard type using the bottom right button.",
        ),
    "addHoliday": MessageLookupByLibrary.simpleMessage("Add Holiday"),
    "addHolidayUsingTheBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add holiday using the bottom right button.",
    ),
    "addInstruction": MessageLookupByLibrary.simpleMessage("Add Instruction"),
    "addInstructionText": MessageLookupByLibrary.simpleMessage(
      "Add Instruction Using The Bottom Right Button",
    ),
    "addManualAttendanceUsingTheBottomRightButton":
        MessageLookupByLibrary.simpleMessage(
          "Add Manual Attendance Using The Bottom Right Button",
        ),
    "addMarkOrNote": MessageLookupByLibrary.simpleMessage("Add Mark or Note"),
    "addMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Add Mobile Number",
    ),
    "addNoteDes": MessageLookupByLibrary.simpleMessage(
      "Add mark or note using the bottom right button.",
    ),
    "addPayroll": MessageLookupByLibrary.simpleMessage("Add Payroll"),
    "addPayrollDesc": MessageLookupByLibrary.simpleMessage(
      "Add payroll using the bottom right button.",
    ),
    "addPolicy": MessageLookupByLibrary.simpleMessage("Add policy"),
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
    "addTask": MessageLookupByLibrary.simpleMessage("Add Task"),
    "addTaskDesc": MessageLookupByLibrary.simpleMessage(
      "Add task using the bottom right button.",
    ),
    "addVisitorEntry": MessageLookupByLibrary.simpleMessage(
      "Add Visitor Entry",
    ),
    "addVisitorUsingBottomRightButton": MessageLookupByLibrary.simpleMessage(
      "Add visitor using bottom right button.",
    ),
    "address": MessageLookupByLibrary.simpleMessage("Address:"),
    "addressLabel": MessageLookupByLibrary.simpleMessage("Address"),
    "annualCompensationOffLeaveDay": MessageLookupByLibrary.simpleMessage(
      "Annual Compensation Off Leave Day",
    ),
    "annualFloaterLeaveDay": MessageLookupByLibrary.simpleMessage(
      "Annual Floater Leave Day",
    ),
    "annualPaidLeaveDay": MessageLookupByLibrary.simpleMessage(
      "Annual Paid Leave Day",
    ),
    "annualQuota": MessageLookupByLibrary.simpleMessage("Annual Quota"),
    "appName": MessageLookupByLibrary.simpleMessage("Security Saas"),
    "appSettings": MessageLookupByLibrary.simpleMessage("App Settings"),
    "apply": MessageLookupByLibrary.simpleMessage("Apply"),
    "applyForYourNextLeaveHere": MessageLookupByLibrary.simpleMessage(
      "Apply for your next leave here",
    ),
    "applyLeave": MessageLookupByLibrary.simpleMessage("Apply Leave"),
    "approve": MessageLookupByLibrary.simpleMessage("Approve"),
    "approveDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to approve this leave?",
    ),
    "approvedBy": m3,
    "areYouSureWantToActiveGuardTypeDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to Active guard type?",
    ),
    "areYouSureWantToEdit": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to edit?",
    ),
    "areYouSureWantToInactiveGuardTypeDesc":
        MessageLookupByLibrary.simpleMessage(
          "Are you sure want to In-active guard type?",
        ),
    "areYouSureYouWantToCancelThisLeave": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to cancel this leave?",
    ),
    "areYouSureYouWantToDeleteTime": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete time?",
    ),
    "areYouSureYouWantToRejectTheLeaveIf": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to reject the leave? If so, please give a valid reason.",
    ),
    "arrival": MessageLookupByLibrary.simpleMessage("ARRIVAL"),
    "assignGuard": MessageLookupByLibrary.simpleMessage("Assign Guard"),
    "assignedTo": m4,
    "attendance": MessageLookupByLibrary.simpleMessage("Attendance"),
    "attendanceDeletedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attendance deleted successfully.",
    ),
    "attendanceInfo": MessageLookupByLibrary.simpleMessage("Attendance Info"),
    "attendanceUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Attendance updated successfully.",
    ),
    "availabilitySetting": MessageLookupByLibrary.simpleMessage(
      "Availability Setting",
    ),
    "available": MessageLookupByLibrary.simpleMessage("available"),
    "availableSlots": MessageLookupByLibrary.simpleMessage("Available Slots"),
    "bankAccountHolderName": MessageLookupByLibrary.simpleMessage(
      "Account Holder Name",
    ),
    "bankAccountNumber": MessageLookupByLibrary.simpleMessage(
      "Bank Account Number",
    ),
    "bankDetails": MessageLookupByLibrary.simpleMessage("Bank Details"),
    "bankDetailsTitle": MessageLookupByLibrary.simpleMessage("Bank Details"),
    "bankName": m5,
    "bankNameTitle": MessageLookupByLibrary.simpleMessage("Bank Name"),
    "basicWage": m6,
    "basicWageTitle": MessageLookupByLibrary.simpleMessage("Basic Wage"),
    "camera": MessageLookupByLibrary.simpleMessage("Camera"),
    "cameraPermissionLabel": MessageLookupByLibrary.simpleMessage("Kamera"),
    "cancel": MessageLookupByLibrary.simpleMessage("Cancel"),
    "cancelLeave": MessageLookupByLibrary.simpleMessage("Cancel Leave"),
    "cancelScheduleDesc": m7,
    "cancelledLeave": MessageLookupByLibrary.simpleMessage("Cancelled Leave"),
    "changeLanguage": MessageLookupByLibrary.simpleMessage("Change Language"),
    "checkIn": MessageLookupByLibrary.simpleMessage("check In"),
    "checkInGreaterDes": MessageLookupByLibrary.simpleMessage(
      "check In time not greater than check out time",
    ),
    "checkOut": MessageLookupByLibrary.simpleMessage("Check Out"),
    "checkOutLowerDes": MessageLookupByLibrary.simpleMessage(
      "check out time not lower than check in time",
    ),
    "checkin": MessageLookupByLibrary.simpleMessage("Check-in"),
    "checkinTime": MessageLookupByLibrary.simpleMessage("Check-In Time"),
    "checkout": MessageLookupByLibrary.simpleMessage("Check-out"),
    "checkoutTime": MessageLookupByLibrary.simpleMessage("Check-Out Time"),
    "city": MessageLookupByLibrary.simpleMessage("City"),
    "cityList": MessageLookupByLibrary.simpleMessage("City List"),
    "compOffPolicy": MessageLookupByLibrary.simpleMessage("Comp Off Policy"),
    "compOffs": MessageLookupByLibrary.simpleMessage("Comp offs"),
    "confirmPasswordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your confirm password...",
    ),
    "confirmPasswordFieldLabel": MessageLookupByLibrary.simpleMessage(
      "Confirm Password",
    ),
    "consumed": m8,
    "consumedTitle": MessageLookupByLibrary.simpleMessage("Consumed"),
    "continueButtonLabel": MessageLookupByLibrary.simpleMessage("Continue"),
    "continueLabel": MessageLookupByLibrary.simpleMessage("Continue"),
    "continueLoginButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Continue Login",
    ),
    "copiedToClipboardHint": MessageLookupByLibrary.simpleMessage(
      "In Zwischenablage kopiert",
    ),
    "country": MessageLookupByLibrary.simpleMessage("Country"),
    "countryList": MessageLookupByLibrary.simpleMessage("Country List"),
    "create": MessageLookupByLibrary.simpleMessage("Create"),
    "createGuardType": MessageLookupByLibrary.simpleMessage("Add Guard Type"),
    "createShifting": MessageLookupByLibrary.simpleMessage("Create Shifting"),
    "createSiteList": MessageLookupByLibrary.simpleMessage("Create Site List"),
    "dataNotFound": MessageLookupByLibrary.simpleMessage("Data Not Found"),
    "date": MessageLookupByLibrary.simpleMessage("Date"),
    "dateOfBirth": MessageLookupByLibrary.simpleMessage("Date of Birth"),
    "dateRange": m9,
    "delete": MessageLookupByLibrary.simpleMessage("Delete"),
    "deleteGuardDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this guard?",
    ),
    "deleteHolidayDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this holiday?",
    ),
    "deleteMarkOrNote": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete?",
    ),
    "deleteScheduleDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this schedule?",
    ),
    "describeYourLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Describe your leave policy",
    ),
    "description": MessageLookupByLibrary.simpleMessage("Description"),
    "didntReceivedCode": MessageLookupByLibrary.simpleMessage(
      "Didn’t receive code?",
    ),
    "downloadPaySlip": MessageLookupByLibrary.simpleMessage(
      "Download Pay Slip",
    ),
    "dutyType": MessageLookupByLibrary.simpleMessage("Duty Type"),
    "edit": MessageLookupByLibrary.simpleMessage("Edit"),
    "editDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure want to edit?",
    ),
    "editGuard": MessageLookupByLibrary.simpleMessage("Edit Guard"),
    "editInstruction": MessageLookupByLibrary.simpleMessage("Edit Instruction"),
    "editMarkOrNote": MessageLookupByLibrary.simpleMessage("Edit Mark or Note"),
    "editPayroll": MessageLookupByLibrary.simpleMessage("Edit Payroll"),
    "editProfile": MessageLookupByLibrary.simpleMessage("Edit Profile"),
    "editProfilePicture": MessageLookupByLibrary.simpleMessage(
      "Edit Profile Picture",
    ),
    "editScheduleErrorDes": MessageLookupByLibrary.simpleMessage(
      "You can not edit schedule after To date is past date.",
    ),
    "editShifting": MessageLookupByLibrary.simpleMessage("Edit Shifting"),
    "editSite": MessageLookupByLibrary.simpleMessage("Edit Site"),
    "editSuccessful": MessageLookupByLibrary.simpleMessage("Edit Successful"),
    "editTask": MessageLookupByLibrary.simpleMessage("Edit Task"),
    "effectiveHours": MessageLookupByLibrary.simpleMessage("Effective hours"),
    "egBikeCar": MessageLookupByLibrary.simpleMessage("e.g., Bike, Car"),
    "egMh12ab1234": MessageLookupByLibrary.simpleMessage("e.g., MH12AB1234"),
    "emailAddress": MessageLookupByLibrary.simpleMessage("Email Address"),
    "emailAddressTitle": MessageLookupByLibrary.simpleMessage("E-Mail Address"),
    "emailFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your email address...",
    ),
    "emailMobileTitle": MessageLookupByLibrary.simpleMessage("E-Mail / Mobile"),
    "emailPhoneNumberHint": MessageLookupByLibrary.simpleMessage(
      "Enter Email / Mobile Number",
    ),
    "emptyGuardDescription": MessageLookupByLibrary.simpleMessage(
      "Please add guards",
    ),
    "emptyGuardTitle": MessageLookupByLibrary.simpleMessage(
      "No guard list found!.",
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
    "enterFirstName": MessageLookupByLibrary.simpleMessage("Enter full name"),
    "enterFullName": MessageLookupByLibrary.simpleMessage("Enter full name"),
    "enterGuardType": MessageLookupByLibrary.simpleMessage("Enter Guard Type"),
    "enterHeight": MessageLookupByLibrary.simpleMessage("Enter Height"),
    "enterLastName": MessageLookupByLibrary.simpleMessage("Enter last name"),
    "enterMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Enter mobile number",
    ),
    "enterNotes": MessageLookupByLibrary.simpleMessage("Enter Notes"),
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
      "Bitte bestätigen Sie Ihr Passwort!",
    ),
    "errorEmailAddressInvalidFormat": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie eine gültige E-Mail-Adresse ein!",
    ),
    "errorEmailAddressRequired": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie eine E-Mail-Adresse ein!",
    ),
    "errorEmailMobileRequired": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie eine E-Mail-Adresse oder Handynummer ein!",
    ),
    "errorExtraInputRequired": MessageLookupByLibrary.simpleMessage(
      "This field is required",
    ),
    "errorFullNameRequired": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie Ihren vollständigen Namen ein!",
    ),
    "errorInvalidFullName": MessageLookupByLibrary.simpleMessage(
      "Please enter valid name",
    ),
    "errorMobileInvalidFormat": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie eine gültige Handynummer ein!",
    ),
    "errorOtpCodeInvalid": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie einen gültigen OTP-Code ein!",
    ),
    "errorOtpCodeRequired": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie den OTP-Code ein!",
    ),
    "errorPasswordInvalidLength": MessageLookupByLibrary.simpleMessage(
      "Das Passwort muss mindestens 8 Zeichen lang sein",
    ),
    "errorPasswordInvalidPattern": MessageLookupByLibrary.simpleMessage(
      "Das Passwort muss mindestens 8 Zeichen lang sein und Großbuchstaben, Kleinbuchstaben, Zahlen und Sonderzeichen wie !@#\$%^&*_,.?’:; enthalten.",
    ),
    "errorPasswordRequired": MessageLookupByLibrary.simpleMessage(
      "Bitte geben Sie ein Passwort ein!",
    ),
    "exNeedToAttendAFamilyFunction": MessageLookupByLibrary.simpleMessage(
      "Ex: Need to attend a family function",
    ),
    "failedToLoadPdf": MessageLookupByLibrary.simpleMessage(
      "Failed to load PDF",
    ),
    "female": MessageLookupByLibrary.simpleMessage("Female"),
    "fileCountLimit": m10,
    "fileSizeLimit": m11,
    "filesUnsupportedTypeDesc": MessageLookupByLibrary.simpleMessage(
      "Some files were not added because they are of unsupported type.",
    ),
    "firstName": MessageLookupByLibrary.simpleMessage("First Name"),
    "floaterLeave": MessageLookupByLibrary.simpleMessage("Floater Leave"),
    "floaterLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Floater Leave Policy",
    ),
    "forgotPassword": MessageLookupByLibrary.simpleMessage("Forgot Password?"),
    "forgotPasswordScreenDescription": MessageLookupByLibrary.simpleMessage(
      "Get reset link with your email or mobile",
    ),
    "forgotPasswordScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Forgot Password",
    ),
    "from": MessageLookupByLibrary.simpleMessage("From"),
    "fromTime": MessageLookupByLibrary.simpleMessage("From Time"),
    "fullName": MessageLookupByLibrary.simpleMessage("Full Name"),
    "gallery": MessageLookupByLibrary.simpleMessage("Gallery"),
    "gender": MessageLookupByLibrary.simpleMessage("Gender"),
    "general": MessageLookupByLibrary.simpleMessage("General:"),
    "getStarted": MessageLookupByLibrary.simpleMessage("Get Started"),
    "goBack": MessageLookupByLibrary.simpleMessage("Go back"),
    "grossHours": MessageLookupByLibrary.simpleMessage("Gross hours"),
    "grossWage": m12,
    "grossWageTitle": MessageLookupByLibrary.simpleMessage("Gross Wage"),
    "guard": MessageLookupByLibrary.simpleMessage("Guard"),
    "guardCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Guard created successfully.",
    ),
    "guardDocuments": MessageLookupByLibrary.simpleMessage("Guard Documents"),
    "guardEntryTitle": MessageLookupByLibrary.simpleMessage("Guard Entry"),
    "guardListTitle": MessageLookupByLibrary.simpleMessage("Guard List"),
    "guardType": MessageLookupByLibrary.simpleMessage("Guard Type"),
    "guardTypeTitle": MessageLookupByLibrary.simpleMessage("Guard Type"),
    "guardUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Guard updated successfully.",
    ),
    "height": MessageLookupByLibrary.simpleMessage("Height (in cm)"),
    "helpLegal": MessageLookupByLibrary.simpleMessage("Help & Legal"),
    "hintJoinDate": MessageLookupByLibrary.simpleMessage("Enter Join Date"),
    "holidayList": MessageLookupByLibrary.simpleMessage("Holiday List"),
    "holidaySetting": MessageLookupByLibrary.simpleMessage("Holiday Setting"),
    "holidaySuccess": MessageLookupByLibrary.simpleMessage(
      "Holiday updated successfully.",
    ),
    "holidayTitle": MessageLookupByLibrary.simpleMessage("Holiday Title"),
    "hourlyWage": MessageLookupByLibrary.simpleMessage("Hourly Wage"),
    "inActive": MessageLookupByLibrary.simpleMessage("In active"),
    "inActiveThisGuard": MessageLookupByLibrary.simpleMessage(
      "In active this guard",
    ),
    "inActiveThisShift": MessageLookupByLibrary.simpleMessage(
      "In active this shift",
    ),
    "inActiveThisSite": MessageLookupByLibrary.simpleMessage(
      "In active this site",
    ),
    "inactiveGuard": MessageLookupByLibrary.simpleMessage("In-active guard"),
    "inactiveGuardType": MessageLookupByLibrary.simpleMessage(
      "In-active guard",
    ),
    "inactiveGuardTypeTitle": MessageLookupByLibrary.simpleMessage(
      "In-active guard type",
    ),
    "inactiveShift": MessageLookupByLibrary.simpleMessage("In-active shift"),
    "inactiveSite": MessageLookupByLibrary.simpleMessage("In-active site"),
    "instruction": MessageLookupByLibrary.simpleMessage("Instruction"),
    "instructionCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction created successfully.",
    ),
    "instructionList": MessageLookupByLibrary.simpleMessage("Instruction List"),
    "instructionUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Instruction updated successfully.",
    ),
    "internetErrorDescription": MessageLookupByLibrary.simpleMessage(
      "Es sieht so aus, als wären Sie derzeit nicht mit dem Internet verbunden. Bitte überprüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
    ),
    "internetErrorTitle": MessageLookupByLibrary.simpleMessage(
      "Keine Internetverbindung!",
    ),
    "joinDate": MessageLookupByLibrary.simpleMessage("Join Date"),
    "language": MessageLookupByLibrary.simpleMessage("Language"),
    "languageScreenTitle": MessageLookupByLibrary.simpleMessage("Sprache"),
    "lastName": MessageLookupByLibrary.simpleMessage("Last Name"),
    "leave": MessageLookupByLibrary.simpleMessage("Leave"),
    "leaveAppliedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Leave applied successfully!",
    ),
    "leaveBalance": MessageLookupByLibrary.simpleMessage("Leave Balance"),
    "leaveBalanceAndHistory": MessageLookupByLibrary.simpleMessage(
      "Leave Balance and History",
    ),
    "leaveBalances": MessageLookupByLibrary.simpleMessage("Leave Balances"),
    "leaveDetails": MessageLookupByLibrary.simpleMessage("Leave Details"),
    "leaveDocuments": MessageLookupByLibrary.simpleMessage("Leave Documents"),
    "leaveHistory": MessageLookupByLibrary.simpleMessage("Leave History"),
    "leaveList": MessageLookupByLibrary.simpleMessage("Leave List"),
    "leavePolicy": MessageLookupByLibrary.simpleMessage("Leave Policy"),
    "leavePolicyAddSuccess": MessageLookupByLibrary.simpleMessage(
      "Leave policy has been successfully changed.",
    ),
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
    "leaveRequestedOn": m13,
    "leaveSetting": MessageLookupByLibrary.simpleMessage("Leave Setting"),
    "leaveSettingDescription": MessageLookupByLibrary.simpleMessage(
      "Leave setting has been successfully changed.",
    ),
    "leaveStatus": MessageLookupByLibrary.simpleMessage("(name)"),
    "leaveType": m14,
    "leaveTypeBalance": m15,
    "leaveTypeTitle": MessageLookupByLibrary.simpleMessage("Leave Type"),
    "leaveTypes": MessageLookupByLibrary.simpleMessage("Leave Types"),
    "legal": MessageLookupByLibrary.simpleMessage("Legal"),
    "list": MessageLookupByLibrary.simpleMessage("List"),
    "location": MessageLookupByLibrary.simpleMessage("Location"),
    "log": MessageLookupByLibrary.simpleMessage("LOG"),
    "login": MessageLookupByLibrary.simpleMessage("Login"),
    "logout": MessageLookupByLibrary.simpleMessage("Logout"),
    "logoutDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to logout?",
    ),
    "male": MessageLookupByLibrary.simpleMessage("Male"),
    "manageYourWeeklySchedule": MessageLookupByLibrary.simpleMessage(
      "Manage your weekly schedule",
    ),
    "manualAttendanceCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Manual attendance created successfully.",
    ),
    "markOrNote": MessageLookupByLibrary.simpleMessage("Mark or Note"),
    "missing": MessageLookupByLibrary.simpleMessage("MISSING"),
    "mobileNumber": MessageLookupByLibrary.simpleMessage("Mobile Number"),
    "moduleType": m16,
    "name": MessageLookupByLibrary.simpleMessage("Name"),
    "netWage": m17,
    "netWageTitle": MessageLookupByLibrary.simpleMessage("Net Wage"),
    "noAttendanceDataFoundForThisMonth": MessageLookupByLibrary.simpleMessage(
      "No attendance data found for this month.",
    ),
    "noAttendanceListFound": MessageLookupByLibrary.simpleMessage(
      "No attendance list found!",
    ),
    "noDataFound": MessageLookupByLibrary.simpleMessage("No Data Found"),
    "noGuardAvailable": MessageLookupByLibrary.simpleMessage(
      "No guard available",
    ),
    "noGuardTypeYet": MessageLookupByLibrary.simpleMessage(
      "No guard type list found!.",
    ),
    "noHolidayListFound": MessageLookupByLibrary.simpleMessage(
      "No holiday list found!.",
    ),
    "noInstructionText": MessageLookupByLibrary.simpleMessage(
      "No instruction list found!",
    ),
    "noLabel": MessageLookupByLibrary.simpleMessage("No"),
    "noLeaveHistoryFound": MessageLookupByLibrary.simpleMessage(
      "No leave history found!",
    ),
    "noLeaveListFound": MessageLookupByLibrary.simpleMessage(
      "No Leave list found!",
    ),
    "noListFound": MessageLookupByLibrary.simpleMessage("No List Found!"),
    "noMarkOrNoteListFound": MessageLookupByLibrary.simpleMessage(
      "No mark or note list found!.",
    ),
    "noOfDays": MessageLookupByLibrary.simpleMessage("No of day/s"),
    "noPayrollListFound": MessageLookupByLibrary.simpleMessage(
      "No Payroll List Found",
    ),
    "noScheduleDesc": MessageLookupByLibrary.simpleMessage(
      "Add schedule using the bottom right button.",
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
    "noShiftingListFound": MessageLookupByLibrary.simpleMessage(
      "No shifting list found!.",
    ),
    "noSiteAvailable": MessageLookupByLibrary.simpleMessage(
      "No site available",
    ),
    "noSiteYet": MessageLookupByLibrary.simpleMessage("No site list found!."),
    "noTaskListFound": MessageLookupByLibrary.simpleMessage(
      "No task list found!",
    ),
    "noVisitorFound": MessageLookupByLibrary.simpleMessage("No visitor found!"),
    "notAvailable": MessageLookupByLibrary.simpleMessage("Not available"),
    "noteAddedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Note added successfully",
    ),
    "noteToApprover": MessageLookupByLibrary.simpleMessage("Note to approver"),
    "noteUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Note updated successfully",
    ),
    "notes": MessageLookupByLibrary.simpleMessage("Notes"),
    "notificationPermissionLabel": MessageLookupByLibrary.simpleMessage(
      "Benachrichtigung",
    ),
    "notificationScreenTitle": MessageLookupByLibrary.simpleMessage(
      "Notification",
    ),
    "openSettingsButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Einstellungen öffnen",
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
    "overTimeWage": m18,
    "overTimeWageTitle": MessageLookupByLibrary.simpleMessage(
      "Overtime Wage (Hourly Wage Multiplier for overtime, e.g 1.5 means 150%)",
    ),
    "paidLeave": MessageLookupByLibrary.simpleMessage("Paid Leave"),
    "paidLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Paid Leave Policy",
    ),
    "password": MessageLookupByLibrary.simpleMessage("Password"),
    "passwordFieldHint": MessageLookupByLibrary.simpleMessage(
      "Enter your password...",
    ),
    "passwordFieldLabel": MessageLookupByLibrary.simpleMessage("Password"),
    "payroll": MessageLookupByLibrary.simpleMessage("Payroll"),
    "payrollCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Payroll created successfully",
    ),
    "payrollHistory": MessageLookupByLibrary.simpleMessage("Payroll History"),
    "payrollList": MessageLookupByLibrary.simpleMessage("Payroll List"),
    "payrollUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Payroll updated successfully",
    ),
    "pending": MessageLookupByLibrary.simpleMessage("Pending"),
    "permissionDeniedDescription": m19,
    "permissionDeniedModalTitle": MessageLookupByLibrary.simpleMessage(
      "Zugriff verweigert",
    ),
    "permissionPermanentlyDeniedDescription": m20,
    "photosPermissionLabel": MessageLookupByLibrary.simpleMessage("Fotos"),
    "pleaseActiveGuardTypeToDelete": MessageLookupByLibrary.simpleMessage(
      "Please active guard type to delete.",
    ),
    "pleaseActiveSiteToDelete": MessageLookupByLibrary.simpleMessage(
      "Please active site to delete.",
    ),
    "pleaseAddGuardType": MessageLookupByLibrary.simpleMessage(
      "Please add guard type",
    ),
    "pleaseAddTitle": MessageLookupByLibrary.simpleMessage("Please add title"),
    "pleaseEnterAccountHolderName": MessageLookupByLibrary.simpleMessage(
      "Please enter the account holder name",
    ),
    "pleaseEnterAddress": MessageLookupByLibrary.simpleMessage(
      "Please enter address",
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
    "pleaseEnterDescription": MessageLookupByLibrary.simpleMessage(
      "Please enter description",
    ),
    "pleaseEnterEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Please enter email address",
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
    "pleaseEnterMobileNumber": MessageLookupByLibrary.simpleMessage(
      "Please enter mobile number",
    ),
    "pleaseEnterNetWage": MessageLookupByLibrary.simpleMessage(
      "Please enter the net wage",
    ),
    "pleaseEnterNotes": MessageLookupByLibrary.simpleMessage(
      "Please enter notes",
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
      "Please enter the SWIFT code",
    ),
    "pleaseEnterTaskDescription": MessageLookupByLibrary.simpleMessage(
      "Please enter task description",
    ),
    "pleaseEnterTitle": MessageLookupByLibrary.simpleMessage(
      "Please enter title",
    ),
    "pleaseEnterYourMobileNumberYouWillReceiveA6digit":
        MessageLookupByLibrary.simpleMessage(
          "Please enter your mobile number. You will receive a 6-digit code via SMS.",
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
    "pleaseSelectTaskType": MessageLookupByLibrary.simpleMessage(
      "Please select task type",
    ),
    "pleaseSelectTime": m21,
    "pleaseSelectVehicleType": MessageLookupByLibrary.simpleMessage(
      "Please select vehicle type",
    ),
    "purposeOfVisit": MessageLookupByLibrary.simpleMessage("Purpose of Visit"),
    "readLess": MessageLookupByLibrary.simpleMessage("read less"),
    "readMore": MessageLookupByLibrary.simpleMessage("read more"),
    "reason": MessageLookupByLibrary.simpleMessage("Reason"),
    "reject": MessageLookupByLibrary.simpleMessage("Reject"),
    "rejectReason": MessageLookupByLibrary.simpleMessage("Reject Reason"),
    "rejectReasonCannotBeEmpty": MessageLookupByLibrary.simpleMessage(
      "Reject Reason cannot be empty!",
    ),
    "rejectionReason": MessageLookupByLibrary.simpleMessage("Rejection Reason"),
    "rejectionReasonDetail": m22,
    "resendCodeLink": MessageLookupByLibrary.simpleMessage("Resend Code"),
    "resendIn": MessageLookupByLibrary.simpleMessage("Resend in "),
    "resendTimer": m23,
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
    "save": MessageLookupByLibrary.simpleMessage("Save"),
    "saveAvailability": MessageLookupByLibrary.simpleMessage(
      "Save Availability",
    ),
    "saveChanges": MessageLookupByLibrary.simpleMessage("Save Changes"),
    "schedule": MessageLookupByLibrary.simpleMessage("Schedule"),
    "scheduleCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Schedule created successfully",
    ),
    "scheduleList": MessageLookupByLibrary.simpleMessage("Schedule List"),
    "scheduleUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Schedule updated successfully",
    ),
    "search": MessageLookupByLibrary.simpleMessage("Search"),
    "searchCountryByNameOrCode": MessageLookupByLibrary.simpleMessage(
      "Search country by name or code",
    ),
    "searchHere": MessageLookupByLibrary.simpleMessage("Search Here"),
    "securingTheWorldDigitally": MessageLookupByLibrary.simpleMessage(
      "Securing the world, Digitally",
    ),
    "select": MessageLookupByLibrary.simpleMessage("Select"),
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
    "selectGuard": MessageLookupByLibrary.simpleMessage("Select Guard"),
    "selectGuardFirst": MessageLookupByLibrary.simpleMessage(
      "Select guard first",
    ),
    "selectGuardType": MessageLookupByLibrary.simpleMessage(
      "Select Guard Type",
    ),
    "selectLeaveType": MessageLookupByLibrary.simpleMessage(
      "Select leave type",
    ),
    "selectScheduling": MessageLookupByLibrary.simpleMessage(
      "Select scheduling",
    ),
    "selectShift": MessageLookupByLibrary.simpleMessage("Select Shift"),
    "selectSite": MessageLookupByLibrary.simpleMessage("Select Site"),
    "selectTime": MessageLookupByLibrary.simpleMessage("Select Time"),
    "selectToDate": MessageLookupByLibrary.simpleMessage("Select To Date"),
    "selectedSlots": MessageLookupByLibrary.simpleMessage("Selected Slots"),
    "serverErrorDescription": MessageLookupByLibrary.simpleMessage(
      "Wir haben derzeit Serverprobleme. Wir entschuldigen uns für die Unannehmlichkeiten. Bitte versuchen Sie es in ein paar Minuten erneut.",
    ),
    "serverErrorTitle": MessageLookupByLibrary.simpleMessage(
      "Etwas ist schiefgelaufen!",
    ),
    "settings": MessageLookupByLibrary.simpleMessage("Settings"),
    "shift": MessageLookupByLibrary.simpleMessage("Shift"),
    "shiftDetails": MessageLookupByLibrary.simpleMessage("Shift Details"),
    "shiftingCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Shifting Created Successfully",
    ),
    "shiftingList": MessageLookupByLibrary.simpleMessage("Shifting List"),
    "shiftingUpdateSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Shifting Update Successfully",
    ),
    "signInDesc": MessageLookupByLibrary.simpleMessage(
      "Sign in to access your account",
    ),
    "site": MessageLookupByLibrary.simpleMessage("Site"),
    "siteCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Site created successfully",
    ),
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
    "skip": MessageLookupByLibrary.simpleMessage("Skip"),
    "startDate": MessageLookupByLibrary.simpleMessage("Start Date"),
    "startDateCannotBeAfterEndDate": MessageLookupByLibrary.simpleMessage(
      "Start date cannot be after end date",
    ),
    "state": MessageLookupByLibrary.simpleMessage("State"),
    "stateList": MessageLookupByLibrary.simpleMessage("State List"),
    "storagePermissionLabel": MessageLookupByLibrary.simpleMessage("Speicher"),
    "success": MessageLookupByLibrary.simpleMessage("Success"),
    "successfullyResentCode": MessageLookupByLibrary.simpleMessage(
      "Successfully resent code!",
    ),
    "support": MessageLookupByLibrary.simpleMessage("Support"),
    "swiftCode": MessageLookupByLibrary.simpleMessage("SWIFT Code"),
    "taskCreatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Task created successfully",
    ),
    "taskDesc": MessageLookupByLibrary.simpleMessage(
      "Are you sure you want to delete this task?",
    ),
    "taskDocuments": MessageLookupByLibrary.simpleMessage("Task Documents"),
    "taskList": MessageLookupByLibrary.simpleMessage("Task List"),
    "taskTitleDesc": MessageLookupByLibrary.simpleMessage("Enter task title"),
    "taskType": MessageLookupByLibrary.simpleMessage("Task Type"),
    "taskUpdatedSuccessfully": MessageLookupByLibrary.simpleMessage(
      "Task updated successfully",
    ),
    "tasks": MessageLookupByLibrary.simpleMessage("Tasks & Reports"),
    "timeLogs": MessageLookupByLibrary.simpleMessage("Time Logs"),
    "timeoutErrorMessage": MessageLookupByLibrary.simpleMessage(
      "Zeitüberschreitung bei der Anfrage! Bitte versuchen Sie es erneut.",
    ),
    "title": MessageLookupByLibrary.simpleMessage("Title"),
    "toDate": MessageLookupByLibrary.simpleMessage("To"),
    "toTime": MessageLookupByLibrary.simpleMessage("To Time"),
    "todaySchedule": MessageLookupByLibrary.simpleMessage("Today\'s Schedule"),
    "todayTotalShift": MessageLookupByLibrary.simpleMessage(
      "Today Total Shift:",
    ),
    "totalDays": m24,
    "totalHours": MessageLookupByLibrary.simpleMessage("Total Hours"),
    "tryAgainButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Erneut versuchen",
    ),
    "unavailableSlots": MessageLookupByLibrary.simpleMessage(
      "Unavailable Slots",
    ),
    "underMaintenanceDescription": MessageLookupByLibrary.simpleMessage(
      "Unsere Plattform wird derzeit gewartet, um Ihnen ein besseres Erlebnis zu bieten. Wir sind in Kürze zurück – danke für Ihre Geduld!",
    ),
    "underMaintenanceTitle": MessageLookupByLibrary.simpleMessage(
      "Wir verbessern unseren Service für Sie!",
    ),
    "unknownErrorDescription": MessageLookupByLibrary.simpleMessage(
      "Es ist ein Fehler aufgetreten. Keine Sorge, wir beheben ihn so schnell wie möglich. Bis gleich.",
    ),
    "unknownErrorTitle": MessageLookupByLibrary.simpleMessage(
      "Etwas ist schiefgelaufen!",
    ),
    "unpaidLeave": MessageLookupByLibrary.simpleMessage("Unpaid Leave"),
    "unpaidLeavePolicy": MessageLookupByLibrary.simpleMessage(
      "Unpaid Leave Policy",
    ),
    "update": MessageLookupByLibrary.simpleMessage("Update"),
    "updateAvailableDescription": MessageLookupByLibrary.simpleMessage(
      "Wir haben viele neue Funktionen hinzugefügt und einige Fehler behoben, um Ihr Erlebnis zu verbessern.",
    ),
    "updateAvailableTitle": m25,
    "updateGuardType": MessageLookupByLibrary.simpleMessage(
      "Update Guard Type",
    ),
    "updateLaterButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Später aktualisieren",
    ),
    "updateNowButtonLabel": MessageLookupByLibrary.simpleMessage(
      "Jetzt aktualisieren",
    ),
    "updateSchedule": MessageLookupByLibrary.simpleMessage("Update Schedule"),
    "updateTask": MessageLookupByLibrary.simpleMessage("Update Task"),
    "updateVisitorEntry": MessageLookupByLibrary.simpleMessage(
      "Update Visitor Entry",
    ),
    "uploadDocuments": MessageLookupByLibrary.simpleMessage("Upload documents"),
    "uploadFileText": MessageLookupByLibrary.simpleMessage("Upload File"),
    "uploadedDocuments": MessageLookupByLibrary.simpleMessage(
      "Uploaded Documents",
    ),
    "userProfile": MessageLookupByLibrary.simpleMessage("User Profile"),
    "vehicleNumber": MessageLookupByLibrary.simpleMessage("Vehicle Number"),
    "vehicleType": MessageLookupByLibrary.simpleMessage("Vehicle Type"),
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
    "visitorEntrySuccess": MessageLookupByLibrary.simpleMessage(
      "Visitor Added Successful",
    ),
    "visitorEntryTitle": MessageLookupByLibrary.simpleMessage("Visitor Entry"),
    "visitorScreenTitle": MessageLookupByLibrary.simpleMessage("Visitor List"),
    "weeklySchedule": MessageLookupByLibrary.simpleMessage("Weekly Schedule"),
    "weight": MessageLookupByLibrary.simpleMessage("Weight (in kg)"),
    "welcome": MessageLookupByLibrary.simpleMessage("Welcome,"),
    "whoopsThisInformationIsNotAvailableForAMoment":
        MessageLookupByLibrary.simpleMessage(
          "Whoops ... This information is not available for a moment",
        ),
    "yesLabel": MessageLookupByLibrary.simpleMessage("Yes"),
    "youAreRequestingFor": MessageLookupByLibrary.simpleMessage(
      "You are requesting for ",
    ),
    "yourEmailAddress": MessageLookupByLibrary.simpleMessage(
      "Ihre E-Mail-Adresse",
    ),
  };
}
