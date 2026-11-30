// GENERATED CODE - DO NOT MODIFY BY HAND
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'intl/messages_all.dart';

// **************************************************************************
// Generator: Flutter Intl IDE plugin
// Made by Localizely
// **************************************************************************

// ignore_for_file: non_constant_identifier_names, lines_longer_than_80_chars
// ignore_for_file: join_return_with_assignment, prefer_final_in_for_each
// ignore_for_file: avoid_redundant_argument_values, avoid_escaping_inner_quotes

class AppLocalizations {
  AppLocalizations();

  static AppLocalizations? _current;

  static AppLocalizations get current {
    assert(
      _current != null,
      'No instance of AppLocalizations was loaded. Try to initialize the AppLocalizations delegate before accessing AppLocalizations.current.',
    );
    return _current!;
  }

  static const AppLocalizationDelegate delegate = AppLocalizationDelegate();

  static Future<AppLocalizations> load(Locale locale) {
    final name = (locale.countryCode?.isEmpty ?? false)
        ? locale.languageCode
        : locale.toString();
    final localeName = Intl.canonicalizedLocale(name);
    return initializeMessages(localeName).then((_) {
      Intl.defaultLocale = localeName;
      final instance = AppLocalizations();
      AppLocalizations._current = instance;

      return instance;
    });
  }

  static AppLocalizations of(BuildContext context) {
    final instance = AppLocalizations.maybeOf(context);
    assert(
      instance != null,
      'No instance of AppLocalizations present in the widget tree. Did you add AppLocalizations.delegate in localizationsDelegates?',
    );
    return instance!;
  }

  static AppLocalizations? maybeOf(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
  }

  /// `MAHAM`
  String get appName {
    return Intl.message('MAHAM', name: 'appName', desc: '', args: []);
  }

  /// `It seems we have faced an error. Don't worry we will fix it as soon as possible. We'll see you in a moment.`
  String get unknownErrorDescription {
    return Intl.message(
      'It seems we have faced an error. Don\'t worry we will fix it as soon as possible. We\'ll see you in a moment.',
      name: 'unknownErrorDescription',
      desc: '',
      args: [],
    );
  }

  /// `Something went wrong!`
  String get unknownErrorTitle {
    return Intl.message(
      'Something went wrong!',
      name: 'unknownErrorTitle',
      desc: '',
      args: [],
    );
  }

  /// `Request timeout! Please try again.`
  String get timeoutErrorMessage {
    return Intl.message(
      'Request timeout! Please try again.',
      name: 'timeoutErrorMessage',
      desc: '',
      args: [],
    );
  }

  /// `We are experiencing some server issues, we apologises for inconvenience. Please try again after few minutes.`
  String get serverErrorDescription {
    return Intl.message(
      'We are experiencing some server issues, we apologises for inconvenience. Please try again after few minutes.',
      name: 'serverErrorDescription',
      desc: '',
      args: [],
    );
  }

  /// `Looks like you are not connected to internet right now. Please check your internet connection and try again.`
  String get internetErrorDescription {
    return Intl.message(
      'Looks like you are not connected to internet right now. Please check your internet connection and try again.',
      name: 'internetErrorDescription',
      desc: '',
      args: [],
    );
  }

  /// `Permission Denied`
  String get permissionDeniedModalTitle {
    return Intl.message(
      'Permission Denied',
      name: 'permissionDeniedModalTitle',
      desc: '',
      args: [],
    );
  }

  /// `Access Denied`
  String get accessDenied {
    return Intl.message(
      'Access Denied',
      name: 'accessDenied',
      desc: '',
      args: [],
    );
  }

  /// `You do not have permission to access this screen. Please contact your administrator for permission.`
  String get youDontHavePermissionToAccessThisPage {
    return Intl.message(
      'You do not have permission to access this screen. Please contact your administrator for permission.',
      name: 'youDontHavePermissionToAccessThisPage',
      desc: '',
      args: [],
    );
  }

  /// `You have denied the {permissionName} permission. Please go to device settings to enable {permissionName} permissions.`
  String permissionDeniedDescription(Object permissionName) {
    return Intl.message(
      'You have denied the $permissionName permission. Please go to device settings to enable $permissionName permissions.',
      name: 'permissionDeniedDescription',
      desc: '',
      args: [permissionName],
    );
  }

  /// `Open Settings`
  String get openSettingsButtonLabel {
    return Intl.message(
      'Open Settings',
      name: 'openSettingsButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `It looks like {permissionName} access has been permanently disabled. Please go to your device settings to manually enable {permissionName} permissions.`
  String permissionPermanentlyDeniedDescription(Object permissionName) {
    return Intl.message(
      'It looks like $permissionName access has been permanently disabled. Please go to your device settings to manually enable $permissionName permissions.',
      name: 'permissionPermanentlyDeniedDescription',
      desc: '',
      args: [permissionName],
    );
  }

  /// `Camera`
  String get cameraPermissionLabel {
    return Intl.message(
      'Camera',
      name: 'cameraPermissionLabel',
      desc: '',
      args: [],
    );
  }

  /// `Storage`
  String get storagePermissionLabel {
    return Intl.message(
      'Storage',
      name: 'storagePermissionLabel',
      desc: '',
      args: [],
    );
  }

  /// `Photos`
  String get photosPermissionLabel {
    return Intl.message(
      'Photos',
      name: 'photosPermissionLabel',
      desc: '',
      args: [],
    );
  }

  /// `Notification`
  String get notificationPermissionLabel {
    return Intl.message(
      'Notification',
      name: 'notificationPermissionLabel',
      desc: '',
      args: [],
    );
  }

  /// `Copied to Clipboard`
  String get copiedToClipboardHint {
    return Intl.message(
      'Copied to Clipboard',
      name: 'copiedToClipboardHint',
      desc: '',
      args: [],
    );
  }

  /// `We're Improving Things for You!`
  String get underMaintenanceTitle {
    return Intl.message(
      'We\'re Improving Things for You!',
      name: 'underMaintenanceTitle',
      desc: '',
      args: [],
    );
  }

  /// `Our platform is currently under maintenance to bring you a better experience. We'll be back shortly - thank you for your patience!`
  String get underMaintenanceDescription {
    return Intl.message(
      'Our platform is currently under maintenance to bring you a better experience. We\'ll be back shortly - thank you for your patience!',
      name: 'underMaintenanceDescription',
      desc: '',
      args: [],
    );
  }

  /// `We have added lots of new feature and fixed some bugs to make your experience smooth.`
  String get updateAvailableDescription {
    return Intl.message(
      'We have added lots of new feature and fixed some bugs to make your experience smooth.',
      name: 'updateAvailableDescription',
      desc: '',
      args: [],
    );
  }

  /// `Update later`
  String get updateLaterButtonLabel {
    return Intl.message(
      'Update later',
      name: 'updateLaterButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `Update Now`
  String get updateNowButtonLabel {
    return Intl.message(
      'Update Now',
      name: 'updateNowButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `Language`
  String get languageScreenTitle {
    return Intl.message(
      'Language',
      name: 'languageScreenTitle',
      desc: '',
      args: [],
    );
  }

  /// `v{version} Available!`
  String updateAvailableTitle(Object version) {
    return Intl.message(
      'v$version Available!',
      name: 'updateAvailableTitle',
      desc: '',
      args: [version],
    );
  }

  /// `Please enter email address!`
  String get errorEmailAddressRequired {
    return Intl.message(
      'Please enter email address!',
      name: 'errorEmailAddressRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enter email address or mobile!`
  String get errorEmailMobileRequired {
    return Intl.message(
      'Please enter email address or mobile!',
      name: 'errorEmailMobileRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enter valid email address!`
  String get errorEmailAddressInvalidFormat {
    return Intl.message(
      'Please enter valid email address!',
      name: 'errorEmailAddressInvalidFormat',
      desc: '',
      args: [],
    );
  }

  /// `Please enter valid mobile number!`
  String get errorMobileInvalidFormat {
    return Intl.message(
      'Please enter valid mobile number!',
      name: 'errorMobileInvalidFormat',
      desc: '',
      args: [],
    );
  }

  /// `Try Again`
  String get tryAgainButtonLabel {
    return Intl.message(
      'Try Again',
      name: 'tryAgainButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `Something went wrong!`
  String get serverErrorTitle {
    return Intl.message(
      'Something went wrong!',
      name: 'serverErrorTitle',
      desc: '',
      args: [],
    );
  }

  /// `No Internet Connection!`
  String get internetErrorTitle {
    return Intl.message(
      'No Internet Connection!',
      name: 'internetErrorTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please enter full name!`
  String get errorFullNameRequired {
    return Intl.message(
      'Please enter full name!',
      name: 'errorFullNameRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enter otp code!`
  String get errorOtpCodeRequired {
    return Intl.message(
      'Please enter otp code!',
      name: 'errorOtpCodeRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enter valid otp code!`
  String get errorOtpCodeInvalid {
    return Intl.message(
      'Please enter valid otp code!',
      name: 'errorOtpCodeInvalid',
      desc: '',
      args: [],
    );
  }

  /// `Please enter password!`
  String get errorPasswordRequired {
    return Intl.message(
      'Please enter password!',
      name: 'errorPasswordRequired',
      desc: '',
      args: [],
    );
  }

  /// `Password must be 8–20 characters with uppercase, lowercase, number, and special character (!@#$%^&*_,.?’:;).`
  String get errorPasswordInvalidPattern {
    return Intl.message(
      'Password must be 8–20 characters with uppercase, lowercase, number, and special character (!@#\$%^&*_,.?’:;).',
      name: 'errorPasswordInvalidPattern',
      desc: '',
      args: [],
    );
  }

  /// `Password must be at least 8 characters`
  String get errorPasswordInvalidLength {
    return Intl.message(
      'Password must be at least 8 characters',
      name: 'errorPasswordInvalidLength',
      desc: '',
      args: [],
    );
  }

  /// `Please enter confirm password!`
  String get errorConfirmPasswordRequired {
    return Intl.message(
      'Please enter confirm password!',
      name: 'errorConfirmPasswordRequired',
      desc: '',
      args: [],
    );
  }

  /// `Your E-Mail Address`
  String get yourEmailAddress {
    return Intl.message(
      'Your E-Mail Address',
      name: 'yourEmailAddress',
      desc: '',
      args: [],
    );
  }

  /// `Please enter valid name`
  String get errorInvalidFullName {
    return Intl.message(
      'Please enter valid name',
      name: 'errorInvalidFullName',
      desc: '',
      args: [],
    );
  }

  /// `Enter full name`
  String get enterFirstName {
    return Intl.message(
      'Enter full name',
      name: 'enterFirstName',
      desc: '',
      args: [],
    );
  }

  /// `Enter last name`
  String get enterLastName {
    return Intl.message(
      'Enter last name',
      name: 'enterLastName',
      desc: '',
      args: [],
    );
  }

  /// `Enter your email address`
  String get enterYourEmailAddress {
    return Intl.message(
      'Enter your email address',
      name: 'enterYourEmailAddress',
      desc: '',
      args: [],
    );
  }

  /// `Enter Your Password`
  String get enterYourPassword {
    return Intl.message(
      'Enter Your Password',
      name: 'enterYourPassword',
      desc: '',
      args: [],
    );
  }

  /// `Password`
  String get password {
    return Intl.message('Password', name: 'password', desc: '', args: []);
  }

  /// `Login`
  String get login {
    return Intl.message('Login', name: 'login', desc: '', args: []);
  }

  /// `Logout`
  String get logout {
    return Intl.message('Logout', name: 'logout', desc: '', args: []);
  }

  /// `Are you sure you want to logout?`
  String get logoutDesc {
    return Intl.message(
      'Are you sure you want to logout?',
      name: 'logoutDesc',
      desc: '',
      args: [],
    );
  }

  /// `Password and confirm password must be same!`
  String get errorConfirmPasswordNotMatch {
    return Intl.message(
      'Password and confirm password must be same!',
      name: 'errorConfirmPasswordNotMatch',
      desc: '',
      args: [],
    );
  }

  /// `Forgot Password`
  String get forgotPasswordScreenTitle {
    return Intl.message(
      'Forgot Password',
      name: 'forgotPasswordScreenTitle',
      desc: '',
      args: [],
    );
  }

  /// `Forgot Password?`
  String get forgotPassword {
    return Intl.message(
      'Forgot Password?',
      name: 'forgotPassword',
      desc: '',
      args: [],
    );
  }

  /// `Get reset link with your email or mobile`
  String get forgotPasswordScreenDescription {
    return Intl.message(
      'Get reset link with your email or mobile',
      name: 'forgotPasswordScreenDescription',
      desc: '',
      args: [],
    );
  }

  /// `Enter your email address...`
  String get emailFieldHint {
    return Intl.message(
      'Enter your email address...',
      name: 'emailFieldHint',
      desc: '',
      args: [],
    );
  }

  /// `Continue`
  String get continueButtonLabel {
    return Intl.message(
      'Continue',
      name: 'continueButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `OTP Verification`
  String get otpVerificationScreenTitle {
    return Intl.message(
      'OTP Verification',
      name: 'otpVerificationScreenTitle',
      desc: '',
      args: [],
    );
  }

  /// `We’ve just sent you a 6 digit code to your email`
  String get otpVerificationScreenDescriptionEmail {
    return Intl.message(
      'We’ve just sent you a 6 digit code to your email',
      name: 'otpVerificationScreenDescriptionEmail',
      desc: '',
      args: [],
    );
  }

  /// `We’ve just sent you a 6 digit code to your mobile number`
  String get otpVerificationScreenDescriptionMobile {
    return Intl.message(
      'We’ve just sent you a 6 digit code to your mobile number',
      name: 'otpVerificationScreenDescriptionMobile',
      desc: '',
      args: [],
    );
  }

  /// `Didn’t receive code?`
  String get didntReceivedCode {
    return Intl.message(
      'Didn’t receive code?',
      name: 'didntReceivedCode',
      desc: '',
      args: [],
    );
  }

  /// `Resend in `
  String get resendIn {
    return Intl.message('Resend in ', name: 'resendIn', desc: '', args: []);
  }

  /// `Resend Code`
  String get resendCodeLink {
    return Intl.message(
      'Resend Code',
      name: 'resendCodeLink',
      desc: '',
      args: [],
    );
  }

  /// `{seconds} seconds`
  String resendTimer(Object seconds) {
    return Intl.message(
      '$seconds seconds',
      name: 'resendTimer',
      desc: '',
      args: [seconds],
    );
  }

  /// `Create New Password`
  String get resetPasswordScreenTitle {
    return Intl.message(
      'Create New Password',
      name: 'resetPasswordScreenTitle',
      desc: '',
      args: [],
    );
  }

  /// `Password`
  String get passwordFieldLabel {
    return Intl.message(
      'Password',
      name: 'passwordFieldLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter your password...`
  String get passwordFieldHint {
    return Intl.message(
      'Enter your password...',
      name: 'passwordFieldHint',
      desc: '',
      args: [],
    );
  }

  /// `Confirm Password`
  String get confirmPasswordFieldLabel {
    return Intl.message(
      'Confirm Password',
      name: 'confirmPasswordFieldLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter your confirm password...`
  String get confirmPasswordFieldHint {
    return Intl.message(
      'Enter your confirm password...',
      name: 'confirmPasswordFieldHint',
      desc: '',
      args: [],
    );
  }

  /// `Reset Password Successful`
  String get resetPasswordSuccessTitle {
    return Intl.message(
      'Reset Password Successful',
      name: 'resetPasswordSuccessTitle',
      desc: '',
      args: [],
    );
  }

  /// `Your password has been updated securely, You can now use your new password to log in.`
  String get resetPasswordSuccessDescription {
    return Intl.message(
      'Your password has been updated securely, You can now use your new password to log in.',
      name: 'resetPasswordSuccessDescription',
      desc: '',
      args: [],
    );
  }

  /// `Continue Login`
  String get continueLoginButtonLabel {
    return Intl.message(
      'Continue Login',
      name: 'continueLoginButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `Welcome,`
  String get welcome {
    return Intl.message('Welcome,', name: 'welcome', desc: '', args: []);
  }

  /// `Sign in to access your account`
  String get signInDesc {
    return Intl.message(
      'Sign in to access your account',
      name: 'signInDesc',
      desc: '',
      args: [],
    );
  }

  /// `E-Mail Address`
  String get emailAddressTitle {
    return Intl.message(
      'E-Mail Address',
      name: 'emailAddressTitle',
      desc: '',
      args: [],
    );
  }

  /// `E-Mail / Mobile`
  String get emailMobileTitle {
    return Intl.message(
      'E-Mail / Mobile',
      name: 'emailMobileTitle',
      desc: '',
      args: [],
    );
  }

  /// `Skip`
  String get skip {
    return Intl.message('Skip', name: 'skip', desc: '', args: []);
  }

  /// `Get Started`
  String get getStarted {
    return Intl.message('Get Started', name: 'getStarted', desc: '', args: []);
  }

  /// `Continue`
  String get continueLabel {
    return Intl.message('Continue', name: 'continueLabel', desc: '', args: []);
  }

  /// `Your new password must be unique from those previously used.`
  String get resetPasswordDesc {
    return Intl.message(
      'Your new password must be unique from those previously used.',
      name: 'resetPasswordDesc',
      desc: '',
      args: [],
    );
  }

  /// `No Notifications Yet!`
  String get emptyNotificationsTitle {
    return Intl.message(
      'No Notifications Yet!',
      name: 'emptyNotificationsTitle',
      desc: '',
      args: [],
    );
  }

  /// `You don’t have any notifications at the moment. Stay tuned for updates and important alerts.`
  String get emptyNotificationsDescription {
    return Intl.message(
      'You don’t have any notifications at the moment. Stay tuned for updates and important alerts.',
      name: 'emptyNotificationsDescription',
      desc: '',
      args: [],
    );
  }

  /// `Notification`
  String get notificationScreenTitle {
    return Intl.message(
      'Notification',
      name: 'notificationScreenTitle',
      desc: '',
      args: [],
    );
  }

  /// `Search country by name or code`
  String get searchCountryByNameOrCode {
    return Intl.message(
      'Search country by name or code',
      name: 'searchCountryByNameOrCode',
      desc: '',
      args: [],
    );
  }

  /// `Data Not Found`
  String get dataNotFound {
    return Intl.message(
      'Data Not Found',
      name: 'dataNotFound',
      desc: '',
      args: [],
    );
  }

  /// `Whoops ... This information is not available for a moment`
  String get whoopsThisInformationIsNotAvailableForAMoment {
    return Intl.message(
      'Whoops ... This information is not available for a moment',
      name: 'whoopsThisInformationIsNotAvailableForAMoment',
      desc: '',
      args: [],
    );
  }

  /// `Enter Email / Mobile Number`
  String get emailPhoneNumberHint {
    return Intl.message(
      'Enter Email / Mobile Number',
      name: 'emailPhoneNumberHint',
      desc: '',
      args: [],
    );
  }

  /// `Edit Profile Picture`
  String get editProfilePicture {
    return Intl.message(
      'Edit Profile Picture',
      name: 'editProfilePicture',
      desc: '',
      args: [],
    );
  }

  /// `Camera`
  String get camera {
    return Intl.message('Camera', name: 'camera', desc: '', args: []);
  }

  /// `Gallery`
  String get gallery {
    return Intl.message('Gallery', name: 'gallery', desc: '', args: []);
  }

  /// `Save Changes`
  String get saveChanges {
    return Intl.message(
      'Save Changes',
      name: 'saveChanges',
      desc: '',
      args: [],
    );
  }

  /// `Edit Profile`
  String get editProfile {
    return Intl.message(
      'Edit Profile',
      name: 'editProfile',
      desc: '',
      args: [],
    );
  }

  /// `Success`
  String get success {
    return Intl.message('Success', name: 'success', desc: '', args: []);
  }

  /// `OTP verified successfully`
  String get otpVerifiedSuccessfully {
    return Intl.message(
      'OTP verified successfully',
      name: 'otpVerifiedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Securing the world, Digitally`
  String get securingTheWorldDigitally {
    return Intl.message(
      'Securing the world, Digitally',
      name: 'securingTheWorldDigitally',
      desc: '',
      args: [],
    );
  }

  /// `Successfully resent code!`
  String get successfullyResentCode {
    return Intl.message(
      'Successfully resent code!',
      name: 'successfullyResentCode',
      desc: '',
      args: [],
    );
  }

  /// `Settings`
  String get settings {
    return Intl.message('Settings', name: 'settings', desc: '', args: []);
  }

  /// `Shift Details`
  String get shiftDetails {
    return Intl.message(
      'Shift Details',
      name: 'shiftDetails',
      desc: '',
      args: [],
    );
  }

  /// `Language`
  String get language {
    return Intl.message('Language', name: 'language', desc: '', args: []);
  }

  /// `Change Language`
  String get changeLanguage {
    return Intl.message(
      'Change Language',
      name: 'changeLanguage',
      desc: '',
      args: [],
    );
  }

  /// `Support`
  String get support {
    return Intl.message('Support', name: 'support', desc: '', args: []);
  }

  /// `Legal`
  String get legal {
    return Intl.message('Legal', name: 'legal', desc: '', args: []);
  }

  /// `App Settings`
  String get appSettings {
    return Intl.message(
      'App Settings',
      name: 'appSettings',
      desc: '',
      args: [],
    );
  }

  /// `Help & Legal`
  String get helpLegal {
    return Intl.message('Help & Legal', name: 'helpLegal', desc: '', args: []);
  }

  /// `Please enter mobile number`
  String get pleaseEnterMobileNumber {
    return Intl.message(
      'Please enter mobile number',
      name: 'pleaseEnterMobileNumber',
      desc: '',
      args: [],
    );
  }

  /// `Mobile Number`
  String get mobileNumber {
    return Intl.message(
      'Mobile Number',
      name: 'mobileNumber',
      desc: '',
      args: [],
    );
  }

  /// `Please enter email address`
  String get pleaseEnterEmailAddress {
    return Intl.message(
      'Please enter email address',
      name: 'pleaseEnterEmailAddress',
      desc: '',
      args: [],
    );
  }

  /// `Email Address`
  String get emailAddress {
    return Intl.message(
      'Email Address',
      name: 'emailAddress',
      desc: '',
      args: [],
    );
  }

  /// `Please enter last name`
  String get pleaseEnterLastName {
    return Intl.message(
      'Please enter last name',
      name: 'pleaseEnterLastName',
      desc: '',
      args: [],
    );
  }

  /// `Last Name`
  String get lastName {
    return Intl.message('Last Name', name: 'lastName', desc: '', args: []);
  }

  /// `First Name`
  String get firstName {
    return Intl.message('First Name', name: 'firstName', desc: '', args: []);
  }

  /// `Please enter first name`
  String get pleaseEnterFirstName {
    return Intl.message(
      'Please enter first name',
      name: 'pleaseEnterFirstName',
      desc: '',
      args: [],
    );
  }

  /// `Tasks and Logs`
  String get tasks {
    return Intl.message('Tasks and Logs', name: 'tasks', desc: '', args: []);
  }

  /// `Please enter your mobile number. You will receive a 6-digit code via SMS.`
  String get pleaseEnterYourMobileNumberYouWillReceiveA6digit {
    return Intl.message(
      'Please enter your mobile number. You will receive a 6-digit code via SMS.',
      name: 'pleaseEnterYourMobileNumberYouWillReceiveA6digit',
      desc: '',
      args: [],
    );
  }

  /// `Add Mobile Number`
  String get addMobileNumber {
    return Intl.message(
      'Add Mobile Number',
      name: 'addMobileNumber',
      desc: '',
      args: [],
    );
  }

  /// `Verify`
  String get verify {
    return Intl.message('Verify', name: 'verify', desc: '', args: []);
  }

  /// `Mark or Note`
  String get markOrNote {
    return Intl.message('Mark or Note', name: 'markOrNote', desc: '', args: []);
  }

  /// `Please enter title`
  String get pleaseEnterTitle {
    return Intl.message(
      'Please enter title',
      name: 'pleaseEnterTitle',
      desc: '',
      args: [],
    );
  }

  /// `Title`
  String get title {
    return Intl.message('Title', name: 'title', desc: '', args: []);
  }

  /// `Please enter description`
  String get pleaseEnterDescription {
    return Intl.message(
      'Please enter description',
      name: 'pleaseEnterDescription',
      desc: '',
      args: [],
    );
  }

  /// `Description`
  String get description {
    return Intl.message('Description', name: 'description', desc: '', args: []);
  }

  /// `Please select date`
  String get pleaseSelectDate {
    return Intl.message(
      'Please select date',
      name: 'pleaseSelectDate',
      desc: '',
      args: [],
    );
  }

  /// `Date`
  String get date {
    return Intl.message('Date', name: 'date', desc: '', args: []);
  }

  /// `Date & Time`
  String get incidentDateTime {
    return Intl.message(
      'Date & Time',
      name: 'incidentDateTime',
      desc: '',
      args: [],
    );
  }

  /// `Selfie Request`
  String get missedSelfieActions {
    return Intl.message(
      'Selfie Request',
      name: 'missedSelfieActions',
      desc: '',
      args: [],
    );
  }

  /// `Edit`
  String get edit {
    return Intl.message('Edit', name: 'edit', desc: '', args: []);
  }

  /// `Delete`
  String get delete {
    return Intl.message('Delete', name: 'delete', desc: '', args: []);
  }

  /// `No visitors yet`
  String get emptyVisitorTitle {
    return Intl.message(
      'No visitors yet',
      name: 'emptyVisitorTitle',
      desc: '',
      args: [],
    );
  }

  /// `Add visitors using the top right button`
  String get emptyVisitorDescription {
    return Intl.message(
      'Add visitors using the top right button',
      name: 'emptyVisitorDescription',
      desc: '',
      args: [],
    );
  }

  /// `Visitor`
  String get visitorScreenTitle {
    return Intl.message(
      'Visitor',
      name: 'visitorScreenTitle',
      desc: '',
      args: [],
    );
  }

  /// `Visitor Entry`
  String get visitorEntryTitle {
    return Intl.message(
      'Visitor Entry',
      name: 'visitorEntryTitle',
      desc: '',
      args: [],
    );
  }

  /// `Visitor Added Successfully`
  String get visitorEntrySuccess {
    return Intl.message(
      'Visitor Added Successfully',
      name: 'visitorEntrySuccess',
      desc: '',
      args: [],
    );
  }

  /// `Visitor scanned successfully`
  String get visitorScanSuccess {
    return Intl.message(
      'Visitor scanned successfully',
      name: 'visitorScanSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Confirm Visitor Scan`
  String get visitorScanConfirmTitle {
    return Intl.message(
      'Confirm Visitor Scan',
      name: 'visitorScanConfirmTitle',
      desc: '',
      args: [],
    );
  }

  /// `Visitor ID`
  String get visitorIdLabel {
    return Intl.message(
      'Visitor ID',
      name: 'visitorIdLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter visitor location`
  String get enterVisitorLocation {
    return Intl.message(
      'Enter visitor location',
      name: 'enterVisitorLocation',
      desc: '',
      args: [],
    );
  }

  /// `Scan Visitor QR Code`
  String get visitorQrScanTitle {
    return Intl.message(
      'Scan Visitor QR Code',
      name: 'visitorQrScanTitle',
      desc: '',
      args: [],
    );
  }

  /// `Align the visitor QR code within the frame`
  String get visitorQrScanHint {
    return Intl.message(
      'Align the visitor QR code within the frame',
      name: 'visitorQrScanHint',
      desc: '',
      args: [],
    );
  }

  /// `Visitor Detail`
  String get visitorDetail {
    return Intl.message(
      'Visitor Detail',
      name: 'visitorDetail',
      desc: '',
      args: [],
    );
  }

  /// `Generate QR Code`
  String get generateQrCode {
    return Intl.message(
      'Generate QR Code',
      name: 'generateQrCode',
      desc: '',
      args: [],
    );
  }

  /// `Generate a unique QR code for the visitor to scan at checkpoints.`
  String get generateQrCodeDesc {
    return Intl.message(
      'Generate a unique QR code for the visitor to scan at checkpoints.',
      name: 'generateQrCodeDesc',
      desc: '',
      args: [],
    );
  }

  /// `Align the site QR code within the frame`
  String get qrScanHint {
    return Intl.message(
      'Align the site QR code within the frame',
      name: 'qrScanHint',
      desc: '',
      args: [],
    );
  }

  /// `Scan successful`
  String get scanSuccessful {
    return Intl.message(
      'Scan successful',
      name: 'scanSuccessful',
      desc: '',
      args: [],
    );
  }

  /// `Scan Visitor QR`
  String get scanVisitorQr {
    return Intl.message(
      'Scan Visitor QR',
      name: 'scanVisitorQr',
      desc: '',
      args: [],
    );
  }

  /// `Camera permission is required to scan QR codes`
  String get cameraPermissionRequired {
    return Intl.message(
      'Camera permission is required to scan QR codes',
      name: 'cameraPermissionRequired',
      desc: '',
      args: [],
    );
  }

  /// `Visitor ID Detected`
  String get visitorIdDetected {
    return Intl.message(
      'Visitor ID Detected',
      name: 'visitorIdDetected',
      desc: '',
      args: [],
    );
  }

  /// `Enter scanning location (e.g. Front Gate, Lobby)`
  String get locationHint {
    return Intl.message(
      'Enter scanning location (e.g. Front Gate, Lobby)',
      name: 'locationHint',
      desc: '',
      args: [],
    );
  }

  /// `Confirm Scan`
  String get confirmScan {
    return Intl.message(
      'Confirm Scan',
      name: 'confirmScan',
      desc: '',
      args: [],
    );
  }

  /// `Visitor List`
  String get visitorList {
    return Intl.message(
      'Visitor List',
      name: 'visitorList',
      desc: '',
      args: [],
    );
  }

  /// `This field is required`
  String get errorExtraInputRequired {
    return Intl.message(
      'This field is required',
      name: 'errorExtraInputRequired',
      desc: '',
      args: [],
    );
  }

  /// `Full Name`
  String get fullName {
    return Intl.message('Full Name', name: 'fullName', desc: '', args: []);
  }

  /// `Enter full name`
  String get enterFullName {
    return Intl.message(
      'Enter full name',
      name: 'enterFullName',
      desc: '',
      args: [],
    );
  }

  /// `Enter mobile number`
  String get enterMobileNumber {
    return Intl.message(
      'Enter mobile number',
      name: 'enterMobileNumber',
      desc: '',
      args: [],
    );
  }

  /// `Purpose of Visit`
  String get purposeOfVisit {
    return Intl.message(
      'Purpose of Visit',
      name: 'purposeOfVisit',
      desc: '',
      args: [],
    );
  }

  /// `Enter purpose`
  String get enterPurpose {
    return Intl.message(
      'Enter purpose',
      name: 'enterPurpose',
      desc: '',
      args: [],
    );
  }

  /// `Vehicle Type`
  String get vehicleType {
    return Intl.message(
      'Vehicle Type',
      name: 'vehicleType',
      desc: '',
      args: [],
    );
  }

  /// `e.g., Bike, Car`
  String get egBikeCar {
    return Intl.message(
      'e.g., Bike, Car',
      name: 'egBikeCar',
      desc: '',
      args: [],
    );
  }

  /// `Vehicle Number`
  String get vehicleNumber {
    return Intl.message(
      'Vehicle Number',
      name: 'vehicleNumber',
      desc: '',
      args: [],
    );
  }

  /// `e.g., MH12AB1234`
  String get egMh12ab1234 {
    return Intl.message(
      'e.g., MH12AB1234',
      name: 'egMh12ab1234',
      desc: '',
      args: [],
    );
  }

  /// `Add Mark or Note`
  String get addMarkOrNote {
    return Intl.message(
      'Add Mark or Note',
      name: 'addMarkOrNote',
      desc: '',
      args: [],
    );
  }

  /// `Edit Mark or Note`
  String get editMarkOrNote {
    return Intl.message(
      'Edit Mark or Note',
      name: 'editMarkOrNote',
      desc: '',
      args: [],
    );
  }

  /// `Save`
  String get save {
    return Intl.message('Save', name: 'save', desc: '', args: []);
  }

  /// `Total Hours`
  String get totalHours {
    return Intl.message('Total Hours', name: 'totalHours', desc: '', args: []);
  }

  /// `Check-out`
  String get checkout {
    return Intl.message('Check-out', name: 'checkout', desc: '', args: []);
  }

  /// `Check-in`
  String get checkin {
    return Intl.message('Check-in', name: 'checkin', desc: '', args: []);
  }

  /// `Apply Leave`
  String get applyLeave {
    return Intl.message('Apply Leave', name: 'applyLeave', desc: '', args: []);
  }

  /// `Today's Schedule`
  String get todaySchedule {
    return Intl.message(
      'Today\'s Schedule',
      name: 'todaySchedule',
      desc: '',
      args: [],
    );
  }

  /// `Shift`
  String get shift {
    return Intl.message('Shift', name: 'shift', desc: '', args: []);
  }

  /// `Today Total Shift:`
  String get todayTotalShift {
    return Intl.message(
      'Today Total Shift:',
      name: 'todayTotalShift',
      desc: '',
      args: [],
    );
  }

  /// `General:`
  String get general {
    return Intl.message('General:', name: 'general', desc: '', args: []);
  }

  /// `Address`
  String get address {
    return Intl.message('Address', name: 'address', desc: '', args: []);
  }

  /// `Download Pay Slip`
  String get downloadPaySlip {
    return Intl.message(
      'Download Pay Slip',
      name: 'downloadPaySlip',
      desc: '',
      args: [],
    );
  }

  /// `View Payment History`
  String get viewPaymentHistory {
    return Intl.message(
      'View Payment History',
      name: 'viewPaymentHistory',
      desc: '',
      args: [],
    );
  }

  /// `Payroll History`
  String get payrollHistory {
    return Intl.message(
      'Payroll History',
      name: 'payrollHistory',
      desc: '',
      args: [],
    );
  }

  /// `No Data Found`
  String get noDataFound {
    return Intl.message(
      'No Data Found',
      name: 'noDataFound',
      desc: '',
      args: [],
    );
  }

  /// `{consumed} Consumed`
  String consumed(Object consumed) {
    return Intl.message(
      '$consumed Consumed',
      name: 'consumed',
      desc: '',
      args: [consumed],
    );
  }

  /// `Consumed`
  String get consumedTitle {
    return Intl.message('Consumed', name: 'consumedTitle', desc: '', args: []);
  }

  /// `Accrued so far`
  String get accruedSoFar {
    return Intl.message(
      'Accrued so far',
      name: 'accruedSoFar',
      desc: '',
      args: [],
    );
  }

  /// `Annual Quota`
  String get annualQuota {
    return Intl.message(
      'Annual Quota',
      name: 'annualQuota',
      desc: '',
      args: [],
    );
  }

  /// `Available`
  String get available {
    return Intl.message('Available', name: 'available', desc: '', args: []);
  }

  /// `Leave Balance`
  String get leaveBalance {
    return Intl.message(
      'Leave Balance',
      name: 'leaveBalance',
      desc: '',
      args: [],
    );
  }

  /// `Leave History`
  String get leaveHistory {
    return Intl.message(
      'Leave History',
      name: 'leaveHistory',
      desc: '',
      args: [],
    );
  }

  /// `Leave`
  String get leave {
    return Intl.message('Leave', name: 'leave', desc: '', args: []);
  }

  /// `{leaveType} Balance`
  String leaveTypeBalance(Object leaveType) {
    return Intl.message(
      '$leaveType Balance',
      name: 'leaveTypeBalance',
      desc: '',
      args: [leaveType],
    );
  }

  /// `Please select vehicle type`
  String get pleaseSelectVehicleType {
    return Intl.message(
      'Please select vehicle type',
      name: 'pleaseSelectVehicleType',
      desc: '',
      args: [],
    );
  }

  /// `Payroll`
  String get payroll {
    return Intl.message('Payroll', name: 'payroll', desc: '', args: []);
  }

  /// `Are you sure you want to delete?`
  String get deleteDesc {
    return Intl.message(
      'Are you sure you want to delete?',
      name: 'deleteDesc',
      desc: '',
      args: [],
    );
  }

  /// `Cancel`
  String get cancel {
    return Intl.message('Cancel', name: 'cancel', desc: '', args: []);
  }

  /// `Remove`
  String get remove {
    return Intl.message('Remove', name: 'remove', desc: '', args: []);
  }

  /// `Attendance`
  String get attendance {
    return Intl.message('Attendance', name: 'attendance', desc: '', args: []);
  }

  /// `Instruction`
  String get instruction {
    return Intl.message('Instruction', name: 'instruction', desc: '', args: []);
  }

  /// ` read more`
  String get readMore {
    return Intl.message(' read more', name: 'readMore', desc: '', args: []);
  }

  /// ` read less`
  String get readLess {
    return Intl.message(' read less', name: 'readLess', desc: '', args: []);
  }

  /// `Attendance Info`
  String get attendanceInfo {
    return Intl.message(
      'Attendance Info',
      name: 'attendanceInfo',
      desc: '',
      args: [],
    );
  }

  /// `User Profile`
  String get userProfile {
    return Intl.message(
      'User Profile',
      name: 'userProfile',
      desc: '',
      args: [],
    );
  }

  /// `No employee list found!`
  String get emptyEmployeeTitle {
    return Intl.message(
      'No employee list found!',
      name: 'emptyEmployeeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please add employees`
  String get emptyEmployeeDescription {
    return Intl.message(
      'Please add employees',
      name: 'emptyEmployeeDescription',
      desc: '',
      args: [],
    );
  }

  /// `Gender`
  String get gender {
    return Intl.message('Gender', name: 'gender', desc: '', args: []);
  }

  /// `Date of Birth`
  String get dateOfBirth {
    return Intl.message(
      'Date of Birth',
      name: 'dateOfBirth',
      desc: '',
      args: [],
    );
  }

  /// `Physical Details`
  String get physicalDetails {
    return Intl.message(
      'Physical Details',
      name: 'physicalDetails',
      desc: '',
      args: [],
    );
  }

  /// `Height (in cm)`
  String get height {
    return Intl.message('Height (in cm)', name: 'height', desc: '', args: []);
  }

  /// `Weight (in kg)`
  String get weight {
    return Intl.message('Weight (in kg)', name: 'weight', desc: '', args: []);
  }

  /// `Enter Height`
  String get enterHeight {
    return Intl.message(
      'Enter Height',
      name: 'enterHeight',
      desc: '',
      args: [],
    );
  }

  /// `Enter Weight`
  String get enterWeight {
    return Intl.message(
      'Enter Weight',
      name: 'enterWeight',
      desc: '',
      args: [],
    );
  }

  /// `Join Date`
  String get joinDate {
    return Intl.message('Join Date', name: 'joinDate', desc: '', args: []);
  }

  /// `Enter Join Date`
  String get hintJoinDate {
    return Intl.message(
      'Enter Join Date',
      name: 'hintJoinDate',
      desc: '',
      args: [],
    );
  }

  /// `Notes`
  String get notes {
    return Intl.message('Notes', name: 'notes', desc: '', args: []);
  }

  /// `Enter Notes`
  String get enterNotes {
    return Intl.message('Enter Notes', name: 'enterNotes', desc: '', args: []);
  }

  /// `Passport Number`
  String get passportNumber {
    return Intl.message(
      'Passport Number',
      name: 'passportNumber',
      desc: '',
      args: [],
    );
  }

  /// `Enter Passport Number`
  String get enterPassportNumber {
    return Intl.message(
      'Enter Passport Number',
      name: 'enterPassportNumber',
      desc: '',
      args: [],
    );
  }

  /// `Passport Expiry Date`
  String get passportExpiryDate {
    return Intl.message(
      'Passport Expiry Date',
      name: 'passportExpiryDate',
      desc: '',
      args: [],
    );
  }

  /// `Driving Licence Number`
  String get drivingLicenceNumber {
    return Intl.message(
      'Driving Licence Number',
      name: 'drivingLicenceNumber',
      desc: '',
      args: [],
    );
  }

  /// `Enter Driving Licence Number`
  String get enterDrivingLicenceNumber {
    return Intl.message(
      'Enter Driving Licence Number',
      name: 'enterDrivingLicenceNumber',
      desc: '',
      args: [],
    );
  }

  /// `Driving Licence Expiry Date`
  String get drivingLicenceExpiryDate {
    return Intl.message(
      'Driving Licence Expiry Date',
      name: 'drivingLicenceExpiryDate',
      desc: '',
      args: [],
    );
  }

  /// `Qualification`
  String get qualification {
    return Intl.message(
      'Qualification',
      name: 'qualification',
      desc: '',
      args: [],
    );
  }

  /// `Enter Qualification`
  String get enterQualification {
    return Intl.message(
      'Enter Qualification',
      name: 'enterQualification',
      desc: '',
      args: [],
    );
  }

  /// `Experience (in years)`
  String get experience {
    return Intl.message(
      'Experience (in years)',
      name: 'experience',
      desc: '',
      args: [],
    );
  }

  /// `Enter Experience`
  String get enterExperience {
    return Intl.message(
      'Enter Experience',
      name: 'enterExperience',
      desc: '',
      args: [],
    );
  }

  /// `Location`
  String get location {
    return Intl.message('Location', name: 'location', desc: '', args: []);
  }

  /// `Please select location`
  String get pleaseSelectLocation {
    return Intl.message(
      'Please select location',
      name: 'pleaseSelectLocation',
      desc: '',
      args: [],
    );
  }

  /// `Employee Entry`
  String get employeeEntryTitle {
    return Intl.message(
      'Employee Entry',
      name: 'employeeEntryTitle',
      desc: '',
      args: [],
    );
  }

  /// `Create Shifting`
  String get createShifting {
    return Intl.message(
      'Create Shifting',
      name: 'createShifting',
      desc: '',
      args: [],
    );
  }

  /// `Duty Type`
  String get dutyType {
    return Intl.message('Duty Type', name: 'dutyType', desc: '', args: []);
  }

  /// `Select Duty Type`
  String get selectDutyType {
    return Intl.message(
      'Select Duty Type',
      name: 'selectDutyType',
      desc: '',
      args: [],
    );
  }

  /// `From Time`
  String get fromTime {
    return Intl.message('From Time', name: 'fromTime', desc: '', args: []);
  }

  /// `To Time`
  String get toTime {
    return Intl.message('To Time', name: 'toTime', desc: '', args: []);
  }

  /// `Site`
  String get site {
    return Intl.message('Site', name: 'site', desc: '', args: []);
  }

  /// `No site list found!`
  String get noSiteYet {
    return Intl.message(
      'No site list found!',
      name: 'noSiteYet',
      desc: '',
      args: [],
    );
  }

  /// `Add site using the bottom right button.`
  String get addSiteUsingTheBottomRightButton {
    return Intl.message(
      'Add site using the bottom right button.',
      name: 'addSiteUsingTheBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `Create Site List`
  String get createSiteList {
    return Intl.message(
      'Create Site List',
      name: 'createSiteList',
      desc: '',
      args: [],
    );
  }

  /// `Site created successfully`
  String get siteCreatedSuccessfully {
    return Intl.message(
      'Site created successfully',
      name: 'siteCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Site edited successfully`
  String get siteEditedSuccessfully {
    return Intl.message(
      'Site edited successfully',
      name: 'siteEditedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Add Site`
  String get addSite {
    return Intl.message('Add Site', name: 'addSite', desc: '', args: []);
  }

  /// `Edit Site`
  String get editSite {
    return Intl.message('Edit Site', name: 'editSite', desc: '', args: []);
  }

  /// `Please enter full name`
  String get pleaseEnterFullName {
    return Intl.message(
      'Please enter full name',
      name: 'pleaseEnterFullName',
      desc: '',
      args: [],
    );
  }

  /// `Please enter password`
  String get pleaseEnterPassword {
    return Intl.message(
      'Please enter password',
      name: 'pleaseEnterPassword',
      desc: '',
      args: [],
    );
  }

  /// `Country`
  String get country {
    return Intl.message('Country', name: 'country', desc: '', args: []);
  }

  /// `State`
  String get state {
    return Intl.message('State', name: 'state', desc: '', args: []);
  }

  /// `City`
  String get city {
    return Intl.message('City', name: 'city', desc: '', args: []);
  }

  /// `Shifting Created Successfully`
  String get shiftingCreatedSuccessfully {
    return Intl.message(
      'Shifting Created Successfully',
      name: 'shiftingCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Select Site`
  String get selectSite {
    return Intl.message('Select Site', name: 'selectSite', desc: '', args: []);
  }

  /// `Employee List`
  String get employeeListTitle {
    return Intl.message(
      'Employee List',
      name: 'employeeListTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to edit?`
  String get editDesc {
    return Intl.message(
      'Are you sure want to edit?',
      name: 'editDesc',
      desc: '',
      args: [],
    );
  }

  /// `Edit Successful`
  String get editSuccessful {
    return Intl.message(
      'Edit Successful',
      name: 'editSuccessful',
      desc: '',
      args: [],
    );
  }

  /// `Upload File`
  String get uploadFileText {
    return Intl.message(
      'Upload File',
      name: 'uploadFileText',
      desc: '',
      args: [],
    );
  }

  /// `Male`
  String get male {
    return Intl.message('Male', name: 'male', desc: '', args: []);
  }

  /// `Female`
  String get female {
    return Intl.message('Female', name: 'female', desc: '', args: []);
  }

  /// `Other`
  String get other {
    return Intl.message('Other', name: 'other', desc: '', args: []);
  }

  /// `Employee Type`
  String get employeeType {
    return Intl.message(
      'Employee Type',
      name: 'employeeType',
      desc: '',
      args: [],
    );
  }

  /// `Select Employee Type`
  String get selectEmployeeType {
    return Intl.message(
      'Select Employee Type',
      name: 'selectEmployeeType',
      desc: '',
      args: [],
    );
  }

  /// `Select Gender`
  String get selectGender {
    return Intl.message(
      'Select Gender',
      name: 'selectGender',
      desc: '',
      args: [],
    );
  }

  /// `Please enter address`
  String get pleaseEnterAddress {
    return Intl.message(
      'Please enter address',
      name: 'pleaseEnterAddress',
      desc: '',
      args: [],
    );
  }

  /// `Please select country`
  String get pleaseSelectCountry {
    return Intl.message(
      'Please select country',
      name: 'pleaseSelectCountry',
      desc: '',
      args: [],
    );
  }

  /// `Please select state`
  String get pleaseSelectState {
    return Intl.message(
      'Please select state',
      name: 'pleaseSelectState',
      desc: '',
      args: [],
    );
  }

  /// `Employee Documents`
  String get employeeDocuments {
    return Intl.message(
      'Employee Documents',
      name: 'employeeDocuments',
      desc: '',
      args: [],
    );
  }

  /// `Upload documents`
  String get uploadDocuments {
    return Intl.message(
      'Upload documents',
      name: 'uploadDocuments',
      desc: '',
      args: [],
    );
  }

  /// `Some files were not added because they are of unsupported type.`
  String get filesUnsupportedTypeDesc {
    return Intl.message(
      'Some files were not added because they are of unsupported type.',
      name: 'filesUnsupportedTypeDesc',
      desc: '',
      args: [],
    );
  }

  /// `Some files were not added because they exceeded the maximum size of {size} MB.`
  String fileSizeLimit(Object size) {
    return Intl.message(
      'Some files were not added because they exceeded the maximum size of $size MB.',
      name: 'fileSizeLimit',
      desc: '',
      args: [size],
    );
  }

  /// `You can select a maximum of {count} files.`
  String fileCountLimit(Object count) {
    return Intl.message(
      'You can select a maximum of $count files.',
      name: 'fileCountLimit',
      desc: '',
      args: [count],
    );
  }

  /// `Please select city`
  String get pleaseSelectCity {
    return Intl.message(
      'Please select city',
      name: 'pleaseSelectCity',
      desc: '',
      args: [],
    );
  }

  /// `Shifting Update Successfully`
  String get shiftingUpdateSuccessfully {
    return Intl.message(
      'Shifting Update Successfully',
      name: 'shiftingUpdateSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Shifting List`
  String get shiftingList {
    return Intl.message(
      'Shifting List',
      name: 'shiftingList',
      desc: '',
      args: [],
    );
  }

  /// `Address should be at least of 3 characters`
  String get errorAddressInputMinLength {
    return Intl.message(
      'Address should be at least of 3 characters',
      name: 'errorAddressInputMinLength',
      desc: '',
      args: [],
    );
  }

  /// `No instruction list found!`
  String get noInstructionText {
    return Intl.message(
      'No instruction list found!',
      name: 'noInstructionText',
      desc: '',
      args: [],
    );
  }

  /// `Add Instruction Using The Bottom Right Button`
  String get addInstructionText {
    return Intl.message(
      'Add Instruction Using The Bottom Right Button',
      name: 'addInstructionText',
      desc: '',
      args: [],
    );
  }

  /// `Add Instruction`
  String get addInstruction {
    return Intl.message(
      'Add Instruction',
      name: 'addInstruction',
      desc: '',
      args: [],
    );
  }

  /// `Edit Instruction`
  String get editInstruction {
    return Intl.message(
      'Edit Instruction',
      name: 'editInstruction',
      desc: '',
      args: [],
    );
  }

  /// `Instruction created successfully.`
  String get instructionCreatedSuccessfully {
    return Intl.message(
      'Instruction created successfully.',
      name: 'instructionCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Instruction updated successfully.`
  String get instructionUpdatedSuccessfully {
    return Intl.message(
      'Instruction updated successfully.',
      name: 'instructionUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Employee`
  String get employee {
    return Intl.message('Employee', name: 'employee', desc: '', args: []);
  }

  /// `Select Employee`
  String get selectEmployee {
    return Intl.message(
      'Select Employee',
      name: 'selectEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Select Shift`
  String get selectShift {
    return Intl.message(
      'Select Shift',
      name: 'selectShift',
      desc: '',
      args: [],
    );
  }

  /// `Assign Employee`
  String get assignEmployee {
    return Intl.message(
      'Assign Employee',
      name: 'assignEmployee',
      desc: '',
      args: [],
    );
  }

  /// `No shift available for this site`
  String get noShiftAvailableForThisSite {
    return Intl.message(
      'No shift available for this site',
      name: 'noShiftAvailableForThisSite',
      desc: '',
      args: [],
    );
  }

  /// `No site available`
  String get noSiteAvailable {
    return Intl.message(
      'No site available',
      name: 'noSiteAvailable',
      desc: '',
      args: [],
    );
  }

  /// `No employee available`
  String get noEmployeeAvailable {
    return Intl.message(
      'No employee available',
      name: 'noEmployeeAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Select From Date`
  String get selectFromDate {
    return Intl.message(
      'Select From Date',
      name: 'selectFromDate',
      desc: '',
      args: [],
    );
  }

  /// `To Date`
  String get toDate {
    return Intl.message('To Date', name: 'toDate', desc: '', args: []);
  }

  /// `Select To Date`
  String get selectToDate {
    return Intl.message(
      'Select To Date',
      name: 'selectToDate',
      desc: '',
      args: [],
    );
  }

  /// `Please select From Date first`
  String get pleaseSelectFromDateFirst {
    return Intl.message(
      'Please select From Date first',
      name: 'pleaseSelectFromDateFirst',
      desc: '',
      args: [],
    );
  }

  /// `From`
  String get from {
    return Intl.message('From', name: 'from', desc: '', args: []);
  }

  /// `To`
  String get to {
    return Intl.message('To', name: 'to', desc: '', args: []);
  }

  /// `Please select site`
  String get pleaseSelectSite {
    return Intl.message(
      'Please select site',
      name: 'pleaseSelectSite',
      desc: '',
      args: [],
    );
  }

  /// `Please select document`
  String get pleaseSelectDocument {
    return Intl.message(
      'Please select document',
      name: 'pleaseSelectDocument',
      desc: '',
      args: [],
    );
  }

  /// `Search`
  String get search {
    return Intl.message('Search', name: 'search', desc: '', args: []);
  }

  /// `Search Here`
  String get searchHere {
    return Intl.message('Search Here', name: 'searchHere', desc: '', args: []);
  }

  /// `List`
  String get list {
    return Intl.message('List', name: 'list', desc: '', args: []);
  }

  /// `Please select country first`
  String get pleaseSelectCountryFirst {
    return Intl.message(
      'Please select country first',
      name: 'pleaseSelectCountryFirst',
      desc: '',
      args: [],
    );
  }

  /// `Country List`
  String get countryList {
    return Intl.message(
      'Country List',
      name: 'countryList',
      desc: '',
      args: [],
    );
  }

  /// `State List`
  String get stateList {
    return Intl.message('State List', name: 'stateList', desc: '', args: []);
  }

  /// `City List`
  String get cityList {
    return Intl.message('City List', name: 'cityList', desc: '', args: []);
  }

  /// `Please select state first`
  String get pleaseSelectStateFirst {
    return Intl.message(
      'Please select state first',
      name: 'pleaseSelectStateFirst',
      desc: '',
      args: [],
    );
  }

  /// `Please enter site name`
  String get pleaseEnterSiteName {
    return Intl.message(
      'Please enter site name',
      name: 'pleaseEnterSiteName',
      desc: '',
      args: [],
    );
  }

  /// `Site Name`
  String get siteName {
    return Intl.message('Site Name', name: 'siteName', desc: '', args: []);
  }

  /// `Site List`
  String get siteList {
    return Intl.message('Site List', name: 'siteList', desc: '', args: []);
  }

  /// `Create`
  String get create {
    return Intl.message('Create', name: 'create', desc: '', args: []);
  }

  /// `Update`
  String get update {
    return Intl.message('Update', name: 'update', desc: '', args: []);
  }

  /// `Please select instruction`
  String get pleaseSelectInstruction {
    return Intl.message(
      'Please select instruction',
      name: 'pleaseSelectInstruction',
      desc: '',
      args: [],
    );
  }

  /// `Please select site first`
  String get pleaseSelectSiteFirst {
    return Intl.message(
      'Please select site first',
      name: 'pleaseSelectSiteFirst',
      desc: '',
      args: [],
    );
  }

  /// `Instruction List`
  String get instructionList {
    return Intl.message(
      'Instruction List',
      name: 'instructionList',
      desc: '',
      args: [],
    );
  }

  /// `Add Employee`
  String get addEmployee {
    return Intl.message(
      'Add Employee',
      name: 'addEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Edit Employee`
  String get editEmployee {
    return Intl.message(
      'Edit Employee',
      name: 'editEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Address`
  String get addressLabel {
    return Intl.message('Address', name: 'addressLabel', desc: '', args: []);
  }

  /// `Add employee using the bottom right button.`
  String get addEmployeeDesc {
    return Intl.message(
      'Add employee using the bottom right button.',
      name: 'addEmployeeDesc',
      desc: '',
      args: [],
    );
  }

  /// `Employee created successfully.`
  String get employeeCreatedSuccessfully {
    return Intl.message(
      'Employee created successfully.',
      name: 'employeeCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Employee updated successfully.`
  String get employeeUpdatedSuccessfully {
    return Intl.message(
      'Employee updated successfully.',
      name: 'employeeUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Employee`
  String get inactiveEmployee {
    return Intl.message(
      'Inactive Employee',
      name: 'inactiveEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Active Employee`
  String get activeEmployee {
    return Intl.message(
      'Active Employee',
      name: 'activeEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Inactive`
  String get inActive {
    return Intl.message('Inactive', name: 'inActive', desc: '', args: []);
  }

  /// `Active`
  String get active {
    return Intl.message('Active', name: 'active', desc: '', args: []);
  }

  /// `Please active the employee in order to delete`
  String get activeEmployeeDesc {
    return Intl.message(
      'Please active the employee in order to delete',
      name: 'activeEmployeeDesc',
      desc: '',
      args: [],
    );
  }

  /// `Please active site to delete.`
  String get pleaseActiveSiteToDelete {
    return Intl.message(
      'Please active site to delete.',
      name: 'pleaseActiveSiteToDelete',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to {value}?`
  String activeInactiveEmployeeDesc(Object value) {
    return Intl.message(
      'Are you sure want to $value?',
      name: 'activeInactiveEmployeeDesc',
      desc: '',
      args: [value],
    );
  }

  /// `Total Days: {totalDays}`
  String totalDaysData(Object totalDays) {
    return Intl.message(
      'Total Days: $totalDays',
      name: 'totalDaysData',
      desc: '',
      args: [totalDays],
    );
  }

  /// `inactive this employee`
  String get inActiveThisEmployee {
    return Intl.message(
      'inactive this employee',
      name: 'inActiveThisEmployee',
      desc: '',
      args: [],
    );
  }

  /// `active this employee`
  String get activeThisEmployee {
    return Intl.message(
      'active this employee',
      name: 'activeThisEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Site`
  String get inactiveSite {
    return Intl.message(
      'Inactive Site',
      name: 'inactiveSite',
      desc: '',
      args: [],
    );
  }

  /// `Active Site`
  String get activeSite {
    return Intl.message('Active Site', name: 'activeSite', desc: '', args: []);
  }

  /// `inactive this site`
  String get inActiveThisSite {
    return Intl.message(
      'inactive this site',
      name: 'inActiveThisSite',
      desc: '',
      args: [],
    );
  }

  /// `active this site`
  String get activeThisSite {
    return Intl.message(
      'active this site',
      name: 'activeThisSite',
      desc: '',
      args: [],
    );
  }

  /// `Leave Setting`
  String get leaveSetting {
    return Intl.message(
      'Leave Setting',
      name: 'leaveSetting',
      desc: '',
      args: [],
    );
  }

  /// `Holiday Setting`
  String get holidaySetting {
    return Intl.message(
      'Holiday Setting',
      name: 'holidaySetting',
      desc: '',
      args: [],
    );
  }

  /// `Availability Setting`
  String get availabilitySetting {
    return Intl.message(
      'Availability Setting',
      name: 'availabilitySetting',
      desc: '',
      args: [],
    );
  }

  /// `Annual Paid Leave Days`
  String get annualPaidLeaveDay {
    return Intl.message(
      'Annual Paid Leave Days',
      name: 'annualPaidLeaveDay',
      desc: '',
      args: [],
    );
  }

  /// `Annual Compensatory Off Leave Days`
  String get annualCompensationOffLeaveDay {
    return Intl.message(
      'Annual Compensatory Off Leave Days',
      name: 'annualCompensationOffLeaveDay',
      desc: '',
      args: [],
    );
  }

  /// `Annual Floater Leave Days`
  String get annualFloaterLeaveDay {
    return Intl.message(
      'Annual Floater Leave Days',
      name: 'annualFloaterLeaveDay',
      desc: '',
      args: [],
    );
  }

  /// `Please enter leave day`
  String get pleaseEnterLeaveDay {
    return Intl.message(
      'Please enter leave day',
      name: 'pleaseEnterLeaveDay',
      desc: '',
      args: [],
    );
  }

  /// `Please enter leave name`
  String get pleaseEnterSickLeave {
    return Intl.message(
      'Please enter leave name',
      name: 'pleaseEnterSickLeave',
      desc: '',
      args: [],
    );
  }

  /// `Please enter leave code`
  String get pleaseEnterLeaveCode {
    return Intl.message(
      'Please enter leave code',
      name: 'pleaseEnterLeaveCode',
      desc: '',
      args: [],
    );
  }

  /// `Add Employee Type`
  String get createEmployeeType {
    return Intl.message(
      'Add Employee Type',
      name: 'createEmployeeType',
      desc: '',
      args: [],
    );
  }

  /// `Edit Employee Type`
  String get updateEmployeeType {
    return Intl.message(
      'Edit Employee Type',
      name: 'updateEmployeeType',
      desc: '',
      args: [],
    );
  }

  /// `Enter Employee Type`
  String get enterEmployeeType {
    return Intl.message(
      'Enter Employee Type',
      name: 'enterEmployeeType',
      desc: '',
      args: [],
    );
  }

  /// `Please enter notes`
  String get pleaseEnterNotes {
    return Intl.message(
      'Please enter notes',
      name: 'pleaseEnterNotes',
      desc: '',
      args: [],
    );
  }

  /// `Please select purpose`
  String get pleaseSelectPurpose {
    return Intl.message(
      'Please select purpose',
      name: 'pleaseSelectPurpose',
      desc: '',
      args: [],
    );
  }

  /// `Check Out`
  String get checkOut {
    return Intl.message('Check Out', name: 'checkOut', desc: '', args: []);
  }

  /// `Select check-out date`
  String get selectCheckoutDate {
    return Intl.message(
      'Select check-out date',
      name: 'selectCheckoutDate',
      desc: '',
      args: [],
    );
  }

  /// `Check In`
  String get checkIn {
    return Intl.message('Check In', name: 'checkIn', desc: '', args: []);
  }

  /// `Select check-in date`
  String get selectCheckinDate {
    return Intl.message(
      'Select check-in date',
      name: 'selectCheckinDate',
      desc: '',
      args: [],
    );
  }

  /// `Name`
  String get name {
    return Intl.message('Name', name: 'name', desc: '', args: []);
  }

  /// `Schedule created successfully`
  String get scheduleCreatedSuccessfully {
    return Intl.message(
      'Schedule created successfully',
      name: 'scheduleCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Schedule updated successfully`
  String get scheduleUpdatedSuccessfully {
    return Intl.message(
      'Schedule updated successfully',
      name: 'scheduleUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Add Schedule`
  String get addSchedule {
    return Intl.message(
      'Add Schedule',
      name: 'addSchedule',
      desc: '',
      args: [],
    );
  }

  /// `Edit Schedule`
  String get updateSchedule {
    return Intl.message(
      'Edit Schedule',
      name: 'updateSchedule',
      desc: '',
      args: [],
    );
  }

  /// `Leave setting has been successfully changed.`
  String get leaveSettingDescription {
    return Intl.message(
      'Leave setting has been successfully changed.',
      name: 'leaveSettingDescription',
      desc: '',
      args: [],
    );
  }

  /// `Schedule List`
  String get scheduleList {
    return Intl.message(
      'Schedule List',
      name: 'scheduleList',
      desc: '',
      args: [],
    );
  }

  /// `No shifting list found!`
  String get noShiftingListFound {
    return Intl.message(
      'No shifting list found!',
      name: 'noShiftingListFound',
      desc: '',
      args: [],
    );
  }

  /// `Add shifting using the bottom right button.`
  String get addShiftingUsingTheBottomRightButton {
    return Intl.message(
      'Add shifting using the bottom right button.',
      name: 'addShiftingUsingTheBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Shift`
  String get inactiveShift {
    return Intl.message(
      'Inactive Shift',
      name: 'inactiveShift',
      desc: '',
      args: [],
    );
  }

  /// `Active Shift`
  String get activeShift {
    return Intl.message(
      'Active Shift',
      name: 'activeShift',
      desc: '',
      args: [],
    );
  }

  /// `inactive this shift`
  String get inActiveThisShift {
    return Intl.message(
      'inactive this shift',
      name: 'inActiveThisShift',
      desc: '',
      args: [],
    );
  }

  /// `active this shift`
  String get activeThisShift {
    return Intl.message(
      'active this shift',
      name: 'activeThisShift',
      desc: '',
      args: [],
    );
  }

  /// `Edit Shifting`
  String get editShifting {
    return Intl.message(
      'Edit Shifting',
      name: 'editShifting',
      desc: '',
      args: [],
    );
  }

  /// `Add Shifting`
  String get addShifting {
    return Intl.message(
      'Add Shifting',
      name: 'addShifting',
      desc: '',
      args: [],
    );
  }

  /// `No employee type list found!`
  String get noEmployeeTypeYet {
    return Intl.message(
      'No employee type list found!',
      name: 'noEmployeeTypeYet',
      desc: '',
      args: [],
    );
  }

  /// `Add employee type using the bottom right button.`
  String get addEmployeeTypeUsingTheBottomRightButton {
    return Intl.message(
      'Add employee type using the bottom right button.',
      name: 'addEmployeeTypeUsingTheBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `Weekly Schedule`
  String get weeklySchedule {
    return Intl.message(
      'Weekly Schedule',
      name: 'weeklySchedule',
      desc: '',
      args: [],
    );
  }

  /// `Leave Policy`
  String get leavePolicy {
    return Intl.message(
      'Leave Policy',
      name: 'leavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Add Visitor Entry`
  String get addVisitorEntry {
    return Intl.message(
      'Add Visitor Entry',
      name: 'addVisitorEntry',
      desc: '',
      args: [],
    );
  }

  /// `Edit Visitor Entry`
  String get updateVisitorEntry {
    return Intl.message(
      'Edit Visitor Entry',
      name: 'updateVisitorEntry',
      desc: '',
      args: [],
    );
  }

  /// `No schedule list found!`
  String get noScheduleListFound {
    return Intl.message(
      'No schedule list found!',
      name: 'noScheduleListFound',
      desc: '',
      args: [],
    );
  }

  /// `Add schedule using the bottom right button.`
  String get noScheduleDesc {
    return Intl.message(
      'Add schedule using the bottom right button.',
      name: 'noScheduleDesc',
      desc: '',
      args: [],
    );
  }

  /// `Holiday List`
  String get holidayList {
    return Intl.message(
      'Holiday List',
      name: 'holidayList',
      desc: '',
      args: [],
    );
  }

  /// `Add Holiday`
  String get addHoliday {
    return Intl.message('Add Holiday', name: 'addHoliday', desc: '', args: []);
  }

  /// `Holiday Title`
  String get holidayTitle {
    return Intl.message(
      'Holiday Title',
      name: 'holidayTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please add title`
  String get pleaseAddTitle {
    return Intl.message(
      'Please add title',
      name: 'pleaseAddTitle',
      desc: '',
      args: [],
    );
  }

  /// `Holiday added successfully.`
  String get holidaySuccess {
    return Intl.message(
      'Holiday added successfully.',
      name: 'holidaySuccess',
      desc: '',
      args: [],
    );
  }

  /// `Manage your weekly schedule`
  String get manageYourWeeklySchedule {
    return Intl.message(
      'Manage your weekly schedule',
      name: 'manageYourWeeklySchedule',
      desc: '',
      args: [],
    );
  }

  /// `Add holiday using the bottom right button.`
  String get addHolidayUsingTheBottomRightButton {
    return Intl.message(
      'Add holiday using the bottom right button.',
      name: 'addHolidayUsingTheBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `No holiday list found!`
  String get noHolidayListFound {
    return Intl.message(
      'No holiday list found!',
      name: 'noHolidayListFound',
      desc: '',
      args: [],
    );
  }

  /// `Not available`
  String get notAvailable {
    return Intl.message(
      'Not available',
      name: 'notAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Save Availability`
  String get saveAvailability {
    return Intl.message(
      'Save Availability',
      name: 'saveAvailability',
      desc: '',
      args: [],
    );
  }

  /// `Select`
  String get select {
    return Intl.message('Select', name: 'select', desc: '', args: []);
  }

  /// `Unavailable Slots`
  String get unavailableSlots {
    return Intl.message(
      'Unavailable Slots',
      name: 'unavailableSlots',
      desc: '',
      args: [],
    );
  }

  /// `Available Slots`
  String get availableSlots {
    return Intl.message(
      'Available Slots',
      name: 'availableSlots',
      desc: '',
      args: [],
    );
  }

  /// `Selected Slots`
  String get selectedSlots {
    return Intl.message(
      'Selected Slots',
      name: 'selectedSlots',
      desc: '',
      args: [],
    );
  }

  /// `No visitor list found!`
  String get noVisitorFound {
    return Intl.message(
      'No visitor list found!',
      name: 'noVisitorFound',
      desc: '',
      args: [],
    );
  }

  /// `Show visitor list when employee add visitor data.`
  String get showVisitorListDesc {
    return Intl.message(
      'Show visitor list when employee add visitor data.',
      name: 'showVisitorListDesc',
      desc: '',
      args: [],
    );
  }

  /// `Add visitor using the bottom right button.`
  String get addVisitorUsingBottomRightButton {
    return Intl.message(
      'Add visitor using the bottom right button.',
      name: 'addVisitorUsingBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `Paid Leave`
  String get paidLeave {
    return Intl.message('Paid Leave', name: 'paidLeave', desc: '', args: []);
  }

  /// `Unpaid Leave`
  String get unpaidLeave {
    return Intl.message(
      'Unpaid Leave',
      name: 'unpaidLeave',
      desc: '',
      args: [],
    );
  }

  /// `Comp Off Leave`
  String get compOffs {
    return Intl.message('Comp Off Leave', name: 'compOffs', desc: '', args: []);
  }

  /// `Floater Leave`
  String get floaterLeave {
    return Intl.message(
      'Floater Leave',
      name: 'floaterLeave',
      desc: '',
      args: [],
    );
  }

  /// `Leave Types`
  String get leaveTypes {
    return Intl.message('Leave Types', name: 'leaveTypes', desc: '', args: []);
  }

  /// `Paid Leave Policy`
  String get paidLeavePolicy {
    return Intl.message(
      'Paid Leave Policy',
      name: 'paidLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Unpaid Leave Policy`
  String get unpaidLeavePolicy {
    return Intl.message(
      'Unpaid Leave Policy',
      name: 'unpaidLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Comp Off Leave Policy`
  String get compOffPolicy {
    return Intl.message(
      'Comp Off Leave Policy',
      name: 'compOffPolicy',
      desc: '',
      args: [],
    );
  }

  /// `Floater Leave Policy`
  String get floaterLeavePolicy {
    return Intl.message(
      'Floater Leave Policy',
      name: 'floaterLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Describe your leave policy`
  String get describeYourLeavePolicy {
    return Intl.message(
      'Describe your leave policy',
      name: 'describeYourLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Add policy`
  String get addPolicy {
    return Intl.message('Add policy', name: 'addPolicy', desc: '', args: []);
  }

  /// `Please enter policy`
  String get pleaseEnterPolicy {
    return Intl.message(
      'Please enter policy',
      name: 'pleaseEnterPolicy',
      desc: '',
      args: [],
    );
  }

  /// `Leave policy has been successfully changed.`
  String get leavePolicyAddSuccess {
    return Intl.message(
      'Leave policy has been successfully changed.',
      name: 'leavePolicyAddSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Leave Documents`
  String get leaveDocuments {
    return Intl.message(
      'Leave Documents',
      name: 'leaveDocuments',
      desc: '',
      args: [],
    );
  }

  /// `No List Found!`
  String get noListFound {
    return Intl.message(
      'No List Found!',
      name: 'noListFound',
      desc: '',
      args: [],
    );
  }

  /// `Please enter site email address`
  String get pleaseEnterSiteEmailAddress {
    return Intl.message(
      'Please enter site email address',
      name: 'pleaseEnterSiteEmailAddress',
      desc: '',
      args: [],
    );
  }

  /// `Site Email Address`
  String get siteEmailAddress {
    return Intl.message(
      'Site Email Address',
      name: 'siteEmailAddress',
      desc: '',
      args: [],
    );
  }

  /// `Site Mobile Number`
  String get siteMobileNumber {
    return Intl.message(
      'Site Mobile Number',
      name: 'siteMobileNumber',
      desc: '',
      args: [],
    );
  }

  /// `Please enter site mobile number`
  String get pleaseEnterSiteMobileNumber {
    return Intl.message(
      'Please enter site mobile number',
      name: 'pleaseEnterSiteMobileNumber',
      desc: '',
      args: [],
    );
  }

  /// `Add Attendance`
  String get addAttendance {
    return Intl.message(
      'Add Attendance',
      name: 'addAttendance',
      desc: '',
      args: [],
    );
  }

  /// `Schedule`
  String get schedule {
    return Intl.message('Schedule', name: 'schedule', desc: '', args: []);
  }

  /// `No scheduling available`
  String get noSchedulingAvailable {
    return Intl.message(
      'No scheduling available',
      name: 'noSchedulingAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Select employee first`
  String get selectEmployeeFirst {
    return Intl.message(
      'Select employee first',
      name: 'selectEmployeeFirst',
      desc: '',
      args: [],
    );
  }

  /// `Select scheduling`
  String get selectScheduling {
    return Intl.message(
      'Select scheduling',
      name: 'selectScheduling',
      desc: '',
      args: [],
    );
  }

  /// `Select Date`
  String get selectDate {
    return Intl.message('Select Date', name: 'selectDate', desc: '', args: []);
  }

  /// `Check-In Time`
  String get checkinTime {
    return Intl.message(
      'Check-In Time',
      name: 'checkinTime',
      desc: '',
      args: [],
    );
  }

  /// `Select Time`
  String get selectTime {
    return Intl.message('Select Time', name: 'selectTime', desc: '', args: []);
  }

  /// `Check-Out Time`
  String get checkoutTime {
    return Intl.message(
      'Check-Out Time',
      name: 'checkoutTime',
      desc: '',
      args: [],
    );
  }

  /// `check out time not lower than check in time`
  String get checkOutLowerDes {
    return Intl.message(
      'check out time not lower than check in time',
      name: 'checkOutLowerDes',
      desc: '',
      args: [],
    );
  }

  /// `check In time not greater than check out time`
  String get checkInGreaterDes {
    return Intl.message(
      'check In time not greater than check out time',
      name: 'checkInGreaterDes',
      desc: '',
      args: [],
    );
  }

  /// `Employee Type`
  String get employeeTypeTitle {
    return Intl.message(
      'Employee Type',
      name: 'employeeTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please add employee type`
  String get pleaseAddEmployeeType {
    return Intl.message(
      'Please add employee type',
      name: 'pleaseAddEmployeeType',
      desc: '',
      args: [],
    );
  }

  /// `Please add leave policy`
  String get pleaseAddLeavePolicy {
    return Intl.message(
      'Please add leave policy',
      name: 'pleaseAddLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Some required settings are missing`
  String get guardPrerequisiteBannerTitle {
    return Intl.message(
      'Some required settings are missing',
      name: 'guardPrerequisiteBannerTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please complete the following before adding an employee:`
  String get guardPrerequisiteBannerIntro {
    return Intl.message(
      'Please complete the following before adding an employee:',
      name: 'guardPrerequisiteBannerIntro',
      desc: '',
      args: [],
    );
  }

  /// `Add Employee Type`
  String get guardPrerequisiteAddEmployeeType {
    return Intl.message(
      'Add Employee Type',
      name: 'guardPrerequisiteAddEmployeeType',
      desc: '',
      args: [],
    );
  }

  /// `Add Leave Policy`
  String get guardPrerequisiteAddLeavePolicy {
    return Intl.message(
      'Add Leave Policy',
      name: 'guardPrerequisiteAddLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Add at least one Site`
  String get guardPrerequisiteAddSite {
    return Intl.message(
      'Add at least one Site',
      name: 'guardPrerequisiteAddSite',
      desc: '',
      args: [],
    );
  }

  /// `Assigned site is inactive`
  String get guardPrerequisiteInactiveSite {
    return Intl.message(
      'Assigned site is inactive',
      name: 'guardPrerequisiteInactiveSite',
      desc: '',
      args: [],
    );
  }

  /// `Once these are added, you can create an employee.`
  String get guardPrerequisiteBannerFooter {
    return Intl.message(
      'Once these are added, you can create an employee.',
      name: 'guardPrerequisiteBannerFooter',
      desc: '',
      args: [],
    );
  }

  /// `Please resolve the following before updating this employee:`
  String get guardPrerequisiteBannerIntroEdit {
    return Intl.message(
      'Please resolve the following before updating this employee:',
      name: 'guardPrerequisiteBannerIntroEdit',
      desc: '',
      args: [],
    );
  }

  /// `Once these are resolved, you can update the employee.`
  String get guardPrerequisiteBannerFooterEdit {
    return Intl.message(
      'Once these are resolved, you can update the employee.',
      name: 'guardPrerequisiteBannerFooterEdit',
      desc: '',
      args: [],
    );
  }

  /// `Please complete the following before adding a site supervisor:`
  String get siteSupervisorPrerequisiteBannerIntro {
    return Intl.message(
      'Please complete the following before adding a site supervisor:',
      name: 'siteSupervisorPrerequisiteBannerIntro',
      desc: '',
      args: [],
    );
  }

  /// `Once these are added, you can create a site supervisor.`
  String get siteSupervisorPrerequisiteBannerFooter {
    return Intl.message(
      'Once these are added, you can create a site supervisor.',
      name: 'siteSupervisorPrerequisiteBannerFooter',
      desc: '',
      args: [],
    );
  }

  /// `Please resolve the following before updating this site supervisor:`
  String get siteSupervisorPrerequisiteBannerIntroEdit {
    return Intl.message(
      'Please resolve the following before updating this site supervisor:',
      name: 'siteSupervisorPrerequisiteBannerIntroEdit',
      desc: '',
      args: [],
    );
  }

  /// `Once these are resolved, you can update the site supervisor.`
  String get siteSupervisorPrerequisiteBannerFooterEdit {
    return Intl.message(
      'Once these are resolved, you can update the site supervisor.',
      name: 'siteSupervisorPrerequisiteBannerFooterEdit',
      desc: '',
      args: [],
    );
  }

  /// `Please complete the following before adding a shift:`
  String get shiftingPrerequisiteBannerIntro {
    return Intl.message(
      'Please complete the following before adding a shift:',
      name: 'shiftingPrerequisiteBannerIntro',
      desc: '',
      args: [],
    );
  }

  /// `Once these are added, you can create a shift.`
  String get shiftingPrerequisiteBannerFooter {
    return Intl.message(
      'Once these are added, you can create a shift.',
      name: 'shiftingPrerequisiteBannerFooter',
      desc: '',
      args: [],
    );
  }

  /// `Please resolve the following before updating this shift:`
  String get shiftingPrerequisiteBannerIntroEdit {
    return Intl.message(
      'Please resolve the following before updating this shift:',
      name: 'shiftingPrerequisiteBannerIntroEdit',
      desc: '',
      args: [],
    );
  }

  /// `Once these are resolved, you can update the shift.`
  String get shiftingPrerequisiteBannerFooterEdit {
    return Intl.message(
      'Once these are resolved, you can update the shift.',
      name: 'shiftingPrerequisiteBannerFooterEdit',
      desc: '',
      args: [],
    );
  }

  /// `Add at least one Employee`
  String get assignGuardPrerequisiteAddEmployee {
    return Intl.message(
      'Add at least one Employee',
      name: 'assignGuardPrerequisiteAddEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Add at least one Site Supervisor`
  String get assignGuardPrerequisiteAddSiteSupervisor {
    return Intl.message(
      'Add at least one Site Supervisor',
      name: 'assignGuardPrerequisiteAddSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Add shift for the selected site`
  String get assignGuardPrerequisiteAddShift {
    return Intl.message(
      'Add shift for the selected site',
      name: 'assignGuardPrerequisiteAddShift',
      desc: '',
      args: [],
    );
  }

  /// `Please complete the following before adding a schedule:`
  String get assignGuardPrerequisiteBannerIntro {
    return Intl.message(
      'Please complete the following before adding a schedule:',
      name: 'assignGuardPrerequisiteBannerIntro',
      desc: '',
      args: [],
    );
  }

  /// `Once these are added, you can create a schedule.`
  String get assignGuardPrerequisiteBannerFooter {
    return Intl.message(
      'Once these are added, you can create a schedule.',
      name: 'assignGuardPrerequisiteBannerFooter',
      desc: '',
      args: [],
    );
  }

  /// `Please resolve the following before updating this schedule:`
  String get assignGuardPrerequisiteBannerIntroEdit {
    return Intl.message(
      'Please resolve the following before updating this schedule:',
      name: 'assignGuardPrerequisiteBannerIntroEdit',
      desc: '',
      args: [],
    );
  }

  /// `Once these are resolved, you can update the schedule.`
  String get assignGuardPrerequisiteBannerFooterEdit {
    return Intl.message(
      'Once these are resolved, you can update the schedule.',
      name: 'assignGuardPrerequisiteBannerFooterEdit',
      desc: '',
      args: [],
    );
  }

  /// `Please complete the following before adding an instruction:`
  String get instructionPrerequisiteBannerIntro {
    return Intl.message(
      'Please complete the following before adding an instruction:',
      name: 'instructionPrerequisiteBannerIntro',
      desc: '',
      args: [],
    );
  }

  /// `Once these are added, you can create an instruction.`
  String get instructionPrerequisiteBannerFooter {
    return Intl.message(
      'Once these are added, you can create an instruction.',
      name: 'instructionPrerequisiteBannerFooter',
      desc: '',
      args: [],
    );
  }

  /// `Please resolve the following before updating this instruction:`
  String get instructionPrerequisiteBannerIntroEdit {
    return Intl.message(
      'Please resolve the following before updating this instruction:',
      name: 'instructionPrerequisiteBannerIntroEdit',
      desc: '',
      args: [],
    );
  }

  /// `Once these are resolved, you can update the instruction.`
  String get instructionPrerequisiteBannerFooterEdit {
    return Intl.message(
      'Once these are resolved, you can update the instruction.',
      name: 'instructionPrerequisiteBannerFooterEdit',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Employee Type`
  String get inactiveEmployeeTypeTitle {
    return Intl.message(
      'Inactive Employee Type',
      name: 'inactiveEmployeeTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Active Employee Type`
  String get activeEmployeeTypeTitle {
    return Intl.message(
      'Active Employee Type',
      name: 'activeEmployeeTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to inactive employee type?`
  String get areYouSureWantToInactiveEmployeeTypeDesc {
    return Intl.message(
      'Are you sure want to inactive employee type?',
      name: 'areYouSureWantToInactiveEmployeeTypeDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to active employee type?`
  String get areYouSureWantToActiveEmployeeTypeDesc {
    return Intl.message(
      'Are you sure want to active employee type?',
      name: 'areYouSureWantToActiveEmployeeTypeDesc',
      desc: '',
      args: [],
    );
  }

  /// `No attendance list found!`
  String get noAttendanceListFound {
    return Intl.message(
      'No attendance list found!',
      name: 'noAttendanceListFound',
      desc: '',
      args: [],
    );
  }

  /// `Add manual attendance using the bottom right button.`
  String get addManualAttendanceUsingTheBottomRightButton {
    return Intl.message(
      'Add manual attendance using the bottom right button.',
      name: 'addManualAttendanceUsingTheBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `Leave Type`
  String get leaveTypeTitle {
    return Intl.message(
      'Leave Type',
      name: 'leaveTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Select leave type`
  String get selectLeaveType {
    return Intl.message(
      'Select leave type',
      name: 'selectLeaveType',
      desc: '',
      args: [],
    );
  }

  /// `You are requesting for `
  String get youAreRequestingFor {
    return Intl.message(
      'You are requesting for ',
      name: 'youAreRequestingFor',
      desc: '',
      args: [],
    );
  }

  /// `Leave Request includes non-working days.`
  String get leaveRequestIncludesNonWorkingDays {
    return Intl.message(
      'Leave Request includes non-working days.',
      name: 'leaveRequestIncludesNonWorkingDays',
      desc: '',
      args: [],
    );
  }

  /// `Note to approver`
  String get noteToApprover {
    return Intl.message(
      'Note to approver',
      name: 'noteToApprover',
      desc: '',
      args: [],
    );
  }

  /// `Ex: Need to attend a family function`
  String get exNeedToAttendAFamilyFunction {
    return Intl.message(
      'Ex: Need to attend a family function',
      name: 'exNeedToAttendAFamilyFunction',
      desc: '',
      args: [],
    );
  }

  /// `Start date cannot be after end date`
  String get startDateCannotBeAfterEndDate {
    return Intl.message(
      'Start date cannot be after end date',
      name: 'startDateCannotBeAfterEndDate',
      desc: '',
      args: [],
    );
  }

  /// `End date cannot be earlier than Start date`
  String get endDateCannotBeEarlierThanStartDate {
    return Intl.message(
      'End date cannot be earlier than Start date',
      name: 'endDateCannotBeEarlierThanStartDate',
      desc: '',
      args: [],
    );
  }

  /// `Start Date`
  String get startDate {
    return Intl.message('Start Date', name: 'startDate', desc: '', args: []);
  }

  /// `Please select Start Date first`
  String get pleaseSelectStartDateFirst {
    return Intl.message(
      'Please select Start Date first',
      name: 'pleaseSelectStartDateFirst',
      desc: '',
      args: [],
    );
  }

  /// `End Date`
  String get endDate {
    return Intl.message('End Date', name: 'endDate', desc: '', args: []);
  }

  /// `Apply for your next leave here`
  String get applyForYourNextLeaveHere {
    return Intl.message(
      'Apply for your next leave here',
      name: 'applyForYourNextLeaveHere',
      desc: '',
      args: [],
    );
  }

  /// `Leave Balances`
  String get leaveBalances {
    return Intl.message(
      'Leave Balances',
      name: 'leaveBalances',
      desc: '',
      args: [],
    );
  }

  /// `View your leave balances and history`
  String get viewYourLeaveBalancesAndHistory {
    return Intl.message(
      'View your leave balances and history',
      name: 'viewYourLeaveBalancesAndHistory',
      desc: '',
      args: [],
    );
  }

  /// `No leave list found!`
  String get noLeaveListFound {
    return Intl.message(
      'No leave list found!',
      name: 'noLeaveListFound',
      desc: '',
      args: [],
    );
  }

  /// `No pending leave found!`
  String get noPendingLeaveFound {
    return Intl.message(
      'No pending leave found!',
      name: 'noPendingLeaveFound',
      desc: '',
      args: [],
    );
  }

  /// `Leave Balance and History`
  String get leaveBalanceAndHistory {
    return Intl.message(
      'Leave Balance and History',
      name: 'leaveBalanceAndHistory',
      desc: '',
      args: [],
    );
  }

  /// `Reason`
  String get reason {
    return Intl.message('Reason', name: 'reason', desc: '', args: []);
  }

  /// `Rejection Reason`
  String get rejectionReason {
    return Intl.message(
      'Rejection Reason',
      name: 'rejectionReason',
      desc: '',
      args: [],
    );
  }

  /// `Leave List`
  String get leaveList {
    return Intl.message('Leave List', name: 'leaveList', desc: '', args: []);
  }

  /// `Leave applied successfully!`
  String get leaveAppliedSuccessfully {
    return Intl.message(
      'Leave applied successfully!',
      name: 'leaveAppliedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Manual attendance created successfully.`
  String get manualAttendanceCreatedSuccessfully {
    return Intl.message(
      'Manual attendance created successfully.',
      name: 'manualAttendanceCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No mark or note list found!`
  String get noMarkOrNoteListFound {
    return Intl.message(
      'No mark or note list found!',
      name: 'noMarkOrNoteListFound',
      desc: '',
      args: [],
    );
  }

  /// `Add mark or note using the bottom right button.`
  String get addNoteDes {
    return Intl.message(
      'Add mark or note using the bottom right button.',
      name: 'addNoteDes',
      desc: '',
      args: [],
    );
  }

  /// `Note added successfully`
  String get noteAddedSuccessfully {
    return Intl.message(
      'Note added successfully',
      name: 'noteAddedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Note updated successfully`
  String get noteUpdatedSuccessfully {
    return Intl.message(
      'Note updated successfully',
      name: 'noteUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Effective hours`
  String get effectiveHours {
    return Intl.message(
      'Effective hours',
      name: 'effectiveHours',
      desc: '',
      args: [],
    );
  }

  /// `Gross hours`
  String get grossHours {
    return Intl.message('Gross hours', name: 'grossHours', desc: '', args: []);
  }

  /// `View Info`
  String get viewInfo {
    return Intl.message('View Info', name: 'viewInfo', desc: '', args: []);
  }

  /// `View Attendance Info`
  String get viewAttendanceInfo {
    return Intl.message(
      'View Attendance Info',
      name: 'viewAttendanceInfo',
      desc: '',
      args: [],
    );
  }

  /// `Reject`
  String get reject {
    return Intl.message('Reject', name: 'reject', desc: '', args: []);
  }

  /// `Approve`
  String get approve {
    return Intl.message('Approve', name: 'approve', desc: '', args: []);
  }

  /// `Are you sure you want to approve this leave?`
  String get approveDesc {
    return Intl.message(
      'Are you sure you want to approve this leave?',
      name: 'approveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Apply`
  String get apply {
    return Intl.message('Apply', name: 'apply', desc: '', args: []);
  }

  /// `Are you sure you want to reject the leave? If so, please give a valid reason.`
  String get areYouSureYouWantToRejectTheLeaveIf {
    return Intl.message(
      'Are you sure you want to reject the leave? If so, please give a valid reason.',
      name: 'areYouSureYouWantToRejectTheLeaveIf',
      desc: '',
      args: [],
    );
  }

  /// `Reject Reason cannot be empty!`
  String get rejectReasonCannotBeEmpty {
    return Intl.message(
      'Reject Reason cannot be empty!',
      name: 'rejectReasonCannotBeEmpty',
      desc: '',
      args: [],
    );
  }

  /// `Reject Reason`
  String get rejectReason {
    return Intl.message(
      'Reject Reason',
      name: 'rejectReason',
      desc: '',
      args: [],
    );
  }

  /// `Go back`
  String get goBack {
    return Intl.message('Go back', name: 'goBack', desc: '', args: []);
  }

  /// `Are you sure you want to cancel this leave?`
  String get areYouSureYouWantToCancelThisLeave {
    return Intl.message(
      'Are you sure you want to cancel this leave?',
      name: 'areYouSureYouWantToCancelThisLeave',
      desc: '',
      args: [],
    );
  }

  /// `(name)`
  String get leaveStatus {
    return Intl.message('(name)', name: 'leaveStatus', desc: '', args: []);
  }

  /// `Attendance updated successfully.`
  String get attendanceUpdatedSuccessfully {
    return Intl.message(
      'Attendance updated successfully.',
      name: 'attendanceUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Attendance deleted successfully.`
  String get attendanceDeletedSuccessfully {
    return Intl.message(
      'Attendance deleted successfully.',
      name: 'attendanceDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `MISSING`
  String get missing {
    return Intl.message('MISSING', name: 'missing', desc: '', args: []);
  }

  /// `Please select {value}`
  String pleaseSelectTime(Object value) {
    return Intl.message(
      'Please select $value',
      name: 'pleaseSelectTime',
      desc: '',
      args: [value],
    );
  }

  /// `No attendance data found for this month.`
  String get noAttendanceDataFoundForThisMonth {
    return Intl.message(
      'No attendance data found for this month.',
      name: 'noAttendanceDataFoundForThisMonth',
      desc: '',
      args: [],
    );
  }

  /// `ARRIVAL`
  String get arrival {
    return Intl.message('ARRIVAL', name: 'arrival', desc: '', args: []);
  }

  /// `LOG`
  String get log {
    return Intl.message('LOG', name: 'log', desc: '', args: []);
  }

  /// `Time Logs`
  String get timeLogs {
    return Intl.message('Time Logs', name: 'timeLogs', desc: '', args: []);
  }

  /// `Approved by {name}`
  String approvedBy(Object name) {
    return Intl.message(
      'Approved by $name',
      name: 'approvedBy',
      desc: '',
      args: [name],
    );
  }

  /// `Cancel Leave`
  String get cancelLeave {
    return Intl.message(
      'Cancel Leave',
      name: 'cancelLeave',
      desc: '',
      args: [],
    );
  }

  /// `Leave Request`
  String get leaveRequest {
    return Intl.message(
      'Leave Request',
      name: 'leaveRequest',
      desc: '',
      args: [],
    );
  }

  /// `Leave Details`
  String get leaveDetails {
    return Intl.message(
      'Leave Details',
      name: 'leaveDetails',
      desc: '',
      args: [],
    );
  }

  /// `No of day/s`
  String get noOfDays {
    return Intl.message('No of day/s', name: 'noOfDays', desc: '', args: []);
  }

  /// `Rejected: {rejectionReason}`
  String rejectionReasonDetail(Object rejectionReason) {
    return Intl.message(
      'Rejected: $rejectionReason',
      name: 'rejectionReasonDetail',
      desc: '',
      args: [rejectionReason],
    );
  }

  /// `Uploaded Documents`
  String get uploadedDocuments {
    return Intl.message(
      'Uploaded Documents',
      name: 'uploadedDocuments',
      desc: '',
      args: [],
    );
  }

  /// `Leave requested on {date}`
  String leaveRequestedOn(Object date) {
    return Intl.message(
      'Leave requested on $date',
      name: 'leaveRequestedOn',
      desc: '',
      args: [date],
    );
  }

  /// `Pending`
  String get pending {
    return Intl.message('Pending', name: 'pending', desc: '', args: []);
  }

  /// `Cancelled Leave`
  String get cancelledLeave {
    return Intl.message(
      'Cancelled Leave',
      name: 'cancelledLeave',
      desc: '',
      args: [],
    );
  }

  /// `Failed to load PDF`
  String get failedToLoadPdf {
    return Intl.message(
      'Failed to load PDF',
      name: 'failedToLoadPdf',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to {value} this schedule?`
  String cancelScheduleDesc(Object value) {
    return Intl.message(
      'Are you sure you want to $value this schedule?',
      name: 'cancelScheduleDesc',
      desc: '',
      args: [value],
    );
  }

  /// `No`
  String get noLabel {
    return Intl.message('No', name: 'noLabel', desc: '', args: []);
  }

  /// `Yes`
  String get yesLabel {
    return Intl.message('Yes', name: 'yesLabel', desc: '', args: []);
  }

  /// `Activity`
  String get activity {
    return Intl.message('Activity', name: 'activity', desc: '', args: []);
  }

  /// `Leave request raised`
  String get leaveRequestRaised {
    return Intl.message(
      'Leave request raised',
      name: 'leaveRequestRaised',
      desc: '',
      args: [],
    );
  }

  /// `Leave request rejected`
  String get leaveRequestRejected {
    return Intl.message(
      'Leave request rejected',
      name: 'leaveRequestRejected',
      desc: '',
      args: [],
    );
  }

  /// `Leave request cancelled`
  String get leaveRequestCancelled {
    return Intl.message(
      'Leave request cancelled',
      name: 'leaveRequestCancelled',
      desc: '',
      args: [],
    );
  }

  /// `Enter task title`
  String get taskTitleDesc {
    return Intl.message(
      'Enter task title',
      name: 'taskTitleDesc',
      desc: '',
      args: [],
    );
  }

  /// `Task Type`
  String get taskType {
    return Intl.message('Task Type', name: 'taskType', desc: '', args: []);
  }

  /// `Please select task type`
  String get pleaseSelectTaskType {
    return Intl.message(
      'Please select task type',
      name: 'pleaseSelectTaskType',
      desc: '',
      args: [],
    );
  }

  /// `Add Task`
  String get addTask {
    return Intl.message('Add Task', name: 'addTask', desc: '', args: []);
  }

  /// `Update Task`
  String get updateTask {
    return Intl.message('Update Task', name: 'updateTask', desc: '', args: []);
  }

  /// `Task List`
  String get taskList {
    return Intl.message('Task List', name: 'taskList', desc: '', args: []);
  }

  /// `No task list found!`
  String get noTaskListFound {
    return Intl.message(
      'No task list found!',
      name: 'noTaskListFound',
      desc: '',
      args: [],
    );
  }

  /// `Task created successfully`
  String get taskCreatedSuccessfully {
    return Intl.message(
      'Task created successfully',
      name: 'taskCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Task updated successfully`
  String get taskUpdatedSuccessfully {
    return Intl.message(
      'Task updated successfully',
      name: 'taskUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Assigned to: {employeeName}`
  String assignedTo(Object employeeName) {
    return Intl.message(
      'Assigned to: $employeeName',
      name: 'assignedTo',
      desc: '',
      args: [employeeName],
    );
  }

  /// `Please enter task description`
  String get pleaseEnterTaskDescription {
    return Intl.message(
      'Please enter task description',
      name: 'pleaseEnterTaskDescription',
      desc: '',
      args: [],
    );
  }

  /// `Task Documents`
  String get taskDocuments {
    return Intl.message(
      'Task Documents',
      name: 'taskDocuments',
      desc: '',
      args: [],
    );
  }

  /// `Add task using the bottom right button.`
  String get addTaskDesc {
    return Intl.message(
      'Add task using the bottom right button.',
      name: 'addTaskDesc',
      desc: '',
      args: [],
    );
  }

  /// `Edit Task`
  String get editTask {
    return Intl.message('Edit Task', name: 'editTask', desc: '', args: []);
  }

  /// `You can not edit schedule after To date is past date.`
  String get editScheduleErrorDes {
    return Intl.message(
      'You can not edit schedule after To date is past date.',
      name: 'editScheduleErrorDes',
      desc: '',
      args: [],
    );
  }

  /// `Payroll List`
  String get payrollList {
    return Intl.message(
      'Payroll List',
      name: 'payrollList',
      desc: '',
      args: [],
    );
  }

  /// `No payroll list found`
  String get noPayrollListFound {
    return Intl.message(
      'No payroll list found',
      name: 'noPayrollListFound',
      desc: '',
      args: [],
    );
  }

  /// `Add payroll using the bottom right button.`
  String get addPayrollDesc {
    return Intl.message(
      'Add payroll using the bottom right button.',
      name: 'addPayrollDesc',
      desc: '',
      args: [],
    );
  }

  /// `Payroll created successfully`
  String get payrollCreatedSuccessfully {
    return Intl.message(
      'Payroll created successfully',
      name: 'payrollCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Payroll updated successfully`
  String get payrollUpdatedSuccessfully {
    return Intl.message(
      'Payroll updated successfully',
      name: 'payrollUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Basic Wage`
  String get basicWageTitle {
    return Intl.message(
      'Basic Wage',
      name: 'basicWageTitle',
      desc: '',
      args: [],
    );
  }

  /// `Gross Wage`
  String get grossWageTitle {
    return Intl.message(
      'Gross Wage',
      name: 'grossWageTitle',
      desc: '',
      args: [],
    );
  }

  /// `Net Wage`
  String get netWageTitle {
    return Intl.message('Net Wage', name: 'netWageTitle', desc: '', args: []);
  }

  /// `Hourly Wage`
  String get hourlyWage {
    return Intl.message('Hourly Wage', name: 'hourlyWage', desc: '', args: []);
  }

  /// `Overtime Wage (Hourly Wage Multiplier for overtime, e.g 1.5 means 150%)`
  String get overTimeWageTitle {
    return Intl.message(
      'Overtime Wage (Hourly Wage Multiplier for overtime, e.g 1.5 means 150%)',
      name: 'overTimeWageTitle',
      desc: '',
      args: [],
    );
  }

  /// `Bank Details`
  String get bankDetailsTitle {
    return Intl.message(
      'Bank Details',
      name: 'bankDetailsTitle',
      desc: '',
      args: [],
    );
  }

  /// `Bank Account Number`
  String get bankAccountNumber {
    return Intl.message(
      'Bank Account Number',
      name: 'bankAccountNumber',
      desc: '',
      args: [],
    );
  }

  /// `Account Holder Name`
  String get bankAccountHolderName {
    return Intl.message(
      'Account Holder Name',
      name: 'bankAccountHolderName',
      desc: '',
      args: [],
    );
  }

  /// `Bank Name`
  String get bankNameTitle {
    return Intl.message('Bank Name', name: 'bankNameTitle', desc: '', args: []);
  }

  /// `IBAN Code`
  String get swiftCode {
    return Intl.message('IBAN Code', name: 'swiftCode', desc: '', args: []);
  }

  /// `Please enter the basic wage`
  String get pleaseEnterBasicWage {
    return Intl.message(
      'Please enter the basic wage',
      name: 'pleaseEnterBasicWage',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the gross wage`
  String get pleaseEnterGrossWage {
    return Intl.message(
      'Please enter the gross wage',
      name: 'pleaseEnterGrossWage',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the net wage`
  String get pleaseEnterNetWage {
    return Intl.message(
      'Please enter the net wage',
      name: 'pleaseEnterNetWage',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the hourly wage`
  String get pleaseEnterHourlyWage {
    return Intl.message(
      'Please enter the hourly wage',
      name: 'pleaseEnterHourlyWage',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the overtime wage`
  String get pleaseEnterOvertimeWage {
    return Intl.message(
      'Please enter the overtime wage',
      name: 'pleaseEnterOvertimeWage',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the bank account number`
  String get pleaseEnterBankAccountNumber {
    return Intl.message(
      'Please enter the bank account number',
      name: 'pleaseEnterBankAccountNumber',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the account holder name`
  String get pleaseEnterAccountHolderName {
    return Intl.message(
      'Please enter the account holder name',
      name: 'pleaseEnterAccountHolderName',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the bank name`
  String get pleaseEnterBankName {
    return Intl.message(
      'Please enter the bank name',
      name: 'pleaseEnterBankName',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the IBAN code`
  String get pleaseEnterSwiftCode {
    return Intl.message(
      'Please enter the IBAN code',
      name: 'pleaseEnterSwiftCode',
      desc: '',
      args: [],
    );
  }

  /// `Module Type: {moduleType}`
  String moduleType(Object moduleType) {
    return Intl.message(
      'Module Type: $moduleType',
      name: 'moduleType',
      desc: '',
      args: [moduleType],
    );
  }

  /// `Basic Wage`
  String get basicWage {
    return Intl.message('Basic Wage', name: 'basicWage', desc: '', args: []);
  }

  /// `Gross Wage`
  String get grossWage {
    return Intl.message('Gross Wage', name: 'grossWage', desc: '', args: []);
  }

  /// `Net Wage`
  String get netWage {
    return Intl.message('Net Wage', name: 'netWage', desc: '', args: []);
  }

  /// `Overtime Wage`
  String get overTimeWage {
    return Intl.message(
      'Overtime Wage',
      name: 'overTimeWage',
      desc: '',
      args: [],
    );
  }

  /// `Bank Details`
  String get bankDetails {
    return Intl.message(
      'Bank Details',
      name: 'bankDetails',
      desc: '',
      args: [],
    );
  }

  /// `Bank Name`
  String get bankName {
    return Intl.message('Bank Name', name: 'bankName', desc: '', args: []);
  }

  /// `Account Number`
  String get accountNumber {
    return Intl.message(
      'Account Number',
      name: 'accountNumber',
      desc: '',
      args: [],
    );
  }

  /// `Account Holder Name`
  String get accountHolder {
    return Intl.message(
      'Account Holder Name',
      name: 'accountHolder',
      desc: '',
      args: [],
    );
  }

  /// `Add Payroll`
  String get addPayroll {
    return Intl.message('Add Payroll', name: 'addPayroll', desc: '', args: []);
  }

  /// `Edit Payroll`
  String get editPayroll {
    return Intl.message(
      'Edit Payroll',
      name: 'editPayroll',
      desc: '',
      args: [],
    );
  }

  /// `No leave history found!`
  String get noLeaveHistoryFound {
    return Intl.message(
      'No leave history found!',
      name: 'noLeaveHistoryFound',
      desc: '',
      args: [],
    );
  }

  /// `From and To time cannot be the same.`
  String get fromAndToTimeCannotBeTheSame {
    return Intl.message(
      'From and To time cannot be the same.',
      name: 'fromAndToTimeCannotBeTheSame',
      desc: '',
      args: [],
    );
  }

  /// `From Time must be earlier than To Time.`
  String get fromTimeMustBeEarlierThanToTime {
    return Intl.message(
      'From Time must be earlier than To Time.',
      name: 'fromTimeMustBeEarlierThanToTime',
      desc: '',
      args: [],
    );
  }

  /// `To Time must be later than From Time.`
  String get toTimeMustBeLaterThanFromTime {
    return Intl.message(
      'To Time must be later than From Time.',
      name: 'toTimeMustBeLaterThanFromTime',
      desc: '',
      args: [],
    );
  }

  /// `No tasks list found!`
  String get noTasksListFound {
    return Intl.message(
      'No tasks list found!',
      name: 'noTasksListFound',
      desc: '',
      args: [],
    );
  }

  /// `No logs list found!`
  String get noLogsListFound {
    return Intl.message(
      'No logs list found!',
      name: 'noLogsListFound',
      desc: '',
      args: [],
    );
  }

  /// `Task`
  String get task {
    return Intl.message('Task', name: 'task', desc: '', args: []);
  }

  /// `Report`
  String get report {
    return Intl.message('Report', name: 'report', desc: '', args: []);
  }

  /// `Status`
  String get status {
    return Intl.message('Status', name: 'status', desc: '', args: []);
  }

  /// `Please select task status`
  String get pleaseSelectTaskStatus {
    return Intl.message(
      'Please select task status',
      name: 'pleaseSelectTaskStatus',
      desc: '',
      args: [],
    );
  }

  /// `Attach`
  String get attach {
    return Intl.message('Attach', name: 'attach', desc: '', args: []);
  }

  /// `Attach Notes and Documents`
  String get attachNotesAndDocuments {
    return Intl.message(
      'Attach Notes and Documents',
      name: 'attachNotesAndDocuments',
      desc: '',
      args: [],
    );
  }

  /// `Please add notes`
  String get pleaseAddNotes {
    return Intl.message(
      'Please add notes',
      name: 'pleaseAddNotes',
      desc: '',
      args: [],
    );
  }

  /// `Tasks`
  String get tasksTitle {
    return Intl.message('Tasks', name: 'tasksTitle', desc: '', args: []);
  }

  /// `Reports`
  String get reportsTitle {
    return Intl.message('Reports', name: 'reportsTitle', desc: '', args: []);
  }

  /// `Hourly Wage`
  String get hourlyWageDesc {
    return Intl.message(
      'Hourly Wage',
      name: 'hourlyWageDesc',
      desc: '',
      args: [],
    );
  }

  /// `No role list found!`
  String get noRoleListFound {
    return Intl.message(
      'No role list found!',
      name: 'noRoleListFound',
      desc: '',
      args: [],
    );
  }

  /// `Add role using the bottom right button.`
  String get addRoleUsingTheBottomRightButton {
    return Intl.message(
      'Add role using the bottom right button.',
      name: 'addRoleUsingTheBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `Add Role`
  String get addRole {
    return Intl.message('Add Role', name: 'addRole', desc: '', args: []);
  }

  /// `Edit Role`
  String get editRole {
    return Intl.message('Edit Role', name: 'editRole', desc: '', args: []);
  }

  /// `Please enter role name`
  String get pleaseEnterRoleName {
    return Intl.message(
      'Please enter role name',
      name: 'pleaseEnterRoleName',
      desc: '',
      args: [],
    );
  }

  /// `Role Name`
  String get roleName {
    return Intl.message('Role Name', name: 'roleName', desc: '', args: []);
  }

  /// `Select All Permission`
  String get selectAllPermission {
    return Intl.message(
      'Select All Permission',
      name: 'selectAllPermission',
      desc: '',
      args: [],
    );
  }

  /// `Role created successfully.`
  String get roleCreatedSuccessfully {
    return Intl.message(
      'Role created successfully.',
      name: 'roleCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Role updated successfully.`
  String get roleUpdatedSuccessfully {
    return Intl.message(
      'Role updated successfully.',
      name: 'roleUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Please active role to delete.`
  String get pleaseActiveRoleToDelete {
    return Intl.message(
      'Please active role to delete.',
      name: 'pleaseActiveRoleToDelete',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Role`
  String get inactiveRole {
    return Intl.message(
      'Inactive Role',
      name: 'inactiveRole',
      desc: '',
      args: [],
    );
  }

  /// `Active Role`
  String get activeRole {
    return Intl.message('Active Role', name: 'activeRole', desc: '', args: []);
  }

  /// `Are you sure want to inactive role?`
  String get inactiveRoleDesc {
    return Intl.message(
      'Are you sure want to inactive role?',
      name: 'inactiveRoleDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to active role?`
  String get activeRoleDesc {
    return Intl.message(
      'Are you sure want to active role?',
      name: 'activeRoleDesc',
      desc: '',
      args: [],
    );
  }

  /// `Role & Permission`
  String get rolePermission {
    return Intl.message(
      'Role & Permission',
      name: 'rolePermission',
      desc: '',
      args: [],
    );
  }

  /// `Member List`
  String get supervisorList {
    return Intl.message(
      'Member List',
      name: 'supervisorList',
      desc: '',
      args: [],
    );
  }

  /// `Role List`
  String get roleList {
    return Intl.message('Role List', name: 'roleList', desc: '', args: []);
  }

  /// `Account Holder Name`
  String get accountHolderName {
    return Intl.message(
      'Account Holder Name',
      name: 'accountHolderName',
      desc: '',
      args: [],
    );
  }

  /// `Inactive supervisor`
  String get inactiveSupervisor {
    return Intl.message(
      'Inactive supervisor',
      name: 'inactiveSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Active Supervisor`
  String get activeSupervisor {
    return Intl.message(
      'Active Supervisor',
      name: 'activeSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `inactive this supervisor`
  String get inActiveThisSupervisor {
    return Intl.message(
      'inactive this supervisor',
      name: 'inActiveThisSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `active this supervisor`
  String get activeThisSupervisor {
    return Intl.message(
      'active this supervisor',
      name: 'activeThisSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Member List`
  String get supervisorsList {
    return Intl.message(
      'Member List',
      name: 'supervisorsList',
      desc: '',
      args: [],
    );
  }

  /// `No supervisor list found!`
  String get noSupervisorListFound {
    return Intl.message(
      'No supervisor list found!',
      name: 'noSupervisorListFound',
      desc: '',
      args: [],
    );
  }

  /// `Add supervisor using the bottom right button.`
  String get noSupervisorDesc {
    return Intl.message(
      'Add supervisor using the bottom right button.',
      name: 'noSupervisorDesc',
      desc: '',
      args: [],
    );
  }

  /// `Add Member`
  String get addSupervisor {
    return Intl.message(
      'Add Member',
      name: 'addSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Edit Member`
  String get editSupervisor {
    return Intl.message(
      'Edit Member',
      name: 'editSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Supervisor created successfully.`
  String get supervisorCreatedSuccessfully {
    return Intl.message(
      'Supervisor created successfully.',
      name: 'supervisorCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Enter Password`
  String get enterPassword {
    return Intl.message(
      'Enter Password',
      name: 'enterPassword',
      desc: '',
      args: [],
    );
  }

  /// `Enter password (leave empty if unchanged)`
  String get enterPasswordLeaveEmptyIfUnchanged {
    return Intl.message(
      'Enter password (leave empty if unchanged)',
      name: 'enterPasswordLeaveEmptyIfUnchanged',
      desc: '',
      args: [],
    );
  }

  /// `Role`
  String get role {
    return Intl.message('Role', name: 'role', desc: '', args: []);
  }

  /// `Mobile`
  String get mobile {
    return Intl.message('Mobile', name: 'mobile', desc: '', args: []);
  }

  /// `Vehicle no`
  String get vehicleNo {
    return Intl.message('Vehicle no', name: 'vehicleNo', desc: '', args: []);
  }

  /// `Purpose`
  String get purpose {
    return Intl.message('Purpose', name: 'purpose', desc: '', args: []);
  }

  /// `Employee Details`
  String get employeeDetails {
    return Intl.message(
      'Employee Details',
      name: 'employeeDetails',
      desc: '',
      args: [],
    );
  }

  /// `Site Details`
  String get siteDetails {
    return Intl.message(
      'Site Details',
      name: 'siteDetails',
      desc: '',
      args: [],
    );
  }

  /// `Leave Type`
  String get leaveType {
    return Intl.message('Leave Type', name: 'leaveType', desc: '', args: []);
  }

  /// `Date Range`
  String get dateRange {
    return Intl.message('Date Range', name: 'dateRange', desc: '', args: []);
  }

  /// `Personal Details`
  String get personalDetails {
    return Intl.message(
      'Personal Details',
      name: 'personalDetails',
      desc: '',
      args: [],
    );
  }

  /// `Email`
  String get email {
    return Intl.message('Email', name: 'email', desc: '', args: []);
  }

  /// `Phone Number`
  String get phoneNumber {
    return Intl.message(
      'Phone Number',
      name: 'phoneNumber',
      desc: '',
      args: [],
    );
  }

  /// `Address Details`
  String get addressDetails {
    return Intl.message(
      'Address Details',
      name: 'addressDetails',
      desc: '',
      args: [],
    );
  }

  /// `Full Address`
  String get fullAddress {
    return Intl.message(
      'Full Address',
      name: 'fullAddress',
      desc: '',
      args: [],
    );
  }

  /// `Street`
  String get street {
    return Intl.message('Street', name: 'street', desc: '', args: []);
  }

  /// `Zip Code`
  String get zipCode {
    return Intl.message('Zip Code', name: 'zipCode', desc: '', args: []);
  }

  /// `Account Details`
  String get accountDetails {
    return Intl.message(
      'Account Details',
      name: 'accountDetails',
      desc: '',
      args: [],
    );
  }

  /// `Created At`
  String get createdAt {
    return Intl.message('Created At', name: 'createdAt', desc: '', args: []);
  }

  /// `Account Status`
  String get accountStatus {
    return Intl.message(
      'Account Status',
      name: 'accountStatus',
      desc: '',
      args: [],
    );
  }

  /// `Inactive`
  String get inactive {
    return Intl.message('Inactive', name: 'inactive', desc: '', args: []);
  }

  /// `Documents`
  String get documents {
    return Intl.message('Documents', name: 'documents', desc: '', args: []);
  }

  /// `Supervisor updated successfully.`
  String get supervisorUpdatedSuccessfully {
    return Intl.message(
      'Supervisor updated successfully.',
      name: 'supervisorUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `SOS alert sent successfully.`
  String get sosAlertDesc {
    return Intl.message(
      'SOS alert sent successfully.',
      name: 'sosAlertDesc',
      desc: '',
      args: [],
    );
  }

  /// `Emergency`
  String get emergency {
    return Intl.message('Emergency', name: 'emergency', desc: '', args: []);
  }

  /// `Press the SOS button or shake the device three times in case of an emergency. On pressing the button, an SOS message along with the link to your current location on Google Maps will be sent as an SMS and a notification.`
  String get sosInfoDesc {
    return Intl.message(
      'Press the SOS button or shake the device three times in case of an emergency. On pressing the button, an SOS message along with the link to your current location on Google Maps will be sent as an SMS and a notification.',
      name: 'sosInfoDesc',
      desc: '',
      args: [],
    );
  }

  /// `Please enter emergency note`
  String get pleaseEnterEmergencyNote {
    return Intl.message(
      'Please enter emergency note',
      name: 'pleaseEnterEmergencyNote',
      desc: '',
      args: [],
    );
  }

  /// `SOS`
  String get sosLabel {
    return Intl.message('SOS', name: 'sosLabel', desc: '', args: []);
  }

  /// `Emergency Note`
  String get emergencyNote {
    return Intl.message(
      'Emergency Note',
      name: 'emergencyNote',
      desc: '',
      args: [],
    );
  }

  /// `Add leave using the bottom right button.`
  String get addLeaveUsingTheBottomRightButton {
    return Intl.message(
      'Add leave using the bottom right button.',
      name: 'addLeaveUsingTheBottomRightButton',
      desc: '',
      args: [],
    );
  }

  /// `Employee Type deleted successfully`
  String get employeeTypeDeletedSuccessfully {
    return Intl.message(
      'Employee Type deleted successfully',
      name: 'employeeTypeDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Employee Type updated successfully`
  String get employeeTypeUpdatedSuccessfully {
    return Intl.message(
      'Employee Type updated successfully',
      name: 'employeeTypeUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Employee Type created successfully`
  String get employeeTypeCreatedSuccessfully {
    return Intl.message(
      'Employee Type created successfully',
      name: 'employeeTypeCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No shift list found!`
  String get noShiftListFound {
    return Intl.message(
      'No shift list found!',
      name: 'noShiftListFound',
      desc: '',
      args: [],
    );
  }

  /// `Instruction deleted successfully.`
  String get instructionDeletedSuccessfully {
    return Intl.message(
      'Instruction deleted successfully.',
      name: 'instructionDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Visitor deleted successfully`
  String get visitorDeletedSuccessfully {
    return Intl.message(
      'Visitor deleted successfully',
      name: 'visitorDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Employee deleted successfully.`
  String get employeeDeletedSuccessfully {
    return Intl.message(
      'Employee deleted successfully.',
      name: 'employeeDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Holiday deleted successfully.`
  String get holidayDeletedSuccessfully {
    return Intl.message(
      'Holiday deleted successfully.',
      name: 'holidayDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Role deleted successfully.`
  String get roleDeletedSuccessfully {
    return Intl.message(
      'Role deleted successfully.',
      name: 'roleDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Site deleted successfully.`
  String get siteDeletedSuccessfully {
    return Intl.message(
      'Site deleted successfully.',
      name: 'siteDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Delete schedule successfully.`
  String get deleteScheduleSuccessfully {
    return Intl.message(
      'Delete schedule successfully.',
      name: 'deleteScheduleSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Note deleted successfully.`
  String get noteDeletedSuccessfully {
    return Intl.message(
      'Note deleted successfully.',
      name: 'noteDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Shift deleted successfully.`
  String get shiftDeletedSuccessfully {
    return Intl.message(
      'Shift deleted successfully.',
      name: 'shiftDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Supervisor deleted successfully.`
  String get supervisorDeletedSuccessfully {
    return Intl.message(
      'Supervisor deleted successfully.',
      name: 'supervisorDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Task deleted successfully.`
  String get taskDeletedSuccessfully {
    return Intl.message(
      'Task deleted successfully.',
      name: 'taskDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Open again`
  String get openAgain {
    return Intl.message('Open again', name: 'openAgain', desc: '', args: []);
  }

  /// `Create New Ticket`
  String get createNewTicket {
    return Intl.message(
      'Create New Ticket',
      name: 'createNewTicket',
      desc: '',
      args: [],
    );
  }

  /// `Submit`
  String get submit {
    return Intl.message('Submit', name: 'submit', desc: '', args: []);
  }

  /// `Ticket Title`
  String get ticketTitle {
    return Intl.message(
      'Ticket Title',
      name: 'ticketTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please enter ticket title`
  String get pleaseEnterTicketTitle {
    return Intl.message(
      'Please enter ticket title',
      name: 'pleaseEnterTicketTitle',
      desc: '',
      args: [],
    );
  }

  /// `Write Message`
  String get writeMessage {
    return Intl.message(
      'Write Message',
      name: 'writeMessage',
      desc: '',
      args: [],
    );
  }

  /// `Please enter message Here`
  String get pleaseEnterMessageHere {
    return Intl.message(
      'Please enter message Here',
      name: 'pleaseEnterMessageHere',
      desc: '',
      args: [],
    );
  }

  /// `Assign To`
  String get assignTo {
    return Intl.message('Assign To', name: 'assignTo', desc: '', args: []);
  }

  /// `Upload File`
  String get uploadFile {
    return Intl.message('Upload File', name: 'uploadFile', desc: '', args: []);
  }

  /// `Upload PDF, JPEG, PNG, JPG, WEBP, MP4, MOV or MKV format only.`
  String get uploadPdfJpegPngJpgWebpMp4MovOrMkv {
    return Intl.message(
      'Upload PDF, JPEG, PNG, JPG, WEBP, MP4, MOV or MKV format only.',
      name: 'uploadPdfJpegPngJpgWebpMp4MovOrMkv',
      desc: '',
      args: [],
    );
  }

  /// `Please retry after some time`
  String get pleaseRetryAfterSomeTime {
    return Intl.message(
      'Please retry after some time',
      name: 'pleaseRetryAfterSomeTime',
      desc: '',
      args: [],
    );
  }

  /// `Type something..`
  String get typeSomething {
    return Intl.message(
      'Type something..',
      name: 'typeSomething',
      desc: '',
      args: [],
    );
  }

  /// `Today`
  String get today {
    return Intl.message('Today', name: 'today', desc: '', args: []);
  }

  /// `Close`
  String get close {
    return Intl.message('Close', name: 'close', desc: '', args: []);
  }

  /// `No Tickets Created Yet`
  String get noTicketsCreatedYet {
    return Intl.message(
      'No Tickets Created Yet',
      name: 'noTicketsCreatedYet',
      desc: '',
      args: [],
    );
  }

  /// `Leave cancelled successfully.`
  String get leaveCancelledSuccessfully {
    return Intl.message(
      'Leave cancelled successfully.',
      name: 'leaveCancelledSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Leave approved successfully.`
  String get leaveApprovedSuccessfully {
    return Intl.message(
      'Leave approved successfully.',
      name: 'leaveApprovedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Leave rejected successfully.`
  String get leaveRejectedSuccessfully {
    return Intl.message(
      'Leave rejected successfully.',
      name: 'leaveRejectedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Visitor Updated Successfully`
  String get visitorUpdatedSuccessfully {
    return Intl.message(
      'Visitor Updated Successfully',
      name: 'visitorUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Profile Image Updated Successfully!`
  String get profileImageUpdatedSuccessfully {
    return Intl.message(
      'Profile Image Updated Successfully!',
      name: 'profileImageUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Profile updated successfully.`
  String get profileUpdatedSuccessfully {
    return Intl.message(
      'Profile updated successfully.',
      name: 'profileUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Open link`
  String get openLink {
    return Intl.message('Open link', name: 'openLink', desc: '', args: []);
  }

  /// `Link is required`
  String get linkRequired {
    return Intl.message(
      'Link is required',
      name: 'linkRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the valid link`
  String get pleaseEnterValidLink {
    return Intl.message(
      'Please enter the valid link',
      name: 'pleaseEnterValidLink',
      desc: '',
      args: [],
    );
  }

  /// `Insert URL`
  String get insertURL {
    return Intl.message('Insert URL', name: 'insertURL', desc: '', args: []);
  }

  /// `Please enter text for your link`
  String get pleaseEnterTextForYourLink {
    return Intl.message(
      'Please enter text for your link',
      name: 'pleaseEnterTextForYourLink',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the link URL`
  String get pleaseEnterTheLinkURL {
    return Intl.message(
      'Please enter the link URL',
      name: 'pleaseEnterTheLinkURL',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the instruction/s (min 10 characters)`
  String get pleaseEnterTheInstructions {
    return Intl.message(
      'Please enter the instruction/s (min 10 characters)',
      name: 'pleaseEnterTheInstructions',
      desc: '',
      args: [],
    );
  }

  /// `Logs`
  String get logs {
    return Intl.message('Logs', name: 'logs', desc: '', args: []);
  }

  /// `Are you sure you want to close this ticket?`
  String get areYouSureYouWantToCloseThisTicket {
    return Intl.message(
      'Are you sure you want to close this ticket?',
      name: 'areYouSureYouWantToCloseThisTicket',
      desc: '',
      args: [],
    );
  }

  /// `Delete Account`
  String get deactiveAccount {
    return Intl.message(
      'Delete Account',
      name: 'deactiveAccount',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to request account deletion? This will be sent for approval.`
  String get areYouSureYouWantToDeactiveAccount {
    return Intl.message(
      'Are you sure you want to request account deletion? This will be sent for approval.',
      name: 'areYouSureYouWantToDeactiveAccount',
      desc: '',
      args: [],
    );
  }

  /// `Payslips`
  String get payslips {
    return Intl.message('Payslips', name: 'payslips', desc: '', args: []);
  }

  /// `Payslips for`
  String get payslipsFor {
    return Intl.message(
      'Payslips for',
      name: 'payslipsFor',
      desc: '',
      args: [],
    );
  }

  /// `Select Year`
  String get selectYear {
    return Intl.message('Select Year', name: 'selectYear', desc: '', args: []);
  }

  /// `Total Sites`
  String get totalSites {
    return Intl.message('Total Sites', name: 'totalSites', desc: '', args: []);
  }

  /// `Today sites`
  String get todaySites {
    return Intl.message('Today sites', name: 'todaySites', desc: '', args: []);
  }

  /// `Total\nEmployees`
  String get totalEmployees {
    return Intl.message(
      'Total\nEmployees',
      name: 'totalEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Today employees`
  String get todayEmployees {
    return Intl.message(
      'Today employees',
      name: 'todayEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Work Location`
  String get workLocation {
    return Intl.message(
      'Work Location',
      name: 'workLocation',
      desc: '',
      args: [],
    );
  }

  /// `No schedule found for today!`
  String get noScheduleFoundForToday {
    return Intl.message(
      'No schedule found for today!',
      name: 'noScheduleFoundForToday',
      desc: '',
      args: [],
    );
  }

  /// `Visitor\nLog`
  String get visitornlog {
    return Intl.message(
      'Visitor\nLog',
      name: 'visitornlog',
      desc: '',
      args: [],
    );
  }

  /// `Apply\nLeave`
  String get applynleave {
    return Intl.message(
      'Apply\nLeave',
      name: 'applynleave',
      desc: '',
      args: [],
    );
  }

  /// `Tasks And\nLogs`
  String get tasksAndnlogs {
    return Intl.message(
      'Tasks And\nLogs',
      name: 'tasksAndnlogs',
      desc: '',
      args: [],
    );
  }

  /// `You do not have an active schedule at the moment, so check-in is not allowed.`
  String get youDoNotHaveAnActiveScheduleAtTheMoment {
    return Intl.message(
      'You do not have an active schedule at the moment, so check-in is not allowed.',
      name: 'youDoNotHaveAnActiveScheduleAtTheMoment',
      desc: '',
      args: [],
    );
  }

  /// `Please upload profile image first to check-in.`
  String get pleaseUploadProfileImageFirstToCheckIn {
    return Intl.message(
      'Please upload profile image first to check-in.',
      name: 'pleaseUploadProfileImageFirstToCheckIn',
      desc: '',
      args: [],
    );
  }

  /// `No tickets found!`
  String get noTicketsFound {
    return Intl.message(
      'No tickets found!',
      name: 'noTicketsFound',
      desc: '',
      args: [],
    );
  }

  /// `Please add tickets using the top right button!`
  String get pleaseAddTicketsUsingTheTopRightButton {
    return Intl.message(
      'Please add tickets using the top right button!',
      name: 'pleaseAddTicketsUsingTheTopRightButton',
      desc: '',
      args: [],
    );
  }

  /// `This user has not logged in through the app.`
  String get thisUserHasNotLoggedInThroughTheApp {
    return Intl.message(
      'This user has not logged in through the app.',
      name: 'thisUserHasNotLoggedInThroughTheApp',
      desc: '',
      args: [],
    );
  }

  /// `Total Days`
  String get totalDays {
    return Intl.message('Total Days', name: 'totalDays', desc: '', args: []);
  }

  /// `To send an SOS alert, please ensure you have checked in first.`
  String get sosAlertMessage {
    return Intl.message(
      'To send an SOS alert, please ensure you have checked in first.',
      name: 'sosAlertMessage',
      desc: '',
      args: [],
    );
  }

  /// `Attachments ({count})`
  String attachments(Object count) {
    return Intl.message(
      'Attachments ($count)',
      name: 'attachments',
      desc: '',
      args: [count],
    );
  }

  /// `Company's Reply`
  String get companyReply {
    return Intl.message(
      'Company\'s Reply',
      name: 'companyReply',
      desc: '',
      args: [],
    );
  }

  /// `Reply Attachments ({count})`
  String replyAttachments(Object count) {
    return Intl.message(
      'Reply Attachments ($count)',
      name: 'replyAttachments',
      desc: '',
      args: [count],
    );
  }

  /// `No complaint list found!`
  String get noComplaintListFound {
    return Intl.message(
      'No complaint list found!',
      name: 'noComplaintListFound',
      desc: '',
      args: [],
    );
  }

  /// `You are doing a really great job indeed.`
  String get noComplaintListFoundDesc {
    return Intl.message(
      'You are doing a really great job indeed.',
      name: 'noComplaintListFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Complaint List`
  String get complaintList {
    return Intl.message(
      'Complaint List',
      name: 'complaintList',
      desc: '',
      args: [],
    );
  }

  /// `Incident Reports`
  String get incidentReports {
    return Intl.message(
      'Incident Reports',
      name: 'incidentReports',
      desc: '',
      args: [],
    );
  }

  /// `Incident Report`
  String get incidentReport {
    return Intl.message(
      'Incident Report',
      name: 'incidentReport',
      desc: '',
      args: [],
    );
  }

  /// `Incident Reports`
  String get incidentReportList {
    return Intl.message(
      'Incident Reports',
      name: 'incidentReportList',
      desc: '',
      args: [],
    );
  }

  /// `Add Incident Report`
  String get addIncidentReport {
    return Intl.message(
      'Add Incident Report',
      name: 'addIncidentReport',
      desc: '',
      args: [],
    );
  }

  /// `Incident Type`
  String get incidentType {
    return Intl.message(
      'Incident Type',
      name: 'incidentType',
      desc: '',
      args: [],
    );
  }

  /// `Select incident type`
  String get selectIncidentType {
    return Intl.message(
      'Select incident type',
      name: 'selectIncidentType',
      desc: '',
      args: [],
    );
  }

  /// `No incident types available`
  String get noIncidentTypesAvailable {
    return Intl.message(
      'No incident types available',
      name: 'noIncidentTypesAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Update Incident Report`
  String get updateIncidentReport {
    return Intl.message(
      'Update Incident Report',
      name: 'updateIncidentReport',
      desc: '',
      args: [],
    );
  }

  /// `Incident report added successfully`
  String get incidentReportAdded {
    return Intl.message(
      'Incident report added successfully',
      name: 'incidentReportAdded',
      desc: '',
      args: [],
    );
  }

  /// `Incident report updated successfully`
  String get incidentReportUpdatedSuccessfully {
    return Intl.message(
      'Incident report updated successfully',
      name: 'incidentReportUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Incident report deleted successfully`
  String get incidentReportDeletedSuccessfully {
    return Intl.message(
      'Incident report deleted successfully',
      name: 'incidentReportDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No incident reports found`
  String get noIncidentReportsFound {
    return Intl.message(
      'No incident reports found',
      name: 'noIncidentReportsFound',
      desc: '',
      args: [],
    );
  }

  /// `Add your first incident report using the button below.`
  String get noIncidentReportsFoundDesc {
    return Intl.message(
      'Add your first incident report using the button below.',
      name: 'noIncidentReportsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Location permission was denied. You can still submit the report without location data.`
  String get incidentReportLocationWarning {
    return Intl.message(
      'Location permission was denied. You can still submit the report without location data.',
      name: 'incidentReportLocationWarning',
      desc: '',
      args: [],
    );
  }

  /// `Incident Report Details`
  String get incidentReportDetails {
    return Intl.message(
      'Incident Report Details',
      name: 'incidentReportDetails',
      desc: '',
      args: [],
    );
  }

  /// `Unable to load incident reports`
  String get incidentReportLoadError {
    return Intl.message(
      'Unable to load incident reports',
      name: 'incidentReportLoadError',
      desc: '',
      args: [],
    );
  }

  /// `Send Notification`
  String get sendNotification {
    return Intl.message(
      'Send Notification',
      name: 'sendNotification',
      desc: '',
      args: [],
    );
  }

  /// `Resend Notification`
  String get resendNotification {
    return Intl.message(
      'Resend Notification',
      name: 'resendNotification',
      desc: '',
      args: [],
    );
  }

  /// `Resend Notification`
  String get resendNotificationConfirmationTitle {
    return Intl.message(
      'Resend Notification',
      name: 'resendNotificationConfirmationTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to resend this notification?`
  String get resendNotificationConfirmationDesc {
    return Intl.message(
      'Are you sure you want to resend this notification?',
      name: 'resendNotificationConfirmationDesc',
      desc: '',
      args: [],
    );
  }

  /// `Notification resent successfully`
  String get notificationResentSuccessfully {
    return Intl.message(
      'Notification resent successfully',
      name: 'notificationResentSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Unable to load notifications`
  String get sendNotificationLoadError {
    return Intl.message(
      'Unable to load notifications',
      name: 'sendNotificationLoadError',
      desc: '',
      args: [],
    );
  }

  /// `No notifications sent yet`
  String get noSendNotificationsFound {
    return Intl.message(
      'No notifications sent yet',
      name: 'noSendNotificationsFound',
      desc: '',
      args: [],
    );
  }

  /// `Notifications you send will be displayed here.`
  String get noSendNotificationsFoundDesc {
    return Intl.message(
      'Notifications you send will be displayed here.',
      name: 'noSendNotificationsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Send Email`
  String get sendEmail {
    return Intl.message('Send Email', name: 'sendEmail', desc: '', args: []);
  }

  /// `Unable to load emails`
  String get sendEmailLoadError {
    return Intl.message(
      'Unable to load emails',
      name: 'sendEmailLoadError',
      desc: '',
      args: [],
    );
  }

  /// `No emails sent yet`
  String get noSendEmailsFound {
    return Intl.message(
      'No emails sent yet',
      name: 'noSendEmailsFound',
      desc: '',
      args: [],
    );
  }

  /// `Emails you send will be displayed here.`
  String get noSendEmailsFoundDesc {
    return Intl.message(
      'Emails you send will be displayed here.',
      name: 'noSendEmailsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Email sent successfully`
  String get emailSentSuccessfully {
    return Intl.message(
      'Email sent successfully',
      name: 'emailSentSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `View Email`
  String get viewEmail {
    return Intl.message('View Email', name: 'viewEmail', desc: '', args: []);
  }

  /// `Enter subject`
  String get enterSubject {
    return Intl.message(
      'Enter subject',
      name: 'enterSubject',
      desc: '',
      args: [],
    );
  }

  /// `Subject must be at least {minLength} characters long`
  String subjectMinLengthError(Object minLength) {
    return Intl.message(
      'Subject must be at least $minLength characters long',
      name: 'subjectMinLengthError',
      desc: '',
      args: [minLength],
    );
  }

  /// `Content by language`
  String get contentByLanguage {
    return Intl.message(
      'Content by language',
      name: 'contentByLanguage',
      desc: '',
      args: [],
    );
  }

  /// `Title and description are required for all languages (EN, AR, HI, UR). Each recipient receives content in their preferred language.`
  String get contentByLanguageHelper {
    return Intl.message(
      'Title and description are required for all languages (EN, AR, HI, UR). Each recipient receives content in their preferred language.',
      name: 'contentByLanguageHelper',
      desc: '',
      args: [],
    );
  }

  /// `Enter title`
  String get enterTitle {
    return Intl.message('Enter title', name: 'enterTitle', desc: '', args: []);
  }

  /// `Enter description`
  String get enterDescription {
    return Intl.message(
      'Enter description',
      name: 'enterDescription',
      desc: '',
      args: [],
    );
  }

  /// `Send To`
  String get sendTo {
    return Intl.message('Send To', name: 'sendTo', desc: '', args: []);
  }

  /// `Roles`
  String get roles {
    return Intl.message('Roles', name: 'roles', desc: '', args: []);
  }

  /// `Select roles`
  String get selectRoles {
    return Intl.message(
      'Select roles',
      name: 'selectRoles',
      desc: '',
      args: [],
    );
  }

  /// `No roles available`
  String get noRolesAvailable {
    return Intl.message(
      'No roles available',
      name: 'noRolesAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Send`
  String get send {
    return Intl.message('Send', name: 'send', desc: '', args: []);
  }

  /// `Notification sent successfully`
  String get notificationSentSuccessfully {
    return Intl.message(
      'Notification sent successfully',
      name: 'notificationSentSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Title must be at least {minLength} characters long`
  String titleMinLengthError(Object minLength) {
    return Intl.message(
      'Title must be at least $minLength characters long',
      name: 'titleMinLengthError',
      desc: '',
      args: [minLength],
    );
  }

  /// `Description must be at least {minLength} characters long`
  String descriptionMinLengthError(Object minLength) {
    return Intl.message(
      'Description must be at least $minLength characters long',
      name: 'descriptionMinLengthError',
      desc: '',
      args: [minLength],
    );
  }

  /// `Recipients`
  String get recipients {
    return Intl.message('Recipients', name: 'recipients', desc: '', args: []);
  }

  /// `Targets`
  String get targets {
    return Intl.message('Targets', name: 'targets', desc: '', args: []);
  }

  /// `View Notification`
  String get viewNotification {
    return Intl.message(
      'View Notification',
      name: 'viewNotification',
      desc: '',
      args: [],
    );
  }

  /// `{count} recipient(s)`
  String recipientsCount(Object count) {
    return Intl.message(
      '$count recipient(s)',
      name: 'recipientsCount',
      desc: '',
      args: [count],
    );
  }

  /// `Guard`
  String get guard {
    return Intl.message('Guard', name: 'guard', desc: '', args: []);
  }

  /// `News & Announcement`
  String get newsAndAnnouncement {
    return Intl.message(
      'News & Announcement',
      name: 'newsAndAnnouncement',
      desc: '',
      args: [],
    );
  }

  /// `Add News`
  String get addNews {
    return Intl.message('Add News', name: 'addNews', desc: '', args: []);
  }

  /// `Update News`
  String get updateNews {
    return Intl.message('Update News', name: 'updateNews', desc: '', args: []);
  }

  /// `News added successfully`
  String get newsAdded {
    return Intl.message(
      'News added successfully',
      name: 'newsAdded',
      desc: '',
      args: [],
    );
  }

  /// `News updated successfully`
  String get newsUpdatedSuccessfully {
    return Intl.message(
      'News updated successfully',
      name: 'newsUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `News deleted successfully`
  String get newsDeletedSuccessfully {
    return Intl.message(
      'News deleted successfully',
      name: 'newsDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No news found`
  String get noNewsFound {
    return Intl.message(
      'No news found',
      name: 'noNewsFound',
      desc: '',
      args: [],
    );
  }

  /// `Add news using the bottom right button`
  String get addNewsText {
    return Intl.message(
      'Add news using the bottom right button',
      name: 'addNewsText',
      desc: '',
      args: [],
    );
  }

  /// `News and announcements will be displayed here.`
  String get noNewsFoundDesc {
    return Intl.message(
      'News and announcements will be displayed here.',
      name: 'noNewsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Unable to load news`
  String get newsLoadError {
    return Intl.message(
      'Unable to load news',
      name: 'newsLoadError',
      desc: '',
      args: [],
    );
  }

  /// `Received`
  String get receivedNews {
    return Intl.message('Received', name: 'receivedNews', desc: '', args: []);
  }

  /// `Sent`
  String get sentNews {
    return Intl.message('Sent', name: 'sentNews', desc: '', args: []);
  }

  /// `View News`
  String get viewNews {
    return Intl.message('View News', name: 'viewNews', desc: '', args: []);
  }

  /// `Sent by`
  String get sentBy {
    return Intl.message('Sent by', name: 'sentBy', desc: '', args: []);
  }

  /// `Are you sure you want to activate this news?`
  String get newsActiveConfirmDesc {
    return Intl.message(
      'Are you sure you want to activate this news?',
      name: 'newsActiveConfirmDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to deactivate this news?`
  String get newsInactiveConfirmDesc {
    return Intl.message(
      'Are you sure you want to deactivate this news?',
      name: 'newsInactiveConfirmDesc',
      desc: '',
      args: [],
    );
  }

  /// `News`
  String get newsTitle {
    return Intl.message('News', name: 'newsTitle', desc: '', args: []);
  }

  /// `Announcement`
  String get announcement {
    return Intl.message(
      'Announcement',
      name: 'announcement',
      desc: '',
      args: [],
    );
  }

  /// `New Announcement`
  String get newAnnouncement {
    return Intl.message(
      'New Announcement',
      name: 'newAnnouncement',
      desc: '',
      args: [],
    );
  }

  /// `Create News`
  String get createNews {
    return Intl.message('Create News', name: 'createNews', desc: '', args: []);
  }

  /// `My News`
  String get myNews {
    return Intl.message('My News', name: 'myNews', desc: '', args: []);
  }

  /// `Create Announcement`
  String get createAnnouncement {
    return Intl.message(
      'Create Announcement',
      name: 'createAnnouncement',
      desc: '',
      args: [],
    );
  }

  /// `My Announcements`
  String get myAnnouncements {
    return Intl.message(
      'My Announcements',
      name: 'myAnnouncements',
      desc: '',
      args: [],
    );
  }

  /// `Add Announcement`
  String get addAnnouncement {
    return Intl.message(
      'Add Announcement',
      name: 'addAnnouncement',
      desc: '',
      args: [],
    );
  }

  /// `Update Announcement`
  String get updateAnnouncement {
    return Intl.message(
      'Update Announcement',
      name: 'updateAnnouncement',
      desc: '',
      args: [],
    );
  }

  /// `Announcement added successfully`
  String get announcementAdded {
    return Intl.message(
      'Announcement added successfully',
      name: 'announcementAdded',
      desc: '',
      args: [],
    );
  }

  /// `Announcement updated successfully`
  String get announcementUpdatedSuccessfully {
    return Intl.message(
      'Announcement updated successfully',
      name: 'announcementUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Announcement deleted successfully`
  String get announcementDeletedSuccessfully {
    return Intl.message(
      'Announcement deleted successfully',
      name: 'announcementDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No announcements found`
  String get noAnnouncementsFound {
    return Intl.message(
      'No announcements found',
      name: 'noAnnouncementsFound',
      desc: '',
      args: [],
    );
  }

  /// `Add announcement using the bottom right button`
  String get addAnnouncementText {
    return Intl.message(
      'Add announcement using the bottom right button',
      name: 'addAnnouncementText',
      desc: '',
      args: [],
    );
  }

  /// `Announcements will be displayed here.`
  String get noAnnouncementsFoundDesc {
    return Intl.message(
      'Announcements will be displayed here.',
      name: 'noAnnouncementsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Unable to load announcements`
  String get announcementLoadError {
    return Intl.message(
      'Unable to load announcements',
      name: 'announcementLoadError',
      desc: '',
      args: [],
    );
  }

  /// `View Announcement`
  String get viewAnnouncement {
    return Intl.message(
      'View Announcement',
      name: 'viewAnnouncement',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to activate this announcement?`
  String get announcementActiveConfirmDesc {
    return Intl.message(
      'Are you sure you want to activate this announcement?',
      name: 'announcementActiveConfirmDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to deactivate this announcement?`
  String get announcementInactiveConfirmDesc {
    return Intl.message(
      'Are you sure you want to deactivate this announcement?',
      name: 'announcementInactiveConfirmDesc',
      desc: '',
      args: [],
    );
  }

  /// `Site Response`
  String get siteResponse {
    return Intl.message(
      'Site Response',
      name: 'siteResponse',
      desc: '',
      args: [],
    );
  }

  /// `Action/Status`
  String get actionStatus {
    return Intl.message(
      'Action/Status',
      name: 'actionStatus',
      desc: '',
      args: [],
    );
  }

  /// `Response`
  String get responseLabel {
    return Intl.message('Response', name: 'responseLabel', desc: '', args: []);
  }

  /// `Site Status`
  String get siteStatus {
    return Intl.message('Site Status', name: 'siteStatus', desc: '', args: []);
  }

  /// `Company Status`
  String get companyStatus {
    return Intl.message(
      'Company Status',
      name: 'companyStatus',
      desc: '',
      args: [],
    );
  }

  /// `Pending`
  String get incidentReportStatusPending {
    return Intl.message(
      'Pending',
      name: 'incidentReportStatusPending',
      desc: '',
      args: [],
    );
  }

  /// `Under Investigation`
  String get incidentReportStatusUnderInvestigation {
    return Intl.message(
      'Under Investigation',
      name: 'incidentReportStatusUnderInvestigation',
      desc: '',
      args: [],
    );
  }

  /// `Close`
  String get incidentReportStatusClose {
    return Intl.message(
      'Close',
      name: 'incidentReportStatusClose',
      desc: '',
      args: [],
    );
  }

  /// `Rejected`
  String get incidentReportStatusRejected {
    return Intl.message(
      'Rejected',
      name: 'incidentReportStatusRejected',
      desc: '',
      args: [],
    );
  }

  /// `Resolved`
  String get incidentReportStatusResolved {
    return Intl.message(
      'Resolved',
      name: 'incidentReportStatusResolved',
      desc: '',
      args: [],
    );
  }

  /// `Response Details`
  String get incidentReportResponseDetails {
    return Intl.message(
      'Response Details',
      name: 'incidentReportResponseDetails',
      desc: '',
      args: [],
    );
  }

  /// `Add Response`
  String get addIncidentReportResponse {
    return Intl.message(
      'Add Response',
      name: 'addIncidentReportResponse',
      desc: '',
      args: [],
    );
  }

  /// `Update Response`
  String get updateIncidentReportResponse {
    return Intl.message(
      'Update Response',
      name: 'updateIncidentReportResponse',
      desc: '',
      args: [],
    );
  }

  /// `Response added successfully`
  String get incidentReportResponseAddedSuccessfully {
    return Intl.message(
      'Response added successfully',
      name: 'incidentReportResponseAddedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Response updated successfully`
  String get incidentReportResponseUpdatedSuccessfully {
    return Intl.message(
      'Response updated successfully',
      name: 'incidentReportResponseUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Assign Incident Report`
  String get assignIncidentReport {
    return Intl.message(
      'Assign Incident Report',
      name: 'assignIncidentReport',
      desc: '',
      args: [],
    );
  }

  /// `Incident report assigned successfully`
  String get assignIncidentReportSuccess {
    return Intl.message(
      'Incident report assigned successfully',
      name: 'assignIncidentReportSuccess',
      desc: '',
      args: [],
    );
  }

  /// `This incident report is closed. No further assignment can be made.`
  String get incidentReportClosedAssignError {
    return Intl.message(
      'This incident report is closed. No further assignment can be made.',
      name: 'incidentReportClosedAssignError',
      desc: '',
      args: [],
    );
  }

  /// `Select a role and one or more users to handle this incident report.`
  String get assignIncidentReportDesc {
    return Intl.message(
      'Select a role and one or more users to handle this incident report.',
      name: 'assignIncidentReportDesc',
      desc: '',
      args: [],
    );
  }

  /// `Assign this incident to a company role or to site management.`
  String get incidentAssignTypeHint {
    return Intl.message(
      'Assign this incident to a company role or to site management.',
      name: 'incidentAssignTypeHint',
      desc: '',
      args: [],
    );
  }

  /// `This incident will be assigned to its site management. The pending count moves to that site management panel.`
  String get incidentAssignSiteHint {
    return Intl.message(
      'This incident will be assigned to its site management. The pending count moves to that site management panel.',
      name: 'incidentAssignSiteHint',
      desc: '',
      args: [],
    );
  }

  /// `Assignment History`
  String get incidentAssignmentHistory {
    return Intl.message(
      'Assignment History',
      name: 'incidentAssignmentHistory',
      desc: '',
      args: [],
    );
  }

  /// `No assignment history found`
  String get noAssignmentHistoryFound {
    return Intl.message(
      'No assignment history found',
      name: 'noAssignmentHistoryFound',
      desc: '',
      args: [],
    );
  }

  /// `Assigned By`
  String get assignedBy {
    return Intl.message('Assigned By', name: 'assignedBy', desc: '', args: []);
  }

  /// `Assigned At`
  String get assignedAt {
    return Intl.message('Assigned At', name: 'assignedAt', desc: '', args: []);
  }

  /// `Assign To Role`
  String get assignToRole {
    return Intl.message(
      'Assign To Role',
      name: 'assignToRole',
      desc: '',
      args: [],
    );
  }

  /// `Assign To Users`
  String get assignToUsers {
    return Intl.message(
      'Assign To Users',
      name: 'assignToUsers',
      desc: '',
      args: [],
    );
  }

  /// `Select role...`
  String get selectRole {
    return Intl.message(
      'Select role...',
      name: 'selectRole',
      desc: '',
      args: [],
    );
  }

  /// `View History`
  String get viewHistory {
    return Intl.message(
      'View History',
      name: 'viewHistory',
      desc: '',
      args: [],
    );
  }

  /// `Assign`
  String get assign {
    return Intl.message('Assign', name: 'assign', desc: '', args: []);
  }

  /// `View Details`
  String get viewDetails {
    return Intl.message(
      'View Details',
      name: 'viewDetails',
      desc: '',
      args: [],
    );
  }

  /// `Edit Report`
  String get editReport {
    return Intl.message('Edit Report', name: 'editReport', desc: '', args: []);
  }

  /// `Created Date`
  String get createdDate {
    return Intl.message(
      'Created Date',
      name: 'createdDate',
      desc: '',
      args: [],
    );
  }

  /// `Updated Date`
  String get updatedDate {
    return Intl.message(
      'Updated Date',
      name: 'updatedDate',
      desc: '',
      args: [],
    );
  }

  /// `Subject`
  String get subject {
    return Intl.message('Subject', name: 'subject', desc: '', args: []);
  }

  /// `Attachments: {count}`
  String attachmentCount(Object count) {
    return Intl.message(
      'Attachments: $count',
      name: 'attachmentCount',
      desc: '',
      args: [count],
    );
  }

  /// `Location Information`
  String get locationInformation {
    return Intl.message(
      'Location Information',
      name: 'locationInformation',
      desc: '',
      args: [],
    );
  }

  /// `Complaint updated successfully`
  String get complaintUpdatedSuccessfully {
    return Intl.message(
      'Complaint updated successfully',
      name: 'complaintUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Update Complaint`
  String get updateComplaint {
    return Intl.message(
      'Update Complaint',
      name: 'updateComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Status`
  String get complaintStatus {
    return Intl.message(
      'Complaint Status',
      name: 'complaintStatus',
      desc: '',
      args: [],
    );
  }

  /// `Update status`
  String get updateStatus {
    return Intl.message(
      'Update status',
      name: 'updateStatus',
      desc: '',
      args: [],
    );
  }

  /// `Reply`
  String get reply {
    return Intl.message('Reply', name: 'reply', desc: '', args: []);
  }

  /// `Please enter your reply`
  String get pleaseEnterYourReply {
    return Intl.message(
      'Please enter your reply',
      name: 'pleaseEnterYourReply',
      desc: '',
      args: [],
    );
  }

  /// `readAll`
  String get readallValue {
    return Intl.message('readAll', name: 'readallValue', desc: '', args: []);
  }

  /// `deleteAll`
  String get deleteallValue {
    return Intl.message(
      'deleteAll',
      name: 'deleteallValue',
      desc: '',
      args: [],
    );
  }

  /// `Delete All`
  String get deleteAllLabel {
    return Intl.message(
      'Delete All',
      name: 'deleteAllLabel',
      desc: '',
      args: [],
    );
  }

  /// `Read All`
  String get readAllLabel {
    return Intl.message('Read All', name: 'readAllLabel', desc: '', args: []);
  }

  /// `Notification read successfully`
  String get notificationReadSuccessfully {
    return Intl.message(
      'Notification read successfully',
      name: 'notificationReadSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Notification delete successfully`
  String get notificationDeleteSuccessfully {
    return Intl.message(
      'Notification delete successfully',
      name: 'notificationDeleteSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `All notification delete successfully`
  String get allNotificationDeleteSuccessfully {
    return Intl.message(
      'All notification delete successfully',
      name: 'allNotificationDeleteSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `All notification read successfully`
  String get allNotificationReadSuccessfully {
    return Intl.message(
      'All notification read successfully',
      name: 'allNotificationReadSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Location Required`
  String get locationRequired {
    return Intl.message(
      'Location Required',
      name: 'locationRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enable location services or grant permission in app settings.`
  String get pleaseEnableLocationServicesOrGrantPermissionInAppSettings {
    return Intl.message(
      'Please enable location services or grant permission in app settings.',
      name: 'pleaseEnableLocationServicesOrGrantPermissionInAppSettings',
      desc: '',
      args: [],
    );
  }

  /// `Open Settings`
  String get openSettings {
    return Intl.message(
      'Open Settings',
      name: 'openSettings',
      desc: '',
      args: [],
    );
  }

  /// `FromDate`
  String get fromdate {
    return Intl.message('FromDate', name: 'fromdate', desc: '', args: []);
  }

  /// `ToDate`
  String get todate {
    return Intl.message('ToDate', name: 'todate', desc: '', args: []);
  }

  /// `Shift Name`
  String get shiftName {
    return Intl.message('Shift Name', name: 'shiftName', desc: '', args: []);
  }

  /// `From Date`
  String get fromDate {
    return Intl.message('From Date', name: 'fromDate', desc: '', args: []);
  }

  /// `Note: Please tap on sos button to cancel emergency alert.`
  String get notePleaseTapOnSosButtonToCancelEmergencyAlert {
    return Intl.message(
      'Note: Please tap on sos button to cancel emergency alert.',
      name: 'notePleaseTapOnSosButtonToCancelEmergencyAlert',
      desc: '',
      args: [],
    );
  }

  /// `day\navailable`
  String get daynavailable {
    return Intl.message(
      'day\navailable',
      name: 'daynavailable',
      desc: '',
      args: [],
    );
  }

  /// `Employee List`
  String get employeeList {
    return Intl.message(
      'Employee List',
      name: 'employeeList',
      desc: '',
      args: [],
    );
  }

  /// `day`
  String get day {
    return Intl.message('day', name: 'day', desc: '', args: []);
  }

  /// `annualQuota`
  String get annualquota {
    return Intl.message('annualQuota', name: 'annualquota', desc: '', args: []);
  }

  /// `day/s of`
  String get daysOf {
    return Intl.message('day/s of', name: 'daysOf', desc: '', args: []);
  }

  /// `approved`
  String get approved {
    return Intl.message('approved', name: 'approved', desc: '', args: []);
  }

  /// `Please schedule your assignment before adding a visitor.`
  String get pleaseScheduleYourAssignmentBeforeAddingAVisitor {
    return Intl.message(
      'Please schedule your assignment before adding a visitor.',
      name: 'pleaseScheduleYourAssignmentBeforeAddingAVisitor',
      desc: '',
      args: [],
    );
  }

  /// `Please first select check in date.`
  String get pleaseFirstSelectCheckInDate {
    return Intl.message(
      'Please first select check in date.',
      name: 'pleaseFirstSelectCheckInDate',
      desc: '',
      args: [],
    );
  }

  /// `Please first select check out date.`
  String get pleaseFirstSelectCheckOutDate {
    return Intl.message(
      'Please first select check out date.',
      name: 'pleaseFirstSelectCheckOutDate',
      desc: '',
      args: [],
    );
  }

  /// `Check-Out date cannot be earlier than Check-In date.`
  String get checkoutDateCannotBeEarlierThanCheckinDate {
    return Intl.message(
      'Check-Out date cannot be earlier than Check-In date.',
      name: 'checkoutDateCannotBeEarlierThanCheckinDate',
      desc: '',
      args: [],
    );
  }

  /// `This country has no state`
  String get thisCountryHasNoState {
    return Intl.message(
      'This country has no state',
      name: 'thisCountryHasNoState',
      desc: '',
      args: [],
    );
  }

  /// `This state has no city`
  String get thisStateHasNoCity {
    return Intl.message(
      'This state has no city',
      name: 'thisStateHasNoCity',
      desc: '',
      args: [],
    );
  }

  /// `Add more location details`
  String get addMoreLocationDetails {
    return Intl.message(
      'Add more location details',
      name: 'addMoreLocationDetails',
      desc: '',
      args: [],
    );
  }

  /// `Search Location`
  String get searchLocation {
    return Intl.message(
      'Search Location',
      name: 'searchLocation',
      desc: '',
      args: [],
    );
  }

  /// `Select Location`
  String get selectLocation {
    return Intl.message(
      'Select Location',
      name: 'selectLocation',
      desc: '',
      args: [],
    );
  }

  /// `Add`
  String get add {
    return Intl.message('Add', name: 'add', desc: '', args: []);
  }

  /// `Display Name`
  String get displayName {
    return Intl.message(
      'Display Name',
      name: 'displayName',
      desc: '',
      args: [],
    );
  }

  /// `Last Login`
  String get lastLogin {
    return Intl.message('Last Login', name: 'lastLogin', desc: '', args: []);
  }

  /// `User Role`
  String get userRole {
    return Intl.message('User Role', name: 'userRole', desc: '', args: []);
  }

  /// `Account Verification`
  String get accountVerification {
    return Intl.message(
      'Account Verification',
      name: 'accountVerification',
      desc: '',
      args: [],
    );
  }

  /// `Language Preference`
  String get languagePreference {
    return Intl.message(
      'Language Preference',
      name: 'languagePreference',
      desc: '',
      args: [],
    );
  }

  /// `Verified`
  String get verified {
    return Intl.message('Verified', name: 'verified', desc: '', args: []);
  }

  /// `No Pay Slip Found`
  String get noPaySlipFound {
    return Intl.message(
      'No Pay Slip Found',
      name: 'noPaySlipFound',
      desc: '',
      args: [],
    );
  }

  /// `Payslip`
  String get payslip {
    return Intl.message('Payslip', name: 'payslip', desc: '', args: []);
  }

  /// `Bank IBAN Code`
  String get bankSwiftCode {
    return Intl.message(
      'Bank IBAN Code',
      name: 'bankSwiftCode',
      desc: '',
      args: [],
    );
  }

  /// `Account No`
  String get accountNo {
    return Intl.message('Account No', name: 'accountNo', desc: '', args: []);
  }

  /// `Salary Details`
  String get salaryDetails {
    return Intl.message(
      'Salary Details',
      name: 'salaryDetails',
      desc: '',
      args: [],
    );
  }

  /// `Actual Payable Days`
  String get actualPayableDays {
    return Intl.message(
      'Actual Payable Days',
      name: 'actualPayableDays',
      desc: '',
      args: [],
    );
  }

  /// `Holidays`
  String get holidays {
    return Intl.message('Holidays', name: 'holidays', desc: '', args: []);
  }

  /// `Total Working Days`
  String get totalWorkingDays {
    return Intl.message(
      'Total Working Days',
      name: 'totalWorkingDays',
      desc: '',
      args: [],
    );
  }

  /// `Loss of Pay Days`
  String get lossOfPayDays {
    return Intl.message(
      'Loss of Pay Days',
      name: 'lossOfPayDays',
      desc: '',
      args: [],
    );
  }

  /// `Earnings`
  String get earnings {
    return Intl.message('Earnings', name: 'earnings', desc: '', args: []);
  }

  /// `PresentDays Wage`
  String get presentdaysWage {
    return Intl.message(
      'PresentDays Wage',
      name: 'presentdaysWage',
      desc: '',
      args: [],
    );
  }

  /// `OverTime Amount`
  String get overtimeAmount {
    return Intl.message(
      'OverTime Amount',
      name: 'overtimeAmount',
      desc: '',
      args: [],
    );
  }

  /// `Bonus`
  String get bonus {
    return Intl.message('Bonus', name: 'bonus', desc: '', args: []);
  }

  /// `Leave Deduction`
  String get leaveDeduction {
    return Intl.message(
      'Leave Deduction',
      name: 'leaveDeduction',
      desc: '',
      args: [],
    );
  }

  /// `Payable Salary`
  String get payableSalary {
    return Intl.message(
      'Payable Salary',
      name: 'payableSalary',
      desc: '',
      args: [],
    );
  }

  /// `Note`
  String get note {
    return Intl.message('Note', name: 'note', desc: '', args: []);
  }

  /// `All amounts displayed in this payslip are in`
  String get allAmountsDisplayedInThisPayslipAreIn {
    return Intl.message(
      'All amounts displayed in this payslip are in',
      name: 'allAmountsDisplayedInThisPayslipAreIn',
      desc: '',
      args: [],
    );
  }

  /// `KWD`
  String get usd {
    return Intl.message('KWD', name: 'usd', desc: '', args: []);
  }

  /// `Transaction invoice downloaded.`
  String get transactionInvoiceDownloaded {
    return Intl.message(
      'Transaction invoice downloaded.',
      name: 'transactionInvoiceDownloaded',
      desc: '',
      args: [],
    );
  }

  /// `Download failed.`
  String get downloadFailed {
    return Intl.message(
      'Download failed.',
      name: 'downloadFailed',
      desc: '',
      args: [],
    );
  }

  /// `Release salary`
  String get releaseSalary {
    return Intl.message(
      'Release salary',
      name: 'releaseSalary',
      desc: '',
      args: [],
    );
  }

  /// `Pay Slip`
  String get paySlip {
    return Intl.message('Pay Slip', name: 'paySlip', desc: '', args: []);
  }

  /// `Download`
  String get download {
    return Intl.message('Download', name: 'download', desc: '', args: []);
  }

  /// `Create Pay Slip`
  String get createPaySlip {
    return Intl.message(
      'Create Pay Slip',
      name: 'createPaySlip',
      desc: '',
      args: [],
    );
  }

  /// `Month`
  String get month {
    return Intl.message('Month', name: 'month', desc: '', args: []);
  }

  /// `Select month`
  String get selectMonth {
    return Intl.message(
      'Select month',
      name: 'selectMonth',
      desc: '',
      args: [],
    );
  }

  /// `Effective Date`
  String get effectiveDate {
    return Intl.message(
      'Effective Date',
      name: 'effectiveDate',
      desc: '',
      args: [],
    );
  }

  /// `Select effective date`
  String get selectEffectiveDate {
    return Intl.message(
      'Select effective date',
      name: 'selectEffectiveDate',
      desc: '',
      args: [],
    );
  }

  /// `Year`
  String get year {
    return Intl.message('Year', name: 'year', desc: '', args: []);
  }

  /// `The user is not currently joined.`
  String get theUserIsNotCurrentlyJoined {
    return Intl.message(
      'The user is not currently joined.',
      name: 'theUserIsNotCurrentlyJoined',
      desc: '',
      args: [],
    );
  }

  /// `Salary slip not found.`
  String get salarySlipNotFound {
    return Intl.message(
      'Salary slip not found.',
      name: 'salarySlipNotFound',
      desc: '',
      args: [],
    );
  }

  /// `EMP Number`
  String get empNumber {
    return Intl.message('EMP Number', name: 'empNumber', desc: '', args: []);
  }

  /// `Date Joined`
  String get dateJoined {
    return Intl.message('Date Joined', name: 'dateJoined', desc: '', args: []);
  }

  /// `Job Title`
  String get jobTitle {
    return Intl.message('Job Title', name: 'jobTitle', desc: '', args: []);
  }

  /// `Total Present Days`
  String get totalPresentDays {
    return Intl.message(
      'Total Present Days',
      name: 'totalPresentDays',
      desc: '',
      args: [],
    );
  }

  /// `Unpaid Leave Cut`
  String get unpaidLeaveCut {
    return Intl.message(
      'Unpaid Leave Cut',
      name: 'unpaidLeaveCut',
      desc: '',
      args: [],
    );
  }

  /// `Update & Release Salary`
  String get updateReleaseSalary {
    return Intl.message(
      'Update & Release Salary',
      name: 'updateReleaseSalary',
      desc: '',
      args: [],
    );
  }

  /// `OverTime Minutes`
  String get overtimeMinutes {
    return Intl.message(
      'OverTime Minutes',
      name: 'overtimeMinutes',
      desc: '',
      args: [],
    );
  }

  /// `Please enter overTime minutes`
  String get pleaseEnterOvertimeMinutes {
    return Intl.message(
      'Please enter overTime minutes',
      name: 'pleaseEnterOvertimeMinutes',
      desc: '',
      args: [],
    );
  }

  /// `Please enter bonus`
  String get pleaseEnterBonus {
    return Intl.message(
      'Please enter bonus',
      name: 'pleaseEnterBonus',
      desc: '',
      args: [],
    );
  }

  /// `Please enter account number`
  String get pleaseEnterAccountNumber {
    return Intl.message(
      'Please enter account number',
      name: 'pleaseEnterAccountNumber',
      desc: '',
      args: [],
    );
  }

  /// `Summary`
  String get summary {
    return Intl.message('Summary', name: 'summary', desc: '', args: []);
  }

  /// `Earning`
  String get earning {
    return Intl.message('Earning', name: 'earning', desc: '', args: []);
  }

  /// `Total Gross Time`
  String get totalGrossTime {
    return Intl.message(
      'Total Gross Time',
      name: 'totalGrossTime',
      desc: '',
      args: [],
    );
  }

  /// `Please enter total gross time`
  String get pleaseEnterTotalGrossTime {
    return Intl.message(
      'Please enter total gross time',
      name: 'pleaseEnterTotalGrossTime',
      desc: '',
      args: [],
    );
  }

  /// `Total Effective Hours`
  String get totalEffectiveHours {
    return Intl.message(
      'Total Effective Hours',
      name: 'totalEffectiveHours',
      desc: '',
      args: [],
    );
  }

  /// `Please enter total effective hours`
  String get pleaseEnterTotalEffectiveHours {
    return Intl.message(
      'Please enter total effective hours',
      name: 'pleaseEnterTotalEffectiveHours',
      desc: '',
      args: [],
    );
  }

  /// `OverTime Hours`
  String get overtimeHours {
    return Intl.message(
      'OverTime Hours',
      name: 'overtimeHours',
      desc: '',
      args: [],
    );
  }

  /// `Please enter total working days`
  String get pleaseEnterTotalWorkingDays {
    return Intl.message(
      'Please enter total working days',
      name: 'pleaseEnterTotalWorkingDays',
      desc: '',
      args: [],
    );
  }

  /// `Please enter total present days`
  String get pleaseEnterTotalPresentDays {
    return Intl.message(
      'Please enter total present days',
      name: 'pleaseEnterTotalPresentDays',
      desc: '',
      args: [],
    );
  }

  /// `Total Leave`
  String get totalLeave {
    return Intl.message('Total Leave', name: 'totalLeave', desc: '', args: []);
  }

  /// `Please enter total leave`
  String get pleaseEnterTotalLeave {
    return Intl.message(
      'Please enter total leave',
      name: 'pleaseEnterTotalLeave',
      desc: '',
      args: [],
    );
  }

  /// `Total Holidays`
  String get totalHolidays {
    return Intl.message(
      'Total Holidays',
      name: 'totalHolidays',
      desc: '',
      args: [],
    );
  }

  /// `Please enter total holidays`
  String get pleaseEnterTotalHolidays {
    return Intl.message(
      'Please enter total holidays',
      name: 'pleaseEnterTotalHolidays',
      desc: '',
      args: [],
    );
  }

  /// `Present Days Wage`
  String get presentDaysWage {
    return Intl.message(
      'Present Days Wage',
      name: 'presentDaysWage',
      desc: '',
      args: [],
    );
  }

  /// `OverTime Wage`
  String get overtimeWage {
    return Intl.message(
      'OverTime Wage',
      name: 'overtimeWage',
      desc: '',
      args: [],
    );
  }

  /// `Net Salary`
  String get netSalary {
    return Intl.message('Net Salary', name: 'netSalary', desc: '', args: []);
  }

  /// `General Shift`
  String get generalShift {
    return Intl.message(
      'General Shift',
      name: 'generalShift',
      desc: '',
      args: [],
    );
  }

  /// `CLOCK IN`
  String get clockIn {
    return Intl.message('CLOCK IN', name: 'clockIn', desc: '', args: []);
  }

  /// `CLOCK OUT`
  String get clockOut {
    return Intl.message('CLOCK OUT', name: 'clockOut', desc: '', args: []);
  }

  /// `OUT missing`
  String get outMissing {
    return Intl.message('OUT missing', name: 'outMissing', desc: '', args: []);
  }

  /// `Created by {name}`
  String createdBy(Object name) {
    return Intl.message(
      'Created by $name',
      name: 'createdBy',
      desc: '',
      args: [name],
    );
  }

  /// `days selected`
  String get daysSelected {
    return Intl.message(
      'days selected',
      name: 'daysSelected',
      desc: '',
      args: [],
    );
  }

  /// `days off`
  String get daysOff {
    return Intl.message('days off', name: 'daysOff', desc: '', args: []);
  }

  /// `days`
  String get days {
    return Intl.message('days', name: 'days', desc: '', args: []);
  }

  /// `Availability setting updated successfully.`
  String get availabilitySettingUpdatedSuccessfully {
    return Intl.message(
      'Availability setting updated successfully.',
      name: 'availabilitySettingUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Details`
  String get complaintDetails {
    return Intl.message(
      'Complaint Details',
      name: 'complaintDetails',
      desc: '',
      args: [],
    );
  }

  /// `SOS Alert Triggered`
  String get sosAlertTriggered {
    return Intl.message(
      'SOS Alert Triggered',
      name: 'sosAlertTriggered',
      desc: '',
      args: [],
    );
  }

  /// `Task Scheduled`
  String get taskScheduled {
    return Intl.message(
      'Task Scheduled',
      name: 'taskScheduled',
      desc: '',
      args: [],
    );
  }

  /// `Task Status Updated`
  String get taskStatusUpdated {
    return Intl.message(
      'Task Status Updated',
      name: 'taskStatusUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Attached successfully`
  String get attachedSuccessfully {
    return Intl.message(
      'Attached successfully',
      name: 'attachedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Company Settings`
  String get companySettings {
    return Intl.message(
      'Company Settings',
      name: 'companySettings',
      desc: '',
      args: [],
    );
  }

  /// `Please enter zipcode`
  String get pleaseEnterZipcode {
    return Intl.message(
      'Please enter zipcode',
      name: 'pleaseEnterZipcode',
      desc: '',
      args: [],
    );
  }

  /// `Company Name`
  String get companyName {
    return Intl.message(
      'Company Name',
      name: 'companyName',
      desc: '',
      args: [],
    );
  }

  /// `Please enter company name`
  String get pleaseEnterCompanyName {
    return Intl.message(
      'Please enter company name',
      name: 'pleaseEnterCompanyName',
      desc: '',
      args: [],
    );
  }

  /// `Company settings updated successfully`
  String get companySettingsUpdatedSuccessfully {
    return Intl.message(
      'Company settings updated successfully',
      name: 'companySettingsUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Main Features`
  String get mainFeatures {
    return Intl.message(
      'Main Features',
      name: 'mainFeatures',
      desc: '',
      args: [],
    );
  }

  /// `You cannot edit running or past schedules.`
  String get youCannotEditRunningOrPastSchedules {
    return Intl.message(
      'You cannot edit running or past schedules.',
      name: 'youCannotEditRunningOrPastSchedules',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to check-in?`
  String get areYouSureWantToCheckin {
    return Intl.message(
      'Are you sure want to check-in?',
      name: 'areYouSureWantToCheckin',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to check-out?`
  String get areYouSureWantToCheckout {
    return Intl.message(
      'Are you sure want to check-out?',
      name: 'areYouSureWantToCheckout',
      desc: '',
      args: [],
    );
  }

  /// `Leave Applied`
  String get leaveApplied {
    return Intl.message(
      'Leave Applied',
      name: 'leaveApplied',
      desc: '',
      args: [],
    );
  }

  /// `Leave Approved`
  String get leaveApproved {
    return Intl.message(
      'Leave Approved',
      name: 'leaveApproved',
      desc: '',
      args: [],
    );
  }

  /// `Leave Rejected`
  String get leaveRejected {
    return Intl.message(
      'Leave Rejected',
      name: 'leaveRejected',
      desc: '',
      args: [],
    );
  }

  /// `Scheduling Created`
  String get schedulingCreated {
    return Intl.message(
      'Scheduling Created',
      name: 'schedulingCreated',
      desc: '',
      args: [],
    );
  }

  /// `You cannot cancel running or past schedules.`
  String get youCannotCancelRunningOrPastSchedules {
    return Intl.message(
      'You cannot cancel running or past schedules.',
      name: 'youCannotCancelRunningOrPastSchedules',
      desc: '',
      args: [],
    );
  }

  /// `You cannot active running or past schedules.`
  String get youCannotActiveRunningOrPastSchedules {
    return Intl.message(
      'You cannot active running or past schedules.',
      name: 'youCannotActiveRunningOrPastSchedules',
      desc: '',
      args: [],
    );
  }

  /// `Complain deleted successfully.`
  String get complainDeletedSuccessfully {
    return Intl.message(
      'Complain deleted successfully.',
      name: 'complainDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Sorry, you don't have permission to view the dashboard.`
  String get sorryYouDontHavePermissionToViewTheDashboard {
    return Intl.message(
      'Sorry, you don\'t have permission to view the dashboard.',
      name: 'sorryYouDontHavePermissionToViewTheDashboard',
      desc: '',
      args: [],
    );
  }

  /// `Supervisor`
  String get supervisor {
    return Intl.message('Supervisor', name: 'supervisor', desc: '', args: []);
  }

  /// `you`
  String get you {
    return Intl.message('you', name: 'you', desc: '', args: []);
  }

  /// `Sorry, you don't have permission to view the instruction list.`
  String get sorryYouDontHavePermissionToViewTheInstructionList {
    return Intl.message(
      'Sorry, you don\'t have permission to view the instruction list.',
      name: 'sorryYouDontHavePermissionToViewTheInstructionList',
      desc: '',
      args: [],
    );
  }

  /// `Sorry, you don't have permission to view the instruction.`
  String get sorryYouDontHavePermissionToViewTheInstruction {
    return Intl.message(
      'Sorry, you don\'t have permission to view the instruction.',
      name: 'sorryYouDontHavePermissionToViewTheInstruction',
      desc: '',
      args: [],
    );
  }

  /// `Dark Mode`
  String get darkMode {
    return Intl.message('Dark Mode', name: 'darkMode', desc: '', args: []);
  }

  /// `Light Mode`
  String get lightMode {
    return Intl.message('Light Mode', name: 'lightMode', desc: '', args: []);
  }

  /// `Change Theme`
  String get changeTheme {
    return Intl.message(
      'Change Theme',
      name: 'changeTheme',
      desc: '',
      args: [],
    );
  }

  /// `Privacy Policy`
  String get privacyPolicy {
    return Intl.message(
      'Privacy Policy',
      name: 'privacyPolicy',
      desc: '',
      args: [],
    );
  }

  /// `Terms and Conditions`
  String get termsAndConditions {
    return Intl.message(
      'Terms and Conditions',
      name: 'termsAndConditions',
      desc: '',
      args: [],
    );
  }

  /// `End User License`
  String get endUserLicense {
    return Intl.message(
      'End User License',
      name: 'endUserLicense',
      desc: '',
      args: [],
    );
  }

  /// `Please enter your {title}`
  String pleaseEnterYourTitle(Object title) {
    return Intl.message(
      'Please enter your $title',
      name: 'pleaseEnterYourTitle',
      desc: '',
      args: [title],
    );
  }

  /// `Describe your legal data`
  String get describeYourLegalData {
    return Intl.message(
      'Describe your legal data',
      name: 'describeYourLegalData',
      desc: '',
      args: [],
    );
  }

  /// `Legal Data`
  String get legalData {
    return Intl.message('Legal Data', name: 'legalData', desc: '', args: []);
  }

  /// `No task details found!`
  String get noTaskDetailsFound {
    return Intl.message(
      'No task details found!',
      name: 'noTaskDetailsFound',
      desc: '',
      args: [],
    );
  }

  /// `Task detail delete successfully`
  String get taskDetailDeleteSuccessfully {
    return Intl.message(
      'Task detail delete successfully',
      name: 'taskDetailDeleteSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `{title} not available at the moment. Please check back later.`
  String legalDataPlaceholder(Object title) {
    return Intl.message(
      '$title not available at the moment. Please check back later.',
      name: 'legalDataPlaceholder',
      desc: '',
      args: [title],
    );
  }

  /// `Reason: {rejectionReason}`
  String reasonRejection(Object rejectionReason) {
    return Intl.message(
      'Reason: $rejectionReason',
      name: 'reasonRejection',
      desc: '',
      args: [rejectionReason],
    );
  }

  /// `Task Details`
  String get taskDetails {
    return Intl.message(
      'Task Details',
      name: 'taskDetails',
      desc: '',
      args: [],
    );
  }

  /// `Manage Payslips`
  String get managePayslips {
    return Intl.message(
      'Manage Payslips',
      name: 'managePayslips',
      desc: '',
      args: [],
    );
  }

  /// `Process Payroll`
  String get processPayroll {
    return Intl.message(
      'Process Payroll',
      name: 'processPayroll',
      desc: '',
      args: [],
    );
  }

  /// `Review All Employees`
  String get reviewAllEmployees {
    return Intl.message(
      'Review All Employees',
      name: 'reviewAllEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Review All Site Supervisors`
  String get reviewAllSiteSupervisors {
    return Intl.message(
      'Review All Site Supervisors',
      name: 'reviewAllSiteSupervisors',
      desc: '',
      args: [],
    );
  }

  /// `Leave \nSummary`
  String get leaveSummary {
    return Intl.message(
      'Leave \nSummary',
      name: 'leaveSummary',
      desc: '',
      args: [],
    );
  }

  /// `Bonus and \nOvertime`
  String get bonusAndOvertime {
    return Intl.message(
      'Bonus and \nOvertime',
      name: 'bonusAndOvertime',
      desc: '',
      args: [],
    );
  }

  /// `Employee Payables`
  String get employeePayables {
    return Intl.message(
      'Employee Payables',
      name: 'employeePayables',
      desc: '',
      args: [],
    );
  }

  /// `To\npay(Employee)`
  String get toPayemployee {
    return Intl.message(
      'To\npay(Employee)',
      name: 'toPayemployee',
      desc: '',
      args: [],
    );
  }

  /// `Bank\nTransfer`
  String get bankTransfer {
    return Intl.message(
      'Bank\nTransfer',
      name: 'bankTransfer',
      desc: '',
      args: [],
    );
  }

  /// `Leave Summary`
  String get leaveSummaryLabel {
    return Intl.message(
      'Leave Summary',
      name: 'leaveSummaryLabel',
      desc: '',
      args: [],
    );
  }

  /// `Approved Date`
  String get approvedDate {
    return Intl.message(
      'Approved Date',
      name: 'approvedDate',
      desc: '',
      args: [],
    );
  }

  /// `Bank \nDetails`
  String get bankDetailsNextLineTitle {
    return Intl.message(
      'Bank \nDetails',
      name: 'bankDetailsNextLineTitle',
      desc: '',
      args: [],
    );
  }

  /// `Leave Date`
  String get leaveDate {
    return Intl.message('Leave Date', name: 'leaveDate', desc: '', args: []);
  }

  /// `Monthly Salary Summary`
  String get monthlySalarySummary {
    return Intl.message(
      'Monthly Salary Summary',
      name: 'monthlySalarySummary',
      desc: '',
      args: [],
    );
  }

  /// `No monthly salary summary found!`
  String get noMonthlySalarySummaryFound {
    return Intl.message(
      'No monthly salary summary found!',
      name: 'noMonthlySalarySummaryFound',
      desc: '',
      args: [],
    );
  }

  /// `No Bank details found for selected month and year`
  String get noBankDetails {
    return Intl.message(
      'No Bank details found for selected month and year',
      name: 'noBankDetails',
      desc: '',
      args: [],
    );
  }

  /// `No Bonus/Overtime details found for selected month and year`
  String get noBonusDetails {
    return Intl.message(
      'No Bonus/Overtime details found for selected month and year',
      name: 'noBonusDetails',
      desc: '',
      args: [],
    );
  }

  /// `Please try selecting a different month or year`
  String get noBankBonusDetailsDesc {
    return Intl.message(
      'Please try selecting a different month or year',
      name: 'noBankBonusDetailsDesc',
      desc: '',
      args: [],
    );
  }

  /// `Overtime`
  String get overtime {
    return Intl.message('Overtime', name: 'overtime', desc: '', args: []);
  }

  /// `Please try again later!`
  String get pleaseTryAgainLater {
    return Intl.message(
      'Please try again later!',
      name: 'pleaseTryAgainLater',
      desc: '',
      args: [],
    );
  }

  /// `No Payslips Data`
  String get noPayslipsData {
    return Intl.message(
      'No Payslips Data',
      name: 'noPayslipsData',
      desc: '',
      args: [],
    );
  }

  /// `No Salary Data`
  String get noSalaryData {
    return Intl.message(
      'No Salary Data',
      name: 'noSalaryData',
      desc: '',
      args: [],
    );
  }

  /// `This employee's joining date is {joiningDate}, so no salary data is available.`
  String thisEmployeeHasNotJoinedYetSoNoSalaryData(Object joiningDate) {
    return Intl.message(
      'This employee\'s joining date is $joiningDate, so no salary data is available.',
      name: 'thisEmployeeHasNotJoinedYetSoNoSalaryData',
      desc: '',
      args: [joiningDate],
    );
  }

  /// `This employee joined recently, so no salary data is available.`
  String get thisEmployeeJoinedRecentlySoNoSalaryDataIsAvailable {
    return Intl.message(
      'This employee joined recently, so no salary data is available.',
      name: 'thisEmployeeJoinedRecentlySoNoSalaryDataIsAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Leave updated successfully!`
  String get leaveUpdatedSuccessfully {
    return Intl.message(
      'Leave updated successfully!',
      name: 'leaveUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No employees found for payroll for the selected month and year`
  String get noProcessPayroll {
    return Intl.message(
      'No employees found for payroll for the selected month and year',
      name: 'noProcessPayroll',
      desc: '',
      args: [],
    );
  }

  /// `Payslip Released`
  String get payslipReleased {
    return Intl.message(
      'Payslip Released',
      name: 'payslipReleased',
      desc: '',
      args: [],
    );
  }

  /// `Email Sent`
  String get emailSent {
    return Intl.message('Email Sent', name: 'emailSent', desc: '', args: []);
  }

  /// `Release Payslips`
  String get releasePayslips {
    return Intl.message(
      'Release Payslips',
      name: 'releasePayslips',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to release payslips?`
  String get areYouSureWantToReleasePayslips {
    return Intl.message(
      'Are you sure you want to release payslips?',
      name: 'areYouSureWantToReleasePayslips',
      desc: '',
      args: [],
    );
  }

  /// `Warning`
  String get warning {
    return Intl.message('Warning', name: 'warning', desc: '', args: []);
  }

  /// `Salary calculations are not up to date for all guards. Some payroll-related changes have been made and the salaries need to be recalculated before release. Please calculate the salaries first and then proceed with the release.`
  String get salaryRecalculationRequiredDesc {
    return Intl.message(
      'Salary calculations are not up to date for all guards. Some payroll-related changes have been made and the salaries need to be recalculated before release. Please calculate the salaries first and then proceed with the release.',
      name: 'salaryRecalculationRequiredDesc',
      desc: '',
      args: [],
    );
  }

  /// `Calculate`
  String get calculate {
    return Intl.message('Calculate', name: 'calculate', desc: '', args: []);
  }

  /// `Calculating…`
  String get calculating {
    return Intl.message(
      'Calculating…',
      name: 'calculating',
      desc: '',
      args: [],
    );
  }

  /// `Send Payslips by Email`
  String get sendPayslipsByEmail {
    return Intl.message(
      'Send Payslips by Email',
      name: 'sendPayslipsByEmail',
      desc: '',
      args: [],
    );
  }

  /// `Please select purpose of visit`
  String get pleaseSelectPurposeOfVisit {
    return Intl.message(
      'Please select purpose of visit',
      name: 'pleaseSelectPurposeOfVisit',
      desc: '',
      args: [],
    );
  }

  /// `Please enter reason`
  String get pleaseEnterReason {
    return Intl.message(
      'Please enter reason',
      name: 'pleaseEnterReason',
      desc: '',
      args: [],
    );
  }

  /// `Edit leave`
  String get editLeave {
    return Intl.message('Edit leave', name: 'editLeave', desc: '', args: []);
  }

  /// `The payslip for this month is not available.`
  String get thePayslipForThisMonthIsNotAvailable {
    return Intl.message(
      'The payslip for this month is not available.',
      name: 'thePayslipForThisMonthIsNotAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Filter`
  String get filter {
    return Intl.message('Filter', name: 'filter', desc: '', args: []);
  }

  /// `You can not change {name} from date.`
  String dateNotChangeText(Object name) {
    return Intl.message(
      'You can not change $name from date.',
      name: 'dateNotChangeText',
      desc: '',
      args: [name],
    );
  }

  /// `Bonus and Overtime`
  String get bonusAndOvertimeTitle {
    return Intl.message(
      'Bonus and Overtime',
      name: 'bonusAndOvertimeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Select Status`
  String get selectStatus {
    return Intl.message(
      'Select Status',
      name: 'selectStatus',
      desc: '',
      args: [],
    );
  }

  /// `NO BANK DETAILS!`
  String get noBankDetailsCaps {
    return Intl.message(
      'NO BANK DETAILS!',
      name: 'noBankDetailsCaps',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Raised`
  String get complaintAdded {
    return Intl.message(
      'Complaint Raised',
      name: 'complaintAdded',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket Closed`
  String get supportTicketClosed {
    return Intl.message(
      'Support Ticket Closed',
      name: 'supportTicketClosed',
      desc: '',
      args: [],
    );
  }

  /// `Leave Assigned`
  String get leaveAssigned {
    return Intl.message(
      'Leave Assigned',
      name: 'leaveAssigned',
      desc: '',
      args: [],
    );
  }

  /// `Clear Filters`
  String get clearFilters {
    return Intl.message(
      'Clear Filters',
      name: 'clearFilters',
      desc: '',
      args: [],
    );
  }

  /// `Common Setting`
  String get commonSetting {
    return Intl.message(
      'Common Setting',
      name: 'commonSetting',
      desc: '',
      args: [],
    );
  }

  /// `Attendance Days`
  String get attendanceDays {
    return Intl.message(
      'Attendance Days',
      name: 'attendanceDays',
      desc: '',
      args: [],
    );
  }

  /// `Please enter attendance days`
  String get pleaseEnterAttendanceDays {
    return Intl.message(
      'Please enter attendance days',
      name: 'pleaseEnterAttendanceDays',
      desc: '',
      args: [],
    );
  }

  /// `Employee Joining Date: `
  String get employeeJoiningDate {
    return Intl.message(
      'Employee Joining Date: ',
      name: 'employeeJoiningDate',
      desc: '',
      args: [],
    );
  }

  /// `The employee was remove on {deleteDate}, before their joining date of {joinDate}.`
  String employeeJoiningDateIsAfterTodayDateDesc(
    Object deleteDate,
    Object joinDate,
  ) {
    return Intl.message(
      'The employee was remove on $deleteDate, before their joining date of $joinDate.',
      name: 'employeeJoiningDateIsAfterTodayDateDesc',
      desc: '',
      args: [deleteDate, joinDate],
    );
  }

  /// `Leave cannot be applied before the employee join date ({joinDate}).`
  String leaveBeforeJoinDate(Object joinDate) {
    return Intl.message(
      'Leave cannot be applied before the employee join date ($joinDate).',
      name: 'leaveBeforeJoinDate',
      desc: '',
      args: [joinDate],
    );
  }

  /// `Please enable location services in settings.`
  String get pleaseEnableLocationServicesInSettings {
    return Intl.message(
      'Please enable location services in settings.',
      name: 'pleaseEnableLocationServicesInSettings',
      desc: '',
      args: [],
    );
  }

  /// `Setting updated successfully`
  String get settingUpdatedSuccessfully {
    return Intl.message(
      'Setting updated successfully',
      name: 'settingUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Successfully updated data`
  String get successfullyUpdatedData {
    return Intl.message(
      'Successfully updated data',
      name: 'successfullyUpdatedData',
      desc: '',
      args: [],
    );
  }

  /// `To change Task Status, please ensure you have checked in first.`
  String get toChangeTaskStatusPleaseEnsureYouHaveCheckedIn {
    return Intl.message(
      'To change Task Status, please ensure you have checked in first.',
      name: 'toChangeTaskStatusPleaseEnsureYouHaveCheckedIn',
      desc: '',
      args: [],
    );
  }

  /// `Employee Attach Document`
  String get employeeAttachDocument {
    return Intl.message(
      'Employee Attach Document',
      name: 'employeeAttachDocument',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to delete all notification?`
  String get areYouSureWantToDeleteAllNotification {
    return Intl.message(
      'Are you sure want to delete all notification?',
      name: 'areYouSureWantToDeleteAllNotification',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to delete notification?`
  String get areYouSureWantToDeleteNotification {
    return Intl.message(
      'Are you sure want to delete notification?',
      name: 'areYouSureWantToDeleteNotification',
      desc: '',
      args: [],
    );
  }

  /// `List of Dates`
  String get listOfDates {
    return Intl.message(
      'List of Dates',
      name: 'listOfDates',
      desc: '',
      args: [],
    );
  }

  /// `Acc: {accountNumber}`
  String account(Object accountNumber) {
    return Intl.message(
      'Acc: $accountNumber',
      name: 'account',
      desc: '',
      args: [accountNumber],
    );
  }

  /// `Name: {accountHolderName}`
  String accountName(Object accountHolderName) {
    return Intl.message(
      'Name: $accountHolderName',
      name: 'accountName',
      desc: '',
      args: [accountHolderName],
    );
  }

  /// `Bank: {bankName}`
  String bankAccountName(Object bankName) {
    return Intl.message(
      'Bank: $bankName',
      name: 'bankAccountName',
      desc: '',
      args: [bankName],
    );
  }

  /// `IBAN: {swiftCode}`
  String swift(Object swiftCode) {
    return Intl.message(
      'IBAN: $swiftCode',
      name: 'swift',
      desc: '',
      args: [swiftCode],
    );
  }

  /// `Department`
  String get department {
    return Intl.message('Department', name: 'department', desc: '', args: []);
  }

  /// `Leaves`
  String get leaves {
    return Intl.message('Leaves', name: 'leaves', desc: '', args: []);
  }

  /// `Total: {total}`
  String total(Object total) {
    return Intl.message(
      'Total: $total',
      name: 'total',
      desc: '',
      args: [total],
    );
  }

  /// `Paid: {paid}`
  String paid(Object paid) {
    return Intl.message('Paid: $paid', name: 'paid', desc: '', args: [paid]);
  }

  /// `Floater Leaves: {floaterLeave}`
  String floaterLeaves(Object floaterLeave) {
    return Intl.message(
      'Floater Leaves: $floaterLeave',
      name: 'floaterLeaves',
      desc: '',
      args: [floaterLeave],
    );
  }

  /// `Unpaid: {unpaid}`
  String unpaid(Object unpaid) {
    return Intl.message(
      'Unpaid: $unpaid',
      name: 'unpaid',
      desc: '',
      args: [unpaid],
    );
  }

  /// `Comp offs: {compsOff}`
  String compOffsData(Object compsOff) {
    return Intl.message(
      'Comp offs: $compsOff',
      name: 'compOffsData',
      desc: '',
      args: [compsOff],
    );
  }

  /// `Salary Summary`
  String get salarySummary {
    return Intl.message(
      'Salary Summary',
      name: 'salarySummary',
      desc: '',
      args: [],
    );
  }

  /// `Basic Wage: {basicWage}`
  String basicWageData(Object basicWage) {
    return Intl.message(
      'Basic Wage: $basicWage',
      name: 'basicWageData',
      desc: '',
      args: [basicWage],
    );
  }

  /// `(Per Day: {perDay})`
  String perDay(Object perDay) {
    return Intl.message(
      '(Per Day: $perDay)',
      name: 'perDay',
      desc: '',
      args: [perDay],
    );
  }

  /// `Present Days Wage: {presentDaysWage}`
  String presentDayWage(Object presentDaysWage) {
    return Intl.message(
      'Present Days Wage: $presentDaysWage',
      name: 'presentDayWage',
      desc: '',
      args: [presentDaysWage],
    );
  }

  /// `({totalPresentDays} days)`
  String presentDays(Object totalPresentDays) {
    return Intl.message(
      '($totalPresentDays days)',
      name: 'presentDays',
      desc: '',
      args: [totalPresentDays],
    );
  }

  /// `Overtime: {overtime}`
  String overtimeMin(Object overtime) {
    return Intl.message(
      'Overtime: $overtime',
      name: 'overtimeMin',
      desc: '',
      args: [overtime],
    );
  }

  /// ` ({overtimeMinutes})`
  String overtimeWages(Object overtimeMinutes) {
    return Intl.message(
      ' ($overtimeMinutes)',
      name: 'overtimeWages',
      desc: '',
      args: [overtimeMinutes],
    );
  }

  /// `Bonus: {bonus}`
  String bonusData(Object bonus) {
    return Intl.message(
      'Bonus: $bonus',
      name: 'bonusData',
      desc: '',
      args: [bonus],
    );
  }

  /// `Deduction: {deduction}`
  String deduction(Object deduction) {
    return Intl.message(
      'Deduction: $deduction',
      name: 'deduction',
      desc: '',
      args: [deduction],
    );
  }

  /// `Net Salary: {netSalary}`
  String netSalaryData(Object netSalary) {
    return Intl.message(
      'Net Salary: $netSalary',
      name: 'netSalaryData',
      desc: '',
      args: [netSalary],
    );
  }

  /// `Start Date :`
  String get startDateTitle {
    return Intl.message(
      'Start Date :',
      name: 'startDateTitle',
      desc: '',
      args: [],
    );
  }

  /// `End Date :`
  String get endDateTitle {
    return Intl.message('End Date :', name: 'endDateTitle', desc: '', args: []);
  }

  /// `Task Type :`
  String get taskTypeTitle {
    return Intl.message(
      'Task Type :',
      name: 'taskTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Status :`
  String get statusTitle {
    return Intl.message('Status :', name: 'statusTitle', desc: '', args: []);
  }

  /// `Note :`
  String get noteTitle {
    return Intl.message('Note :', name: 'noteTitle', desc: '', args: []);
  }

  /// `{employeeName} Employee`
  String employeeName(Object employeeName) {
    return Intl.message(
      '$employeeName Employee',
      name: 'employeeName',
      desc: '',
      args: [employeeName],
    );
  }

  /// `First Half`
  String get firstHalf {
    return Intl.message('First Half', name: 'firstHalf', desc: '', args: []);
  }

  /// `Second Half`
  String get secondHalf {
    return Intl.message('Second Half', name: 'secondHalf', desc: '', args: []);
  }

  /// `Full Day`
  String get fullDay {
    return Intl.message('Full Day', name: 'fullDay', desc: '', args: []);
  }

  /// `Admin`
  String get admin {
    return Intl.message('Admin', name: 'admin', desc: '', args: []);
  }

  /// `Sub Admin`
  String get subAdmin {
    return Intl.message('Sub Admin', name: 'subAdmin', desc: '', args: []);
  }

  /// `Company Management`
  String get companyManagement {
    return Intl.message(
      'Company Management',
      name: 'companyManagement',
      desc: '',
      args: [],
    );
  }

  /// `Security Employee`
  String get securityEmployee {
    return Intl.message(
      'Security Employee',
      name: 'securityEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Patrolling`
  String get patrolling {
    return Intl.message('Patrolling', name: 'patrolling', desc: '', args: []);
  }

  /// `Cleaning & Maintenance`
  String get cleaningMaintenance {
    return Intl.message(
      'Cleaning & Maintenance',
      name: 'cleaningMaintenance',
      desc: '',
      args: [],
    );
  }

  /// `Site Management`
  String get sitesManagement {
    return Intl.message(
      'Site Management',
      name: 'sitesManagement',
      desc: '',
      args: [],
    );
  }

  /// `SOS Notification`
  String get sosNotification {
    return Intl.message(
      'SOS Notification',
      name: 'sosNotification',
      desc: '',
      args: [],
    );
  }

  /// `Task Status Update`
  String get taskStatusUpdate {
    return Intl.message(
      'Task Status Update',
      name: 'taskStatusUpdate',
      desc: '',
      args: [],
    );
  }

  /// `Approve Leave`
  String get approveLeave {
    return Intl.message(
      'Approve Leave',
      name: 'approveLeave',
      desc: '',
      args: [],
    );
  }

  /// `Reject Leave`
  String get rejectLeave {
    return Intl.message(
      'Reject Leave',
      name: 'rejectLeave',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket`
  String get supportTicket {
    return Intl.message(
      'Support Ticket',
      name: 'supportTicket',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket Chat`
  String get supportTicketChat {
    return Intl.message(
      'Support Ticket Chat',
      name: 'supportTicketChat',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket Close`
  String get supportTicketClose {
    return Intl.message(
      'Support Ticket Close',
      name: 'supportTicketClose',
      desc: '',
      args: [],
    );
  }

  /// `Leave Applied On Behalf`
  String get leaveAppliedOnBehalf {
    return Intl.message(
      'Leave Applied On Behalf',
      name: 'leaveAppliedOnBehalf',
      desc: '',
      args: [],
    );
  }

  /// `All`
  String get all {
    return Intl.message('All', name: 'all', desc: '', args: []);
  }

  /// `Cancelled`
  String get cancelled {
    return Intl.message('Cancelled', name: 'cancelled', desc: '', args: []);
  }

  /// `Comp Off`
  String get compOff {
    return Intl.message('Comp Off', name: 'compOff', desc: '', args: []);
  }

  /// `Visitor`
  String get visitorLog {
    return Intl.message('Visitor', name: 'visitorLog', desc: '', args: []);
  }

  /// `SOS`
  String get sos {
    return Intl.message('SOS', name: 'sos', desc: '', args: []);
  }

  /// `Shifting`
  String get shifting {
    return Intl.message('Shifting', name: 'shifting', desc: '', args: []);
  }

  /// `Scheduling`
  String get assignEmployeeScheduling {
    return Intl.message(
      'Scheduling',
      name: 'assignEmployeeScheduling',
      desc: '',
      args: [],
    );
  }

  /// `Complaints`
  String get complaints {
    return Intl.message('Complaints', name: 'complaints', desc: '', args: []);
  }

  /// `Home`
  String get home {
    return Intl.message('Home', name: 'home', desc: '', args: []);
  }

  /// `Tasks/Logs`
  String get taskslogs {
    return Intl.message('Tasks/Logs', name: 'taskslogs', desc: '', args: []);
  }

  /// `Setting`
  String get setting {
    return Intl.message('Setting', name: 'setting', desc: '', args: []);
  }

  /// `Sunday`
  String get sunday {
    return Intl.message('Sunday', name: 'sunday', desc: '', args: []);
  }

  /// `Monday`
  String get monday {
    return Intl.message('Monday', name: 'monday', desc: '', args: []);
  }

  /// `Tuesday`
  String get tuesday {
    return Intl.message('Tuesday', name: 'tuesday', desc: '', args: []);
  }

  /// `Wednesday`
  String get wednesday {
    return Intl.message('Wednesday', name: 'wednesday', desc: '', args: []);
  }

  /// `Thursday`
  String get thursday {
    return Intl.message('Thursday', name: 'thursday', desc: '', args: []);
  }

  /// `Friday`
  String get friday {
    return Intl.message('Friday', name: 'friday', desc: '', args: []);
  }

  /// `Saturday`
  String get saturday {
    return Intl.message('Saturday', name: 'saturday', desc: '', args: []);
  }

  /// `Sun`
  String get sun {
    return Intl.message('Sun', name: 'sun', desc: '', args: []);
  }

  /// `Mon`
  String get mon {
    return Intl.message('Mon', name: 'mon', desc: '', args: []);
  }

  /// `Tue`
  String get tue {
    return Intl.message('Tue', name: 'tue', desc: '', args: []);
  }

  /// `Wed`
  String get wed {
    return Intl.message('Wed', name: 'wed', desc: '', args: []);
  }

  /// `Thu`
  String get thu {
    return Intl.message('Thu', name: 'thu', desc: '', args: []);
  }

  /// `Fri`
  String get fri {
    return Intl.message('Fri', name: 'fri', desc: '', args: []);
  }

  /// `Sat`
  String get sat {
    return Intl.message('Sat', name: 'sat', desc: '', args: []);
  }

  /// `Your Smart Security Companion`
  String get yourSmartSecurityCompanion {
    return Intl.message(
      'Your Smart Security Companion',
      name: 'yourSmartSecurityCompanion',
      desc: '',
      args: [],
    );
  }

  /// `Stay connected, organized, and in control with powerful tools designed for today’s security personnel.`
  String get stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned {
    return Intl.message(
      'Stay connected, organized, and in control with powerful tools designed for today’s security personnel.',
      name: 'stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned',
      desc: '',
      args: [],
    );
  }

  /// `Track & Manage Your Duty`
  String get trackManageYourDuty {
    return Intl.message(
      'Track & Manage Your Duty',
      name: 'trackManageYourDuty',
      desc: '',
      args: [],
    );
  }

  /// `Clock in and out with precision, manage your daily shifts, and maintain a flawless attendance record with real-time GPS.`
  String get clockInAndOutWithPrecisionManageYourDailyShifts {
    return Intl.message(
      'Clock in and out with precision, manage your daily shifts, and maintain a flawless attendance record with real-time GPS.',
      name: 'clockInAndOutWithPrecisionManageYourDailyShifts',
      desc: '',
      args: [],
    );
  }

  /// `Secure Every Entry`
  String get secureEveryEntry {
    return Intl.message(
      'Secure Every Entry',
      name: 'secureEveryEntry',
      desc: '',
      args: [],
    );
  }

  /// `Log and monitor visitor check-ins digitally. Keep detailed records with instant access and accountability.`
  String get logAndMonitorVisitorCheckinsDigitallyKeepDetailedRecordsWith {
    return Intl.message(
      'Log and monitor visitor check-ins digitally. Keep detailed records with instant access and accountability.',
      name: 'logAndMonitorVisitorCheckinsDigitallyKeepDetailedRecordsWith',
      desc: '',
      args: [],
    );
  }

  /// `Rejected`
  String get rejected {
    return Intl.message('Rejected', name: 'rejected', desc: '', args: []);
  }

  /// `CANCELED`
  String get canceled {
    return Intl.message('CANCELED', name: 'canceled', desc: '', args: []);
  }

  /// `Complete`
  String get complete {
    return Intl.message('Complete', name: 'complete', desc: '', args: []);
  }

  /// `In-progress`
  String get inprogress {
    return Intl.message('In-progress', name: 'inprogress', desc: '', args: []);
  }

  /// `Closed`
  String get closed {
    return Intl.message('Closed', name: 'closed', desc: '', args: []);
  }

  /// `Responded`
  String get responded {
    return Intl.message('Responded', name: 'responded', desc: '', args: []);
  }

  /// `Daily`
  String get daily {
    return Intl.message('Daily', name: 'daily', desc: '', args: []);
  }

  /// `Weekly`
  String get weekly {
    return Intl.message('Weekly', name: 'weekly', desc: '', args: []);
  }

  /// `Payslip will be available once the salary is released.`
  String get payslipWillBeAvailableOnceTheSalaryIsReleased {
    return Intl.message(
      'Payslip will be available once the salary is released.',
      name: 'payslipWillBeAvailableOnceTheSalaryIsReleased',
      desc: '',
      args: [],
    );
  }

  /// `The employee was deleted after completing just {deletedDayOfMonth} of the minimum {salarySettingDays} working days needed for salary eligibility.`
  String theEmployeeWasDeletedAfterCompletingJustStatedDataDeletedDayOfMonthOf(
    Object deletedDayOfMonth,
    Object salarySettingDays,
  ) {
    return Intl.message(
      'The employee was deleted after completing just $deletedDayOfMonth of the minimum $salarySettingDays working days needed for salary eligibility.',
      name:
          'theEmployeeWasDeletedAfterCompletingJustStatedDataDeletedDayOfMonthOf',
      desc: '',
      args: [deletedDayOfMonth, salarySettingDays],
    );
  }

  /// `Employee to\nbe paid`
  String get employeeTonbePaid {
    return Intl.message(
      'Employee to\nbe paid',
      name: 'employeeTonbePaid',
      desc: '',
      args: [],
    );
  }

  /// `Password cannot be empty`
  String get passwordCannotBeEmpty {
    return Intl.message(
      'Password cannot be empty',
      name: 'passwordCannotBeEmpty',
      desc: '',
      args: [],
    );
  }

  /// `Password must be at least 6 characters`
  String get passwordMustBeAtLeast6Characters {
    return Intl.message(
      'Password must be at least 6 characters',
      name: 'passwordMustBeAtLeast6Characters',
      desc: '',
      args: [],
    );
  }

  /// `Email cannot be empty`
  String get emailCannotBeEmpty {
    return Intl.message(
      'Email cannot be empty',
      name: 'emailCannotBeEmpty',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a valid email`
  String get pleaseEnterAValidEmail {
    return Intl.message(
      'Please enter a valid email',
      name: 'pleaseEnterAValidEmail',
      desc: '',
      args: [],
    );
  }

  /// `Minimum {minLength} characters required.`
  String minimumMinlengthCharactersRequired(Object minLength) {
    return Intl.message(
      'Minimum $minLength characters required.',
      name: 'minimumMinlengthCharactersRequired',
      desc: '',
      args: [minLength],
    );
  }

  /// `Minimum {minutes} minutes required.`
  String minimumMinutesRequired(Object minutes) {
    return Intl.message(
      'Minimum $minutes minutes required.',
      name: 'minimumMinutesRequired',
      desc: '',
      args: [minutes],
    );
  }

  /// `Minimum {value} required.`
  String minimumValueRequired(Object value) {
    return Intl.message(
      'Minimum $value required.',
      name: 'minimumValueRequired',
      desc: '',
      args: [value],
    );
  }

  /// `Maximum {minutes} minutes allowed.`
  String maximumMinutesAllowed(Object minutes) {
    return Intl.message(
      'Maximum $minutes minutes allowed.',
      name: 'maximumMinutesAllowed',
      desc: '',
      args: [minutes],
    );
  }

  /// `Maximum {value} allowed.`
  String maximumValueAllowed(Object value) {
    return Intl.message(
      'Maximum $value allowed.',
      name: 'maximumValueAllowed',
      desc: '',
      args: [value],
    );
  }

  /// `Maximum {maxLength} characters only allowed.`
  String maximumMaxlengthCharactersOnlyAllowed(Object maxLength) {
    return Intl.message(
      'Maximum $maxLength characters only allowed.',
      name: 'maximumMaxlengthCharactersOnlyAllowed',
      desc: '',
      args: [maxLength],
    );
  }

  /// `Please enter a valid input.`
  String get pleaseEnterAValidInput {
    return Intl.message(
      'Please enter a valid input.',
      name: 'pleaseEnterAValidInput',
      desc: '',
      args: [],
    );
  }

  /// `Minimum 2 character required`
  String get minimum2CharacterRequired {
    return Intl.message(
      'Minimum 2 character required',
      name: 'minimum2CharacterRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enter valid day`
  String get pleaseEnterValidDay {
    return Intl.message(
      'Please enter valid day',
      name: 'pleaseEnterValidDay',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a value less than the maximum number of days in a year (e.g., 1-365 for a common year, 1-366 for a leap year).`
  String get pleaseEnterAValueLessThanTheMaximumNumberOf {
    return Intl.message(
      'Please enter a value less than the maximum number of days in a year (e.g., 1-365 for a common year, 1-366 for a leap year).',
      name: 'pleaseEnterAValueLessThanTheMaximumNumberOf',
      desc: '',
      args: [],
    );
  }

  /// `Morning`
  String get morning {
    return Intl.message('Morning', name: 'morning', desc: '', args: []);
  }

  /// `Afternoon`
  String get afternoon {
    return Intl.message('Afternoon', name: 'afternoon', desc: '', args: []);
  }

  /// `Evening`
  String get evening {
    return Intl.message('Evening', name: 'evening', desc: '', args: []);
  }

  /// `Night`
  String get night {
    return Intl.message('Night', name: 'night', desc: '', args: []);
  }

  /// `Ok`
  String get ok {
    return Intl.message('Ok', name: 'ok', desc: '', args: []);
  }

  /// `Custom`
  String get custom {
    return Intl.message('Custom', name: 'custom', desc: '', args: []);
  }

  /// `30 DAYS`
  String get thirtyDays {
    return Intl.message('30 DAYS', name: 'thirtyDays', desc: '', args: []);
  }

  /// `January`
  String get january {
    return Intl.message('January', name: 'january', desc: '', args: []);
  }

  /// `February`
  String get february {
    return Intl.message('February', name: 'february', desc: '', args: []);
  }

  /// `March`
  String get march {
    return Intl.message('March', name: 'march', desc: '', args: []);
  }

  /// `April`
  String get april {
    return Intl.message('April', name: 'april', desc: '', args: []);
  }

  /// `May`
  String get may {
    return Intl.message('May', name: 'may', desc: '', args: []);
  }

  /// `June`
  String get june {
    return Intl.message('June', name: 'june', desc: '', args: []);
  }

  /// `July`
  String get july {
    return Intl.message('July', name: 'july', desc: '', args: []);
  }

  /// `August`
  String get august {
    return Intl.message('August', name: 'august', desc: '', args: []);
  }

  /// `September`
  String get september {
    return Intl.message('September', name: 'september', desc: '', args: []);
  }

  /// `October`
  String get october {
    return Intl.message('October', name: 'october', desc: '', args: []);
  }

  /// `November`
  String get november {
    return Intl.message('November', name: 'november', desc: '', args: []);
  }

  /// `December`
  String get december {
    return Intl.message('December', name: 'december', desc: '', args: []);
  }

  /// `{senderName} triggered an SOS at {site}.\n📍 Location: {location}\n🕒 Time: {time}\nPlease take immediate action.`
  String sosAlertAddress(
    Object senderName,
    Object site,
    Object location,
    Object time,
  ) {
    return Intl.message(
      '$senderName triggered an SOS at $site.\n📍 Location: $location\n🕒 Time: $time\nPlease take immediate action.',
      name: 'sosAlertAddress',
      desc: '',
      args: [senderName, site, location, time],
    );
  }

  /// `Unknown location`
  String get unknownLocation {
    return Intl.message(
      'Unknown location',
      name: 'unknownLocation',
      desc: '',
      args: [],
    );
  }

  /// `{senderName} has assigned the task {taskTitle} to you — {taskDescription} on {schedulingDate}.`
  String assignedTheTask(
    Object senderName,
    Object taskTitle,
    Object taskDescription,
    Object schedulingDate,
  ) {
    return Intl.message(
      '$senderName has assigned the task $taskTitle to you — $taskDescription on $schedulingDate.',
      name: 'assignedTheTask',
      desc: '',
      args: [senderName, taskTitle, taskDescription, schedulingDate],
    );
  }

  /// `Task {taskTitle} updated to {statusTextName} by {senderName}.`
  String taskUpdatedByUser(
    Object taskTitle,
    Object statusTextName,
    Object senderName,
  ) {
    return Intl.message(
      'Task $taskTitle updated to $statusTextName by $senderName.',
      name: 'taskUpdatedByUser',
      desc: '',
      args: [taskTitle, statusTextName, senderName],
    );
  }

  /// `Updated`
  String get updated {
    return Intl.message('Updated', name: 'updated', desc: '', args: []);
  }

  /// `{senderName} has submitted a leave request for {totalDays} days.`
  String leaveRequestSubmitted(Object senderName, Object totalDays) {
    return Intl.message(
      '$senderName has submitted a leave request for $totalDays days.',
      name: 'leaveRequestSubmitted',
      desc: '',
      args: [senderName, totalDays],
    );
  }

  /// `{senderName} has submitted a leave request for {totalDays} days. Please review the request and take appropriate action.`
  String totalDaysLeaveRequestSubmitted(Object senderName, Object totalDays) {
    return Intl.message(
      '$senderName has submitted a leave request for $totalDays days. Please review the request and take appropriate action.',
      name: 'totalDaysLeaveRequestSubmitted',
      desc: '',
      args: [senderName, totalDays],
    );
  }

  /// `Your leave has been approved by {approvedByName}.`
  String leaveApprovedBy(Object approvedByName) {
    return Intl.message(
      'Your leave has been approved by $approvedByName.',
      name: 'leaveApprovedBy',
      desc: '',
      args: [approvedByName],
    );
  }

  /// `Your leave has been Rejected by {rejectedByName}.`
  String leaveRejectedBy(Object rejectedByName) {
    return Intl.message(
      'Your leave has been Rejected by $rejectedByName.',
      name: 'leaveRejectedBy',
      desc: '',
      args: [rejectedByName],
    );
  }

  /// `A new scheduling has been assigned to you from {fromDate} to {toDate}.`
  String schedulingAssigned(Object fromDate, Object toDate) {
    return Intl.message(
      'A new scheduling has been assigned to you from $fromDate to $toDate.',
      name: 'schedulingAssigned',
      desc: '',
      args: [fromDate, toDate],
    );
  }

  /// `{senderName} raised a complaint titled {complainsSubject}. Please review it.`
  String raisedAComplaint(Object senderName, Object complainsSubject) {
    return Intl.message(
      '$senderName raised a complaint titled $complainsSubject. Please review it.',
      name: 'raisedAComplaint',
      desc: '',
      args: [senderName, complainsSubject],
    );
  }

  /// `A new support ticket has been created by {senderName}: {supportTicketDetailsSubject}. Please review.`
  String supportTicketCreated(
    Object senderName,
    Object supportTicketDetailsSubject,
  ) {
    return Intl.message(
      'A new support ticket has been created by $senderName: $supportTicketDetailsSubject. Please review.',
      name: 'supportTicketCreated',
      desc: '',
      args: [senderName, supportTicketDetailsSubject],
    );
  }

  /// `Support ticket {supportTicketDetailsSubject} from ${senderName} has been closed.`
  String supportTicketHasBeenClosed(
    Object supportTicketDetailsSubject,
    Object senderName,
  ) {
    return Intl.message(
      'Support ticket $supportTicketDetailsSubject from \$$senderName has been closed.',
      name: 'supportTicketHasBeenClosed',
      desc: '',
      args: [supportTicketDetailsSubject, senderName],
    );
  }

  /// `{senderName} has applied leave on your behalf for {totalDays} days.`
  String leaveOnYourBehalf(Object senderName, Object totalDays) {
    return Intl.message(
      '$senderName has applied leave on your behalf for $totalDays days.',
      name: 'leaveOnYourBehalf',
      desc: '',
      args: [senderName, totalDays],
    );
  }

  /// `{senderName} has applied leave on behalf of {guardName} for {totalDays} days.`
  String leaveAppliedOnBehalfOfEmployee(
    Object senderName,
    Object guardName,
    Object totalDays,
  ) {
    return Intl.message(
      '$senderName has applied leave on behalf of $guardName for $totalDays days.',
      name: 'leaveAppliedOnBehalfOfEmployee',
      desc: '',
      args: [senderName, guardName, totalDays],
    );
  }

  /// `Week Off`
  String get weekOff {
    return Intl.message('Week Off', name: 'weekOff', desc: '', args: []);
  }

  /// `Select Week Off Days`
  String get selectWeekOffDays {
    return Intl.message(
      'Select Week Off Days',
      name: 'selectWeekOffDays',
      desc: '',
      args: [],
    );
  }

  /// `Select Week Off`
  String get selectWeekOff {
    return Intl.message(
      'Select Week Off',
      name: 'selectWeekOff',
      desc: '',
      args: [],
    );
  }

  /// `Select the days of week when this supervisor will be off.`
  String get siteSupervisorWeekOffHint {
    return Intl.message(
      'Select the days of week when this supervisor will be off.',
      name: 'siteSupervisorWeekOffHint',
      desc: '',
      args: [],
    );
  }

  /// `Select the days of week when this employee will be off.`
  String get employeeWeekOffHint {
    return Intl.message(
      'Select the days of week when this employee will be off.',
      name: 'employeeWeekOffHint',
      desc: '',
      args: [],
    );
  }

  /// `Employee Type List`
  String get employeeTypeList {
    return Intl.message(
      'Employee Type List',
      name: 'employeeTypeList',
      desc: '',
      args: [],
    );
  }

  /// `Timezone`
  String get timezone {
    return Intl.message('Timezone', name: 'timezone', desc: '', args: []);
  }

  /// `Please select timezone`
  String get pleaseSelectTimezone {
    return Intl.message(
      'Please select timezone',
      name: 'pleaseSelectTimezone',
      desc: '',
      args: [],
    );
  }

  /// `Timezone List`
  String get timezoneList {
    return Intl.message(
      'Timezone List',
      name: 'timezoneList',
      desc: '',
      args: [],
    );
  }

  /// `Scan QR`
  String get scanQr {
    return Intl.message('Scan QR', name: 'scanQr', desc: '', args: []);
  }

  /// `Scan Site QR Code`
  String get qrScanTitle {
    return Intl.message(
      'Scan Site QR Code',
      name: 'qrScanTitle',
      desc: '',
      args: [],
    );
  }

  /// `Check-in successful!`
  String get qrScanSuccess {
    return Intl.message(
      'Check-in successful!',
      name: 'qrScanSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Invalid QR code. Please try again.`
  String get qrScanError {
    return Intl.message(
      'Invalid QR code. Please try again.',
      name: 'qrScanError',
      desc: '',
      args: [],
    );
  }

  /// `You already checked in recently. Please wait before scanning again.`
  String get duplicateCheckIn {
    return Intl.message(
      'You already checked in recently. Please wait before scanning again.',
      name: 'duplicateCheckIn',
      desc: '',
      args: [],
    );
  }

  /// `Verifying check-in...`
  String get checkingIn {
    return Intl.message(
      'Verifying check-in...',
      name: 'checkingIn',
      desc: '',
      args: [],
    );
  }

  /// `Your attendance has been recorded successfully.`
  String get attendanceRecorded {
    return Intl.message(
      'Your attendance has been recorded successfully.',
      name: 'attendanceRecorded',
      desc: '',
      args: [],
    );
  }

  /// `Back to Home`
  String get backToHome {
    return Intl.message('Back to Home', name: 'backToHome', desc: '', args: []);
  }

  /// `Company Logo (upload only svg image)`
  String get companyLogo {
    return Intl.message(
      'Company Logo (upload only svg image)',
      name: 'companyLogo',
      desc: '',
      args: [],
    );
  }

  /// `Civil Id`
  String get civilId {
    return Intl.message('Civil Id', name: 'civilId', desc: '', args: []);
  }

  /// `Enter Employee ID`
  String get enterEmployeeId {
    return Intl.message(
      'Enter Employee ID',
      name: 'enterEmployeeId',
      desc: '',
      args: [],
    );
  }

  /// `Employee ID`
  String get employeeIdLabel {
    return Intl.message(
      'Employee ID',
      name: 'employeeIdLabel',
      desc: '',
      args: [],
    );
  }

  /// `Selfie Verification`
  String get selfieVerification {
    return Intl.message(
      'Selfie Verification',
      name: 'selfieVerification',
      desc: '',
      args: [],
    );
  }

  /// `Selfie verification submitted successfully.`
  String get selfieVerificationSubmittedSuccessfully {
    return Intl.message(
      'Selfie verification submitted successfully.',
      name: 'selfieVerificationSubmittedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Take a live selfie from the assigned site location.`
  String get selfieDescription {
    return Intl.message(
      'Take a live selfie from the assigned site location.',
      name: 'selfieDescription',
      desc: '',
      args: [],
    );
  }

  /// `Time left`
  String get timeLeft {
    return Intl.message('Time left', name: 'timeLeft', desc: '', args: []);
  }

  /// `Tap to capture selfie`
  String get tapToCaptureSelfie {
    return Intl.message(
      'Tap to capture selfie',
      name: 'tapToCaptureSelfie',
      desc: '',
      args: [],
    );
  }

  /// `Please capture your selfie first.`
  String get pleaseCaptureYourSelfieFirst {
    return Intl.message(
      'Please capture your selfie first.',
      name: 'pleaseCaptureYourSelfieFirst',
      desc: '',
      args: [],
    );
  }

  /// `Submit Verification`
  String get submitVerification {
    return Intl.message(
      'Submit Verification',
      name: 'submitVerification',
      desc: '',
      args: [],
    );
  }

  /// `Attendance Alert`
  String get attendanceAlert {
    return Intl.message(
      'Attendance Alert',
      name: 'attendanceAlert',
      desc: '',
      args: [],
    );
  }

  /// `Please upload your attendance image within 5 minutes. If not uploaded, the system will mark you absent automatically.`
  String get attendanceWarning {
    return Intl.message(
      'Please upload your attendance image within 5 minutes. If not uploaded, the system will mark you absent automatically.',
      name: 'attendanceWarning',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Created`
  String get complaintCreated {
    return Intl.message(
      'Complaint Created',
      name: 'complaintCreated',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Updated`
  String get complaintUpdated {
    return Intl.message(
      'Complaint Updated',
      name: 'complaintUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Deleted`
  String get complaintDeleted {
    return Intl.message(
      'Complaint Deleted',
      name: 'complaintDeleted',
      desc: '',
      args: [],
    );
  }

  /// `Status Changed`
  String get statusChanged {
    return Intl.message(
      'Status Changed',
      name: 'statusChanged',
      desc: '',
      args: [],
    );
  }

  /// `Reply Added`
  String get replyAdded {
    return Intl.message('Reply Added', name: 'replyAdded', desc: '', args: []);
  }

  /// `Reply and Status Changed`
  String get replyAndStatusChanged {
    return Intl.message(
      'Reply and Status Changed',
      name: 'replyAndStatusChanged',
      desc: '',
      args: [],
    );
  }

  /// `Auto Escalated to Company`
  String get autoEscalatedToCompany {
    return Intl.message(
      'Auto Escalated to Company',
      name: 'autoEscalatedToCompany',
      desc: '',
      args: [],
    );
  }

  /// `Capture Selfie`
  String get captureSelfie {
    return Intl.message(
      'Capture Selfie',
      name: 'captureSelfie',
      desc: '',
      args: [],
    );
  }

  /// `Complaint was submitted and is waiting for review.`
  String get complaintWasSubmittedAndIsWaitingForReview {
    return Intl.message(
      'Complaint was submitted and is waiting for review.',
      name: 'complaintWasSubmittedAndIsWaitingForReview',
      desc: '',
      args: [],
    );
  }

  /// `Complaint details were updated.`
  String get complaintDetailsWereUpdated {
    return Intl.message(
      'Complaint details were updated.',
      name: 'complaintDetailsWereUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Complaint was submitted and assigned to {actionAssignName} for review.`
  String complaintWasSubmittedAndAssignedToActionAssignNameForReview(
    Object actionAssignName,
  ) {
    return Intl.message(
      'Complaint was submitted and assigned to $actionAssignName for review.',
      name: 'complaintWasSubmittedAndAssignedToActionAssignNameForReview',
      desc: '',
      args: [actionAssignName],
    );
  }

  /// `Complaint was deleted.`
  String get complaintWasDeleted {
    return Intl.message(
      'Complaint was deleted.',
      name: 'complaintWasDeleted',
      desc: '',
      args: [],
    );
  }

  /// `Status changed from {fromStatus} to {toStatus}.`
  String statusChangedFromFromStatusToToStatus(
    Object fromStatus,
    Object toStatus,
  ) {
    return Intl.message(
      'Status changed from $fromStatus to $toStatus.',
      name: 'statusChangedFromFromStatusToToStatus',
      desc: '',
      args: [fromStatus, toStatus],
    );
  }

  /// `Complaint was reassigned to {actionAssignName}.`
  String complaintWasReassignedToActionAssignName(Object actionAssignName) {
    return Intl.message(
      'Complaint was reassigned to $actionAssignName.',
      name: 'complaintWasReassignedToActionAssignName',
      desc: '',
      args: [actionAssignName],
    );
  }

  /// `A new reply was added.`
  String get aNewReplyWasAdded {
    return Intl.message(
      'A new reply was added.',
      name: 'aNewReplyWasAdded',
      desc: '',
      args: [],
    );
  }

  /// `A reply was added and status changed from {fromStatus} to {toStatus}.`
  String aReplyWasAddedAndStatusChangedFromFromStatusToToStatus(
    Object fromStatus,
    Object toStatus,
  ) {
    return Intl.message(
      'A reply was added and status changed from $fromStatus to $toStatus.',
      name: 'aReplyWasAddedAndStatusChangedFromFromStatusToToStatus',
      desc: '',
      args: [fromStatus, toStatus],
    );
  }

  /// `Complaint was automatically escalated to the company.`
  String get complaintWasAutomaticallyEscalatedToTheCompany {
    return Intl.message(
      'Complaint was automatically escalated to the company.',
      name: 'complaintWasAutomaticallyEscalatedToTheCompany',
      desc: '',
      args: [],
    );
  }

  /// `Complaint history`
  String get complaintHistory {
    return Intl.message(
      'Complaint history',
      name: 'complaintHistory',
      desc: '',
      args: [],
    );
  }

  /// `Complain Status Update`
  String get complainStatusUpdate {
    return Intl.message(
      'Complain Status Update',
      name: 'complainStatusUpdate',
      desc: '',
      args: [],
    );
  }

  /// `Complain Reply`
  String get complainReply {
    return Intl.message(
      'Complain Reply',
      name: 'complainReply',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Reply and Status Update`
  String get complaintReplyAndStatusUpdate {
    return Intl.message(
      'Complaint Reply and Status Update',
      name: 'complaintReplyAndStatusUpdate',
      desc: '',
      args: [],
    );
  }

  /// `Complain Escalated`
  String get complainEscalated {
    return Intl.message(
      'Complain Escalated',
      name: 'complainEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Site Management Complaint`
  String get siteComplaint {
    return Intl.message(
      'Site Management Complaint',
      name: 'siteComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor Complaint`
  String get siteSupervisorComplaint {
    return Intl.message(
      'Site Supervisor Complaint',
      name: 'siteSupervisorComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Employee Complaint`
  String get employeeComplaint {
    return Intl.message(
      'Employee Complaint',
      name: 'employeeComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Change Password`
  String get changePassword {
    return Intl.message(
      'Change Password',
      name: 'changePassword',
      desc: '',
      args: [],
    );
  }

  /// `Change Password`
  String get changePasswordScreenTitle {
    return Intl.message(
      'Change Password',
      name: 'changePasswordScreenTitle',
      desc: '',
      args: [],
    );
  }

  /// `Enter your current password and choose a new one to keep your account secure.`
  String get changePasswordDesc {
    return Intl.message(
      'Enter your current password and choose a new one to keep your account secure.',
      name: 'changePasswordDesc',
      desc: '',
      args: [],
    );
  }

  /// `Current Password`
  String get currentPasswordFieldLabel {
    return Intl.message(
      'Current Password',
      name: 'currentPasswordFieldLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter your current password...`
  String get currentPasswordFieldHint {
    return Intl.message(
      'Enter your current password...',
      name: 'currentPasswordFieldHint',
      desc: '',
      args: [],
    );
  }

  /// `New Password`
  String get newPasswordFieldLabel {
    return Intl.message(
      'New Password',
      name: 'newPasswordFieldLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter your new password...`
  String get newPasswordFieldHint {
    return Intl.message(
      'Enter your new password...',
      name: 'newPasswordFieldHint',
      desc: '',
      args: [],
    );
  }

  /// `Password Updated`
  String get changePasswordSuccessTitle {
    return Intl.message(
      'Password Updated',
      name: 'changePasswordSuccessTitle',
      desc: '',
      args: [],
    );
  }

  /// `Your password has been updated successfully.`
  String get changePasswordSuccessDescription {
    return Intl.message(
      'Your password has been updated successfully.',
      name: 'changePasswordSuccessDescription',
      desc: '',
      args: [],
    );
  }

  /// `Please enter your current password`
  String get errorCurrentPasswordRequired {
    return Intl.message(
      'Please enter your current password',
      name: 'errorCurrentPasswordRequired',
      desc: '',
      args: [],
    );
  }

  /// `New password must be different from the current password`
  String get errorNewPasswordSameAsCurrent {
    return Intl.message(
      'New password must be different from the current password',
      name: 'errorNewPasswordSameAsCurrent',
      desc: '',
      args: [],
    );
  }

  /// `You already checked in recently. Please wait before scanning again.`
  String get youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain {
    return Intl.message(
      'You already checked in recently. Please wait before scanning again.',
      name: 'youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain',
      desc: '',
      args: [],
    );
  }

  /// `Selfie verification not submitted within 15 minutes. Marked as non-compliance.`
  String
  get selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance {
    return Intl.message(
      'Selfie verification not submitted within 15 minutes. Marked as non-compliance.',
      name:
          'selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance',
      desc: '',
      args: [],
    );
  }

  /// `Unable to submit selfie. Please retry.`
  String get unableToSubmitSelfiePleaseRetry {
    return Intl.message(
      'Unable to submit selfie. Please retry.',
      name: 'unableToSubmitSelfiePleaseRetry',
      desc: '',
      args: [],
    );
  }

  /// `You are outside the allowed site location radius for selfie verification.`
  String get youAreOutsideTheAllowedSiteLocationRadiusForSelfie {
    return Intl.message(
      'You are outside the allowed site location radius for selfie verification.',
      name: 'youAreOutsideTheAllowedSiteLocationRadiusForSelfie',
      desc: '',
      args: [],
    );
  }

  /// `No history found!`
  String get noHistoryFound {
    return Intl.message(
      'No history found!',
      name: 'noHistoryFound',
      desc: '',
      args: [],
    );
  }

  /// `MAP VIEW`
  String get mapView {
    return Intl.message('MAP VIEW', name: 'mapView', desc: '', args: []);
  }

  /// `Coordinates`
  String get coordinates {
    return Intl.message('Coordinates', name: 'coordinates', desc: '', args: []);
  }

  /// `Yesterday`
  String get yesterday {
    return Intl.message('Yesterday', name: 'yesterday', desc: '', args: []);
  }

  /// `Last 7 Days`
  String get lastSevenDays {
    return Intl.message(
      'Last 7 Days',
      name: 'lastSevenDays',
      desc: '',
      args: [],
    );
  }

  /// `Last 30 Days`
  String get lastThirtyDays {
    return Intl.message(
      'Last 30 Days',
      name: 'lastThirtyDays',
      desc: '',
      args: [],
    );
  }

  /// `Older`
  String get older {
    return Intl.message('Older', name: 'older', desc: '', args: []);
  }

  /// `SOS Respond`
  String get sosRespondTitle {
    return Intl.message(
      'SOS Respond',
      name: 'sosRespondTitle',
      desc: '',
      args: [],
    );
  }

  /// `{senderName} replied to your SOS Alert : "{sosTitle}"`
  String sosRespondMessage(Object senderName, Object sosTitle) {
    return Intl.message(
      '$senderName replied to your SOS Alert : "$sosTitle"',
      name: 'sosRespondMessage',
      desc: '',
      args: [senderName, sosTitle],
    );
  }

  /// `Complaint Escalated`
  String get complaintEscalated {
    return Intl.message(
      'Complaint Escalated',
      name: 'complaintEscalated',
      desc: '',
      args: [],
    );
  }

  /// `New Reply on Complaint`
  String get newReplyOnComplaint {
    return Intl.message(
      'New Reply on Complaint',
      name: 'newReplyOnComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Replied & Status Updated`
  String get complaintRepliedStatusUpdated {
    return Intl.message(
      'Complaint Replied & Status Updated',
      name: 'complaintRepliedStatusUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Resolved`
  String get resolved {
    return Intl.message('Resolved', name: 'resolved', desc: '', args: []);
  }

  /// `Escalated`
  String get escalated {
    return Intl.message('Escalated', name: 'escalated', desc: '', args: []);
  }

  /// `Someone`
  String get someone {
    return Intl.message('Someone', name: 'someone', desc: '', args: []);
  }

  /// `your complaint`
  String get yourComplaint {
    return Intl.message(
      'your complaint',
      name: 'yourComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Complaint {subject} has been marked as {statusText} by {senderName}.`
  String complaintSubjectHasBeenMarkedAsStatusTextBySenderName(
    Object subject,
    Object statusText,
    Object senderName,
  ) {
    return Intl.message(
      'Complaint $subject has been marked as $statusText by $senderName.',
      name: 'complaintSubjectHasBeenMarkedAsStatusTextBySenderName',
      desc: '',
      args: [subject, statusText, senderName],
    );
  }

  /// `your supervisor`
  String get yourSupervisor {
    return Intl.message(
      'your supervisor',
      name: 'yourSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Your complaint {subject} has been escalated to higher authority by {senderName}.`
  String yourComplaintSubjectHasBeenEscalatedToHigherAuthorityBy(
    Object subject,
    Object senderName,
  ) {
    return Intl.message(
      'Your complaint $subject has been escalated to higher authority by $senderName.',
      name: 'yourComplaintSubjectHasBeenEscalatedToHigherAuthorityBy',
      desc: '',
      args: [subject, senderName],
    );
  }

  /// `{senderName} replied to your complaint {subject}.`
  String senderNameRepliedToYourComplaintSubject(
    Object senderName,
    Object subject,
  ) {
    return Intl.message(
      '$senderName replied to your complaint $subject.',
      name: 'senderNameRepliedToYourComplaintSubject',
      desc: '',
      args: [senderName, subject],
    );
  }

  /// `{senderName} replied to your complaint {subject} and marked it as {statusText}.`
  String senderNameRepliedToYourComplaintSubjectAndMarkedItAs(
    Object senderName,
    Object subject,
    Object statusText,
  ) {
    return Intl.message(
      '$senderName replied to your complaint $subject and marked it as $statusText.',
      name: 'senderNameRepliedToYourComplaintSubjectAndMarkedItAs',
      desc: '',
      args: [senderName, subject, statusText],
    );
  }

  /// `SOS history`
  String get sosAlertHistoryTitle {
    return Intl.message(
      'SOS history',
      name: 'sosAlertHistoryTitle',
      desc: '',
      args: [],
    );
  }

  /// `No SOS alerts yet`
  String get sosAlertHistoryEmptyTitle {
    return Intl.message(
      'No SOS alerts yet',
      name: 'sosAlertHistoryEmptyTitle',
      desc: '',
      args: [],
    );
  }

  /// `When you send an SOS, it will appear here with time and any location details returned by the server.`
  String get sosAlertHistoryEmptyDescription {
    return Intl.message(
      'When you send an SOS, it will appear here with time and any location details returned by the server.',
      name: 'sosAlertHistoryEmptyDescription',
      desc: '',
      args: [],
    );
  }

  /// `Alert details`
  String get sosAlertDetailsTitle {
    return Intl.message(
      'Alert details',
      name: 'sosAlertDetailsTitle',
      desc: '',
      args: [],
    );
  }

  /// `Open in Google Maps`
  String get sosAlertDetailsOpenInMaps {
    return Intl.message(
      'Open in Google Maps',
      name: 'sosAlertDetailsOpenInMaps',
      desc: '',
      args: [],
    );
  }

  /// `No responses yet.`
  String get sosAlertDetailsNoResponsesHint {
    return Intl.message(
      'No responses yet.',
      name: 'sosAlertDetailsNoResponsesHint',
      desc: '',
      args: [],
    );
  }

  /// `Could not open this alert`
  String get sosAlertDetailsLoadErrorTitle {
    return Intl.message(
      'Could not open this alert',
      name: 'sosAlertDetailsLoadErrorTitle',
      desc: '',
      args: [],
    );
  }

  /// `Go back to alert history and try again.`
  String get sosAlertDetailsLoadErrorDescription {
    return Intl.message(
      'Go back to alert history and try again.',
      name: 'sosAlertDetailsLoadErrorDescription',
      desc: '',
      args: [],
    );
  }

  /// `Type your response`
  String get sosAlertDetailsReplyHint {
    return Intl.message(
      'Type your response',
      name: 'sosAlertDetailsReplyHint',
      desc: '',
      args: [],
    );
  }

  /// `Done`
  String get doneLabel {
    return Intl.message('Done', name: 'doneLabel', desc: '', args: []);
  }

  /// `Response sent.`
  String get sosAlertDetailsReplySubmitted {
    return Intl.message(
      'Response sent.',
      name: 'sosAlertDetailsReplySubmitted',
      desc: '',
      args: [],
    );
  }

  /// `Alert Initiator`
  String get alertInitiator {
    return Intl.message(
      'Alert Initiator',
      name: 'alertInitiator',
      desc: '',
      args: [],
    );
  }

  /// `Responses`
  String get responses {
    return Intl.message('Responses', name: 'responses', desc: '', args: []);
  }

  /// `Two-Factor Authentication`
  String get twoFactorAuthentication {
    return Intl.message(
      'Two-Factor Authentication',
      name: 'twoFactorAuthentication',
      desc: '',
      args: [],
    );
  }

  /// `Privacy & Security`
  String get privacySecurity {
    return Intl.message(
      'Privacy & Security',
      name: 'privacySecurity',
      desc: '',
      args: [],
    );
  }

  /// `Download App`
  String get downloadApp {
    return Intl.message(
      'Download App',
      name: 'downloadApp',
      desc: '',
      args: [],
    );
  }

  /// `Scan QR Code`
  String get scanQrCode {
    return Intl.message('Scan QR Code', name: 'scanQrCode', desc: '', args: []);
  }

  /// `Backup key`
  String get backupKey {
    return Intl.message('Backup key', name: 'backupKey', desc: '', args: []);
  }

  /// `Enable 2FA Authentication`
  String get enable2faAuthentication {
    return Intl.message(
      'Enable 2FA Authentication',
      name: 'enable2faAuthentication',
      desc: '',
      args: [],
    );
  }

  /// `Two-Factor Authenticator has been set up successfully.`
  String get twoFactorAuthenticatorHasBeenSetUpSuccessfully {
    return Intl.message(
      'Two-Factor Authenticator has been set up successfully.',
      name: 'twoFactorAuthenticatorHasBeenSetUpSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `You have successfully enabled two-factor authenticator for your account.`
  String get youHaveSuccessfullyEnabledTwoFactorAuthenticatorForYourAccount {
    return Intl.message(
      'You have successfully enabled two-factor authenticator for your account.',
      name: 'youHaveSuccessfullyEnabledTwoFactorAuthenticatorForYourAccount',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the verification code from your Google Authenticator app.`
  String get pleaseEnterTheVerificationCodeFromYourGoogleAuthenticatorApp {
    return Intl.message(
      'Please enter the verification code from your Google Authenticator app.',
      name: 'pleaseEnterTheVerificationCodeFromYourGoogleAuthenticatorApp',
      desc: '',
      args: [],
    );
  }

  /// `Please enter verification code!`
  String get pleaseEnterVerificationCode {
    return Intl.message(
      'Please enter verification code!',
      name: 'pleaseEnterVerificationCode',
      desc: '',
      args: [],
    );
  }

  /// `Please enter valid verification code!`
  String get pleaseEnterValidVerificationCode {
    return Intl.message(
      'Please enter valid verification code!',
      name: 'pleaseEnterValidVerificationCode',
      desc: '',
      args: [],
    );
  }

  /// `Enter verification code`
  String get enterVerificationCode {
    return Intl.message(
      'Enter verification code',
      name: 'enterVerificationCode',
      desc: '',
      args: [],
    );
  }

  /// `Download and install the Google Authenticator app.`
  String get downloadAndInstallTheGoogleAuthenticatorApp {
    return Intl.message(
      'Download and install the Google Authenticator app.',
      name: 'downloadAndInstallTheGoogleAuthenticatorApp',
      desc: '',
      args: [],
    );
  }

  /// `Scan this QR code in the Google Authenticator App`
  String get scanThisQrCodeInTheGoogleAuthenticatorApp {
    return Intl.message(
      'Scan this QR code in the Google Authenticator App',
      name: 'scanThisQrCodeInTheGoogleAuthenticatorApp',
      desc: '',
      args: [],
    );
  }

  /// `If you are unable to scan the QR code, please enter this code manually into the app.`
  String get ifYouAreUnableToScanTheQrCodePlease {
    return Intl.message(
      'If you are unable to scan the QR code, please enter this code manually into the app.',
      name: 'ifYouAreUnableToScanTheQrCodePlease',
      desc: '',
      args: [],
    );
  }

  /// `Please save this key on paper. This Key will allow you to recover your Google Authenticator in case of phone loss.`
  String get pleaseSaveThisKeyOnPaperThisKeyWillAllow {
    return Intl.message(
      'Please save this key on paper. This Key will allow you to recover your Google Authenticator in case of phone loss.',
      name: 'pleaseSaveThisKeyOnPaperThisKeyWillAllow',
      desc: '',
      args: [],
    );
  }

  /// `Resetting your Google Authentication requires opening a support ticket and takes at least 7 days to process.`
  String get resettingYourGoogleAuthenticationRequiresOpeningASupportTicketAnd {
    return Intl.message(
      'Resetting your Google Authentication requires opening a support ticket and takes at least 7 days to process.',
      name: 'resettingYourGoogleAuthenticationRequiresOpeningASupportTicketAnd',
      desc: '',
      args: [],
    );
  }

  /// `Disable`
  String get disable {
    return Intl.message('Disable', name: 'disable', desc: '', args: []);
  }

  /// `Disable 2FA Authentication`
  String get disable2faAuthentication {
    return Intl.message(
      'Disable 2FA Authentication',
      name: 'disable2faAuthentication',
      desc: '',
      args: [],
    );
  }

  /// `Copied to clipboard`
  String get copiedToClipboard {
    return Intl.message(
      'Copied to clipboard',
      name: 'copiedToClipboard',
      desc: '',
      args: [],
    );
  }

  /// `Previous`
  String get previous {
    return Intl.message('Previous', name: 'previous', desc: '', args: []);
  }

  /// `Next`
  String get next {
    return Intl.message('Next', name: 'next', desc: '', args: []);
  }

  /// `Verifying`
  String get verifying {
    return Intl.message('Verifying', name: 'verifying', desc: '', args: []);
  }

  /// `Two-factor authentication must be enabled on your account before you can change a password. You can set it up now, then return to this list.`
  String get employeeChangePasswordRequires2faMessage {
    return Intl.message(
      'Two-factor authentication must be enabled on your account before you can change a password. You can set it up now, then return to this list.',
      name: 'employeeChangePasswordRequires2faMessage',
      desc: '',
      args: [],
    );
  }

  /// `Enter a new password for {employeeName} and confirm it below.`
  String employeeChangePasswordDesc(Object employeeName) {
    return Intl.message(
      'Enter a new password for $employeeName and confirm it below.',
      name: 'employeeChangePasswordDesc',
      desc: '',
      args: [employeeName],
    );
  }

  /// `Enter a new password for this employee and confirm it below.`
  String get employeeChangePasswordDescGeneric {
    return Intl.message(
      'Enter a new password for this employee and confirm it below.',
      name: 'employeeChangePasswordDescGeneric',
      desc: '',
      args: [],
    );
  }

  /// `Verify your identity`
  String get verifyIdentityForEmployeePasswordTitle {
    return Intl.message(
      'Verify your identity',
      name: 'verifyIdentityForEmployeePasswordTitle',
      desc: '',
      args: [],
    );
  }

  /// `File exceeds maximum size of {maxUploadFileSizeMb} MB`
  String fileExceedsMaximumSizeOfMb(Object maxUploadFileSizeMb) {
    return Intl.message(
      'File exceeds maximum size of $maxUploadFileSizeMb MB',
      name: 'fileExceedsMaximumSizeOfMb',
      desc: '',
      args: [maxUploadFileSizeMb],
    );
  }

  /// `Present Address`
  String get presentAddressLabel {
    return Intl.message(
      'Present Address',
      name: 'presentAddressLabel',
      desc: '',
      args: [],
    );
  }

  /// `Please enter present address`
  String get presentPleaseEnterAddress {
    return Intl.message(
      'Please enter present address',
      name: 'presentPleaseEnterAddress',
      desc: '',
      args: [],
    );
  }

  /// `Please select present country`
  String get presentPleaseSelectCountry {
    return Intl.message(
      'Please select present country',
      name: 'presentPleaseSelectCountry',
      desc: '',
      args: [],
    );
  }

  /// `Please select present state`
  String get presentPleaseSelectState {
    return Intl.message(
      'Please select present state',
      name: 'presentPleaseSelectState',
      desc: '',
      args: [],
    );
  }

  /// `Please select present city`
  String get presentPleaseSelectCity {
    return Intl.message(
      'Please select present city',
      name: 'presentPleaseSelectCity',
      desc: '',
      args: [],
    );
  }

  /// `Site ID`
  String get siteIdLabel {
    return Intl.message('Site ID', name: 'siteIdLabel', desc: '', args: []);
  }

  /// `Enter Site ID`
  String get enterSiteId {
    return Intl.message(
      'Enter Site ID',
      name: 'enterSiteId',
      desc: '',
      args: [],
    );
  }

  /// `Nationality`
  String get nationalityLabel {
    return Intl.message(
      'Nationality',
      name: 'nationalityLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter Nationality`
  String get enterNationality {
    return Intl.message(
      'Enter Nationality',
      name: 'enterNationality',
      desc: '',
      args: [],
    );
  }

  /// `Civil ID`
  String get civilIdLabel {
    return Intl.message('Civil ID', name: 'civilIdLabel', desc: '', args: []);
  }

  /// `Enter Civil ID`
  String get enterCivilId {
    return Intl.message(
      'Enter Civil ID',
      name: 'enterCivilId',
      desc: '',
      args: [],
    );
  }

  /// `Civil ID Expiry Date`
  String get civilIdExpiryDateLabel {
    return Intl.message(
      'Civil ID Expiry Date',
      name: 'civilIdExpiryDateLabel',
      desc: '',
      args: [],
    );
  }

  /// `Selfie Reminder Interval`
  String get selfieReminderIntervalLabel {
    return Intl.message(
      'Selfie Reminder Interval',
      name: 'selfieReminderIntervalLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter Interval (mins)`
  String get enterSelfieReminderInterval {
    return Intl.message(
      'Enter Interval (mins)',
      name: 'enterSelfieReminderInterval',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a valid passport number (5-20 alphanumeric characters).`
  String get pleaseEnterAValidPassportNumber {
    return Intl.message(
      'Please enter a valid passport number (5-20 alphanumeric characters).',
      name: 'pleaseEnterAValidPassportNumber',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a valid driving licence number (5-20 alphanumeric characters).`
  String get pleaseEnterAValidDrivingLicence {
    return Intl.message(
      'Please enter a valid driving licence number (5-20 alphanumeric characters).',
      name: 'pleaseEnterAValidDrivingLicence',
      desc: '',
      args: [],
    );
  }

  /// `Late Check-In Time (Minutes)`
  String get lateCheckInTime {
    return Intl.message(
      'Late Check-In Time (Minutes)',
      name: 'lateCheckInTime',
      desc: '',
      args: [],
    );
  }

  /// `Early Check-In Allowance (Minutes)`
  String get earlyCheckInAllowance {
    return Intl.message(
      'Early Check-In Allowance (Minutes)',
      name: 'earlyCheckInAllowance',
      desc: '',
      args: [],
    );
  }

  /// `Minutes before shift start when check-in is allowed (e.g. 30 min → check-in from 07:30 for 08:00 shift)`
  String get earlyCheckInAllowanceDesc {
    return Intl.message(
      'Minutes before shift start when check-in is allowed (e.g. 30 min → check-in from 07:30 for 08:00 shift)',
      name: 'earlyCheckInAllowanceDesc',
      desc: '',
      args: [],
    );
  }

  /// `Early Check-Out Time (Minutes)`
  String get earlyCheckOutTime {
    return Intl.message(
      'Early Check-Out Time (Minutes)',
      name: 'earlyCheckOutTime',
      desc: '',
      args: [],
    );
  }

  /// `Selfie Reminder Time (Minutes)`
  String get selfieReminderTime {
    return Intl.message(
      'Selfie Reminder Time (Minutes)',
      name: 'selfieReminderTime',
      desc: '',
      args: [],
    );
  }

  /// `Profile Update Threshold (Minutes)`
  String get profileUpdateThreshold {
    return Intl.message(
      'Profile Update Threshold (Minutes)',
      name: 'profileUpdateThreshold',
      desc: '',
      args: [],
    );
  }

  /// `Time allowed after shift start before a penalty is applied`
  String get lateCheckInDesc {
    return Intl.message(
      'Time allowed after shift start before a penalty is applied',
      name: 'lateCheckInDesc',
      desc: '',
      args: [],
    );
  }

  /// `Time allowed before shift end before a penalty is applied`
  String get earlyCheckOutDesc {
    return Intl.message(
      'Time allowed before shift end before a penalty is applied',
      name: 'earlyCheckOutDesc',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before a profile update request is automatically transferred to the company.`
  String get profileUpdateDesc {
    return Intl.message(
      'Time in minutes before a profile update request is automatically transferred to the company.',
      name: 'profileUpdateDesc',
      desc: '',
      args: [],
    );
  }

  /// `Account Delete Threshold (Minutes)`
  String get accountDeleteThreshold {
    return Intl.message(
      'Account Delete Threshold (Minutes)',
      name: 'accountDeleteThreshold',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before an account delete request is automatically escalated to the company.`
  String get accountDeleteThresholdDesc {
    return Intl.message(
      'Time in minutes before an account delete request is automatically escalated to the company.',
      name: 'accountDeleteThresholdDesc',
      desc: '',
      args: [],
    );
  }

  /// `Leave Escalation Threshold (Minutes)`
  String get leaveEscalationThreshold {
    return Intl.message(
      'Leave Escalation Threshold (Minutes)',
      name: 'leaveEscalationThreshold',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before a site-pending leave is automatically escalated to the company.`
  String get leaveEscalationThresholdDesc {
    return Intl.message(
      'Time in minutes before a site-pending leave is automatically escalated to the company.',
      name: 'leaveEscalationThresholdDesc',
      desc: '',
      args: [],
    );
  }

  /// `Attendance Approval Escalation Threshold (Minutes)`
  String get attendanceApprovalEscalationThreshold {
    return Intl.message(
      'Attendance Approval Escalation Threshold (Minutes)',
      name: 'attendanceApprovalEscalationThreshold',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before a site-pending late check-in / early check-out approval is automatically escalated to the company.`
  String get attendanceApprovalEscalationThresholdDesc {
    return Intl.message(
      'Time in minutes before a site-pending late check-in / early check-out approval is automatically escalated to the company.',
      name: 'attendanceApprovalEscalationThresholdDesc',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket Reminder (Minutes)`
  String get supportTicketReminder {
    return Intl.message(
      'Support Ticket Reminder (Minutes)',
      name: 'supportTicketReminder',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket Escalation (Minutes)`
  String get supportTicketEscalation {
    return Intl.message(
      'Support Ticket Escalation (Minutes)',
      name: 'supportTicketEscalation',
      desc: '',
      args: [],
    );
  }

  /// `Apply selfie reminder time to:`
  String get applySelfieReminderTimeTo {
    return Intl.message(
      'Apply selfie reminder time to:',
      name: 'applySelfieReminderTimeTo',
      desc: '',
      args: [],
    );
  }

  /// `All Employees`
  String get allEmployees {
    return Intl.message(
      'All Employees',
      name: 'allEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Update the notification interval for all existing employees and use the new value for future employees.`
  String get allEmployeesDesc {
    return Intl.message(
      'Update the notification interval for all existing employees and use the new value for future employees.',
      name: 'allEmployeesDesc',
      desc: '',
      args: [],
    );
  }

  /// `New Employees Only`
  String get newEmployeesOnly {
    return Intl.message(
      'New Employees Only',
      name: 'newEmployeesOnly',
      desc: '',
      args: [],
    );
  }

  /// `Keep the current interval for existing employees and use the new value only for employees created in the future.`
  String get newEmployeesOnlyDesc {
    return Intl.message(
      'Keep the current interval for existing employees and use the new value only for employees created in the future.',
      name: 'newEmployeesOnlyDesc',
      desc: '',
      args: [],
    );
  }

  /// `Permanent Address`
  String get permanentAddress {
    return Intl.message(
      'Permanent Address',
      name: 'permanentAddress',
      desc: '',
      args: [],
    );
  }

  /// `Please enter permanent address`
  String get permanentPleaseEnterAddress {
    return Intl.message(
      'Please enter permanent address',
      name: 'permanentPleaseEnterAddress',
      desc: '',
      args: [],
    );
  }

  /// `Please select permanent country`
  String get permanentPleaseSelectCountry {
    return Intl.message(
      'Please select permanent country',
      name: 'permanentPleaseSelectCountry',
      desc: '',
      args: [],
    );
  }

  /// `Please select permanent state`
  String get permanentPleaseSelectState {
    return Intl.message(
      'Please select permanent state',
      name: 'permanentPleaseSelectState',
      desc: '',
      args: [],
    );
  }

  /// `Please select permanent city`
  String get permanentPleaseSelectCity {
    return Intl.message(
      'Please select permanent city',
      name: 'permanentPleaseSelectCity',
      desc: '',
      args: [],
    );
  }

  /// `Something went wrong in uploading document, please try again!`
  String get somethingWentWrongInUploadingDocumentPleaseTryAgain {
    return Intl.message(
      'Something went wrong in uploading document, please try again!',
      name: 'somethingWentWrongInUploadingDocumentPleaseTryAgain',
      desc: '',
      args: [],
    );
  }

  /// `Availability`
  String get employeeAvailability {
    return Intl.message(
      'Availability',
      name: 'employeeAvailability',
      desc: '',
      args: [],
    );
  }

  /// `No employees match the availability criteria.`
  String get noEmployeesMatchTheAvailabilityCriteria {
    return Intl.message(
      'No employees match the availability criteria.',
      name: 'noEmployeesMatchTheAvailabilityCriteria',
      desc: '',
      args: [],
    );
  }

  /// `Free Employee`
  String get freeEmployee {
    return Intl.message(
      'Free Employee',
      name: 'freeEmployee',
      desc: '',
      args: [],
    );
  }

  /// `No Site`
  String get noSite {
    return Intl.message('No Site', name: 'noSite', desc: '', args: []);
  }

  /// `Available This Week`
  String get availableThisWeek {
    return Intl.message(
      'Available This Week',
      name: 'availableThisWeek',
      desc: '',
      args: [],
    );
  }

  /// `Free Employees`
  String get freeEmployees {
    return Intl.message(
      'Free Employees',
      name: 'freeEmployees',
      desc: '',
      args: [],
    );
  }

  /// `No employees found`
  String get noEmployeesFound {
    return Intl.message(
      'No employees found',
      name: 'noEmployeesFound',
      desc: '',
      args: [],
    );
  }

  /// `Availability`
  String get availability {
    return Intl.message(
      'Availability',
      name: 'availability',
      desc: '',
      args: [],
    );
  }

  /// `Select Availability`
  String get selectAvailability {
    return Intl.message(
      'Select Availability',
      name: 'selectAvailability',
      desc: '',
      args: [],
    );
  }

  /// `1 Day`
  String get day1 {
    return Intl.message('1 Day', name: 'day1', desc: '', args: []);
  }

  /// `2 Days`
  String get day2 {
    return Intl.message('2 Days', name: 'day2', desc: '', args: []);
  }

  /// `3 Days`
  String get day3 {
    return Intl.message('3 Days', name: 'day3', desc: '', args: []);
  }

  /// `4 Days`
  String get day4 {
    return Intl.message('4 Days', name: 'day4', desc: '', args: []);
  }

  /// `5 Days`
  String get day5 {
    return Intl.message('5 Days', name: 'day5', desc: '', args: []);
  }

  /// `6 Days`
  String get day6 {
    return Intl.message('6 Days', name: 'day6', desc: '', args: []);
  }

  /// `7 Days`
  String get day7 {
    return Intl.message('7 Days', name: 'day7', desc: '', args: []);
  }

  /// `Ends Today`
  String get endsToday {
    return Intl.message('Ends Today', name: 'endsToday', desc: '', args: []);
  }

  /// `Profile Update Requests`
  String get profileUpdateRequests {
    return Intl.message(
      'Profile Update Requests',
      name: 'profileUpdateRequests',
      desc: '',
      args: [],
    );
  }

  /// `No Requests Found`
  String get noRequestsFoundTitle {
    return Intl.message(
      'No Requests Found',
      name: 'noRequestsFoundTitle',
      desc: '',
      args: [],
    );
  }

  /// `Profile update requests from employees will appear here.`
  String get noRequestsFoundDescription {
    return Intl.message(
      'Profile update requests from employees will appear here.',
      name: 'noRequestsFoundDescription',
      desc: '',
      args: [],
    );
  }

  /// `Request Type`
  String get requestType {
    return Intl.message(
      'Request Type',
      name: 'requestType',
      desc: '',
      args: [],
    );
  }

  /// `Select Request Type`
  String get selectRequestType {
    return Intl.message(
      'Select Request Type',
      name: 'selectRequestType',
      desc: '',
      args: [],
    );
  }

  /// `Select Company Status`
  String get selectCompanyStatus {
    return Intl.message(
      'Select Company Status',
      name: 'selectCompanyStatus',
      desc: '',
      args: [],
    );
  }

  /// `Select Site Status`
  String get selectSiteStatus {
    return Intl.message(
      'Select Site Status',
      name: 'selectSiteStatus',
      desc: '',
      args: [],
    );
  }

  /// `SITE STATUS`
  String get siteStatusCaps {
    return Intl.message(
      'SITE STATUS',
      name: 'siteStatusCaps',
      desc: '',
      args: [],
    );
  }

  /// `COMPANY STATUS`
  String get companyStatusCaps {
    return Intl.message(
      'COMPANY STATUS',
      name: 'companyStatusCaps',
      desc: '',
      args: [],
    );
  }

  /// `Approve Request`
  String get approveRequestTitle {
    return Intl.message(
      'Approve Request',
      name: 'approveRequestTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to approve this profile update request?`
  String get approveRequestDescription {
    return Intl.message(
      'Are you sure you want to approve this profile update request?',
      name: 'approveRequestDescription',
      desc: '',
      args: [],
    );
  }

  /// `Profile update request approved successfully.`
  String get requestApprovedSuccess {
    return Intl.message(
      'Profile update request approved successfully.',
      name: 'requestApprovedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Profile update request rejected successfully.`
  String get requestRejectedSuccess {
    return Intl.message(
      'Profile update request rejected successfully.',
      name: 'requestRejectedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Reject Profile Request`
  String get rejectProfileRequestTitle {
    return Intl.message(
      'Reject Profile Request',
      name: 'rejectProfileRequestTitle',
      desc: '',
      args: [],
    );
  }

  /// `Rejection Reason *`
  String get rejectionReasonRequired {
    return Intl.message(
      'Rejection Reason *',
      name: 'rejectionReasonRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please provide a clear reason for rejection...`
  String get rejectionReasonHint {
    return Intl.message(
      'Please provide a clear reason for rejection...',
      name: 'rejectionReasonHint',
      desc: '',
      args: [],
    );
  }

  /// `Rejection reason cannot be empty.`
  String get rejectionReasonEmptyError {
    return Intl.message(
      'Rejection reason cannot be empty.',
      name: 'rejectionReasonEmptyError',
      desc: '',
      args: [],
    );
  }

  /// `Rejection reason must be at least 10 characters.`
  String get rejectionReasonMinLengthError {
    return Intl.message(
      'Rejection reason must be at least 10 characters.',
      name: 'rejectionReasonMinLengthError',
      desc: '',
      args: [],
    );
  }

  /// `REQUESTED CHANGES`
  String get requestedChangesCaps {
    return Intl.message(
      'REQUESTED CHANGES',
      name: 'requestedChangesCaps',
      desc: '',
      args: [],
    );
  }

  /// `Current:`
  String get currentLabel {
    return Intl.message('Current:', name: 'currentLabel', desc: '', args: []);
  }

  /// `New:`
  String get newLabel {
    return Intl.message('New:', name: 'newLabel', desc: '', args: []);
  }

  /// `Profile Update Requested`
  String get profileUpdateRequested {
    return Intl.message(
      'Profile Update Requested',
      name: 'profileUpdateRequested',
      desc: '',
      args: [],
    );
  }

  /// `Profile Update Approved`
  String get profileUpdateApproved {
    return Intl.message(
      'Profile Update Approved',
      name: 'profileUpdateApproved',
      desc: '',
      args: [],
    );
  }

  /// `Profile Update Rejected`
  String get profileUpdateRejected {
    return Intl.message(
      'Profile Update Rejected',
      name: 'profileUpdateRejected',
      desc: '',
      args: [],
    );
  }

  /// `Profile Update Escalated`
  String get profileUpdateEscalated {
    return Intl.message(
      'Profile Update Escalated',
      name: 'profileUpdateEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Approval Status`
  String get approvalStatus {
    return Intl.message(
      'Approval Status',
      name: 'approvalStatus',
      desc: '',
      args: [],
    );
  }

  /// `Approve Task?`
  String get approveTaskTitle {
    return Intl.message(
      'Approve Task?',
      name: 'approveTaskTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to approve this task?`
  String get approveTaskConfirm {
    return Intl.message(
      'Are you sure you want to approve this task?',
      name: 'approveTaskConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Reject Task?`
  String get rejectTaskTitle {
    return Intl.message(
      'Reject Task?',
      name: 'rejectTaskTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to reject this task?`
  String get rejectTaskConfirm {
    return Intl.message(
      'Are you sure you want to reject this task?',
      name: 'rejectTaskConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Employee Notes`
  String get employeeNotes {
    return Intl.message(
      'Employee Notes',
      name: 'employeeNotes',
      desc: '',
      args: [],
    );
  }

  /// `No notes found`
  String get noNotesFound {
    return Intl.message(
      'No notes found',
      name: 'noNotesFound',
      desc: '',
      args: [],
    );
  }

  /// `View details tapped`
  String get viewDetailsTapped {
    return Intl.message(
      'View details tapped',
      name: 'viewDetailsTapped',
      desc: '',
      args: [],
    );
  }

  /// `No Title`
  String get noTitle {
    return Intl.message('No Title', name: 'noTitle', desc: '', args: []);
  }

  /// `Unknown`
  String get unknown {
    return Intl.message('Unknown', name: 'unknown', desc: '', args: []);
  }

  /// `View More`
  String get viewMore {
    return Intl.message('View More', name: 'viewMore', desc: '', args: []);
  }

  /// `Employee will be free`
  String get employeeWillBeFree {
    return Intl.message(
      'Employee will be free',
      name: 'employeeWillBeFree',
      desc: '',
      args: [],
    );
  }

  /// `{count} free day before next scheduling`
  String freeDayBeforeNextScheduling(Object count) {
    return Intl.message(
      '$count free day before next scheduling',
      name: 'freeDayBeforeNextScheduling',
      desc: '',
      args: [count],
    );
  }

  /// `{count} free days before next scheduling`
  String freeDaysBeforeNextScheduling(Object count) {
    return Intl.message(
      '$count free days before next scheduling',
      name: 'freeDaysBeforeNextScheduling',
      desc: '',
      args: [count],
    );
  }

  /// `Profile update request sent successfully. Waiting for company approval.`
  String get profileUpdateRequestSentSuccessfully {
    return Intl.message(
      'Profile update request sent successfully. Waiting for company approval.',
      name: 'profileUpdateRequestSentSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Select Nationality`
  String get selectNationality {
    return Intl.message(
      'Select Nationality',
      name: 'selectNationality',
      desc: '',
      args: [],
    );
  }

  /// `Professional Details`
  String get professionalDetails {
    return Intl.message(
      'Professional Details',
      name: 'professionalDetails',
      desc: '',
      args: [],
    );
  }

  /// `Identification Documents`
  String get identificationDocuments {
    return Intl.message(
      'Identification Documents',
      name: 'identificationDocuments',
      desc: '',
      args: [],
    );
  }

  /// `No site found. Please add a site first before assigning or adding an employee.`
  String get noSiteFoundPleaseAddSite {
    return Intl.message(
      'No site found. Please add a site first before assigning or adding an employee.',
      name: 'noSiteFoundPleaseAddSite',
      desc: '',
      args: [],
    );
  }

  /// `Change`
  String get change {
    return Intl.message('Change', name: 'change', desc: '', args: []);
  }

  /// `{employeeName}'s profile update request has been approved by the site supervisor and is pending your approval.`
  String profileUpdateRequestedDesc(Object employeeName) {
    return Intl.message(
      '$employeeName\'s profile update request has been approved by the site supervisor and is pending your approval.',
      name: 'profileUpdateRequestedDesc',
      desc: '',
      args: [employeeName],
    );
  }

  /// `Employee {employeeName} has requested a profile update. Please review and approve.`
  String profileUpdateRequestedByEmployeeDesc(Object employeeName) {
    return Intl.message(
      'Employee $employeeName has requested a profile update. Please review and approve.',
      name: 'profileUpdateRequestedByEmployeeDesc',
      desc: '',
      args: [employeeName],
    );
  }

  /// `Your profile update request has been approved and successfully updated.`
  String get profileUpdateApprovedDesc {
    return Intl.message(
      'Your profile update request has been approved and successfully updated.',
      name: 'profileUpdateApprovedDesc',
      desc: '',
      args: [],
    );
  }

  /// `Your profile update request has been rejected by the site supervisor. Reason: {rejectionReason}`
  String profileUpdateRejectedBySiteDesc(Object rejectionReason) {
    return Intl.message(
      'Your profile update request has been rejected by the site supervisor. Reason: $rejectionReason',
      name: 'profileUpdateRejectedBySiteDesc',
      desc: '',
      args: [rejectionReason],
    );
  }

  /// `Your profile update request has been rejected by the company. Reason: {rejectionReason}`
  String profileUpdateRejectedByCompanyDesc(Object rejectionReason) {
    return Intl.message(
      'Your profile update request has been rejected by the company. Reason: $rejectionReason',
      name: 'profileUpdateRejectedByCompanyDesc',
      desc: '',
      args: [rejectionReason],
    );
  }

  /// `A profile update request for employee {employeeName} has been escalated to the company.`
  String profileUpdateEscalatedDesc(Object employeeName) {
    return Intl.message(
      'A profile update request for employee $employeeName has been escalated to the company.',
      name: 'profileUpdateEscalatedDesc',
      desc: '',
      args: [employeeName],
    );
  }

  /// `Attendance Approval`
  String get attendanceApproval {
    return Intl.message(
      'Attendance Approval',
      name: 'attendanceApproval',
      desc: '',
      args: [],
    );
  }

  /// `No Attendance Approvals`
  String get noAttendanceApprovals {
    return Intl.message(
      'No Attendance Approvals',
      name: 'noAttendanceApprovals',
      desc: '',
      args: [],
    );
  }

  /// `Late attendance requests will appear here.`
  String get noAttendanceApprovalsDesc {
    return Intl.message(
      'Late attendance requests will appear here.',
      name: 'noAttendanceApprovalsDesc',
      desc: '',
      args: [],
    );
  }

  /// `Pending`
  String get attendanceApprovalPending {
    return Intl.message(
      'Pending',
      name: 'attendanceApprovalPending',
      desc: '',
      args: [],
    );
  }

  /// `Approved`
  String get attendanceApprovalApproved {
    return Intl.message(
      'Approved',
      name: 'attendanceApprovalApproved',
      desc: '',
      args: [],
    );
  }

  /// `Rejected`
  String get attendanceApprovalRejected {
    return Intl.message(
      'Rejected',
      name: 'attendanceApprovalRejected',
      desc: '',
      args: [],
    );
  }

  /// `Absent`
  String get attendanceApprovalAbsent {
    return Intl.message(
      'Absent',
      name: 'attendanceApprovalAbsent',
      desc: '',
      args: [],
    );
  }

  /// `Half Day`
  String get attendanceApprovalHalfDay {
    return Intl.message(
      'Half Day',
      name: 'attendanceApprovalHalfDay',
      desc: '',
      args: [],
    );
  }

  /// `Penalty`
  String get attendanceApprovalPenalty {
    return Intl.message(
      'Penalty',
      name: 'attendanceApprovalPenalty',
      desc: '',
      args: [],
    );
  }

  /// `Manual entry`
  String get attendanceApprovalManualEntry {
    return Intl.message(
      'Manual entry',
      name: 'attendanceApprovalManualEntry',
      desc: '',
      args: [],
    );
  }

  /// `Attendance Approvals`
  String get payrollAttendanceApprovals {
    return Intl.message(
      'Attendance Approvals',
      name: 'payrollAttendanceApprovals',
      desc: '',
      args: [],
    );
  }

  /// `Manual Attendance Entry`
  String get payrollManualAttendanceEntry {
    return Intl.message(
      'Manual Attendance Entry',
      name: 'payrollManualAttendanceEntry',
      desc: '',
      args: [],
    );
  }

  /// `Again check-in`
  String get attendanceApprovalAgainCheckIn {
    return Intl.message(
      'Again check-in',
      name: 'attendanceApprovalAgainCheckIn',
      desc: '',
      args: [],
    );
  }

  /// `Again check-out`
  String get attendanceApprovalAgainCheckOut {
    return Intl.message(
      'Again check-out',
      name: 'attendanceApprovalAgainCheckOut',
      desc: '',
      args: [],
    );
  }

  /// `DATE`
  String get attendanceApprovalDateLabel {
    return Intl.message(
      'DATE',
      name: 'attendanceApprovalDateLabel',
      desc: '',
      args: [],
    );
  }

  /// `GRACE PERIOD`
  String get attendanceApprovalGracePeriod {
    return Intl.message(
      'GRACE PERIOD',
      name: 'attendanceApprovalGracePeriod',
      desc: '',
      args: [],
    );
  }

  /// `{minutes} min`
  String attendanceApprovalGracePeriodMinutes(Object minutes) {
    return Intl.message(
      '$minutes min',
      name: 'attendanceApprovalGracePeriodMinutes',
      desc: '',
      args: [minutes],
    );
  }

  /// `SCHEDULED`
  String get attendanceApprovalScheduled {
    return Intl.message(
      'SCHEDULED',
      name: 'attendanceApprovalScheduled',
      desc: '',
      args: [],
    );
  }

  /// `ACTUAL`
  String get attendanceApprovalActual {
    return Intl.message(
      'ACTUAL',
      name: 'attendanceApprovalActual',
      desc: '',
      args: [],
    );
  }

  /// `SITE APPROVAL`
  String get attendanceApprovalSiteApproval {
    return Intl.message(
      'SITE APPROVAL',
      name: 'attendanceApprovalSiteApproval',
      desc: '',
      args: [],
    );
  }

  /// `COMPANY APPROVAL`
  String get attendanceApprovalCompanyApproval {
    return Intl.message(
      'COMPANY APPROVAL',
      name: 'attendanceApprovalCompanyApproval',
      desc: '',
      args: [],
    );
  }

  /// `{count} SITE PENDING`
  String attendanceSitePendingCount(int count) {
    return Intl.message(
      '$count SITE PENDING',
      name: 'attendanceSitePendingCount',
      desc: '',
      args: [count],
    );
  }

  /// `{count} AWAITING COMPANY`
  String attendanceAwaitingCompanyCount(int count) {
    return Intl.message(
      '$count AWAITING COMPANY',
      name: 'attendanceAwaitingCompanyCount',
      desc: '',
      args: [count],
    );
  }

  /// `Final status`
  String get attendanceApprovalFinalStatus {
    return Intl.message(
      'Final status',
      name: 'attendanceApprovalFinalStatus',
      desc: '',
      args: [],
    );
  }

  /// `Penalty amount`
  String get attendanceApprovalPenaltyAmountLabel {
    return Intl.message(
      'Penalty amount',
      name: 'attendanceApprovalPenaltyAmountLabel',
      desc: '',
      args: [],
    );
  }

  /// `Reason `
  String get attendanceApprovalReasonPrefix {
    return Intl.message(
      'Reason ',
      name: 'attendanceApprovalReasonPrefix',
      desc: '',
      args: [],
    );
  }

  /// `Late check-in`
  String get attendanceApprovalLateCheckIn {
    return Intl.message(
      'Late check-in',
      name: 'attendanceApprovalLateCheckIn',
      desc: '',
      args: [],
    );
  }

  /// `Late Check-in`
  String get attendanceApprovalLateCheckInTitle {
    return Intl.message(
      'Late Check-in',
      name: 'attendanceApprovalLateCheckInTitle',
      desc: '',
      args: [],
    );
  }

  /// `LATE\nCHECK-IN`
  String get attendanceApprovalLateCheckInCompact {
    return Intl.message(
      'LATE\nCHECK-IN',
      name: 'attendanceApprovalLateCheckInCompact',
      desc: '',
      args: [],
    );
  }

  /// `Early check-out`
  String get attendanceApprovalEarlyCheckOut {
    return Intl.message(
      'Early check-out',
      name: 'attendanceApprovalEarlyCheckOut',
      desc: '',
      args: [],
    );
  }

  /// `Early Check-out`
  String get attendanceApprovalEarlyCheckOutTitle {
    return Intl.message(
      'Early Check-out',
      name: 'attendanceApprovalEarlyCheckOutTitle',
      desc: '',
      args: [],
    );
  }

  /// `EARLY\nCHECK-OUT`
  String get attendanceApprovalEarlyCheckOutCompact {
    return Intl.message(
      'EARLY\nCHECK-OUT',
      name: 'attendanceApprovalEarlyCheckOutCompact',
      desc: '',
      args: [],
    );
  }

  /// `arrived {duration} late`
  String attendanceApprovalArrivedLate(Object duration) {
    return Intl.message(
      'arrived $duration late',
      name: 'attendanceApprovalArrivedLate',
      desc: '',
      args: [duration],
    );
  }

  /// `left {duration} early`
  String attendanceApprovalLeftEarly(Object duration) {
    return Intl.message(
      'left $duration early',
      name: 'attendanceApprovalLeftEarly',
      desc: '',
      args: [duration],
    );
  }

  /// `An action has already been taken for this Guard, Shift and Date. Please review the existing actions before proceeding.`
  String get attendanceApprovalExistingActionsWarning {
    return Intl.message(
      'An action has already been taken for this Guard, Shift and Date. Please review the existing actions before proceeding.',
      name: 'attendanceApprovalExistingActionsWarning',
      desc: '',
      args: [],
    );
  }

  /// `Full Day Absent`
  String get attendanceApprovalFullDayAbsent {
    return Intl.message(
      'Full Day Absent',
      name: 'attendanceApprovalFullDayAbsent',
      desc: '',
      args: [],
    );
  }

  /// `Half Day Leave`
  String get attendanceApprovalHalfDayLeave {
    return Intl.message(
      'Half Day Leave',
      name: 'attendanceApprovalHalfDayLeave',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Deduction`
  String get attendanceApprovalPenaltyDeduction {
    return Intl.message(
      'Penalty Deduction',
      name: 'attendanceApprovalPenaltyDeduction',
      desc: '',
      args: [],
    );
  }

  /// `Shift Actions`
  String get attendanceApprovalShiftActions {
    return Intl.message(
      'Shift Actions',
      name: 'attendanceApprovalShiftActions',
      desc: '',
      args: [],
    );
  }

  /// `Action History`
  String get attendanceApprovalActionHistory {
    return Intl.message(
      'Action History',
      name: 'attendanceApprovalActionHistory',
      desc: '',
      args: [],
    );
  }

  /// `No existing actions found`
  String get attendanceApprovalNoExistingActionsFound {
    return Intl.message(
      'No existing actions found',
      name: 'attendanceApprovalNoExistingActionsFound',
      desc: '',
      args: [],
    );
  }

  /// `Existing Actions Found`
  String get attendanceApprovalExistingActionsFound {
    return Intl.message(
      'Existing Actions Found',
      name: 'attendanceApprovalExistingActionsFound',
      desc: '',
      args: [],
    );
  }

  /// `No existing actions`
  String get attendanceApprovalNoExistingActions {
    return Intl.message(
      'No existing actions',
      name: 'attendanceApprovalNoExistingActions',
      desc: '',
      args: [],
    );
  }

  /// `This request`
  String get attendanceApprovalThisRequest {
    return Intl.message(
      'This request',
      name: 'attendanceApprovalThisRequest',
      desc: '',
      args: [],
    );
  }

  /// `Full shift history`
  String get attendanceApprovalFullShiftHistory {
    return Intl.message(
      'Full shift history',
      name: 'attendanceApprovalFullShiftHistory',
      desc: '',
      args: [],
    );
  }

  /// `No shift history available.`
  String get attendanceApprovalNoShiftHistory {
    return Intl.message(
      'No shift history available.',
      name: 'attendanceApprovalNoShiftHistory',
      desc: '',
      args: [],
    );
  }

  /// `No updates recorded.`
  String get attendanceApprovalNoUpdatesRecorded {
    return Intl.message(
      'No updates recorded.',
      name: 'attendanceApprovalNoUpdatesRecorded',
      desc: '',
      args: [],
    );
  }

  /// `By {name}`
  String attendanceApprovalBy(Object name) {
    return Intl.message(
      'By $name',
      name: 'attendanceApprovalBy',
      desc: '',
      args: [name],
    );
  }

  /// `by {name}`
  String attendanceApprovalByLower(Object name) {
    return Intl.message(
      'by $name',
      name: 'attendanceApprovalByLower',
      desc: '',
      args: [name],
    );
  }

  /// `Change: `
  String get attendanceApprovalChange {
    return Intl.message(
      'Change: ',
      name: 'attendanceApprovalChange',
      desc: '',
      args: [],
    );
  }

  /// `Partially Approved`
  String get attendanceApprovalActionPartiallyApproved {
    return Intl.message(
      'Partially Approved',
      name: 'attendanceApprovalActionPartiallyApproved',
      desc: '',
      args: [],
    );
  }

  /// `Pending Early Check-out`
  String get attendanceApprovalActionPendingEarlyCheckout {
    return Intl.message(
      'Pending Early Check-out',
      name: 'attendanceApprovalActionPendingEarlyCheckout',
      desc: '',
      args: [],
    );
  }

  /// `Pending Late Check-in`
  String get attendanceApprovalActionPendingLateCheckin {
    return Intl.message(
      'Pending Late Check-in',
      name: 'attendanceApprovalActionPendingLateCheckin',
      desc: '',
      args: [],
    );
  }

  /// `Rejected + Penalty {amount}`
  String attendanceApprovalActionRejectedPenaltyAmount(String amount) {
    return Intl.message(
      'Rejected + Penalty $amount',
      name: 'attendanceApprovalActionRejectedPenaltyAmount',
      desc: '',
      args: [amount],
    );
  }

  /// `Absent`
  String get attendanceApprovalRejectFullDayAbsent {
    return Intl.message(
      'Absent',
      name: 'attendanceApprovalRejectFullDayAbsent',
      desc: '',
      args: [],
    );
  }

  /// `Half Day`
  String get attendanceApprovalRejectHalfDayLeave {
    return Intl.message(
      'Half Day',
      name: 'attendanceApprovalRejectHalfDayLeave',
      desc: '',
      args: [],
    );
  }

  /// `Rejected + Penalty`
  String get attendanceApprovalActionRejectedPenalty {
    return Intl.message(
      'Rejected + Penalty',
      name: 'attendanceApprovalActionRejectedPenalty',
      desc: '',
      args: [],
    );
  }

  /// `Unknown`
  String get attendanceApprovalActionUnknown {
    return Intl.message(
      'Unknown',
      name: 'attendanceApprovalActionUnknown',
      desc: '',
      args: [],
    );
  }

  /// `Scheduled`
  String get attendanceApprovalScheduledTime {
    return Intl.message(
      'Scheduled',
      name: 'attendanceApprovalScheduledTime',
      desc: '',
      args: [],
    );
  }

  /// `Actual`
  String get attendanceApprovalActualTime {
    return Intl.message(
      'Actual',
      name: 'attendanceApprovalActualTime',
      desc: '',
      args: [],
    );
  }

  /// `Action`
  String get attendanceApprovalActionColumn {
    return Intl.message(
      'Action',
      name: 'attendanceApprovalActionColumn',
      desc: '',
      args: [],
    );
  }

  /// `Rejection Reason: `
  String get attendanceApprovalRejectionReasonColon {
    return Intl.message(
      'Rejection Reason: ',
      name: 'attendanceApprovalRejectionReasonColon',
      desc: '',
      args: [],
    );
  }

  /// `Request`
  String get attendanceApprovalRequestFallback {
    return Intl.message(
      'Request',
      name: 'attendanceApprovalRequestFallback',
      desc: '',
      args: [],
    );
  }

  /// `{requestLabel}  {requestType}  ({count} updates)`
  String attendanceApprovalHistoryGroupTitle(
    Object requestLabel,
    Object requestType,
    Object count,
  ) {
    return Intl.message(
      '$requestLabel  $requestType  ($count updates)',
      name: 'attendanceApprovalHistoryGroupTitle',
      desc: '',
      args: [requestLabel, requestType, count],
    );
  }

  /// `Approve Attendance`
  String get attendanceApprovalApproveTitle {
    return Intl.message(
      'Approve Attendance',
      name: 'attendanceApprovalApproveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Approve this late attendance without penalty?`
  String get attendanceApprovalApproveConfirm {
    return Intl.message(
      'Approve this late attendance without penalty?',
      name: 'attendanceApprovalApproveConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Request Details`
  String get attendanceApprovalRequestDetails {
    return Intl.message(
      'Request Details',
      name: 'attendanceApprovalRequestDetails',
      desc: '',
      args: [],
    );
  }

  /// `Previous Actions`
  String get attendanceApprovalPreviousActions {
    return Intl.message(
      'Previous Actions',
      name: 'attendanceApprovalPreviousActions',
      desc: '',
      args: [],
    );
  }

  /// `Show less`
  String get attendanceApprovalShowLess {
    return Intl.message(
      'Show less',
      name: 'attendanceApprovalShowLess',
      desc: '',
      args: [],
    );
  }

  /// `Show {count} more`
  String attendanceApprovalShowMore(Object count) {
    return Intl.message(
      'Show $count more',
      name: 'attendanceApprovalShowMore',
      desc: '',
      args: [count],
    );
  }

  /// `Approving will override any previous rejections and remove associated penalties for this shift.`
  String get attendanceApprovalApprovalScopeNote {
    return Intl.message(
      'Approving will override any previous rejections and remove associated penalties for this shift.',
      name: 'attendanceApprovalApprovalScopeNote',
      desc: '',
      args: [],
    );
  }

  /// `Rejection Action`
  String get attendanceApprovalRejectionAction {
    return Intl.message(
      'Rejection Action',
      name: 'attendanceApprovalRejectionAction',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Amount`
  String get attendanceApprovalPenaltyAmountRequired {
    return Intl.message(
      'Penalty Amount',
      name: 'attendanceApprovalPenaltyAmountRequired',
      desc: '',
      args: [],
    );
  }

  /// `Enter penalty amount`
  String get attendanceApprovalEnterPenaltyAmount {
    return Intl.message(
      'Enter penalty amount',
      name: 'attendanceApprovalEnterPenaltyAmount',
      desc: '',
      args: [],
    );
  }

  /// `Penalty amount is required`
  String get attendanceApprovalPenaltyAmountEmptyError {
    return Intl.message(
      'Penalty amount is required',
      name: 'attendanceApprovalPenaltyAmountEmptyError',
      desc: '',
      args: [],
    );
  }

  /// `Enter a valid amount`
  String get attendanceApprovalEnterValidAmount {
    return Intl.message(
      'Enter a valid amount',
      name: 'attendanceApprovalEnterValidAmount',
      desc: '',
      args: [],
    );
  }

  /// `Enter rejection reason`
  String get attendanceApprovalEnterRejectionReason {
    return Intl.message(
      'Enter rejection reason',
      name: 'attendanceApprovalEnterRejectionReason',
      desc: '',
      args: [],
    );
  }

  /// `Reason is required`
  String get attendanceApprovalReasonEmptyError {
    return Intl.message(
      'Reason is required',
      name: 'attendanceApprovalReasonEmptyError',
      desc: '',
      args: [],
    );
  }

  /// `SHIFT CONTEXT`
  String get attendanceApprovalShiftContext {
    return Intl.message(
      'SHIFT CONTEXT',
      name: 'attendanceApprovalShiftContext',
      desc: '',
      args: [],
    );
  }

  /// `EXISTING ACTIONS ({count})`
  String attendanceApprovalExistingActionsCount(Object count) {
    return Intl.message(
      'EXISTING ACTIONS ($count)',
      name: 'attendanceApprovalExistingActionsCount',
      desc: '',
      args: [count],
    );
  }

  /// `Show All`
  String get attendanceApprovalShowAll {
    return Intl.message(
      'Show All',
      name: 'attendanceApprovalShowAll',
      desc: '',
      args: [],
    );
  }

  /// `Show Less`
  String get attendanceApprovalShowLessCapitalized {
    return Intl.message(
      'Show Less',
      name: 'attendanceApprovalShowLessCapitalized',
      desc: '',
      args: [],
    );
  }

  /// `By: {name}  •  {time}`
  String attendanceApprovalByPerformed(Object name, Object time) {
    return Intl.message(
      'By: $name  •  $time',
      name: 'attendanceApprovalByPerformed',
      desc: '',
      args: [name, time],
    );
  }

  /// `This action applies to this request and all previous requests on this employee's shift for the same day.`
  String get attendanceApprovalActionScopeNote {
    return Intl.message(
      'This action applies to this request and all previous requests on this employee\'s shift for the same day.',
      name: 'attendanceApprovalActionScopeNote',
      desc: '',
      args: [],
    );
  }

  /// `Attendance approved successfully.`
  String get attendanceApprovalApprovedSuccess {
    return Intl.message(
      'Attendance approved successfully.',
      name: 'attendanceApprovalApprovedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Attendance rejected successfully.`
  String get attendanceApprovalRejectedSuccess {
    return Intl.message(
      'Attendance rejected successfully.',
      name: 'attendanceApprovalRejectedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Same as permanent address`
  String get sameAsPermanentAddress {
    return Intl.message(
      'Same as permanent address',
      name: 'sameAsPermanentAddress',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before a reminder notification is send to guards for selfie attendance submission.`
  String get selfieReminderDesc {
    return Intl.message(
      'Time in minutes before a reminder notification is send to guards for selfie attendance submission.',
      name: 'selfieReminderDesc',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes after which interval a reminder notification is send to company stakeholders.`
  String get supportTicketReminderDesc {
    return Intl.message(
      'Time in minutes after which interval a reminder notification is send to company stakeholders.',
      name: 'supportTicketReminderDesc',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before a support ticket is automatically escalated to the CEO.`
  String get supportTicketEscalatedDesc {
    return Intl.message(
      'Time in minutes before a support ticket is automatically escalated to the CEO.',
      name: 'supportTicketEscalatedDesc',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Reminder (Minutes)`
  String get complaintReminder {
    return Intl.message(
      'Complaint Reminder (Minutes)',
      name: 'complaintReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter complaint reminder time`
  String get enterComplaintReminderTime {
    return Intl.message(
      'Enter complaint reminder time',
      name: 'enterComplaintReminderTime',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before reminder notifications are sent for assigned complaints.`
  String get complaintReminderDesc {
    return Intl.message(
      'Time in minutes before reminder notifications are sent for assigned complaints.',
      name: 'complaintReminderDesc',
      desc: '',
      args: [],
    );
  }

  /// `Complaint Escalation (Minutes)`
  String get complaintEscalation {
    return Intl.message(
      'Complaint Escalation (Minutes)',
      name: 'complaintEscalation',
      desc: '',
      args: [],
    );
  }

  /// `Enter complaint escalation time`
  String get enterComplaintEscalationTime {
    return Intl.message(
      'Enter complaint escalation time',
      name: 'enterComplaintEscalationTime',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes before an unresolved complaint is automatically escalated.`
  String get complaintEscalationDesc {
    return Intl.message(
      'Time in minutes before an unresolved complaint is automatically escalated.',
      name: 'complaintEscalationDesc',
      desc: '',
      args: [],
    );
  }

  /// `Pending Leave Reminder (Minutes)`
  String get pendingLeaveReminderInterval {
    return Intl.message(
      'Pending Leave Reminder (Minutes)',
      name: 'pendingLeaveReminderInterval',
      desc: '',
      args: [],
    );
  }

  /// `Enter pending leave reminder time`
  String get enterPendingLeaveReminderTime {
    return Intl.message(
      'Enter pending leave reminder time',
      name: 'enterPendingLeaveReminderTime',
      desc: '',
      args: [],
    );
  }

  /// `How often (in minutes) to remind site supervisors and company admins about pending leave requests.`
  String get pendingLeaveReminderIntervalDesc {
    return Intl.message(
      'How often (in minutes) to remind site supervisors and company admins about pending leave requests.',
      name: 'pendingLeaveReminderIntervalDesc',
      desc: '',
      args: [],
    );
  }

  /// `Incident Report Reminder (Minutes)`
  String get incidentReportReminder {
    return Intl.message(
      'Incident Report Reminder (Minutes)',
      name: 'incidentReportReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter incident report reminder time`
  String get enterIncidentReportReminderTime {
    return Intl.message(
      'Enter incident report reminder time',
      name: 'enterIncidentReportReminderTime',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes after assignment before a reminder is sent to the assigned person if no action is taken (e.g. 1440 = 24 hours).`
  String get incidentReportReminderDesc {
    return Intl.message(
      'Time in minutes after assignment before a reminder is sent to the assigned person if no action is taken (e.g. 1440 = 24 hours).',
      name: 'incidentReportReminderDesc',
      desc: '',
      args: [],
    );
  }

  /// `Incident Report Escalation (Minutes)`
  String get incidentReportEscalation {
    return Intl.message(
      'Incident Report Escalation (Minutes)',
      name: 'incidentReportEscalation',
      desc: '',
      args: [],
    );
  }

  /// `Enter incident report escalation time`
  String get enterIncidentReportEscalationTime {
    return Intl.message(
      'Enter incident report escalation time',
      name: 'enterIncidentReportEscalationTime',
      desc: '',
      args: [],
    );
  }

  /// `Time in minutes after assignment before the assigned person is unassigned and the company is notified to re-assign (e.g. 2880 = 48 hours).`
  String get incidentReportEscalationDesc {
    return Intl.message(
      'Time in minutes after assignment before the assigned person is unassigned and the company is notified to re-assign (e.g. 2880 = 48 hours).',
      name: 'incidentReportEscalationDesc',
      desc: '',
      args: [],
    );
  }

  /// `Employee One-Time Task Reminder (Minutes)`
  String get guardOneTimeTaskReminder {
    return Intl.message(
      'Employee One-Time Task Reminder (Minutes)',
      name: 'guardOneTimeTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter employee one-time task reminder`
  String get enterGuardOneTimeTaskReminder {
    return Intl.message(
      'Enter employee one-time task reminder',
      name: 'enterGuardOneTimeTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Employee Daily Task Reminder (Minutes)`
  String get guardDailyTaskReminder {
    return Intl.message(
      'Employee Daily Task Reminder (Minutes)',
      name: 'guardDailyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter employee daily task reminder`
  String get enterGuardDailyTaskReminder {
    return Intl.message(
      'Enter employee daily task reminder',
      name: 'enterGuardDailyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Employee Weekly Task Reminder (Minutes)`
  String get guardWeeklyTaskReminder {
    return Intl.message(
      'Employee Weekly Task Reminder (Minutes)',
      name: 'guardWeeklyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter employee weekly task reminder`
  String get enterGuardWeeklyTaskReminder {
    return Intl.message(
      'Enter employee weekly task reminder',
      name: 'enterGuardWeeklyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Site One-Time Task Reminder (Minutes)`
  String get siteOneTimeTaskReminder {
    return Intl.message(
      'Site One-Time Task Reminder (Minutes)',
      name: 'siteOneTimeTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter site one-time task reminder`
  String get enterSiteOneTimeTaskReminder {
    return Intl.message(
      'Enter site one-time task reminder',
      name: 'enterSiteOneTimeTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Site Daily Task Reminder (Minutes)`
  String get siteDailyTaskReminder {
    return Intl.message(
      'Site Daily Task Reminder (Minutes)',
      name: 'siteDailyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter site daily task reminder`
  String get enterSiteDailyTaskReminder {
    return Intl.message(
      'Enter site daily task reminder',
      name: 'enterSiteDailyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Site Weekly Task Reminder (Minutes)`
  String get siteWeeklyTaskReminder {
    return Intl.message(
      'Site Weekly Task Reminder (Minutes)',
      name: 'siteWeeklyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Enter site weekly task reminder`
  String get enterSiteWeeklyTaskReminder {
    return Intl.message(
      'Enter site weekly task reminder',
      name: 'enterSiteWeeklyTaskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Allow employees to return assets`
  String get allowEmployeesToReturnAssets {
    return Intl.message(
      'Allow employees to return assets',
      name: 'allowEmployeesToReturnAssets',
      desc: '',
      args: [],
    );
  }

  /// `Company default for new employees. Changing it asks whether to update all existing employees or only new ones. Each employee’s own toggle takes priority.`
  String get allowEmployeesToReturnAssetsNote {
    return Intl.message(
      'Company default for new employees. Changing it asks whether to update all existing employees or only new ones. Each employee’s own toggle takes priority.',
      name: 'allowEmployeesToReturnAssetsNote',
      desc: '',
      args: [],
    );
  }

  /// `Can return assets`
  String get canReturnAssets {
    return Intl.message(
      'Can return assets',
      name: 'canReturnAssets',
      desc: '',
      args: [],
    );
  }

  /// `When enabled, this employee can return assets assigned to them from the mobile app.`
  String get canReturnAssetsNote {
    return Intl.message(
      'When enabled, this employee can return assets assigned to them from the mobile app.',
      name: 'canReturnAssetsNote',
      desc: '',
      args: [],
    );
  }

  /// `Show leave policy to employees`
  String get showLeavePolicyToEmployees {
    return Intl.message(
      'Show leave policy to employees',
      name: 'showLeavePolicyToEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Applies to all employees. When enabled, every employee can view their assigned leave policy.`
  String get showLeavePolicyToEmployeesNote {
    return Intl.message(
      'Applies to all employees. When enabled, every employee can view their assigned leave policy.',
      name: 'showLeavePolicyToEmployeesNote',
      desc: '',
      args: [],
    );
  }

  /// `Apply employee asset return setting?`
  String get applyEmployeeAssetReturnTitle {
    return Intl.message(
      'Apply employee asset return setting?',
      name: 'applyEmployeeAssetReturnTitle',
      desc: '',
      args: [],
    );
  }

  /// `How should this change apply to employees?`
  String get applyEmployeeAssetReturnDesc {
    return Intl.message(
      'How should this change apply to employees?',
      name: 'applyEmployeeAssetReturnDesc',
      desc: '',
      args: [],
    );
  }

  /// `Update the return permission for all existing employees and use this value for future employees.`
  String get allEmployeesAssetReturnDesc {
    return Intl.message(
      'Update the return permission for all existing employees and use this value for future employees.',
      name: 'allEmployeesAssetReturnDesc',
      desc: '',
      args: [],
    );
  }

  /// `Keep each existing employee’s current return permission and use this value only for employees created in the future.`
  String get newEmployeesAssetReturnDesc {
    return Intl.message(
      'Keep each existing employee’s current return permission and use this value only for employees created in the future.',
      name: 'newEmployeesAssetReturnDesc',
      desc: '',
      args: [],
    );
  }

  /// `Pending Review`
  String get pendingReview {
    return Intl.message(
      'Pending Review',
      name: 'pendingReview',
      desc: '',
      args: [],
    );
  }

  /// `Review status`
  String get reviewStatus {
    return Intl.message(
      'Review status',
      name: 'reviewStatus',
      desc: '',
      args: [],
    );
  }

  /// `Assigned to`
  String get assignedToLabel {
    return Intl.message(
      'Assigned to',
      name: 'assignedToLabel',
      desc: '',
      args: [],
    );
  }

  /// `Ticket no`
  String get ticketNo {
    return Intl.message('Ticket no', name: 'ticketNo', desc: '', args: []);
  }

  /// `Approve Ticket`
  String get approveTicket {
    return Intl.message(
      'Approve Ticket',
      name: 'approveTicket',
      desc: '',
      args: [],
    );
  }

  /// `Assignment Type`
  String get assignmentType {
    return Intl.message(
      'Assignment Type',
      name: 'assignmentType',
      desc: '',
      args: [],
    );
  }

  /// `Supervisor Role`
  String get supervisorRole {
    return Intl.message(
      'Supervisor Role',
      name: 'supervisorRole',
      desc: '',
      args: [],
    );
  }

  /// `Member`
  String get member {
    return Intl.message('Member', name: 'member', desc: '', args: []);
  }

  /// `Self`
  String get self {
    return Intl.message('Self', name: 'self', desc: '', args: []);
  }

  /// `Assign To Supervisor`
  String get assignToSupervisor {
    return Intl.message(
      'Assign To Supervisor',
      name: 'assignToSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Assign To Member`
  String get assignToMember {
    return Intl.message(
      'Assign To Member',
      name: 'assignToMember',
      desc: '',
      args: [],
    );
  }

  /// `This ticket has been approved. You can only view the history.`
  String get ticketApprovedViewOnly {
    return Intl.message(
      'This ticket has been approved. You can only view the history.',
      name: 'ticketApprovedViewOnly',
      desc: '',
      args: [],
    );
  }

  /// `Assignment Notes`
  String get assignmentNotes {
    return Intl.message(
      'Assignment Notes',
      name: 'assignmentNotes',
      desc: '',
      args: [],
    );
  }

  /// `Enter assignment notes (optional)`
  String get enterAssignmentNotesOptional {
    return Intl.message(
      'Enter assignment notes (optional)',
      name: 'enterAssignmentNotesOptional',
      desc: '',
      args: [],
    );
  }

  /// `Defaults to the role selected when the ticket was created. Change the assignment type to Site Supervisor or Site Management when needed.`
  String get approveTicketAssignmentHelper {
    return Intl.message(
      'Defaults to the role selected when the ticket was created. Change the assignment type to Site Supervisor or Site Management when needed.',
      name: 'approveTicketAssignmentHelper',
      desc: '',
      args: [],
    );
  }

  /// `Please select assignment type`
  String get pleaseSelectAssignmentType {
    return Intl.message(
      'Please select assignment type',
      name: 'pleaseSelectAssignmentType',
      desc: '',
      args: [],
    );
  }

  /// `Please select supervisor role`
  String get pleaseSelectSupervisorRole {
    return Intl.message(
      'Please select supervisor role',
      name: 'pleaseSelectSupervisorRole',
      desc: '',
      args: [],
    );
  }

  /// `Please select Site Supervisor`
  String get pleaseSelectSiteSupervisor {
    return Intl.message(
      'Please select Site Supervisor',
      name: 'pleaseSelectSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Please select Site Management`
  String get pleaseSelectSiteManagement {
    return Intl.message(
      'Please select Site Management',
      name: 'pleaseSelectSiteManagement',
      desc: '',
      args: [],
    );
  }

  /// `Select Site Supervisor`
  String get selectSiteSupervisor {
    return Intl.message(
      'Select Site Supervisor',
      name: 'selectSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Select Site Management`
  String get selectSiteManagement {
    return Intl.message(
      'Select Site Management',
      name: 'selectSiteManagement',
      desc: '',
      args: [],
    );
  }

  /// `No Site Supervisor found for this employee's site.`
  String get noSiteSupervisorForEmployeeSite {
    return Intl.message(
      'No Site Supervisor found for this employee\'s site.',
      name: 'noSiteSupervisorForEmployeeSite',
      desc: '',
      args: [],
    );
  }

  /// `Ticket approved successfully.`
  String get approveTicketSuccess {
    return Intl.message(
      'Ticket approved successfully.',
      name: 'approveTicketSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Ticket assigned successfully.`
  String get assignTicketSuccess {
    return Intl.message(
      'Ticket assigned successfully.',
      name: 'assignTicketSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Assign Ticket`
  String get assignTicket {
    return Intl.message(
      'Assign Ticket',
      name: 'assignTicket',
      desc: '',
      args: [],
    );
  }

  /// `Ticket History`
  String get ticketHistory {
    return Intl.message(
      'Ticket History',
      name: 'ticketHistory',
      desc: '',
      args: [],
    );
  }

  /// `Ticket Created`
  String get ticketCreatedHistory {
    return Intl.message(
      'Ticket Created',
      name: 'ticketCreatedHistory',
      desc: '',
      args: [],
    );
  }

  /// `Approved`
  String get ticketApprovedHistory {
    return Intl.message(
      'Approved',
      name: 'ticketApprovedHistory',
      desc: '',
      args: [],
    );
  }

  /// `Reassigned`
  String get reassigned {
    return Intl.message('Reassigned', name: 'reassigned', desc: '', args: []);
  }

  /// `Ticket has been created.`
  String get ticketCreatedHistoryDesc {
    return Intl.message(
      'Ticket has been created.',
      name: 'ticketCreatedHistoryDesc',
      desc: '',
      args: [],
    );
  }

  /// `Ticket has been approved and assigned to {assignName}.`
  String ticketApprovedHistoryDesc(Object assignName) {
    return Intl.message(
      'Ticket has been approved and assigned to $assignName.',
      name: 'ticketApprovedHistoryDesc',
      desc: '',
      args: [assignName],
    );
  }

  /// `Ticket has been escalated.`
  String get ticketEscalatedHistoryDesc {
    return Intl.message(
      'Ticket has been escalated.',
      name: 'ticketEscalatedHistoryDesc',
      desc: '',
      args: [],
    );
  }

  /// `Ticket has been reassigned to {assignName}.`
  String ticketReassignedHistoryDesc(Object assignName) {
    return Intl.message(
      'Ticket has been reassigned to $assignName.',
      name: 'ticketReassignedHistoryDesc',
      desc: '',
      args: [assignName],
    );
  }

  /// `Ticket has been closed.`
  String get ticketResolvedHistoryDesc {
    return Intl.message(
      'Ticket has been closed.',
      name: 'ticketResolvedHistoryDesc',
      desc: '',
      args: [],
    );
  }

  /// `Note:`
  String get historyNote {
    return Intl.message('Note:', name: 'historyNote', desc: '', args: []);
  }

  /// `Action Required:`
  String get actionRequired {
    return Intl.message(
      'Action Required:',
      name: 'actionRequired',
      desc: '',
      args: [],
    );
  }

  /// `No user is currently assigned to the CEO role. Please assign a user to the CEO role to ensure support tickets can escalate correctly.`
  String get ceoRoleAssignmentRequiredMessage {
    return Intl.message(
      'No user is currently assigned to the CEO role. Please assign a user to the CEO role to ensure support tickets can escalate correctly.',
      name: 'ceoRoleAssignmentRequiredMessage',
      desc: '',
      args: [],
    );
  }

  /// `Assign to Specific Users (Optional)`
  String get assignToSpecificUsersOptional {
    return Intl.message(
      'Assign to Specific Users (Optional)',
      name: 'assignToSpecificUsersOptional',
      desc: '',
      args: [],
    );
  }

  /// `Select specific users...`
  String get selectSpecificUsers {
    return Intl.message(
      'Select specific users...',
      name: 'selectSpecificUsers',
      desc: '',
      args: [],
    );
  }

  /// `Leave empty to assign to all users of this role.`
  String get leaveEmptyToAssignAllUsersOfRole {
    return Intl.message(
      'Leave empty to assign to all users of this role.',
      name: 'leaveEmptyToAssignAllUsersOfRole',
      desc: '',
      args: [],
    );
  }

  /// `No users found for the selected role. Please add a user with this role before assigning the ticket.`
  String get noUsersFoundForSelectedRole {
    return Intl.message(
      'No users found for the selected role. Please add a user with this role before assigning the ticket.',
      name: 'noUsersFoundForSelectedRole',
      desc: '',
      args: [],
    );
  }

  /// `This role does not have support ticket permission`
  String get roleDoesNotHaveSupportTicketPermission {
    return Intl.message(
      'This role does not have support ticket permission',
      name: 'roleDoesNotHaveSupportTicketPermission',
      desc: '',
      args: [],
    );
  }

  /// `Attendance Approval Request`
  String get attendanceApprovalRequest {
    return Intl.message(
      'Attendance Approval Request',
      name: 'attendanceApprovalRequest',
      desc: '',
      args: [],
    );
  }

  /// `Attendance Approval Granted`
  String get attendanceApprovalGranted {
    return Intl.message(
      'Attendance Approval Granted',
      name: 'attendanceApprovalGranted',
      desc: '',
      args: [],
    );
  }

  /// `Incident Report Site Response`
  String get incidentReportSiteResponse {
    return Intl.message(
      'Incident Report Site Response',
      name: 'incidentReportSiteResponse',
      desc: '',
      args: [],
    );
  }

  /// `Task Reminder`
  String get taskReminder {
    return Intl.message(
      'Task Reminder',
      name: 'taskReminder',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket Assigned`
  String get supportTicketAssigned {
    return Intl.message(
      'Support Ticket Assigned',
      name: 'supportTicketAssigned',
      desc: '',
      args: [],
    );
  }

  /// `Support Ticket Escalated`
  String get supportTicketEscalated {
    return Intl.message(
      'Support Ticket Escalated',
      name: 'supportTicketEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Manual Entry Request`
  String get manualEntryRequest {
    return Intl.message(
      'Manual Entry Request',
      name: 'manualEntryRequest',
      desc: '',
      args: [],
    );
  }

  /// `Manual Entry Approved`
  String get manualEntryApproved {
    return Intl.message(
      'Manual Entry Approved',
      name: 'manualEntryApproved',
      desc: '',
      args: [],
    );
  }

  /// `Manual Entry Rejected`
  String get manualEntryRejected {
    return Intl.message(
      'Manual Entry Rejected',
      name: 'manualEntryRejected',
      desc: '',
      args: [],
    );
  }

  /// `Incident Report Created`
  String get incidentReportCreated {
    return Intl.message(
      'Incident Report Created',
      name: 'incidentReportCreated',
      desc: '',
      args: [],
    );
  }

  /// `Incident Report Company Response`
  String get incidentReportCompanyResponse {
    return Intl.message(
      'Incident Report Company Response',
      name: 'incidentReportCompanyResponse',
      desc: '',
      args: [],
    );
  }

  /// `Leave Pending Reminder`
  String get leavePendingReminder {
    return Intl.message(
      'Leave Pending Reminder',
      name: 'leavePendingReminder',
      desc: '',
      args: [],
    );
  }

  /// `Leave Cancelled`
  String get leaveCancelled {
    return Intl.message(
      'Leave Cancelled',
      name: 'leaveCancelled',
      desc: '',
      args: [],
    );
  }

  /// `Account Delete Request`
  String get accountDeleteRequest {
    return Intl.message(
      'Account Delete Request',
      name: 'accountDeleteRequest',
      desc: '',
      args: [],
    );
  }

  /// `Account Delete Approved`
  String get accountDeleteApproved {
    return Intl.message(
      'Account Delete Approved',
      name: 'accountDeleteApproved',
      desc: '',
      args: [],
    );
  }

  /// `Account Delete Rejected`
  String get accountDeleteRejected {
    return Intl.message(
      'Account Delete Rejected',
      name: 'accountDeleteRejected',
      desc: '',
      args: [],
    );
  }

  /// `Please enter the reason for deleting your account`
  String get accountDeleteReasonHint {
    return Intl.message(
      'Please enter the reason for deleting your account',
      name: 'accountDeleteReasonHint',
      desc: '',
      args: [],
    );
  }

  /// `Your account deletion request has been submitted successfully.`
  String get accountDeleteRequestSubmittedSuccessfully {
    return Intl.message(
      'Your account deletion request has been submitted successfully.',
      name: 'accountDeleteRequestSubmittedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Type "DELETE" to confirm your action`
  String get accountDeleteTypeDeleteLabel {
    return Intl.message(
      'Type "DELETE" to confirm your action',
      name: 'accountDeleteTypeDeleteLabel',
      desc: '',
      args: [],
    );
  }

  /// `No account deletion requests found.`
  String get noAccountDeletionRequestsFound {
    return Intl.message(
      'No account deletion requests found.',
      name: 'noAccountDeletionRequestsFound',
      desc: '',
      args: [],
    );
  }

  /// `Account Delete Request Details`
  String get accountDeleteRequestDetails {
    return Intl.message(
      'Account Delete Request Details',
      name: 'accountDeleteRequestDetails',
      desc: '',
      args: [],
    );
  }

  /// `Account Delete Reason`
  String get accountDeleteReason {
    return Intl.message(
      'Account Delete Reason',
      name: 'accountDeleteReason',
      desc: '',
      args: [],
    );
  }

  /// `Site Reject Reason`
  String get siteRejectReason {
    return Intl.message(
      'Site Reject Reason',
      name: 'siteRejectReason',
      desc: '',
      args: [],
    );
  }

  /// `Company Reject Reason`
  String get companyRejectReason {
    return Intl.message(
      'Company Reject Reason',
      name: 'companyRejectReason',
      desc: '',
      args: [],
    );
  }

  /// `Requested On`
  String get requestedOn {
    return Intl.message(
      'Requested On',
      name: 'requestedOn',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to approve this account deletion request?`
  String get accountDeleteRequestApproveDescription {
    return Intl.message(
      'Are you sure you want to approve this account deletion request?',
      name: 'accountDeleteRequestApproveDescription',
      desc: '',
      args: [],
    );
  }

  /// `Account deletion request approved successfully.`
  String get accountDeleteRequestApprovedSuccess {
    return Intl.message(
      'Account deletion request approved successfully.',
      name: 'accountDeleteRequestApprovedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Account deletion request rejected successfully.`
  String get accountDeleteRequestRejectedSuccess {
    return Intl.message(
      'Account deletion request rejected successfully.',
      name: 'accountDeleteRequestRejectedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Deactivate`
  String get deactivateAccountConfirmButton {
    return Intl.message(
      'Deactivate',
      name: 'deactivateAccountConfirmButton',
      desc: '',
      args: [],
    );
  }

  /// `Complain Assigned`
  String get complainAssigned {
    return Intl.message(
      'Complain Assigned',
      name: 'complainAssigned',
      desc: '',
      args: [],
    );
  }

  /// `Complain Reminder`
  String get complainReminder {
    return Intl.message(
      'Complain Reminder',
      name: 'complainReminder',
      desc: '',
      args: [],
    );
  }

  /// `When someone creates a new support ticket, it will appear here.`
  String get whenSomeoneCreatesANewSupportTicketItWillAppear {
    return Intl.message(
      'When someone creates a new support ticket, it will appear here.',
      name: 'whenSomeoneCreatesANewSupportTicketItWillAppear',
      desc: '',
      args: [],
    );
  }

  /// `Approve Complaint`
  String get approveComplaint {
    return Intl.message(
      'Approve Complaint',
      name: 'approveComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Assign Complaint`
  String get assignComplaint {
    return Intl.message(
      'Assign Complaint',
      name: 'assignComplaint',
      desc: '',
      args: [],
    );
  }

  /// `This ticket will be assigned to the role selected at creation. Change it below if needed.`
  String get complaintApproveAssignmentHelper {
    return Intl.message(
      'This ticket will be assigned to the role selected at creation. Change it below if needed.',
      name: 'complaintApproveAssignmentHelper',
      desc: '',
      args: [],
    );
  }

  /// `Complaint approved successfully.`
  String get approveComplaintSuccess {
    return Intl.message(
      'Complaint approved successfully.',
      name: 'approveComplaintSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Complaint assigned successfully.`
  String get assignComplaintSuccess {
    return Intl.message(
      'Complaint assigned successfully.',
      name: 'assignComplaintSuccess',
      desc: '',
      args: [],
    );
  }

  /// `This role does not have complain permission`
  String get roleDoesNotHaveComplainPermission {
    return Intl.message(
      'This role does not have complain permission',
      name: 'roleDoesNotHaveComplainPermission',
      desc: '',
      args: [],
    );
  }

  /// `Originally requested role "{role}" does not have complaint permissions. Please select a role with complaint list and reply access.`
  String originallyRequestedRoleDoesNotHavePermission(String role) {
    return Intl.message(
      'Originally requested role "$role" does not have complaint permissions. Please select a role with complaint list and reply access.',
      name: 'originallyRequestedRoleDoesNotHavePermission',
      desc: '',
      args: [role],
    );
  }

  /// `No users found for this role. Please choose another role or add a user for this role.`
  String get noUsersFoundForSelectedRoleBeforeAssigningComplain {
    return Intl.message(
      'No users found for this role. Please choose another role or add a user for this role.',
      name: 'noUsersFoundForSelectedRoleBeforeAssigningComplain',
      desc: '',
      args: [],
    );
  }

  /// `Reassign`
  String get reassign {
    return Intl.message('Reassign', name: 'reassign', desc: '', args: []);
  }

  /// `Reply Complaint`
  String get replyComplaint {
    return Intl.message(
      'Reply Complaint',
      name: 'replyComplaint',
      desc: '',
      args: [],
    );
  }

  /// `Complaint was automatically escalated to the CEO.`
  String get complaintWasAutomaticallyEscalatedToTheCeo {
    return Intl.message(
      'Complaint was automatically escalated to the CEO.',
      name: 'complaintWasAutomaticallyEscalatedToTheCeo',
      desc: '',
      args: [],
    );
  }

  /// `Complaint was closed.`
  String get complaintWasClosed {
    return Intl.message(
      'Complaint was closed.',
      name: 'complaintWasClosed',
      desc: '',
      args: [],
    );
  }

  /// `Complaint was assigned to {actionAssignName}.`
  String complaintWasAssignedToActionAssignName(Object actionAssignName) {
    return Intl.message(
      'Complaint was assigned to $actionAssignName.',
      name: 'complaintWasAssignedToActionAssignName',
      desc: '',
      args: [actionAssignName],
    );
  }

  /// `Complaint was approved and assigned to {actionAssignName}.`
  String complaintWasApprovedAndAssignedToActionAssignName(
    Object actionAssignName,
  ) {
    return Intl.message(
      'Complaint was approved and assigned to $actionAssignName.',
      name: 'complaintWasApprovedAndAssignedToActionAssignName',
      desc: '',
      args: [actionAssignName],
    );
  }

  /// `Early Check-out Approval`
  String get earlyCheckoutApproval {
    return Intl.message(
      'Early Check-out Approval',
      name: 'earlyCheckoutApproval',
      desc: '',
      args: [],
    );
  }

  /// `Late Check-in Approval`
  String get lateCheckInApproval {
    return Intl.message(
      'Late Check-in Approval',
      name: 'lateCheckInApproval',
      desc: '',
      args: [],
    );
  }

  /// `{guardName} checked out early. Please review and approve the attendance request.`
  String isEarlyCheckOutDesc(Object guardName) {
    return Intl.message(
      '$guardName checked out early. Please review and approve the attendance request.',
      name: 'isEarlyCheckOutDesc',
      desc: '',
      args: [guardName],
    );
  }

  /// `{guardName} checked in late. Please review and approve the attendance request.`
  String isLateCheckInDesc(Object guardName) {
    return Intl.message(
      '$guardName checked in late. Please review and approve the attendance request.',
      name: 'isLateCheckInDesc',
      desc: '',
      args: [guardName],
    );
  }

  /// `Early Check-out Approved`
  String get earlyCheckoutApproved {
    return Intl.message(
      'Early Check-out Approved',
      name: 'earlyCheckoutApproved',
      desc: '',
      args: [],
    );
  }

  /// `Late Check-in Approved`
  String get lateCheckInApproved {
    return Intl.message(
      'Late Check-in Approved',
      name: 'lateCheckInApproved',
      desc: '',
      args: [],
    );
  }

  /// `Your early check-out has been approved by {approverName}.`
  String isEarlyCheckOutApprovedDesc(Object approverName) {
    return Intl.message(
      'Your early check-out has been approved by $approverName.',
      name: 'isEarlyCheckOutApprovedDesc',
      desc: '',
      args: [approverName],
    );
  }

  /// `Your late check-in has been approved by {approverName}.`
  String isLateCheckInApprovedDesc(Object approverName) {
    return Intl.message(
      'Your late check-in has been approved by $approverName.',
      name: 'isLateCheckInApprovedDesc',
      desc: '',
      args: [approverName],
    );
  }

  /// `Attendance Approval Escalated`
  String get attendanceApprovalEscalated {
    return Intl.message(
      'Attendance Approval Escalated',
      name: 'attendanceApprovalEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Late Check-in Escalated`
  String get lateCheckInEscalated {
    return Intl.message(
      'Late Check-in Escalated',
      name: 'lateCheckInEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Early Check-out Escalated`
  String get earlyCheckOutEscalated {
    return Intl.message(
      'Early Check-out Escalated',
      name: 'earlyCheckOutEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Attendance approval request for {senderName} has been escalated.`
  String attendanceApprovalEscalatedDesc(Object senderName) {
    return Intl.message(
      'Attendance approval request for $senderName has been escalated.',
      name: 'attendanceApprovalEscalatedDesc',
      desc: '',
      args: [senderName],
    );
  }

  /// `Incident Report Site Response Updated`
  String get incidentReportSiteResponseUpdated {
    return Intl.message(
      'Incident Report Site Response Updated',
      name: 'incidentReportSiteResponseUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Site responded to incident report: "{message}"`
  String siteRespondedToIncidentReport(Object message) {
    return Intl.message(
      'Site responded to incident report: "$message"',
      name: 'siteRespondedToIncidentReport',
      desc: '',
      args: [message],
    );
  }

  /// `Support ticket "{subject}" has been assigned to you. Please review.`
  String supportTicketAssignedYou(Object subject) {
    return Intl.message(
      'Support ticket "$subject" has been assigned to you. Please review.',
      name: 'supportTicketAssignedYou',
      desc: '',
      args: [subject],
    );
  }

  /// `Support ticket "{subject}" has been escalated. Immediate action required.`
  String supportTicketEscalatedYou(Object subject) {
    return Intl.message(
      'Support ticket "$subject" has been escalated. Immediate action required.',
      name: 'supportTicketEscalatedYou',
      desc: '',
      args: [subject],
    );
  }

  /// `Please check the support ticket "{subject}".`
  String supportTicketReminderNotificationDesc(Object subject) {
    return Intl.message(
      'Please check the support ticket "$subject".',
      name: 'supportTicketReminderNotificationDesc',
      desc: '',
      args: [subject],
    );
  }

  /// `{senderName} submitted a manual entry request. Please review and approve.`
  String manualEntryRequestDesc(Object senderName) {
    return Intl.message(
      '$senderName submitted a manual entry request. Please review and approve.',
      name: 'manualEntryRequestDesc',
      desc: '',
      args: [senderName],
    );
  }

  /// `Your manual entry request has been approved by {senderName}.`
  String manualEntryApprovedDesc(Object senderName) {
    return Intl.message(
      'Your manual entry request has been approved by $senderName.',
      name: 'manualEntryApprovedDesc',
      desc: '',
      args: [senderName],
    );
  }

  /// `Your manual entry request has been rejected by {senderName}.`
  String manualEntryRejectedDesc(Object senderName) {
    return Intl.message(
      'Your manual entry request has been rejected by $senderName.',
      name: 'manualEntryRejectedDesc',
      desc: '',
      args: [senderName],
    );
  }

  /// `New Incident Report Created`
  String get newIncidentReportCreated {
    return Intl.message(
      'New Incident Report Created',
      name: 'newIncidentReportCreated',
      desc: '',
      args: [],
    );
  }

  /// `A new incident report has been created: "{message}"`
  String aNewIncidentReportHasBeenCreated(Object message) {
    return Intl.message(
      'A new incident report has been created: "$message"',
      name: 'aNewIncidentReportHasBeenCreated',
      desc: '',
      args: [message],
    );
  }

  /// `Incident Report Response Updated`
  String get incidentReportResponseUpdated {
    return Intl.message(
      'Incident Report Response Updated',
      name: 'incidentReportResponseUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Company responded to incident report: "{message}"`
  String companyRespondedToIncidentReport(Object message) {
    return Intl.message(
      'Company responded to incident report: "$message"',
      name: 'companyRespondedToIncidentReport',
      desc: '',
      args: [message],
    );
  }

  /// `Pending Leave Reminder`
  String get pendingLeaveReminder {
    return Intl.message(
      'Pending Leave Reminder',
      name: 'pendingLeaveReminder',
      desc: '',
      args: [],
    );
  }

  /// `{senderName} has a pending leave request for {totalDays} day(s). Please review and take action.`
  String leavePendingReminderDesc(Object senderName, Object totalDays) {
    return Intl.message(
      '$senderName has a pending leave request for $totalDays day(s). Please review and take action.',
      name: 'leavePendingReminderDesc',
      desc: '',
      args: [senderName, totalDays],
    );
  }

  /// `Your leave has been cancelled by {senderName}.`
  String leaveCancelledDesc(Object senderName) {
    return Intl.message(
      'Your leave has been cancelled by $senderName.',
      name: 'leaveCancelledDesc',
      desc: '',
      args: [senderName],
    );
  }

  /// `Leave Request Escalated`
  String get leaveRequestEscalated {
    return Intl.message(
      'Leave Request Escalated',
      name: 'leaveRequestEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Leave request for {guardName} has been escalated to the company.`
  String leaveEscalatedDesc(Object guardName) {
    return Intl.message(
      'Leave request for $guardName has been escalated to the company.',
      name: 'leaveEscalatedDesc',
      desc: '',
      args: [guardName],
    );
  }

  /// `Account Deletion Request Escalated`
  String get accountDeleteRequestEscalated {
    return Intl.message(
      'Account Deletion Request Escalated',
      name: 'accountDeleteRequestEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Account deletion request for {guardName} has been escalated to the company.`
  String accountDeleteEscalatedDesc(Object guardName) {
    return Intl.message(
      'Account deletion request for $guardName has been escalated to the company.',
      name: 'accountDeleteEscalatedDesc',
      desc: '',
      args: [guardName],
    );
  }

  /// `A guard has requested account deletion.`
  String get aGuardHasRequestedAccountDeletion {
    return Intl.message(
      'A guard has requested account deletion.',
      name: 'aGuardHasRequestedAccountDeletion',
      desc: '',
      args: [],
    );
  }

  /// `Your account deletion request has been approved.`
  String get yourAccountDeletionRequestHasBeenApproved {
    return Intl.message(
      'Your account deletion request has been approved.',
      name: 'yourAccountDeletionRequestHasBeenApproved',
      desc: '',
      args: [],
    );
  }

  /// `Your account deletion request has been rejected.`
  String get yourAccountDeletionRequestHasBeenRejected {
    return Intl.message(
      'Your account deletion request has been rejected.',
      name: 'yourAccountDeletionRequestHasBeenRejected',
      desc: '',
      args: [],
    );
  }

  /// `Complaint "{subject}" has been assigned to you.`
  String complaintAssignedDesc(Object subject) {
    return Intl.message(
      'Complaint "$subject" has been assigned to you.',
      name: 'complaintAssignedDesc',
      desc: '',
      args: [subject],
    );
  }

  /// `Please check the complaint "{subject}".`
  String complaintReminderNotificationDesc(Object subject) {
    return Intl.message(
      'Please check the complaint "$subject".',
      name: 'complaintReminderNotificationDesc',
      desc: '',
      args: [subject],
    );
  }

  /// `Support Ticket Reminder`
  String get supportTicketReminderLabel {
    return Intl.message(
      'Support Ticket Reminder',
      name: 'supportTicketReminderLabel',
      desc: '',
      args: [],
    );
  }

  /// `Face not detected. Please upload a profile with your face.`
  String get faceNotDetectedPleaseUploadAProfileWithYourFace {
    return Intl.message(
      'Face not detected. Please upload a profile with your face.',
      name: 'faceNotDetectedPleaseUploadAProfileWithYourFace',
      desc: '',
      args: [],
    );
  }

  /// `Leave Policy Details`
  String get leavePolicyDetails {
    return Intl.message(
      'Leave Policy Details',
      name: 'leavePolicyDetails',
      desc: '',
      args: [],
    );
  }

  /// `Policy Overview`
  String get policyOverview {
    return Intl.message(
      'Policy Overview',
      name: 'policyOverview',
      desc: '',
      args: [],
    );
  }

  /// `Policy Details`
  String get policyDetails {
    return Intl.message(
      'Policy Details',
      name: 'policyDetails',
      desc: '',
      args: [],
    );
  }

  /// `Policy name`
  String get policyName {
    return Intl.message('Policy name', name: 'policyName', desc: '', args: []);
  }

  /// `Leave year type`
  String get leaveYearType {
    return Intl.message(
      'Leave year type',
      name: 'leaveYearType',
      desc: '',
      args: [],
    );
  }

  /// `Effective from`
  String get effectiveFrom {
    return Intl.message(
      'Effective from',
      name: 'effectiveFrom',
      desc: '',
      args: [],
    );
  }

  /// `Below are the details of your leave policy.`
  String get leavePolicyIntro {
    return Intl.message(
      'Below are the details of your leave policy.',
      name: 'leavePolicyIntro',
      desc: '',
      args: [],
    );
  }

  /// `{policyName} is effective {date}.`
  String leavePolicyEffectiveSentence(Object policyName, Object date) {
    return Intl.message(
      '$policyName is effective $date.',
      name: 'leavePolicyEffectiveSentence',
      desc: '',
      args: [policyName, date],
    );
  }

  /// `Your leave year is based on the {yearType}.`
  String leavePolicyYearTypeSentence(Object yearType) {
    return Intl.message(
      'Your leave year is based on the $yearType.',
      name: 'leavePolicyYearTypeSentence',
      desc: '',
      args: [yearType],
    );
  }

  /// `{leaveName} ({leaveCode}) is a paid leave. You are allocated {days} day(s) per year.`
  String leaveTypePaidAllocationSentence(
    Object leaveName,
    Object leaveCode,
    Object days,
  ) {
    return Intl.message(
      '$leaveName ($leaveCode) is a paid leave. You are allocated $days day(s) per year.',
      name: 'leaveTypePaidAllocationSentence',
      desc: '',
      args: [leaveName, leaveCode, days],
    );
  }

  /// `{leaveName} ({leaveCode}) is an unpaid leave. You are allocated {days} day(s) per year.`
  String leaveTypeUnpaidAllocationSentence(
    Object leaveName,
    Object leaveCode,
    Object days,
  ) {
    return Intl.message(
      '$leaveName ($leaveCode) is an unpaid leave. You are allocated $days day(s) per year.',
      name: 'leaveTypeUnpaidAllocationSentence',
      desc: '',
      args: [leaveName, leaveCode, days],
    );
  }

  /// `You have consumed {taken} day(s). You have {remaining} day(s) remaining.`
  String leaveTypeBalanceSentence(Object taken, Object remaining) {
    return Intl.message(
      'You have consumed $taken day(s). You have $remaining day(s) remaining.',
      name: 'leaveTypeBalanceSentence',
      desc: '',
      args: [taken, remaining],
    );
  }

  /// `You can carry forward up to {days} day(s) into the next leave year.`
  String leaveTypeCarryForwardSentence(Object days) {
    return Intl.message(
      'You can carry forward up to $days day(s) into the next leave year.',
      name: 'leaveTypeCarryForwardSentence',
      desc: '',
      args: [days],
    );
  }

  /// `This leave cannot be carried forward.`
  String get leaveTypeNoCarryForwardSentence {
    return Intl.message(
      'This leave cannot be carried forward.',
      name: 'leaveTypeNoCarryForwardSentence',
      desc: '',
      args: [],
    );
  }

  /// `You become eligible for this leave after {days} day(s).`
  String leaveTypeEligibleAfterSentence(Object days) {
    return Intl.message(
      'You become eligible for this leave after $days day(s).',
      name: 'leaveTypeEligibleAfterSentence',
      desc: '',
      args: [days],
    );
  }

  /// `You are eligible for this leave immediately.`
  String get leaveTypeEligibleImmediatelySentence {
    return Intl.message(
      'You are eligible for this leave immediately.',
      name: 'leaveTypeEligibleImmediatelySentence',
      desc: '',
      args: [],
    );
  }

  /// `A supporting document is required when you apply for this leave.`
  String get leaveTypeDocumentRequiredSentence {
    return Intl.message(
      'A supporting document is required when you apply for this leave.',
      name: 'leaveTypeDocumentRequiredSentence',
      desc: '',
      args: [],
    );
  }

  /// `A supporting document is not required when you apply for this leave.`
  String get leaveTypeDocumentNotRequiredSentence {
    return Intl.message(
      'A supporting document is not required when you apply for this leave.',
      name: 'leaveTypeDocumentNotRequiredSentence',
      desc: '',
      args: [],
    );
  }

  /// `Advance notice is required before you apply for this leave.`
  String get leaveTypeAdvanceNoticeRequiredSentence {
    return Intl.message(
      'Advance notice is required before you apply for this leave.',
      name: 'leaveTypeAdvanceNoticeRequiredSentence',
      desc: '',
      args: [],
    );
  }

  /// `Advance notice is not required before you apply for this leave.`
  String get leaveTypeAdvanceNoticeNotRequiredSentence {
    return Intl.message(
      'Advance notice is not required before you apply for this leave.',
      name: 'leaveTypeAdvanceNoticeNotRequiredSentence',
      desc: '',
      args: [],
    );
  }

  /// `If your leave is {leaveDays} day(s) or more, apply {noticeDays} day(s) in advance.`
  String leaveTypeNoticeRuleSentence(Object leaveDays, Object noticeDays) {
    return Intl.message(
      'If your leave is $leaveDays day(s) or more, apply $noticeDays day(s) in advance.',
      name: 'leaveTypeNoticeRuleSentence',
      desc: '',
      args: [leaveDays, noticeDays],
    );
  }

  /// `Total leave types`
  String get totalLeaveTypes {
    return Intl.message(
      'Total leave types',
      name: 'totalLeaveTypes',
      desc: '',
      args: [],
    );
  }

  /// `Leave types in this policy`
  String get leaveTypesInThisPolicy {
    return Intl.message(
      'Leave types in this policy',
      name: 'leaveTypesInThisPolicy',
      desc: '',
      args: [],
    );
  }

  /// `No leave types found.`
  String get noLeaveTypesFound {
    return Intl.message(
      'No leave types found.',
      name: 'noLeaveTypesFound',
      desc: '',
      args: [],
    );
  }

  /// `Number of days per year`
  String get daysPerYear {
    return Intl.message(
      'Number of days per year',
      name: 'daysPerYear',
      desc: '',
      args: [],
    );
  }

  /// `Eligible after (days)`
  String get eligibleAfter {
    return Intl.message(
      'Eligible after (days)',
      name: 'eligibleAfter',
      desc: '',
      args: [],
    );
  }

  /// `Carry forward (days)`
  String get carryForward {
    return Intl.message(
      'Carry forward (days)',
      name: 'carryForward',
      desc: '',
      args: [],
    );
  }

  /// `Documents required`
  String get medicalDoc {
    return Intl.message(
      'Documents required',
      name: 'medicalDoc',
      desc: '',
      args: [],
    );
  }

  /// `Advance notice required`
  String get advanceNotice {
    return Intl.message(
      'Advance notice required',
      name: 'advanceNotice',
      desc: '',
      args: [],
    );
  }

  /// `Notice rules:`
  String get noticeRulesColon {
    return Intl.message(
      'Notice rules:',
      name: 'noticeRulesColon',
      desc: '',
      args: [],
    );
  }

  /// `Leave type status updated successfully`
  String get leaveTypeStatusUpdated {
    return Intl.message(
      'Leave type status updated successfully',
      name: 'leaveTypeStatusUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Calendar year`
  String get calendarYear {
    return Intl.message(
      'Calendar year',
      name: 'calendarYear',
      desc: '',
      args: [],
    );
  }

  /// `Financial year`
  String get financialYear {
    return Intl.message(
      'Financial year',
      name: 'financialYear',
      desc: '',
      args: [],
    );
  }

  /// `Anniversary`
  String get anniversaryYear {
    return Intl.message(
      'Anniversary',
      name: 'anniversaryYear',
      desc: '',
      args: [],
    );
  }

  /// `Add Leave Policy`
  String get addLeavePolicy {
    return Intl.message(
      'Add Leave Policy',
      name: 'addLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Edit Leave Policy`
  String get editLeavePolicy {
    return Intl.message(
      'Edit Leave Policy',
      name: 'editLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Enter policy name`
  String get enterPolicyName {
    return Intl.message(
      'Enter policy name',
      name: 'enterPolicyName',
      desc: '',
      args: [],
    );
  }

  /// `Select year type`
  String get selectYearType {
    return Intl.message(
      'Select year type',
      name: 'selectYearType',
      desc: '',
      args: [],
    );
  }

  /// `Applies to`
  String get appliesTo {
    return Intl.message('Applies to', name: 'appliesTo', desc: '', args: []);
  }

  /// `Select applies to`
  String get selectAppliesTo {
    return Intl.message(
      'Select applies to',
      name: 'selectAppliesTo',
      desc: '',
      args: [],
    );
  }

  /// `Both`
  String get both {
    return Intl.message('Both', name: 'both', desc: '', args: []);
  }

  /// `End date (auto)`
  String get endDateAuto {
    return Intl.message(
      'End date (auto)',
      name: 'endDateAuto',
      desc: '',
      args: [],
    );
  }

  /// `Auto calculated`
  String get autoCalculated {
    return Intl.message(
      'Auto calculated',
      name: 'autoCalculated',
      desc: '',
      args: [],
    );
  }

  /// `Add Type`
  String get addType {
    return Intl.message('Add Type', name: 'addType', desc: '', args: []);
  }

  /// `Save Policy`
  String get savePolicy {
    return Intl.message('Save Policy', name: 'savePolicy', desc: '', args: []);
  }

  /// `Once created, a policy cannot be edited or deleted. Review carefully before saving.`
  String get onceCreatedPolicyCannotBeEdited {
    return Intl.message(
      'Once created, a policy cannot be edited or deleted. Review carefully before saving.',
      name: 'onceCreatedPolicyCannotBeEdited',
      desc: '',
      args: [],
    );
  }

  /// `No leave types added yet.`
  String get noLeaveTypesAddedYet {
    return Intl.message(
      'No leave types added yet.',
      name: 'noLeaveTypesAddedYet',
      desc: '',
      args: [],
    );
  }

  /// `Add Leave Type`
  String get addLeaveType {
    return Intl.message(
      'Add Leave Type',
      name: 'addLeaveType',
      desc: '',
      args: [],
    );
  }

  /// `Edit Leave Type`
  String get editLeaveType {
    return Intl.message(
      'Edit Leave Type',
      name: 'editLeaveType',
      desc: '',
      args: [],
    );
  }

  /// `Basic Information`
  String get basicInformation {
    return Intl.message(
      'Basic Information',
      name: 'basicInformation',
      desc: '',
      args: [],
    );
  }

  /// `Leave name`
  String get leaveName {
    return Intl.message('Leave name', name: 'leaveName', desc: '', args: []);
  }

  /// `e.g. Sick Leave`
  String get egSickLeave {
    return Intl.message(
      'e.g. Sick Leave',
      name: 'egSickLeave',
      desc: '',
      args: [],
    );
  }

  /// `Required`
  String get required {
    return Intl.message('Required', name: 'required', desc: '', args: []);
  }

  /// `Leave code (letters only)`
  String get leaveCodeLettersOnly {
    return Intl.message(
      'Leave code (letters only)',
      name: 'leaveCodeLettersOnly',
      desc: '',
      args: [],
    );
  }

  /// `e.g. SL`
  String get egSl {
    return Intl.message('e.g. SL', name: 'egSl', desc: '', args: []);
  }

  /// `Select type`
  String get selectType {
    return Intl.message('Select type', name: 'selectType', desc: '', args: []);
  }

  /// `Accrual & Allowances`
  String get accrualAllowances {
    return Intl.message(
      'Accrual & Allowances',
      name: 'accrualAllowances',
      desc: '',
      args: [],
    );
  }

  /// `Number of days per year`
  String get numberOfDaysPerYear {
    return Intl.message(
      'Number of days per year',
      name: 'numberOfDaysPerYear',
      desc: '',
      args: [],
    );
  }

  /// `e.g. 12`
  String get eg12 {
    return Intl.message('e.g. 12', name: 'eg12', desc: '', args: []);
  }

  /// `Enter valid days`
  String get enterValidDays {
    return Intl.message(
      'Enter valid days',
      name: 'enterValidDays',
      desc: '',
      args: [],
    );
  }

  /// `Eligible after (days)`
  String get eligibleAfterDays {
    return Intl.message(
      'Eligible after (days)',
      name: 'eligibleAfterDays',
      desc: '',
      args: [],
    );
  }

  /// `e.g. 90`
  String get eg90 {
    return Intl.message('e.g. 90', name: 'eg90', desc: '', args: []);
  }

  /// `Carry forward (days)`
  String get carryForwardDays {
    return Intl.message(
      'Carry forward (days)',
      name: 'carryForwardDays',
      desc: '',
      args: [],
    );
  }

  /// `e.g. 5`
  String get eg5 {
    return Intl.message('e.g. 5', name: 'eg5', desc: '', args: []);
  }

  /// `Rules & Requirements`
  String get rulesRequirements {
    return Intl.message(
      'Rules & Requirements',
      name: 'rulesRequirements',
      desc: '',
      args: [],
    );
  }

  /// `Document required`
  String get medicalDocumentRequired {
    return Intl.message(
      'Document required',
      name: 'medicalDocumentRequired',
      desc: '',
      args: [],
    );
  }

  /// `Select option`
  String get selectOption {
    return Intl.message(
      'Select option',
      name: 'selectOption',
      desc: '',
      args: [],
    );
  }

  /// `Advance notice required`
  String get advanceNoticeRequired {
    return Intl.message(
      'Advance notice required',
      name: 'advanceNoticeRequired',
      desc: '',
      args: [],
    );
  }

  /// `Notice rules`
  String get noticeRules {
    return Intl.message(
      'Notice rules',
      name: 'noticeRules',
      desc: '',
      args: [],
    );
  }

  /// `Leave duration (days)`
  String get leaveDurationDays {
    return Intl.message(
      'Leave duration (days)',
      name: 'leaveDurationDays',
      desc: '',
      args: [],
    );
  }

  /// `e.g. 1`
  String get eg1 {
    return Intl.message('e.g. 1', name: 'eg1', desc: '', args: []);
  }

  /// `Apply before (days)`
  String get applyBeforeDays {
    return Intl.message(
      'Apply before (days)',
      name: 'applyBeforeDays',
      desc: '',
      args: [],
    );
  }

  /// `e.g. 3`
  String get eg3 {
    return Intl.message('e.g. 3', name: 'eg3', desc: '', args: []);
  }

  /// `Remove rule`
  String get removeRule {
    return Intl.message('Remove rule', name: 'removeRule', desc: '', args: []);
  }

  /// `Add Rule`
  String get addRule {
    return Intl.message('Add Rule', name: 'addRule', desc: '', args: []);
  }

  /// `Save Type`
  String get saveType {
    return Intl.message('Save Type', name: 'saveType', desc: '', args: []);
  }

  /// `Leave policy saved successfully!`
  String get leavePolicySavedSuccess {
    return Intl.message(
      'Leave policy saved successfully!',
      name: 'leavePolicySavedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Failed to save policy: {error}`
  String failedToSavePolicy(Object error) {
    return Intl.message(
      'Failed to save policy: $error',
      name: 'failedToSavePolicy',
      desc: '',
      args: [error],
    );
  }

  /// `No Leave Policy Found`
  String get noLeavePolicyFound {
    return Intl.message(
      'No Leave Policy Found',
      name: 'noLeavePolicyFound',
      desc: '',
      args: [],
    );
  }

  /// `Add leave policy using the bottom right button.`
  String get noLeavePolicyCreatedYet {
    return Intl.message(
      'Add leave policy using the bottom right button.',
      name: 'noLeavePolicyCreatedYet',
      desc: '',
      args: [],
    );
  }

  /// `The company has not added any leave policy yet.`
  String get companyHasNotAddedLeavePolicyYet {
    return Intl.message(
      'The company has not added any leave policy yet.',
      name: 'companyHasNotAddedLeavePolicyYet',
      desc: '',
      args: [],
    );
  }

  /// `Total days/yr`
  String get totalDaysYr {
    return Intl.message(
      'Total days/yr',
      name: 'totalDaysYr',
      desc: '',
      args: [],
    );
  }

  /// `Paid`
  String get paidLabel {
    return Intl.message('Paid', name: 'paidLabel', desc: '', args: []);
  }

  /// `Unpaid`
  String get unpaidLabel {
    return Intl.message('Unpaid', name: 'unpaidLabel', desc: '', args: []);
  }

  /// `Clear`
  String get clear {
    return Intl.message('Clear', name: 'clear', desc: '', args: []);
  }

  /// `Paid/Unpaid`
  String get paidUnpaid {
    return Intl.message('Paid/Unpaid', name: 'paidUnpaid', desc: '', args: []);
  }

  /// `{leaveDays}d leave → {noticeDays}d notice`
  String leaveNoticeRuleValue(Object leaveDays, Object noticeDays) {
    return Intl.message(
      '${leaveDays}d leave → ${noticeDays}d notice',
      name: 'leaveNoticeRuleValue',
      desc: '',
      args: [leaveDays, noticeDays],
    );
  }

  /// `View notice rules — {leaveName}`
  String viewNoticeRulesFor(Object leaveName) {
    return Intl.message(
      'View notice rules — $leaveName',
      name: 'viewNoticeRulesFor',
      desc: '',
      args: [leaveName],
    );
  }

  /// `Rule #{index}`
  String noticeRuleCardTitle(Object index) {
    return Intl.message(
      'Rule #$index',
      name: 'noticeRuleCardTitle',
      desc: '',
      args: [index],
    );
  }

  /// `If leave is {leaveDays} days or more, apply {noticeDays} days in advance.`
  String noticeRulePreviewText(Object leaveDays, Object noticeDays) {
    return Intl.message(
      'If leave is $leaveDays days or more, apply $noticeDays days in advance.',
      name: 'noticeRulePreviewText',
      desc: '',
      args: [leaveDays, noticeDays],
    );
  }

  /// `Enter leave duration and notice period to see rule.`
  String get enterNoticeRulePrompt {
    return Intl.message(
      'Enter leave duration and notice period to see rule.',
      name: 'enterNoticeRulePrompt',
      desc: '',
      args: [],
    );
  }

  /// `Leave days`
  String get leaveDays {
    return Intl.message('Leave days', name: 'leaveDays', desc: '', args: []);
  }

  /// `A Calendar year policy already exists.`
  String get calendarPolicyAlreadyExists {
    return Intl.message(
      'A Calendar year policy already exists.',
      name: 'calendarPolicyAlreadyExists',
      desc: '',
      args: [],
    );
  }

  /// `A Financial year policy already exists.`
  String get financialPolicyAlreadyExists {
    return Intl.message(
      'A Financial year policy already exists.',
      name: 'financialPolicyAlreadyExists',
      desc: '',
      args: [],
    );
  }

  /// `An Anniversary policy already exists.`
  String get anniversaryPolicyAlreadyExists {
    return Intl.message(
      'An Anniversary policy already exists.',
      name: 'anniversaryPolicyAlreadyExists',
      desc: '',
      args: [],
    );
  }

  /// `A policy with this leave year type already exists.`
  String get policyAlreadyExists {
    return Intl.message(
      'A policy with this leave year type already exists.',
      name: 'policyAlreadyExists',
      desc: '',
      args: [],
    );
  }

  /// `No leave policy is assigned to this guard. Leave applications cannot be submitted.`
  String get noLeavePolicyAssigned {
    return Intl.message(
      'No leave policy is assigned to this guard. Leave applications cannot be submitted.',
      name: 'noLeavePolicyAssigned',
      desc: '',
      args: [],
    );
  }

  /// `Change Leave Policy`
  String get changeLeavePolicy {
    return Intl.message(
      'Change Leave Policy',
      name: 'changeLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Review balances before switching to {policyName}. This takes effect immediately.`
  String changeLeavePolicyDesc(Object policyName) {
    return Intl.message(
      'Review balances before switching to $policyName. This takes effect immediately.',
      name: 'changeLeavePolicyDesc',
      desc: '',
      args: [policyName],
    );
  }

  /// `New allocations`
  String get newAllocations {
    return Intl.message(
      'New allocations',
      name: 'newAllocations',
      desc: '',
      args: [],
    );
  }

  /// `Current balances`
  String get currentBalances {
    return Intl.message(
      'Current balances',
      name: 'currentBalances',
      desc: '',
      args: [],
    );
  }

  /// `Allocated days`
  String get allocatedDays {
    return Intl.message(
      'Allocated days',
      name: 'allocatedDays',
      desc: '',
      args: [],
    );
  }

  /// `New leave type`
  String get newLeaveType {
    return Intl.message(
      'New leave type',
      name: 'newLeaveType',
      desc: '',
      args: [],
    );
  }

  /// `Remaining / Total`
  String get remainingTotal {
    return Intl.message(
      'Remaining / Total',
      name: 'remainingTotal',
      desc: '',
      args: [],
    );
  }

  /// `Removed from new policy`
  String get removedFromNewPolicy {
    return Intl.message(
      'Removed from new policy',
      name: 'removedFromNewPolicy',
      desc: '',
      args: [],
    );
  }

  /// `These leave types from the current policy are not included in the new policy.`
  String get removedFromNewPolicyDesc {
    return Intl.message(
      'These leave types from the current policy are not included in the new policy.',
      name: 'removedFromNewPolicyDesc',
      desc: '',
      args: [],
    );
  }

  /// `Confirm Policy Change`
  String get confirmPolicyChange {
    return Intl.message(
      'Confirm Policy Change',
      name: 'confirmPolicyChange',
      desc: '',
      args: [],
    );
  }

  /// `Carry Forward: {days} d`
  String carryForwardDaysLabel(Object days) {
    return Intl.message(
      'Carry Forward: $days d',
      name: 'carryForwardDaysLabel',
      desc: '',
      args: [days],
    );
  }

  /// `Eligible after: {days} days`
  String eligibleAfterDaysLabel(Object days) {
    return Intl.message(
      'Eligible after: $days days',
      name: 'eligibleAfterDaysLabel',
      desc: '',
      args: [days],
    );
  }

  /// `Pending Approval`
  String get pendingApproval {
    return Intl.message(
      'Pending Approval',
      name: 'pendingApproval',
      desc: '',
      args: [],
    );
  }

  /// `Awaiting review from supervisor or admin`
  String get awaitingReviewDesc {
    return Intl.message(
      'Awaiting review from supervisor or admin',
      name: 'awaitingReviewDesc',
      desc: '',
      args: [],
    );
  }

  /// `This leave request has been cancelled`
  String get leaveRequestCancelledDesc {
    return Intl.message(
      'This leave request has been cancelled',
      name: 'leaveRequestCancelledDesc',
      desc: '',
      args: [],
    );
  }

  /// `Rejected by {approver}`
  String rejectedBy(Object approver) {
    return Intl.message(
      'Rejected by $approver',
      name: 'rejectedBy',
      desc: '',
      args: [approver],
    );
  }

  /// `Leave request rejected`
  String get leaveRequestRejectedDesc {
    return Intl.message(
      'Leave request rejected',
      name: 'leaveRequestRejectedDesc',
      desc: '',
      args: [],
    );
  }

  /// `Cannot change leave policy at this time.`
  String get cannotChangeLeavePolicy {
    return Intl.message(
      'Cannot change leave policy at this time.',
      name: 'cannotChangeLeavePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Company`
  String get companyLabel {
    return Intl.message('Company', name: 'companyLabel', desc: '', args: []);
  }

  /// `Note Details`
  String get noteDetailsLabel {
    return Intl.message(
      'Note Details',
      name: 'noteDetailsLabel',
      desc: '',
      args: [],
    );
  }

  /// `Employee Name`
  String get employeeNameTitle {
    return Intl.message(
      'Employee Name',
      name: 'employeeNameTitle',
      desc: '',
      args: [],
    );
  }

  /// `Site Name`
  String get siteNameTitle {
    return Intl.message('Site Name', name: 'siteNameTitle', desc: '', args: []);
  }

  /// `Company Name`
  String get companyNameTitle {
    return Intl.message(
      'Company Name',
      name: 'companyNameTitle',
      desc: '',
      args: [],
    );
  }

  /// `Add Note`
  String get addCompanyNoteLabel {
    return Intl.message(
      'Add Note',
      name: 'addCompanyNoteLabel',
      desc: '',
      args: [],
    );
  }

  /// `Edit Note`
  String get editCompanyNoteLabel {
    return Intl.message(
      'Edit Note',
      name: 'editCompanyNoteLabel',
      desc: '',
      args: [],
    );
  }

  /// `Update Note`
  String get updateNoteLabel {
    return Intl.message(
      'Update Note',
      name: 'updateNoteLabel',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to delete this note?`
  String get deleteNoteConfirmLabel {
    return Intl.message(
      'Are you sure you want to delete this note?',
      name: 'deleteNoteConfirmLabel',
      desc: '',
      args: [],
    );
  }

  /// `Delete Note`
  String get deleteNoteTitle {
    return Intl.message(
      'Delete Note',
      name: 'deleteNoteTitle',
      desc: '',
      args: [],
    );
  }

  /// `View`
  String get viewLabelText {
    return Intl.message('View', name: 'viewLabelText', desc: '', args: []);
  }

  /// `Edit`
  String get editLabelText {
    return Intl.message('Edit', name: 'editLabelText', desc: '', args: []);
  }

  /// `Your account is currently inactive. Please contact support to reactivate your account or for further assistance`
  String get yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate {
    return Intl.message(
      'Your account is currently inactive. Please contact support to reactivate your account or for further assistance',
      name: 'yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate',
      desc: '',
      args: [],
    );
  }

  /// `Delete`
  String get deleteLabelText {
    return Intl.message('Delete', name: 'deleteLabelText', desc: '', args: []);
  }

  /// `Give Feedback`
  String get giveFeedback {
    return Intl.message(
      'Give Feedback',
      name: 'giveFeedback',
      desc: '',
      args: [],
    );
  }

  /// `We'd love to hear from you`
  String get feedbackSubtitle {
    return Intl.message(
      'We\'d love to hear from you',
      name: 'feedbackSubtitle',
      desc: '',
      args: [],
    );
  }

  /// `Topic`
  String get topic {
    return Intl.message('Topic', name: 'topic', desc: '', args: []);
  }

  /// `Rating`
  String get rating {
    return Intl.message('Rating', name: 'rating', desc: '', args: []);
  }

  /// `Write your feedback here...`
  String get writeFeedbackPlaceholder {
    return Intl.message(
      'Write your feedback here...',
      name: 'writeFeedbackPlaceholder',
      desc: '',
      args: [],
    );
  }

  /// `Submit Feedback`
  String get submitFeedback {
    return Intl.message(
      'Submit Feedback',
      name: 'submitFeedback',
      desc: '',
      args: [],
    );
  }

  /// `Feedback submitted successfully`
  String get feedbackSuccess {
    return Intl.message(
      'Feedback submitted successfully',
      name: 'feedbackSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Failed to submit feedback`
  String get feedbackError {
    return Intl.message(
      'Failed to submit feedback',
      name: 'feedbackError',
      desc: '',
      args: [],
    );
  }

  /// `Feature`
  String get feature {
    return Intl.message('Feature', name: 'feature', desc: '', args: []);
  }

  /// `Suggestion`
  String get suggestion {
    return Intl.message('Suggestion', name: 'suggestion', desc: '', args: []);
  }

  /// `Bug`
  String get bug {
    return Intl.message('Bug', name: 'bug', desc: '', args: []);
  }

  /// `Very Sad`
  String get verySad {
    return Intl.message('Very Sad', name: 'verySad', desc: '', args: []);
  }

  /// `Sad`
  String get sad {
    return Intl.message('Sad', name: 'sad', desc: '', args: []);
  }

  /// `Neutral`
  String get neutral {
    return Intl.message('Neutral', name: 'neutral', desc: '', args: []);
  }

  /// `Happy`
  String get happy {
    return Intl.message('Happy', name: 'happy', desc: '', args: []);
  }

  /// `Very Happy`
  String get veryHappy {
    return Intl.message('Very Happy', name: 'veryHappy', desc: '', args: []);
  }

  /// `Select file`
  String get selectFile {
    return Intl.message('Select file', name: 'selectFile', desc: '', args: []);
  }

  /// `Max {count} files`
  String maxFiles(Object count) {
    return Intl.message(
      'Max $count files',
      name: 'maxFiles',
      desc: '',
      args: [count],
    );
  }

  /// `File Supported: {extensions}`
  String filesSupported(Object extensions) {
    return Intl.message(
      'File Supported: $extensions',
      name: 'filesSupported',
      desc: '',
      args: [extensions],
    );
  }

  /// `Documents/Attachments`
  String get documentsAttachments {
    return Intl.message(
      'Documents/Attachments',
      name: 'documentsAttachments',
      desc: '',
      args: [],
    );
  }

  /// `My Note`
  String get myNote {
    return Intl.message('My Note', name: 'myNote', desc: '', args: []);
  }

  /// `Tap '+' button to create a new note.`
  String get tapPlusToCreateNote {
    return Intl.message(
      'Tap \'+\' button to create a new note.',
      name: 'tapPlusToCreateNote',
      desc: '',
      args: [],
    );
  }

  /// `Pending Leave List`
  String get pendingLeaveList {
    return Intl.message(
      'Pending Leave List',
      name: 'pendingLeaveList',
      desc: '',
      args: [],
    );
  }

  /// `Incident reports will be displayed once they are generated by a site or an employee.`
  String get incidentReportsWillBeDisplayedOnceTheyAreGeneratedBy {
    return Intl.message(
      'Incident reports will be displayed once they are generated by a site or an employee.',
      name: 'incidentReportsWillBeDisplayedOnceTheyAreGeneratedBy',
      desc: '',
      args: [],
    );
  }

  /// `Bonus and Penalty Deductions`
  String get bonusAndPenaltyDeductions {
    return Intl.message(
      'Bonus and Penalty Deductions',
      name: 'bonusAndPenaltyDeductions',
      desc: '',
      args: [],
    );
  }

  /// `Bonus note`
  String get bonusNote {
    return Intl.message('Bonus note', name: 'bonusNote', desc: '', args: []);
  }

  /// `Enter Bonus`
  String get enterBonus {
    return Intl.message('Enter Bonus', name: 'enterBonus', desc: '', args: []);
  }

  /// `Why is this bonus given?`
  String get enterBonusNote {
    return Intl.message(
      'Why is this bonus given?',
      name: 'enterBonusNote',
      desc: '',
      args: [],
    );
  }

  /// `A note is required when the bonus is greater than 0`
  String get bonusNoteRequired {
    return Intl.message(
      'A note is required when the bonus is greater than 0',
      name: 'bonusNoteRequired',
      desc: '',
      args: [],
    );
  }

  /// `{count} employee(s) need a bonus note. Tap a name to go there:`
  String bonusNoteIssuesSummary(Object count) {
    return Intl.message(
      '$count employee(s) need a bonus note. Tap a name to go there:',
      name: 'bonusNoteIssuesSummary',
      desc: '',
      args: [count],
    );
  }

  /// `Dismiss`
  String get bonusNoteIssuesDismiss {
    return Intl.message(
      'Dismiss',
      name: 'bonusNoteIssuesDismiss',
      desc: '',
      args: [],
    );
  }

  /// `Nothing has changed.`
  String get nothingChanged {
    return Intl.message(
      'Nothing has changed.',
      name: 'nothingChanged',
      desc: '',
      args: [],
    );
  }

  /// `Net pay`
  String get netPay {
    return Intl.message('Net pay', name: 'netPay', desc: '', args: []);
  }

  /// `Net pay = present-days wage + overtime + bonus − unpaid leave − absences − penalties − tax`
  String get netPayHint {
    return Intl.message(
      'Net pay = present-days wage + overtime + bonus − unpaid leave − absences − penalties − tax',
      name: 'netPayHint',
      desc: '',
      args: [],
    );
  }

  /// `Overtime and bonus updated successfully.`
  String get bonusUpdatedSuccessfully {
    return Intl.message(
      'Overtime and bonus updated successfully.',
      name: 'bonusUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Deductions`
  String get penaltyDeduction {
    return Intl.message(
      'Penalty Deductions',
      name: 'penaltyDeduction',
      desc: '',
      args: [],
    );
  }

  /// `Last Processed`
  String get lastProcessed {
    return Intl.message(
      'Last Processed',
      name: 'lastProcessed',
      desc: '',
      args: [],
    );
  }

  /// `Leave Deductions: {deduction}`
  String leaveDeductions(Object deduction) {
    return Intl.message(
      'Leave Deductions: $deduction',
      name: 'leaveDeductions',
      desc: '',
      args: [deduction],
    );
  }

  /// `Absent Deductions: {deduction}`
  String absentDeductions(Object deduction) {
    return Intl.message(
      'Absent Deductions: $deduction',
      name: 'absentDeductions',
      desc: '',
      args: [deduction],
    );
  }

  /// `Penalty Deductions: {deduction}`
  String penaltyDeductions(Object deduction) {
    return Intl.message(
      'Penalty Deductions: $deduction',
      name: 'penaltyDeductions',
      desc: '',
      args: [deduction],
    );
  }

  /// `Do you want to release payslips for selected employees?`
  String get doYouWantToReleasePayslipsForSelectedEmployees {
    return Intl.message(
      'Do you want to release payslips for selected employees?',
      name: 'doYouWantToReleasePayslipsForSelectedEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure?`
  String get areYouSure {
    return Intl.message(
      'Are you sure?',
      name: 'areYouSure',
      desc: '',
      args: [],
    );
  }

  /// `Yes, release`
  String get yesRelease {
    return Intl.message('Yes, release', name: 'yesRelease', desc: '', args: []);
  }

  /// `Some salaries were not released`
  String get someSalariesWereNotReleased {
    return Intl.message(
      'Some salaries were not released',
      name: 'someSalariesWereNotReleased',
      desc: '',
      args: [],
    );
  }

  /// `Update the salary package before running payroll`
  String get updateSalaryBeforePayroll {
    return Intl.message(
      'Update the salary package before running payroll',
      name: 'updateSalaryBeforePayroll',
      desc: '',
      args: [],
    );
  }

  /// `{count} employees do not have a net wage. Update their salary package, then try again.`
  String netWageMissingMany(Object count) {
    return Intl.message(
      '$count employees do not have a net wage. Update their salary package, then try again.',
      name: 'netWageMissingMany',
      desc: '',
      args: [count],
    );
  }

  /// `{name} does not have a net wage. Update the salary package, then try again.`
  String netWageMissingOne(Object name) {
    return Intl.message(
      '$name does not have a net wage. Update the salary package, then try again.',
      name: 'netWageMissingOne',
      desc: '',
      args: [name],
    );
  }

  /// `View employees`
  String get viewEmployees {
    return Intl.message(
      'View employees',
      name: 'viewEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Hide employees`
  String get hideEmployees {
    return Intl.message(
      'Hide employees',
      name: 'hideEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Okay`
  String get okay {
    return Intl.message('Okay', name: 'okay', desc: '', args: []);
  }

  /// `Is the visitor arriving with a vehicle?`
  String get hasVehicleLabel {
    return Intl.message(
      'Is the visitor arriving with a vehicle?',
      name: 'hasVehicleLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enable this to record vehicle number and vehicle photo for security verification.`
  String get hasVehicleDesc {
    return Intl.message(
      'Enable this to record vehicle number and vehicle photo for security verification.',
      name: 'hasVehicleDesc',
      desc: '',
      args: [],
    );
  }

  /// `Vehicles`
  String get vehiclesLabel {
    return Intl.message('Vehicles', name: 'vehiclesLabel', desc: '', args: []);
  }

  /// `Vehicle Number`
  String get vehicleNumberLabel {
    return Intl.message(
      'Vehicle Number',
      name: 'vehicleNumberLabel',
      desc: '',
      args: [],
    );
  }

  /// `Vehicle Image`
  String get vehicleImageLabel {
    return Intl.message(
      'Vehicle Image',
      name: 'vehicleImageLabel',
      desc: '',
      args: [],
    );
  }

  /// `Add Vehicle`
  String get addVehicleButton {
    return Intl.message(
      'Add Vehicle',
      name: 'addVehicleButton',
      desc: '',
      args: [],
    );
  }

  /// `Document Image`
  String get documentImageLabel {
    return Intl.message(
      'Document Image',
      name: 'documentImageLabel',
      desc: '',
      args: [],
    );
  }

  /// `Upload document image`
  String get uploadDocumentImageHint {
    return Intl.message(
      'Upload document image',
      name: 'uploadDocumentImageHint',
      desc: '',
      args: [],
    );
  }

  /// `Document Image is required when both Civil ID and Passport are provided`
  String get documentImageRequiredErrorHint {
    return Intl.message(
      'Document Image is required when both Civil ID and Passport are provided',
      name: 'documentImageRequiredErrorHint',
      desc: '',
      args: [],
    );
  }

  /// `Civil ID Document Image is required`
  String get civilIdDocumentImageRequired {
    return Intl.message(
      'Civil ID Document Image is required',
      name: 'civilIdDocumentImageRequired',
      desc: '',
      args: [],
    );
  }

  /// `Passport Document Image is required`
  String get passportDocumentImageRequired {
    return Intl.message(
      'Passport Document Image is required',
      name: 'passportDocumentImageRequired',
      desc: '',
      args: [],
    );
  }

  /// `Email Address`
  String get emailLabel {
    return Intl.message(
      'Email Address',
      name: 'emailLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter email address`
  String get enterEmailAddressHint {
    return Intl.message(
      'Enter email address',
      name: 'enterEmailAddressHint',
      desc: '',
      args: [],
    );
  }

  /// `Enter Civil ID`
  String get enterCivilIdHint {
    return Intl.message(
      'Enter Civil ID',
      name: 'enterCivilIdHint',
      desc: '',
      args: [],
    );
  }

  /// `Passport Number`
  String get passportNumberLabel {
    return Intl.message(
      'Passport Number',
      name: 'passportNumberLabel',
      desc: '',
      args: [],
    );
  }

  /// `Passport`
  String get passport {
    return Intl.message('Passport', name: 'passport', desc: '', args: []);
  }

  /// `Enter Passport Number`
  String get enterPassportNumberHint {
    return Intl.message(
      'Enter Passport Number',
      name: 'enterPassportNumberHint',
      desc: '',
      args: [],
    );
  }

  /// `Please enter either a mobile number or an email address.`
  String get mobileOrEmailRequiredError {
    return Intl.message(
      'Please enter either a mobile number or an email address.',
      name: 'mobileOrEmailRequiredError',
      desc: '',
      args: [],
    );
  }

  /// `Please enter either a Civil ID or a Passport Number.`
  String get civilIdOrPassportRequiredError {
    return Intl.message(
      'Please enter either a Civil ID or a Passport Number.',
      name: 'civilIdOrPassportRequiredError',
      desc: '',
      args: [],
    );
  }

  /// `You can upload a maximum of 2 Passport images.`
  String get maxPassportImagesLimit {
    return Intl.message(
      'You can upload a maximum of 2 Passport images.',
      name: 'maxPassportImagesLimit',
      desc: '',
      args: [],
    );
  }

  /// `You can upload a maximum of 2 Civil ID images.`
  String get maxCivilIdImagesLimit {
    return Intl.message(
      'You can upload a maximum of 2 Civil ID images.',
      name: 'maxCivilIdImagesLimit',
      desc: '',
      args: [],
    );
  }

  /// `Optional`
  String get optional {
    return Intl.message('Optional', name: 'optional', desc: '', args: []);
  }

  /// `Please enter vehicle number`
  String get pleaseEnterVehicleNumber {
    return Intl.message(
      'Please enter vehicle number',
      name: 'pleaseEnterVehicleNumber',
      desc: '',
      args: [],
    );
  }

  /// `Please upload vehicle image`
  String get pleaseUploadVehicleImage {
    return Intl.message(
      'Please upload vehicle image',
      name: 'pleaseUploadVehicleImage',
      desc: '',
      args: [],
    );
  }

  /// `Vehicle number detected: {vehicleNumber}`
  String vehicleNumberDetected(Object vehicleNumber) {
    return Intl.message(
      'Vehicle number detected: $vehicleNumber',
      name: 'vehicleNumberDetected',
      desc: '',
      args: [vehicleNumber],
    );
  }

  /// `Could not detect vehicle number. Please enter it manually.`
  String get vehicleNumberNotDetected {
    return Intl.message(
      'Could not detect vehicle number. Please enter it manually.',
      name: 'vehicleNumberNotDetected',
      desc: '',
      args: [],
    );
  }

  /// `Same vehicle number is not allowed`
  String get sameVehicleNoNotAllowed {
    return Intl.message(
      'Same vehicle number is not allowed',
      name: 'sameVehicleNoNotAllowed',
      desc: '',
      args: [],
    );
  }

  /// `Civil ID must be 12 digits`
  String get invalidCivilIdLength {
    return Intl.message(
      'Civil ID must be 12 digits',
      name: 'invalidCivilIdLength',
      desc: '',
      args: [],
    );
  }

  /// `Penalties`
  String get penalties {
    return Intl.message('Penalties', name: 'penalties', desc: '', args: []);
  }

  /// `Selfie`
  String get selfiePenalties {
    return Intl.message('Selfie', name: 'selfiePenalties', desc: '', args: []);
  }

  /// `Penalty Details`
  String get penaltyDetails {
    return Intl.message(
      'Penalty Details',
      name: 'penaltyDetails',
      desc: '',
      args: [],
    );
  }

  /// `Add Penalty`
  String get addPenalty {
    return Intl.message('Add Penalty', name: 'addPenalty', desc: '', args: []);
  }

  /// `Pending`
  String get penaltyStatusPending {
    return Intl.message(
      'Pending',
      name: 'penaltyStatusPending',
      desc: '',
      args: [],
    );
  }

  /// `Approved`
  String get penaltyStatusApproved {
    return Intl.message(
      'Approved',
      name: 'penaltyStatusApproved',
      desc: '',
      args: [],
    );
  }

  /// `Rejected`
  String get penaltyStatusRejected {
    return Intl.message(
      'Rejected',
      name: 'penaltyStatusRejected',
      desc: '',
      args: [],
    );
  }

  /// `Site Penalty Amount`
  String get penaltySiteAmount {
    return Intl.message(
      'Site Penalty Amount',
      name: 'penaltySiteAmount',
      desc: '',
      args: [],
    );
  }

  /// `Company Approved Amount`
  String get penaltyCompanyApprovedAmount {
    return Intl.message(
      'Company Approved Amount',
      name: 'penaltyCompanyApprovedAmount',
      desc: '',
      args: [],
    );
  }

  /// `Comments`
  String get penaltyComments {
    return Intl.message(
      'Comments',
      name: 'penaltyComments',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Amount`
  String get penaltyAmountLabel {
    return Intl.message(
      'Penalty Amount',
      name: 'penaltyAmountLabel',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Information`
  String get penaltyInformation {
    return Intl.message(
      'Penalty Information',
      name: 'penaltyInformation',
      desc: '',
      args: [],
    );
  }

  /// `No penalties found`
  String get noPenaltiesFound {
    return Intl.message(
      'No penalties found',
      name: 'noPenaltiesFound',
      desc: '',
      args: [],
    );
  }

  /// `Penalties will appear here once they are created.`
  String get noPenaltiesFoundDesc {
    return Intl.message(
      'Penalties will appear here once they are created.',
      name: 'noPenaltiesFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Penalty added successfully`
  String get penaltyAddedSuccessfully {
    return Intl.message(
      'Penalty added successfully',
      name: 'penaltyAddedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Penalty approved successfully`
  String get penaltyApprovedSuccessfully {
    return Intl.message(
      'Penalty approved successfully',
      name: 'penaltyApprovedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Penalty rejected successfully`
  String get penaltyRejectedSuccessfully {
    return Intl.message(
      'Penalty rejected successfully',
      name: 'penaltyRejectedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Revoked`
  String get penaltyStatusRevoked {
    return Intl.message(
      'Revoked',
      name: 'penaltyStatusRevoked',
      desc: '',
      args: [],
    );
  }

  /// `Revoke Penalty`
  String get revokePenalty {
    return Intl.message(
      'Revoke Penalty',
      name: 'revokePenalty',
      desc: '',
      args: [],
    );
  }

  /// `Revoke`
  String get revoke {
    return Intl.message('Revoke', name: 'revoke', desc: '', args: []);
  }

  /// `Are you sure you want to revoke this approved penalty? The amount will be removed from salary deductions.`
  String get revokePenaltyConfirm {
    return Intl.message(
      'Are you sure you want to revoke this approved penalty? The amount will be removed from salary deductions.',
      name: 'revokePenaltyConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Revoke Reason`
  String get revokeReason {
    return Intl.message(
      'Revoke Reason',
      name: 'revokeReason',
      desc: '',
      args: [],
    );
  }

  /// `Enter revoke reason`
  String get enterRevokeReason {
    return Intl.message(
      'Enter revoke reason',
      name: 'enterRevokeReason',
      desc: '',
      args: [],
    );
  }

  /// `Revoke reason is required.`
  String get revokeReasonRequired {
    return Intl.message(
      'Revoke reason is required.',
      name: 'revokeReasonRequired',
      desc: '',
      args: [],
    );
  }

  /// `Only digits and special characters are not allowed.`
  String get revokeReasonInvalid {
    return Intl.message(
      'Only digits and special characters are not allowed.',
      name: 'revokeReasonInvalid',
      desc: '',
      args: [],
    );
  }

  /// `Do you want to approve this attendance, or should the previous action apply for this attendance record?`
  String get attendanceFollowupQuestion {
    return Intl.message(
      'Do you want to approve this attendance, or should the previous action apply for this attendance record?',
      name: 'attendanceFollowupQuestion',
      desc: '',
      args: [],
    );
  }

  /// `Do you want to approve this attendance record?`
  String get attendanceApproveOnlyQuestion {
    return Intl.message(
      'Do you want to approve this attendance record?',
      name: 'attendanceApproveOnlyQuestion',
      desc: '',
      args: [],
    );
  }

  /// `Approve this attendance`
  String get approveThisAttendance {
    return Intl.message(
      'Approve this attendance',
      name: 'approveThisAttendance',
      desc: '',
      args: [],
    );
  }

  /// `Keep previous action for this attendance record`
  String get keepPreviousAttendanceAction {
    return Intl.message(
      'Keep previous action for this attendance record',
      name: 'keepPreviousAttendanceAction',
      desc: '',
      args: [],
    );
  }

  /// `Keep previous action ({action}) for this attendance record`
  String keepPreviousAttendanceActionNamed(String action) {
    return Intl.message(
      'Keep previous action ($action) for this attendance record',
      name: 'keepPreviousAttendanceActionNamed',
      desc: '',
      args: [action],
    );
  }

  /// `Please choose whether to approve attendance or keep the previous action.`
  String get attendanceActionRequired {
    return Intl.message(
      'Please choose whether to approve attendance or keep the previous action.',
      name: 'attendanceActionRequired',
      desc: '',
      args: [],
    );
  }

  /// `Penalty revoked successfully`
  String get penaltyRevokedSuccessfully {
    return Intl.message(
      'Penalty revoked successfully',
      name: 'penaltyRevokedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Action revoked`
  String get actionRevokedSuccessfully {
    return Intl.message(
      'Action revoked',
      name: 'actionRevokedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Current final action`
  String get approvalCurrentFinalAction {
    return Intl.message(
      'Current final action',
      name: 'approvalCurrentFinalAction',
      desc: '',
      args: [],
    );
  }

  /// `Replaced by a newer action`
  String get approvalReplacedByNewer {
    return Intl.message(
      'Replaced by a newer action',
      name: 'approvalReplacedByNewer',
      desc: '',
      args: [],
    );
  }

  /// `Revoked`
  String get approvalActionRevoked {
    return Intl.message(
      'Revoked',
      name: 'approvalActionRevoked',
      desc: '',
      args: [],
    );
  }

  /// `Revoke current final action`
  String get approvalRevokeCurrentFinal {
    return Intl.message(
      'Revoke current final action',
      name: 'approvalRevokeCurrentFinal',
      desc: '',
      args: [],
    );
  }

  /// `Revoke Audit Information`
  String get revokeDetails {
    return Intl.message(
      'Revoke Audit Information',
      name: 'revokeDetails',
      desc: '',
      args: [],
    );
  }

  /// `Revoked By`
  String get revokedByLabel {
    return Intl.message(
      'Revoked By',
      name: 'revokedByLabel',
      desc: '',
      args: [],
    );
  }

  /// `Revoked At`
  String get revokedAt {
    return Intl.message('Revoked At', name: 'revokedAt', desc: '', args: []);
  }

  /// `Please select an employee`
  String get penaltyPleaseSelectGuard {
    return Intl.message(
      'Please select an employee',
      name: 'penaltyPleaseSelectGuard',
      desc: '',
      args: [],
    );
  }

  /// `Please enter comments`
  String get penaltyPleaseEnterComments {
    return Intl.message(
      'Please enter comments',
      name: 'penaltyPleaseEnterComments',
      desc: '',
      args: [],
    );
  }

  /// `Please enter penalty amount`
  String get penaltyPleaseEnterAmount {
    return Intl.message(
      'Please enter penalty amount',
      name: 'penaltyPleaseEnterAmount',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a valid numeric amount`
  String get penaltyEnterValidAmount {
    return Intl.message(
      'Please enter a valid numeric amount',
      name: 'penaltyEnterValidAmount',
      desc: '',
      args: [],
    );
  }

  /// `Amount must be a positive number`
  String get penaltyEnterValidPositiveAmount {
    return Intl.message(
      'Amount must be a positive number',
      name: 'penaltyEnterValidPositiveAmount',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Options`
  String get penaltyOptions {
    return Intl.message(
      'Penalty Options',
      name: 'penaltyOptions',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Option`
  String get penaltyOption {
    return Intl.message(
      'Penalty Option',
      name: 'penaltyOption',
      desc: '',
      args: [],
    );
  }

  /// `Select a penalty option...`
  String get selectPenaltyOption {
    return Intl.message(
      'Select a penalty option...',
      name: 'selectPenaltyOption',
      desc: '',
      args: [],
    );
  }

  /// `Please select a penalty option`
  String get penaltyPleaseSelectOption {
    return Intl.message(
      'Please select a penalty option',
      name: 'penaltyPleaseSelectOption',
      desc: '',
      args: [],
    );
  }

  /// `Add Penalty Option`
  String get addPenaltyOption {
    return Intl.message(
      'Add Penalty Option',
      name: 'addPenaltyOption',
      desc: '',
      args: [],
    );
  }

  /// `Edit Penalty Option`
  String get editPenaltyOption {
    return Intl.message(
      'Edit Penalty Option',
      name: 'editPenaltyOption',
      desc: '',
      args: [],
    );
  }

  /// `View Penalty Option`
  String get viewPenaltyOption {
    return Intl.message(
      'View Penalty Option',
      name: 'viewPenaltyOption',
      desc: '',
      args: [],
    );
  }

  /// `Amount`
  String get penaltyOptionAmount {
    return Intl.message(
      'Amount',
      name: 'penaltyOptionAmount',
      desc: '',
      args: [],
    );
  }

  /// `Enter amount`
  String get enterPenaltyAmount {
    return Intl.message(
      'Enter amount',
      name: 'enterPenaltyAmount',
      desc: '',
      args: [],
    );
  }

  /// `Enter penalty option ({lang})`
  String enterPenaltyOptionName(String lang) {
    return Intl.message(
      'Enter penalty option ($lang)',
      name: 'enterPenaltyOptionName',
      desc: '',
      args: [lang],
    );
  }

  /// `Penalty option is required in {lang}`
  String penaltyOptionNameRequired(String lang) {
    return Intl.message(
      'Penalty option is required in $lang',
      name: 'penaltyOptionNameRequired',
      desc: '',
      args: [lang],
    );
  }

  /// `Penalty option in {lang} must be at least 2 characters`
  String penaltyOptionNameMinLength(String lang) {
    return Intl.message(
      'Penalty option in $lang must be at least 2 characters',
      name: 'penaltyOptionNameMinLength',
      desc: '',
      args: [lang],
    );
  }

  /// `Penalty option in {lang} cannot exceed 150 characters`
  String penaltyOptionNameMaxLength(String lang) {
    return Intl.message(
      'Penalty option in $lang cannot exceed 150 characters',
      name: 'penaltyOptionNameMaxLength',
      desc: '',
      args: [lang],
    );
  }

  /// `No penalty options found`
  String get noPenaltyOptionsFound {
    return Intl.message(
      'No penalty options found',
      name: 'noPenaltyOptionsFound',
      desc: '',
      args: [],
    );
  }

  /// `Add a penalty option to get started.`
  String get noPenaltyOptionsFoundDesc {
    return Intl.message(
      'Add a penalty option to get started.',
      name: 'noPenaltyOptionsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Penalty option created successfully`
  String get penaltyOptionCreatedSuccessfully {
    return Intl.message(
      'Penalty option created successfully',
      name: 'penaltyOptionCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Penalty option updated successfully`
  String get penaltyOptionUpdatedSuccessfully {
    return Intl.message(
      'Penalty option updated successfully',
      name: 'penaltyOptionUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Penalty option deleted successfully`
  String get penaltyOptionDeletedSuccessfully {
    return Intl.message(
      'Penalty option deleted successfully',
      name: 'penaltyOptionDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to delete this penalty option?`
  String get penaltyOptionDeleteDesc {
    return Intl.message(
      'Are you sure you want to delete this penalty option?',
      name: 'penaltyOptionDeleteDesc',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Penalty Option`
  String get penaltyOptionInactiveTitle {
    return Intl.message(
      'Inactive Penalty Option',
      name: 'penaltyOptionInactiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Active Penalty Option`
  String get penaltyOptionActiveTitle {
    return Intl.message(
      'Active Penalty Option',
      name: 'penaltyOptionActiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to inactive this penalty option?`
  String get penaltyOptionInactiveDesc {
    return Intl.message(
      'Are you sure you want to inactive this penalty option?',
      name: 'penaltyOptionInactiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to active this penalty option?`
  String get penaltyOptionActiveDesc {
    return Intl.message(
      'Are you sure you want to active this penalty option?',
      name: 'penaltyOptionActiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Created By`
  String get createdByLabel {
    return Intl.message(
      'Created By',
      name: 'createdByLabel',
      desc: '',
      args: [],
    );
  }

  /// `Enter reject reason`
  String get enterRejectReason {
    return Intl.message(
      'Enter reject reason',
      name: 'enterRejectReason',
      desc: '',
      args: [],
    );
  }

  /// `Date`
  String get manualEntryCardDate {
    return Intl.message(
      'Date',
      name: 'manualEntryCardDate',
      desc: '',
      args: [],
    );
  }

  /// `Shift Time`
  String get manualEntryCardShiftTime {
    return Intl.message(
      'Shift Time',
      name: 'manualEntryCardShiftTime',
      desc: '',
      args: [],
    );
  }

  /// `Request Time`
  String get manualEntryCardRequestTime {
    return Intl.message(
      'Request Time',
      name: 'manualEntryCardRequestTime',
      desc: '',
      args: [],
    );
  }

  /// `Session time`
  String get manualEntryCardSessionTime {
    return Intl.message(
      'Session time',
      name: 'manualEntryCardSessionTime',
      desc: '',
      args: [],
    );
  }

  /// `Entry Action`
  String get manualEntryCardEntryAction {
    return Intl.message(
      'Entry Action',
      name: 'manualEntryCardEntryAction',
      desc: '',
      args: [],
    );
  }

  /// `Visitor Pass QR`
  String get visitorPassQrTitle {
    return Intl.message(
      'Visitor Pass QR',
      name: 'visitorPassQrTitle',
      desc: '',
      args: [],
    );
  }

  /// `Security employees scan this QR Code to record entry, check-in, or track locations.`
  String get visitorPassQrScanDesc {
    return Intl.message(
      'Security employees scan this QR Code to record entry, check-in, or track locations.',
      name: 'visitorPassQrScanDesc',
      desc: '',
      args: [],
    );
  }

  /// `Tap to show / hide QR code`
  String get tapToShowHideQr {
    return Intl.message(
      'Tap to show / hide QR code',
      name: 'tapToShowHideQr',
      desc: '',
      args: [],
    );
  }

  /// `Scan History`
  String get scanHistoryTitle {
    return Intl.message(
      'Scan History',
      name: 'scanHistoryTitle',
      desc: '',
      args: [],
    );
  }

  /// `No scan history available`
  String get noScanHistoryAvailable {
    return Intl.message(
      'No scan history available',
      name: 'noScanHistoryAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Scanned by: {name}`
  String scannedBy(Object name) {
    return Intl.message(
      'Scanned by: $name',
      name: 'scannedBy',
      desc: '',
      args: [name],
    );
  }

  /// `Uploaded Document`
  String get uploadedDocument {
    return Intl.message(
      'Uploaded Document',
      name: 'uploadedDocument',
      desc: '',
      args: [],
    );
  }

  /// `Visitor Document`
  String get visitorDocument {
    return Intl.message(
      'Visitor Document',
      name: 'visitorDocument',
      desc: '',
      args: [],
    );
  }

  /// `Tap to view document`
  String get tapToViewDocument {
    return Intl.message(
      'Tap to view document',
      name: 'tapToViewDocument',
      desc: '',
      args: [],
    );
  }

  /// `Plate Number`
  String get plateNumber {
    return Intl.message(
      'Plate Number',
      name: 'plateNumber',
      desc: '',
      args: [],
    );
  }

  /// `You must check in first before you can add a visitor entry.`
  String get youMustCheckInFirstBeforeYouCanAddA {
    return Intl.message(
      'You must check in first before you can add a visitor entry.',
      name: 'youMustCheckInFirstBeforeYouCanAddA',
      desc: '',
      args: [],
    );
  }

  /// `This complaint has been closed`
  String get complaintClosedMessage {
    return Intl.message(
      'This complaint has been closed',
      name: 'complaintClosedMessage',
      desc: '',
      args: [],
    );
  }

  /// `On Time Guards`
  String get onTimeGuards {
    return Intl.message(
      'On Time Guards',
      name: 'onTimeGuards',
      desc: '',
      args: [],
    );
  }

  /// `Late check-ins`
  String get lateCheckins {
    return Intl.message(
      'Late check-ins',
      name: 'lateCheckins',
      desc: '',
      args: [],
    );
  }

  /// `Select Status`
  String get attendanceFilterStatus {
    return Intl.message(
      'Select Status',
      name: 'attendanceFilterStatus',
      desc: '',
      args: [],
    );
  }

  /// `Selfie Reminder Settings`
  String get selfieReminderSettings {
    return Intl.message(
      'Selfie Reminder Settings',
      name: 'selfieReminderSettings',
      desc: '',
      args: [],
    );
  }

  /// `Company Default Settings`
  String get companyDefaultSettings {
    return Intl.message(
      'Company Default Settings',
      name: 'companyDefaultSettings',
      desc: '',
      args: [],
    );
  }

  /// `Site Override Settings`
  String get siteOverrideSettings {
    return Intl.message(
      'Site Override Settings',
      name: 'siteOverrideSettings',
      desc: '',
      args: [],
    );
  }

  /// `Enable Selfie Reminders`
  String get enableSelfieReminders {
    return Intl.message(
      'Enable Selfie Reminders',
      name: 'enableSelfieReminders',
      desc: '',
      args: [],
    );
  }

  /// `When enabled, guards will receive random mid-shift selfie reminders during their shifts.`
  String get enableSelfieRemindersDesc {
    return Intl.message(
      'When enabled, guards will receive random mid-shift selfie reminders during their shifts.',
      name: 'enableSelfieRemindersDesc',
      desc: '',
      args: [],
    );
  }

  /// `Reminder Count`
  String get reminderCount {
    return Intl.message(
      'Reminder Count',
      name: 'reminderCount',
      desc: '',
      args: [],
    );
  }

  /// `Number of selfie reminders per shift (1-20).`
  String get reminderCountDesc {
    return Intl.message(
      'Number of selfie reminders per shift (1-20).',
      name: 'reminderCountDesc',
      desc: '',
      args: [],
    );
  }

  /// `Action Timeout (Minutes)`
  String get selfieActionTimeoutMinutes {
    return Intl.message(
      'Action Timeout (Minutes)',
      name: 'selfieActionTimeoutMinutes',
      desc: '',
      args: [],
    );
  }

  /// `Minutes a guard has to upload a selfie after receiving a reminder (3-120).`
  String get selfieActionTimeoutDesc {
    return Intl.message(
      'Minutes a guard has to upload a selfie after receiving a reminder (3-120).',
      name: 'selfieActionTimeoutDesc',
      desc: '',
      args: [],
    );
  }

  /// `Upload After Warning (Minutes)`
  String get selfieWarningUploadMinutes {
    return Intl.message(
      'Upload After Warning (Minutes)',
      name: 'selfieWarningUploadMinutes',
      desc: '',
      args: [],
    );
  }

  /// `Minutes allowed to upload a selfie after the warning notification (3-120 when enabled).`
  String get selfieWarningUploadDesc {
    return Intl.message(
      'Minutes allowed to upload a selfie after the warning notification (3-120 when enabled).',
      name: 'selfieWarningUploadDesc',
      desc: '',
      args: [],
    );
  }

  /// `Resend Wait (Minutes)`
  String get selfieResendCooldownMinutes {
    return Intl.message(
      'Resend Wait (Minutes)',
      name: 'selfieResendCooldownMinutes',
      desc: '',
      args: [],
    );
  }

  /// `After company or site supervisor sends a reminder, they can send again only after this many minutes (1-1440).`
  String get selfieResendCooldownDesc {
    return Intl.message(
      'After company or site supervisor sends a reminder, they can send again only after this many minutes (1-1440).',
      name: 'selfieResendCooldownDesc',
      desc: '',
      args: [],
    );
  }

  /// `Configure specific selfie reminder settings for individual sites. Sites without overrides will use company default settings.`
  String get siteOverrideSettingsDesc {
    return Intl.message(
      'Configure specific selfie reminder settings for individual sites. Sites without overrides will use company default settings.',
      name: 'siteOverrideSettingsDesc',
      desc: '',
      args: [],
    );
  }

  /// `No site overrides configured.`
  String get noSiteOverridesConfigured {
    return Intl.message(
      'No site overrides configured.',
      name: 'noSiteOverridesConfigured',
      desc: '',
      args: [],
    );
  }

  /// `All sites use company default settings.`
  String get allSitesUseCompanyDefault {
    return Intl.message(
      'All sites use company default settings.',
      name: 'allSitesUseCompanyDefault',
      desc: '',
      args: [],
    );
  }

  /// `Delete Site Override`
  String get deleteSiteOverride {
    return Intl.message(
      'Delete Site Override',
      name: 'deleteSiteOverride',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to delete this site override?`
  String get confirmDeleteSiteOverride {
    return Intl.message(
      'Are you sure you want to delete this site override?',
      name: 'confirmDeleteSiteOverride',
      desc: '',
      args: [],
    );
  }

  /// `Unknown Site`
  String get unknownSite {
    return Intl.message(
      'Unknown Site',
      name: 'unknownSite',
      desc: '',
      args: [],
    );
  }

  /// `No Record Found`
  String get noRecordFound {
    return Intl.message(
      'No Record Found',
      name: 'noRecordFound',
      desc: '',
      args: [],
    );
  }

  /// `There are no missed selfie actions available.`
  String get noMissedSelfieActionsAvailable {
    return Intl.message(
      'There are no missed selfie actions available.',
      name: 'noMissedSelfieActionsAvailable',
      desc: '',
      args: [],
    );
  }

  /// `Sent At`
  String get sentAt {
    return Intl.message('Sent At', name: 'sentAt', desc: '', args: []);
  }

  /// `Deadline`
  String get deadline {
    return Intl.message('Deadline', name: 'deadline', desc: '', args: []);
  }

  /// `Send Selfie Reminder`
  String get sendSelfieReminderTooltip {
    return Intl.message(
      'Send Selfie Reminder',
      name: 'sendSelfieReminderTooltip',
      desc: '',
      args: [],
    );
  }

  /// `Send selfie reminder?`
  String get sendSelfieReminderTitle {
    return Intl.message(
      'Send selfie reminder?',
      name: 'sendSelfieReminderTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to send a selfie reminder to {name}?`
  String sendSelfieReminderDescription(Object name) {
    return Intl.message(
      'Are you sure you want to send a selfie reminder to $name?',
      name: 'sendSelfieReminderDescription',
      desc: '',
      args: [name],
    );
  }

  /// `Selfie reminder sent to {name}`
  String selfieReminderSentTo(Object name) {
    return Intl.message(
      'Selfie reminder sent to $name',
      name: 'selfieReminderSentTo',
      desc: '',
      args: [name],
    );
  }

  /// `Scheduled`
  String get scheduled {
    return Intl.message('Scheduled', name: 'scheduled', desc: '', args: []);
  }

  /// `Manual`
  String get manual {
    return Intl.message('Manual', name: 'manual', desc: '', args: []);
  }

  /// `All selfie reminders ({count})`
  String allSelfieRemindersCount(Object count) {
    return Intl.message(
      'All selfie reminders ($count)',
      name: 'allSelfieRemindersCount',
      desc: '',
      args: [count],
    );
  }

  /// `Reminder #{count}`
  String reminderNumber(Object count) {
    return Intl.message(
      'Reminder #$count',
      name: 'reminderNumber',
      desc: '',
      args: [count],
    );
  }

  /// `REMINDER SENT`
  String get reminderSentStatus {
    return Intl.message(
      'REMINDER SENT',
      name: 'reminderSentStatus',
      desc: '',
      args: [],
    );
  }

  /// `UPLOADED`
  String get uploadedStatus {
    return Intl.message('UPLOADED', name: 'uploadedStatus', desc: '', args: []);
  }

  /// `Unknown Guard`
  String get unknownGuard {
    return Intl.message(
      'Unknown Guard',
      name: 'unknownGuard',
      desc: '',
      args: [],
    );
  }

  /// `Reset`
  String get reset {
    return Intl.message('Reset', name: 'reset', desc: '', args: []);
  }

  /// `Pass ID`
  String get passIdLabel {
    return Intl.message('Pass ID', name: 'passIdLabel', desc: '', args: []);
  }

  /// `Duty Information`
  String get dutyInformation {
    return Intl.message(
      'Duty Information',
      name: 'dutyInformation',
      desc: '',
      args: [],
    );
  }

  /// `Crop Image`
  String get cropImageTitle {
    return Intl.message(
      'Crop Image',
      name: 'cropImageTitle',
      desc: '',
      args: [],
    );
  }

  /// `Repeat On`
  String get repeatOn {
    return Intl.message('Repeat On', name: 'repeatOn', desc: '', args: []);
  }

  /// `Assignee Type`
  String get assigneeType {
    return Intl.message(
      'Assignee Type',
      name: 'assigneeType',
      desc: '',
      args: [],
    );
  }

  /// `Select assignee type`
  String get selectAssigneeType {
    return Intl.message(
      'Select assignee type',
      name: 'selectAssigneeType',
      desc: '',
      args: [],
    );
  }

  /// `Priority`
  String get priority {
    return Intl.message('Priority', name: 'priority', desc: '', args: []);
  }

  /// `Select priority`
  String get selectPriority {
    return Intl.message(
      'Select priority',
      name: 'selectPriority',
      desc: '',
      args: [],
    );
  }

  /// `Enter kilometers`
  String get enterKilometers {
    return Intl.message(
      'Enter kilometers',
      name: 'enterKilometers',
      desc: '',
      args: [],
    );
  }

  /// `Please enter overTime hours`
  String get pleaseEnterOverTimeHours {
    return Intl.message(
      'Please enter overTime hours',
      name: 'pleaseEnterOverTimeHours',
      desc: '',
      args: [],
    );
  }

  /// `Approve Request`
  String get approveRequest {
    return Intl.message(
      'Approve Request',
      name: 'approveRequest',
      desc: '',
      args: [],
    );
  }

  /// `Please select both Check-In and Check-Out times`
  String get pleaseSelectBothCheckInAndCheckOutTimes {
    return Intl.message(
      'Please select both Check-In and Check-Out times',
      name: 'pleaseSelectBothCheckInAndCheckOutTimes',
      desc: '',
      args: [],
    );
  }

  /// `Existing Actions Found`
  String get existingActionsFound {
    return Intl.message(
      'Existing Actions Found',
      name: 'existingActionsFound',
      desc: '',
      args: [],
    );
  }

  /// `No attendance records found`
  String get noAttendanceRecordsFound {
    return Intl.message(
      'No attendance records found',
      name: 'noAttendanceRecordsFound',
      desc: '',
      args: [],
    );
  }

  /// `Enter amount`
  String get enterAmount {
    return Intl.message(
      'Enter amount',
      name: 'enterAmount',
      desc: '',
      args: [],
    );
  }

  /// `Please active Shifting to delete.`
  String get pleaseActiveShiftingToDelete {
    return Intl.message(
      'Please active Shifting to delete.',
      name: 'pleaseActiveShiftingToDelete',
      desc: '',
      args: [],
    );
  }

  /// `Review Request`
  String get reviewRequest {
    return Intl.message(
      'Review Request',
      name: 'reviewRequest',
      desc: '',
      args: [],
    );
  }

  /// `Retry`
  String get retry {
    return Intl.message('Retry', name: 'retry', desc: '', args: []);
  }

  /// `Allowed Radius (km)`
  String get allowedRadiusLabel {
    return Intl.message(
      'Allowed Radius (km)',
      name: 'allowedRadiusLabel',
      desc: '',
      args: [],
    );
  }

  /// `Distance from the site center in kilometers (required). Valid range: 0.001 km to 100 km.`
  String get radiusDistanceDescription {
    return Intl.message(
      'Distance from the site center in kilometers (required). Valid range: 0.001 km to 100 km.',
      name: 'radiusDistanceDescription',
      desc: '',
      args: [],
    );
  }

  /// `Select All`
  String get selectAll {
    return Intl.message('Select All', name: 'selectAll', desc: '', args: []);
  }

  /// `Assigned`
  String get assigned {
    return Intl.message('Assigned', name: 'assigned', desc: '', args: []);
  }

  /// `File downloaded successfully.`
  String get fileDownloadedSuccessfully {
    return Intl.message(
      'File downloaded successfully.',
      name: 'fileDownloadedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Open`
  String get open {
    return Intl.message('Open', name: 'open', desc: '', args: []);
  }

  /// `Reschedule`
  String get reschedule {
    return Intl.message('Reschedule', name: 'reschedule', desc: '', args: []);
  }

  /// `Rescheduled Reason`
  String get rescheduledReason {
    return Intl.message(
      'Rescheduled Reason',
      name: 'rescheduledReason',
      desc: '',
      args: [],
    );
  }

  /// `Please enter rescheduled reason`
  String get pleaseEnterRescheduledReason {
    return Intl.message(
      'Please enter rescheduled reason',
      name: 'pleaseEnterRescheduledReason',
      desc: '',
      args: [],
    );
  }

  /// `Pending Task Images`
  String get pendingTaskImages {
    return Intl.message(
      'Pending Task Images',
      name: 'pendingTaskImages',
      desc: '',
      args: [],
    );
  }

  /// `In Progress Task Images`
  String get inProgressTaskImages {
    return Intl.message(
      'In Progress Task Images',
      name: 'inProgressTaskImages',
      desc: '',
      args: [],
    );
  }

  /// `Completed Task Images`
  String get completedTaskImages {
    return Intl.message(
      'Completed Task Images',
      name: 'completedTaskImages',
      desc: '',
      args: [],
    );
  }

  /// `Cancelled Task Images`
  String get cancelledTaskImages {
    return Intl.message(
      'Cancelled Task Images',
      name: 'cancelledTaskImages',
      desc: '',
      args: [],
    );
  }

  /// `Rescheduled Task Images`
  String get rescheduledTaskImages {
    return Intl.message(
      'Rescheduled Task Images',
      name: 'rescheduledTaskImages',
      desc: '',
      args: [],
    );
  }

  /// `Site QR Code`
  String get siteQrCode {
    return Intl.message('Site QR Code', name: 'siteQrCode', desc: '', args: []);
  }

  /// `Attendance edited`
  String get manualEntryAttendanceEdited {
    return Intl.message(
      'Attendance edited',
      name: 'manualEntryAttendanceEdited',
      desc: '',
      args: [],
    );
  }

  /// `Edit Check-in`
  String get editCheckIn {
    return Intl.message(
      'Edit Check-in',
      name: 'editCheckIn',
      desc: '',
      args: [],
    );
  }

  /// `Edit Check-out`
  String get editCheckOut {
    return Intl.message(
      'Edit Check-out',
      name: 'editCheckOut',
      desc: '',
      args: [],
    );
  }

  /// `Edit Attendance`
  String get editAttendance {
    return Intl.message(
      'Edit Attendance',
      name: 'editAttendance',
      desc: '',
      args: [],
    );
  }

  /// `The company approved this request with a different action than the site requested.`
  String get manualEntryActionCompareText {
    return Intl.message(
      'The company approved this request with a different action than the site requested.',
      name: 'manualEntryActionCompareText',
      desc: '',
      args: [],
    );
  }

  /// `Site requested`
  String get siteRequested {
    return Intl.message(
      'Site requested',
      name: 'siteRequested',
      desc: '',
      args: [],
    );
  }

  /// `Company applied`
  String get companyApplied {
    return Intl.message(
      'Company applied',
      name: 'companyApplied',
      desc: '',
      args: [],
    );
  }

  /// `SITE REQUESTED`
  String get siteRequestedUpper {
    return Intl.message(
      'SITE REQUESTED',
      name: 'siteRequestedUpper',
      desc: '',
      args: [],
    );
  }

  /// `COMPANY APPLIED`
  String get companyAppliedUpper {
    return Intl.message(
      'COMPANY APPLIED',
      name: 'companyAppliedUpper',
      desc: '',
      args: [],
    );
  }

  /// `Request Details`
  String get requestDetails {
    return Intl.message(
      'Request Details',
      name: 'requestDetails',
      desc: '',
      args: [],
    );
  }

  /// `Download QR Code`
  String get downloadQrCode {
    return Intl.message(
      'Download QR Code',
      name: 'downloadQrCode',
      desc: '',
      args: [],
    );
  }

  /// `Regenerate QR`
  String get regenerateQr {
    return Intl.message(
      'Regenerate QR',
      name: 'regenerateQr',
      desc: '',
      args: [],
    );
  }

  /// `GENERATED AT`
  String get generatedAt {
    return Intl.message(
      'GENERATED AT',
      name: 'generatedAt',
      desc: '',
      args: [],
    );
  }

  /// `Regenerating the QR code will immediately invalidate the current code. Guards will need to scan the new code.`
  String get regenerateQrWarning {
    return Intl.message(
      'Regenerating the QR code will immediately invalidate the current code. Guards will need to scan the new code.',
      name: 'regenerateQrWarning',
      desc: '',
      args: [],
    );
  }

  /// `Regenerate Site QR Code`
  String get regenerateQrConfirmTitle {
    return Intl.message(
      'Regenerate Site QR Code',
      name: 'regenerateQrConfirmTitle',
      desc: '',
      args: [],
    );
  }

  /// `QR Code regenerated successfully.`
  String get qrRegeneratedSuccess {
    return Intl.message(
      'QR Code regenerated successfully.',
      name: 'qrRegeneratedSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Employee Requests`
  String get employeeRequests {
    return Intl.message(
      'Employee Requests',
      name: 'employeeRequests',
      desc: '',
      args: [],
    );
  }

  /// `Rescheduled`
  String get rescheduled {
    return Intl.message('Rescheduled', name: 'rescheduled', desc: '', args: []);
  }

  /// `Status History`
  String get statusHistory {
    return Intl.message(
      'Status History',
      name: 'statusHistory',
      desc: '',
      args: [],
    );
  }

  /// `Attempt History`
  String get attemptHistory {
    return Intl.message(
      'Attempt History',
      name: 'attemptHistory',
      desc: '',
      args: [],
    );
  }

  /// `{count} Attempt`
  String attemptCountItem(Object count) {
    return Intl.message(
      '$count Attempt',
      name: 'attemptCountItem',
      desc: '',
      args: [count],
    );
  }

  /// `Task Images`
  String get taskImages {
    return Intl.message('Task Images', name: 'taskImages', desc: '', args: []);
  }

  /// `Auto Check-out`
  String get autoCheckOut {
    return Intl.message(
      'Auto Check-out',
      name: 'autoCheckOut',
      desc: '',
      args: [],
    );
  }

  /// `AUTO CHECK-OUT`
  String get autoCheckOutUpper {
    return Intl.message(
      'AUTO CHECK-OUT',
      name: 'autoCheckOutUpper',
      desc: '',
      args: [],
    );
  }

  /// `Document Expiry Reminder`
  String get documentExpiryReminder {
    return Intl.message(
      'Document Expiry Reminder',
      name: 'documentExpiryReminder',
      desc: '',
      args: [],
    );
  }

  /// `Document Expired Reminder`
  String get documentExpiredReminder {
    return Intl.message(
      'Document Expired Reminder',
      name: 'documentExpiredReminder',
      desc: '',
      args: [],
    );
  }

  /// `Local Download`
  String get localDownload {
    return Intl.message(
      'Local Download',
      name: 'localDownload',
      desc: '',
      args: [],
    );
  }

  /// `Salary Revision`
  String get salaryRevision {
    return Intl.message(
      'Salary Revision',
      name: 'salaryRevision',
      desc: '',
      args: [],
    );
  }

  /// `Current Salary`
  String get currentSalary {
    return Intl.message(
      'Current Salary',
      name: 'currentSalary',
      desc: '',
      args: [],
    );
  }

  /// `{fieldName} is required`
  String errorExpiryDateRequired(String fieldName) {
    return Intl.message(
      '$fieldName is required',
      name: 'errorExpiryDateRequired',
      desc: '',
      args: [fieldName],
    );
  }

  /// `{fieldName} must be today or later`
  String errorExpiryDatePastDate(String fieldName) {
    return Intl.message(
      '$fieldName must be today or later',
      name: 'errorExpiryDatePastDate',
      desc: '',
      args: [fieldName],
    );
  }

  /// `Policy`
  String get policy {
    return Intl.message('Policy', name: 'policy', desc: '', args: []);
  }

  /// `My Policy`
  String get myPolicy {
    return Intl.message('My Policy', name: 'myPolicy', desc: '', args: []);
  }

  /// `Create Policy`
  String get createPolicy {
    return Intl.message(
      'Create Policy',
      name: 'createPolicy',
      desc: '',
      args: [],
    );
  }

  /// `Edit Policy`
  String get editPolicy {
    return Intl.message('Edit Policy', name: 'editPolicy', desc: '', args: []);
  }

  /// `No policy list found!`
  String get noPolicyFound {
    return Intl.message(
      'No policy list found!',
      name: 'noPolicyFound',
      desc: '',
      args: [],
    );
  }

  /// `Add policy using the bottom right button`
  String get addPolicyText {
    return Intl.message(
      'Add policy using the bottom right button',
      name: 'addPolicyText',
      desc: '',
      args: [],
    );
  }

  /// `No policies have been assigned to you yet.`
  String get noPolicyAssigned {
    return Intl.message(
      'No policies have been assigned to you yet.',
      name: 'noPolicyAssigned',
      desc: '',
      args: [],
    );
  }

  /// `Policy created successfully.`
  String get policyCreatedSuccessfully {
    return Intl.message(
      'Policy created successfully.',
      name: 'policyCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Policy updated successfully.`
  String get policyUpdatedSuccessfully {
    return Intl.message(
      'Policy updated successfully.',
      name: 'policyUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Policy deleted successfully.`
  String get policyDeletedSuccessfully {
    return Intl.message(
      'Policy deleted successfully.',
      name: 'policyDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Visible To`
  String get visibleTo {
    return Intl.message('Visible To', name: 'visibleTo', desc: '', args: []);
  }

  /// `Select visible to`
  String get selectVisibleTo {
    return Intl.message(
      'Select visible to',
      name: 'selectVisibleTo',
      desc: '',
      args: [],
    );
  }

  /// `Updated successfully.`
  String get updatedSuccessfully {
    return Intl.message(
      'Updated successfully.',
      name: 'updatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Created successfully.`
  String get createdSuccessfully {
    return Intl.message(
      'Created successfully.',
      name: 'createdSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Deleted successfully.`
  String get deletedSuccessfully {
    return Intl.message(
      'Deleted successfully.',
      name: 'deletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Template`
  String get template {
    return Intl.message('Template', name: 'template', desc: '', args: []);
  }

  /// `Company`
  String get company {
    return Intl.message('Company', name: 'company', desc: '', args: []);
  }

  /// `Policy Template`
  String get policyTemplate {
    return Intl.message(
      'Policy Template',
      name: 'policyTemplate',
      desc: '',
      args: [],
    );
  }

  /// `Select Policy Template`
  String get selectPolicyTemplate {
    return Intl.message(
      'Select Policy Template',
      name: 'selectPolicyTemplate',
      desc: '',
      args: [],
    );
  }

  /// `Visible To is required`
  String get visibleToIsRequired {
    return Intl.message(
      'Visible To is required',
      name: 'visibleToIsRequired',
      desc: '',
      args: [],
    );
  }

  /// `Role is required`
  String get roleIsRequired {
    return Intl.message(
      'Role is required',
      name: 'roleIsRequired',
      desc: '',
      args: [],
    );
  }

  /// `(All languages required)`
  String get allLanguagesRequiredHint {
    return Intl.message(
      '(All languages required)',
      name: 'allLanguagesRequiredHint',
      desc: '',
      args: [],
    );
  }

  /// `Enter title ({lang})`
  String enterTitleParam(String lang) {
    return Intl.message(
      'Enter title ($lang)',
      name: 'enterTitleParam',
      desc: '',
      args: [lang],
    );
  }

  /// `Enter description ({lang})`
  String enterDescriptionParam(String lang) {
    return Intl.message(
      'Enter description ($lang)',
      name: 'enterDescriptionParam',
      desc: '',
      args: [lang],
    );
  }

  /// `Title ({lang}) is required`
  String titleRequiredParam(String lang) {
    return Intl.message(
      'Title ($lang) is required',
      name: 'titleRequiredParam',
      desc: '',
      args: [lang],
    );
  }

  /// `Title ({lang}) must be at least 5 characters`
  String titleMinLengthParam(String lang) {
    return Intl.message(
      'Title ($lang) must be at least 5 characters',
      name: 'titleMinLengthParam',
      desc: '',
      args: [lang],
    );
  }

  /// `Description ({lang}) is required`
  String descriptionRequiredParam(String lang) {
    return Intl.message(
      'Description ($lang) is required',
      name: 'descriptionRequiredParam',
      desc: '',
      args: [lang],
    );
  }

  /// `Description ({lang}) must be at least 15 characters`
  String descriptionMinLengthParam(String lang) {
    return Intl.message(
      'Description ($lang) must be at least 15 characters',
      name: 'descriptionMinLengthParam',
      desc: '',
      args: [lang],
    );
  }

  /// `Incident reports will be displayed once they are generated by an employee.`
  String get incidentReportsEmptyViewDesc {
    return Intl.message(
      'Incident reports will be displayed once they are generated by an employee.',
      name: 'incidentReportsEmptyViewDesc',
      desc: '',
      args: [],
    );
  }

  /// `Comments must be at least 5 characters.`
  String get penaltyCommentsMinLength {
    return Intl.message(
      'Comments must be at least 5 characters.',
      name: 'penaltyCommentsMinLength',
      desc: '',
      args: [],
    );
  }

  /// `Cancel manual entry request?`
  String get cancelManualEntryRequestTitle {
    return Intl.message(
      'Cancel manual entry request?',
      name: 'cancelManualEntryRequestTitle',
      desc: '',
      args: [],
    );
  }

  /// `This will withdraw your pending request. Company approval is not required.`
  String get cancelManualEntryRequestDesc {
    return Intl.message(
      'This will withdraw your pending request. Company approval is not required.',
      name: 'cancelManualEntryRequestDesc',
      desc: '',
      args: [],
    );
  }

  /// `Manual entry request cancelled successfully.`
  String get manualEntryCancelledSuccess {
    return Intl.message(
      'Manual entry request cancelled successfully.',
      name: 'manualEntryCancelledSuccess',
      desc: '',
      args: [],
    );
  }

  /// `Select sites`
  String get selectSites {
    return Intl.message(
      'Select sites',
      name: 'selectSites',
      desc: '',
      args: [],
    );
  }

  /// `Select sites*`
  String get selectSitesRequired {
    return Intl.message(
      'Select sites*',
      name: 'selectSitesRequired',
      desc: '',
      args: [],
    );
  }

  /// `Select Employees`
  String get selectEmployees {
    return Intl.message(
      'Select Employees',
      name: 'selectEmployees',
      desc: '',
      args: [],
    );
  }

  /// `Select Employees*`
  String get selectEmployeesRequired {
    return Intl.message(
      'Select Employees*',
      name: 'selectEmployeesRequired',
      desc: '',
      args: [],
    );
  }

  /// `Visible To *`
  String get visibleToRequired {
    return Intl.message(
      'Visible To *',
      name: 'visibleToRequired',
      desc: '',
      args: [],
    );
  }

  /// `Title and description are required for all languages (EN, AR, HI, UR). Each recipient receives content in their preferred language.`
  String get sendNotificationMultiLangHint {
    return Intl.message(
      'Title and description are required for all languages (EN, AR, HI, UR). Each recipient receives content in their preferred language.',
      name: 'sendNotificationMultiLangHint',
      desc: '',
      args: [],
    );
  }

  /// `User Information`
  String get userInformation {
    return Intl.message(
      'User Information',
      name: 'userInformation',
      desc: '',
      args: [],
    );
  }

  /// `Leave Information`
  String get leaveInformation {
    return Intl.message(
      'Leave Information',
      name: 'leaveInformation',
      desc: '',
      args: [],
    );
  }

  /// `USER NAME`
  String get userNameLabel {
    return Intl.message('USER NAME', name: 'userNameLabel', desc: '', args: []);
  }

  /// `USER EMAIL`
  String get userEmailLabel {
    return Intl.message(
      'USER EMAIL',
      name: 'userEmailLabel',
      desc: '',
      args: [],
    );
  }

  /// `LEAVE STATUS`
  String get leaveStatusLabel {
    return Intl.message(
      'LEAVE STATUS',
      name: 'leaveStatusLabel',
      desc: '',
      args: [],
    );
  }

  /// `LEAVE TYPE`
  String get leaveTypeLabel {
    return Intl.message(
      'LEAVE TYPE',
      name: 'leaveTypeLabel',
      desc: '',
      args: [],
    );
  }

  /// `APPLIED BY`
  String get appliedByLabel {
    return Intl.message(
      'APPLIED BY',
      name: 'appliedByLabel',
      desc: '',
      args: [],
    );
  }

  /// `APPLIED BY ROLE`
  String get appliedByRoleLabel {
    return Intl.message(
      'APPLIED BY ROLE',
      name: 'appliedByRoleLabel',
      desc: '',
      args: [],
    );
  }

  /// `DURATION`
  String get durationLabel {
    return Intl.message('DURATION', name: 'durationLabel', desc: '', args: []);
  }

  /// `TOTAL DAYS`
  String get totalDaysLabel {
    return Intl.message(
      'TOTAL DAYS',
      name: 'totalDaysLabel',
      desc: '',
      args: [],
    );
  }

  /// `APPLIED ON`
  String get appliedOnLabel {
    return Intl.message(
      'APPLIED ON',
      name: 'appliedOnLabel',
      desc: '',
      args: [],
    );
  }

  /// `LEAVE DATE`
  String get leaveDateLabel {
    return Intl.message(
      'LEAVE DATE',
      name: 'leaveDateLabel',
      desc: '',
      args: [],
    );
  }

  /// `Leave Reason`
  String get leaveReasonHeader {
    return Intl.message(
      'Leave Reason',
      name: 'leaveReasonHeader',
      desc: '',
      args: [],
    );
  }

  /// `Site Approval`
  String get siteApproval {
    return Intl.message(
      'Site Approval',
      name: 'siteApproval',
      desc: '',
      args: [],
    );
  }

  /// `Company Approval`
  String get companyApproval {
    return Intl.message(
      'Company Approval',
      name: 'companyApproval',
      desc: '',
      args: [],
    );
  }

  /// `Apply Penalty`
  String get applyPenalty {
    return Intl.message(
      'Apply Penalty',
      name: 'applyPenalty',
      desc: '',
      args: [],
    );
  }

  /// `Waive Penalty`
  String get waivePenalty {
    return Intl.message(
      'Waive Penalty',
      name: 'waivePenalty',
      desc: '',
      args: [],
    );
  }

  /// `Add Extra Task`
  String get addExtraTask {
    return Intl.message(
      'Add Extra Task',
      name: 'addExtraTask',
      desc: '',
      args: [],
    );
  }

  /// `Incomplete`
  String get incomplete {
    return Intl.message('Incomplete', name: 'incomplete', desc: '', args: []);
  }

  /// `Task Penalty`
  String get taskPenalty {
    return Intl.message(
      'Task Penalty',
      name: 'taskPenalty',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Applied`
  String get penaltyApplied {
    return Intl.message(
      'Penalty Applied',
      name: 'penaltyApplied',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Waived`
  String get penaltyWaived {
    return Intl.message(
      'Penalty Waived',
      name: 'penaltyWaived',
      desc: '',
      args: [],
    );
  }

  /// `Task Penalties`
  String get taskPenalties {
    return Intl.message(
      'Task Penalties',
      name: 'taskPenalties',
      desc: '',
      args: [],
    );
  }

  /// `No task penalties found`
  String get noTaskPenaltiesFound {
    return Intl.message(
      'No task penalties found',
      name: 'noTaskPenaltiesFound',
      desc: '',
      args: [],
    );
  }

  /// `Penalty Skipped`
  String get penaltySkipped {
    return Intl.message(
      'Penalty Skipped',
      name: 'penaltySkipped',
      desc: '',
      args: [],
    );
  }

  /// `Decided By`
  String get decidedByLabel {
    return Intl.message(
      'Decided By',
      name: 'decidedByLabel',
      desc: '',
      args: [],
    );
  }

  /// `Comments`
  String get commentsLabel {
    return Intl.message('Comments', name: 'commentsLabel', desc: '', args: []);
  }

  /// `Dashboard`
  String get dashboardTitle {
    return Intl.message(
      'Dashboard',
      name: 'dashboardTitle',
      desc: '',
      args: [],
    );
  }

  /// `SOS Alerts`
  String get sosAlertsTitle {
    return Intl.message(
      'SOS Alerts',
      name: 'sosAlertsTitle',
      desc: '',
      args: [],
    );
  }

  /// `Scheduling List`
  String get schedulingListTitle {
    return Intl.message(
      'Scheduling List',
      name: 'schedulingListTitle',
      desc: '',
      args: [],
    );
  }

  /// `Complain`
  String get complainTitle {
    return Intl.message('Complain', name: 'complainTitle', desc: '', args: []);
  }

  /// `Scheduling`
  String get schedulingTitle {
    return Intl.message(
      'Scheduling',
      name: 'schedulingTitle',
      desc: '',
      args: [],
    );
  }

  /// `Leave Management`
  String get leaveManagementTitle {
    return Intl.message(
      'Leave Management',
      name: 'leaveManagementTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please choose Apply penalty or Do not apply.`
  String get penaltyPleaseChooseApplyOrSkip {
    return Intl.message(
      'Please choose Apply penalty or Do not apply.',
      name: 'penaltyPleaseChooseApplyOrSkip',
      desc: '',
      args: [],
    );
  }

  /// `Incomplete Task Penalties`
  String get incompleteTaskPenaltiesTitle {
    return Intl.message(
      'Incomplete Task Penalties',
      name: 'incompleteTaskPenaltiesTitle',
      desc: '',
      args: [],
    );
  }

  /// `Choose Apply or Skip for each incomplete task. Applied penalties need an amount and comment. Skipped choices are saved and locked after salary release.`
  String get incompleteTaskPenaltiesDescription {
    return Intl.message(
      'Choose Apply or Skip for each incomplete task. Applied penalties need an amount and comment. Skipped choices are saved and locked after salary release.',
      name: 'incompleteTaskPenaltiesDescription',
      desc: '',
      args: [],
    );
  }

  /// `{tasksCount} incomplete task(s) · {pendingCount} pending choice(s)`
  String incompleteTasksPendingCount(String tasksCount, String pendingCount) {
    return Intl.message(
      '$tasksCount incomplete task(s) · $pendingCount pending choice(s)',
      name: 'incompleteTasksPendingCount',
      desc: '',
      args: [tasksCount, pendingCount],
    );
  }

  /// `Apply penalty`
  String get applyPenaltyButtonLabel {
    return Intl.message(
      'Apply penalty',
      name: 'applyPenaltyButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `Do not apply`
  String get doNotApplyPenaltyButtonLabel {
    return Intl.message(
      'Do not apply',
      name: 'doNotApplyPenaltyButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `Amount must be between 0 and 99999.99`
  String get penaltyAmountRangeError {
    return Intl.message(
      'Amount must be between 0 and 99999.99',
      name: 'penaltyAmountRangeError',
      desc: '',
      args: [],
    );
  }

  /// `No penalty will be added for this task. This choice will be locked after salary release.`
  String get penaltySkippedNotice {
    return Intl.message(
      'No penalty will be added for this task. This choice will be locked after salary release.',
      name: 'penaltySkippedNotice',
      desc: '',
      args: [],
    );
  }

  /// `Save & continue release`
  String get saveAndContinueReleaseButtonLabel {
    return Intl.message(
      'Save & continue release',
      name: 'saveAndContinueReleaseButtonLabel',
      desc: '',
      args: [],
    );
  }

  /// `COMPLETED`
  String get statusCompleted {
    return Intl.message(
      'COMPLETED',
      name: 'statusCompleted',
      desc: '',
      args: [],
    );
  }

  /// `PARTIAL`
  String get statusPartial {
    return Intl.message('PARTIAL', name: 'statusPartial', desc: '', args: []);
  }

  /// `NO EMPLOYEES`
  String get statusNoEmployees {
    return Intl.message(
      'NO EMPLOYEES',
      name: 'statusNoEmployees',
      desc: '',
      args: [],
    );
  }

  /// `PENDING`
  String get statusPending {
    return Intl.message('PENDING', name: 'statusPending', desc: '', args: []);
  }

  /// `CURRENT`
  String get statusCurrent {
    return Intl.message('CURRENT', name: 'statusCurrent', desc: '', args: []);
  }

  /// `UPCOMING`
  String get statusUpcoming {
    return Intl.message('UPCOMING', name: 'statusUpcoming', desc: '', args: []);
  }

  /// `Penalty Issued`
  String get penaltyIssued {
    return Intl.message(
      'Penalty Issued',
      name: 'penaltyIssued',
      desc: '',
      args: [],
    );
  }

  /// `{senderName} issued a penalty.`
  String penaltyIssuedDesc(Object senderName) {
    return Intl.message(
      '$senderName issued a penalty.',
      name: 'penaltyIssuedDesc',
      desc: '',
      args: [senderName],
    );
  }

  /// `Penalty Request Revoked`
  String get penaltyRequestRevoked {
    return Intl.message(
      'Penalty Request Revoked',
      name: 'penaltyRequestRevoked',
      desc: '',
      args: [],
    );
  }

  /// `The penalty for {guardName} has been revoked by {senderName}.`
  String penaltyRevokedDesc(Object guardName, Object senderName) {
    return Intl.message(
      'The penalty for $guardName has been revoked by $senderName.',
      name: 'penaltyRevokedDesc',
      desc: '',
      args: [guardName, senderName],
    );
  }

  /// `The penalty for {guardName} has been revoked by {senderName}: {reason}.`
  String penaltyRevokedWithReasonDesc(
    Object guardName,
    Object senderName,
    Object reason,
  ) {
    return Intl.message(
      'The penalty for $guardName has been revoked by $senderName: $reason.',
      name: 'penaltyRevokedWithReasonDesc',
      desc: '',
      args: [guardName, senderName, reason],
    );
  }

  /// `Task Rescheduled`
  String get taskRescheduled {
    return Intl.message(
      'Task Rescheduled',
      name: 'taskRescheduled',
      desc: '',
      args: [],
    );
  }

  /// `{senderName} rescheduled the task.`
  String taskRescheduledDesc(Object senderName) {
    return Intl.message(
      '$senderName rescheduled the task.',
      name: 'taskRescheduledDesc',
      desc: '',
      args: [senderName],
    );
  }

  /// `Incident Report Assigned`
  String get incidentReportAssigned {
    return Intl.message(
      'Incident Report Assigned',
      name: 'incidentReportAssigned',
      desc: '',
      args: [],
    );
  }

  /// `An incident report was assigned to you.`
  String get incidentReportAssignedDesc {
    return Intl.message(
      'An incident report was assigned to you.',
      name: 'incidentReportAssignedDesc',
      desc: '',
      args: [],
    );
  }

  /// `Incident Reminder`
  String get incidentReminder {
    return Intl.message(
      'Incident Reminder',
      name: 'incidentReminder',
      desc: '',
      args: [],
    );
  }

  /// `Reminder for an incident.`
  String get incidentReminderDesc {
    return Intl.message(
      'Reminder for an incident.',
      name: 'incidentReminderDesc',
      desc: '',
      args: [],
    );
  }

  /// `Incident Auto Unassigned`
  String get incidentAutoUnassigned {
    return Intl.message(
      'Incident Auto Unassigned',
      name: 'incidentAutoUnassigned',
      desc: '',
      args: [],
    );
  }

  /// `An incident was automatically unassigned.`
  String get incidentAutoUnassignedDesc {
    return Intl.message(
      'An incident was automatically unassigned.',
      name: 'incidentAutoUnassignedDesc',
      desc: '',
      args: [],
    );
  }

  /// `Assets`
  String get assets {
    return Intl.message('Assets', name: 'assets', desc: '', args: []);
  }

  /// `Categories`
  String get assetCategories {
    return Intl.message(
      'Categories',
      name: 'assetCategories',
      desc: '',
      args: [],
    );
  }

  /// `Add Category`
  String get addAssetCategory {
    return Intl.message(
      'Add Category',
      name: 'addAssetCategory',
      desc: '',
      args: [],
    );
  }

  /// `Edit Category`
  String get editAssetCategory {
    return Intl.message(
      'Edit Category',
      name: 'editAssetCategory',
      desc: '',
      args: [],
    );
  }

  /// `Category`
  String get assetCategory {
    return Intl.message('Category', name: 'assetCategory', desc: '', args: []);
  }

  /// `Enter category name`
  String get enterAssetCategoryName {
    return Intl.message(
      'Enter category name',
      name: 'enterAssetCategoryName',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a category name`
  String get assetCategoryNameRequired {
    return Intl.message(
      'Please enter a category name',
      name: 'assetCategoryNameRequired',
      desc: '',
      args: [],
    );
  }

  /// `Category name must be at least 2 characters`
  String get assetCategoryNameMinLength {
    return Intl.message(
      'Category name must be at least 2 characters',
      name: 'assetCategoryNameMinLength',
      desc: '',
      args: [],
    );
  }

  /// `Category name cannot exceed 50 characters`
  String get assetCategoryNameMaxLength {
    return Intl.message(
      'Category name cannot exceed 50 characters',
      name: 'assetCategoryNameMaxLength',
      desc: '',
      args: [],
    );
  }

  /// `Category name can contain letters, numbers, spaces, dots, hyphens and underscores`
  String get assetCategoryNameFormat {
    return Intl.message(
      'Category name can contain letters, numbers, spaces, dots, hyphens and underscores',
      name: 'assetCategoryNameFormat',
      desc: '',
      args: [],
    );
  }

  /// `No categories found`
  String get noAssetCategoriesFound {
    return Intl.message(
      'No categories found',
      name: 'noAssetCategoriesFound',
      desc: '',
      args: [],
    );
  }

  /// `Add a category to get started.`
  String get noAssetCategoriesFoundDesc {
    return Intl.message(
      'Add a category to get started.',
      name: 'noAssetCategoriesFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Category created successfully`
  String get assetCategoryCreatedSuccessfully {
    return Intl.message(
      'Category created successfully',
      name: 'assetCategoryCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Category updated successfully`
  String get assetCategoryUpdatedSuccessfully {
    return Intl.message(
      'Category updated successfully',
      name: 'assetCategoryUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Deactivate category`
  String get assetCategoryInactiveTitle {
    return Intl.message(
      'Deactivate category',
      name: 'assetCategoryInactiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Activate category`
  String get assetCategoryActiveTitle {
    return Intl.message(
      'Activate category',
      name: 'assetCategoryActiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to deactivate this category?`
  String get assetCategoryInactiveDesc {
    return Intl.message(
      'Are you sure you want to deactivate this category?',
      name: 'assetCategoryInactiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to activate this category?`
  String get assetCategoryActiveDesc {
    return Intl.message(
      'Are you sure you want to activate this category?',
      name: 'assetCategoryActiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Add Asset`
  String get addAsset {
    return Intl.message('Add Asset', name: 'addAsset', desc: '', args: []);
  }

  /// `Edit Asset`
  String get editAsset {
    return Intl.message('Edit Asset', name: 'editAsset', desc: '', args: []);
  }

  /// `Assign asset`
  String get assignAsset {
    return Intl.message(
      'Assign asset',
      name: 'assignAsset',
      desc: '',
      args: [],
    );
  }

  /// `Assign`
  String get assetAssign {
    return Intl.message('Assign', name: 'assetAssign', desc: '', args: []);
  }

  /// `Name`
  String get assetName {
    return Intl.message('Name', name: 'assetName', desc: '', args: []);
  }

  /// `Serial Number`
  String get assetSerialNumber {
    return Intl.message(
      'Serial Number',
      name: 'assetSerialNumber',
      desc: '',
      args: [],
    );
  }

  /// `Condition`
  String get assetCondition {
    return Intl.message(
      'Condition',
      name: 'assetCondition',
      desc: '',
      args: [],
    );
  }

  /// `Description`
  String get assetDescription {
    return Intl.message(
      'Description',
      name: 'assetDescription',
      desc: '',
      args: [],
    );
  }

  /// `Photos`
  String get assetPhotos {
    return Intl.message('Photos', name: 'assetPhotos', desc: '', args: []);
  }

  /// `Select category`
  String get assetSelectCategory {
    return Intl.message(
      'Select category',
      name: 'assetSelectCategory',
      desc: '',
      args: [],
    );
  }

  /// `Please select a category`
  String get assetPleaseSelectCategory {
    return Intl.message(
      'Please select a category',
      name: 'assetPleaseSelectCategory',
      desc: '',
      args: [],
    );
  }

  /// `Please enter asset name`
  String get assetNameRequired {
    return Intl.message(
      'Please enter asset name',
      name: 'assetNameRequired',
      desc: '',
      args: [],
    );
  }

  /// `Asset name must be at least 2 characters`
  String get assetNameMinLength {
    return Intl.message(
      'Asset name must be at least 2 characters',
      name: 'assetNameMinLength',
      desc: '',
      args: [],
    );
  }

  /// `Asset name cannot exceed 50 characters`
  String get assetNameMaxLength {
    return Intl.message(
      'Asset name cannot exceed 50 characters',
      name: 'assetNameMaxLength',
      desc: '',
      args: [],
    );
  }

  /// `Asset name can contain letters, numbers, spaces, dots, hyphens and underscores`
  String get assetNameFormat {
    return Intl.message(
      'Asset name can contain letters, numbers, spaces, dots, hyphens and underscores',
      name: 'assetNameFormat',
      desc: '',
      args: [],
    );
  }

  /// `Please enter serial number`
  String get assetSerialRequired {
    return Intl.message(
      'Please enter serial number',
      name: 'assetSerialRequired',
      desc: '',
      args: [],
    );
  }

  /// `Serial number must be at least 2 characters`
  String get assetSerialMinLength {
    return Intl.message(
      'Serial number must be at least 2 characters',
      name: 'assetSerialMinLength',
      desc: '',
      args: [],
    );
  }

  /// `Serial number cannot exceed 50 characters`
  String get assetSerialMaxLength {
    return Intl.message(
      'Serial number cannot exceed 50 characters',
      name: 'assetSerialMaxLength',
      desc: '',
      args: [],
    );
  }

  /// `Serial number can contain letters, numbers, dots, hyphens, underscores and slashes`
  String get assetSerialFormat {
    return Intl.message(
      'Serial number can contain letters, numbers, dots, hyphens, underscores and slashes',
      name: 'assetSerialFormat',
      desc: '',
      args: [],
    );
  }

  /// `Description cannot exceed 255 characters`
  String get assetDescriptionMaxLength {
    return Intl.message(
      'Description cannot exceed 255 characters',
      name: 'assetDescriptionMaxLength',
      desc: '',
      args: [],
    );
  }

  /// `Asset created successfully`
  String get assetCreatedSuccessfully {
    return Intl.message(
      'Asset created successfully',
      name: 'assetCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Asset updated successfully`
  String get assetUpdatedSuccessfully {
    return Intl.message(
      'Asset updated successfully',
      name: 'assetUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Asset assigned successfully`
  String get assetAssignedSuccessfully {
    return Intl.message(
      'Asset assigned successfully',
      name: 'assetAssignedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No assets found`
  String get noAssetsFound {
    return Intl.message(
      'No assets found',
      name: 'noAssetsFound',
      desc: '',
      args: [],
    );
  }

  /// `Add an asset to get started.`
  String get noAssetsFoundDesc {
    return Intl.message(
      'Add an asset to get started.',
      name: 'noAssetsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `No assets are currently assigned to you.`
  String get noAssignedAssetsFoundDesc {
    return Intl.message(
      'No assets are currently assigned to you.',
      name: 'noAssignedAssetsFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Available`
  String get assetStatusAvailable {
    return Intl.message(
      'Available',
      name: 'assetStatusAvailable',
      desc: '',
      args: [],
    );
  }

  /// `With Site Supervisor`
  String get assetStatusWithSite {
    return Intl.message(
      'With Site Supervisor',
      name: 'assetStatusWithSite',
      desc: '',
      args: [],
    );
  }

  /// `With employee`
  String get assetStatusWithEmployee {
    return Intl.message(
      'With employee',
      name: 'assetStatusWithEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Good`
  String get assetConditionGood {
    return Intl.message('Good', name: 'assetConditionGood', desc: '', args: []);
  }

  /// `Fair`
  String get assetConditionFair {
    return Intl.message('Fair', name: 'assetConditionFair', desc: '', args: []);
  }

  /// `Damaged`
  String get assetConditionDamaged {
    return Intl.message(
      'Damaged',
      name: 'assetConditionDamaged',
      desc: '',
      args: [],
    );
  }

  /// `Lost`
  String get assetConditionLost {
    return Intl.message('Lost', name: 'assetConditionLost', desc: '', args: []);
  }

  /// `Current Holder`
  String get assetCurrentHolder {
    return Intl.message(
      'Current Holder',
      name: 'assetCurrentHolder',
      desc: '',
      args: [],
    );
  }

  /// `Company pool`
  String get assetCompanyPool {
    return Intl.message(
      'Company pool',
      name: 'assetCompanyPool',
      desc: '',
      args: [],
    );
  }

  /// `All statuses`
  String get assetAllStatuses {
    return Intl.message(
      'All statuses',
      name: 'assetAllStatuses',
      desc: '',
      args: [],
    );
  }

  /// `All categories`
  String get assetAllCategories {
    return Intl.message(
      'All categories',
      name: 'assetAllCategories',
      desc: '',
      args: [],
    );
  }

  /// `All conditions`
  String get assetAllConditions {
    return Intl.message(
      'All conditions',
      name: 'assetAllConditions',
      desc: '',
      args: [],
    );
  }

  /// `Assign to`
  String get assetAssignTo {
    return Intl.message('Assign to', name: 'assetAssignTo', desc: '', args: []);
  }

  /// `Assign to Site Supervisor`
  String get assetAssignToSite {
    return Intl.message(
      'Assign to Site Supervisor',
      name: 'assetAssignToSite',
      desc: '',
      args: [],
    );
  }

  /// `Assign to employee`
  String get assetAssignToEmployee {
    return Intl.message(
      'Assign to employee',
      name: 'assetAssignToEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Select assets`
  String get assetSelectAssets {
    return Intl.message(
      'Select assets',
      name: 'assetSelectAssets',
      desc: '',
      args: [],
    );
  }

  /// `Choose assets...`
  String get assetSelectAssetsPlaceholder {
    return Intl.message(
      'Choose assets...',
      name: 'assetSelectAssetsPlaceholder',
      desc: '',
      args: [],
    );
  }

  /// `Select Site Supervisor`
  String get assetSelectSite {
    return Intl.message(
      'Select Site Supervisor',
      name: 'assetSelectSite',
      desc: '',
      args: [],
    );
  }

  /// `Select Site Supervisor...`
  String get assetSelectSitePlaceholder {
    return Intl.message(
      'Select Site Supervisor...',
      name: 'assetSelectSitePlaceholder',
      desc: '',
      args: [],
    );
  }

  /// `Select employee`
  String get assetSelectEmployee {
    return Intl.message(
      'Select employee',
      name: 'assetSelectEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Select an employee...`
  String get assetSelectEmployeePlaceholder {
    return Intl.message(
      'Select an employee...',
      name: 'assetSelectEmployeePlaceholder',
      desc: '',
      args: [],
    );
  }

  /// `Please select at least one asset`
  String get assetPleaseSelectAssets {
    return Intl.message(
      'Please select at least one asset',
      name: 'assetPleaseSelectAssets',
      desc: '',
      args: [],
    );
  }

  /// `Please select Site Supervisor.`
  String get assetPleaseSelectSite {
    return Intl.message(
      'Please select Site Supervisor.',
      name: 'assetPleaseSelectSite',
      desc: '',
      args: [],
    );
  }

  /// `Please select an employee`
  String get assetPleaseSelectEmployee {
    return Intl.message(
      'Please select an employee',
      name: 'assetPleaseSelectEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Assignment level`
  String get assetAssignmentLevel {
    return Intl.message(
      'Assignment level',
      name: 'assetAssignmentLevel',
      desc: '',
      args: [],
    );
  }

  /// `Select site supervisor`
  String get assetSelectSupervisor {
    return Intl.message(
      'Select site supervisor',
      name: 'assetSelectSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Select a site supervisor...`
  String get assetSelectSupervisorPlaceholder {
    return Intl.message(
      'Select a site supervisor...',
      name: 'assetSelectSupervisorPlaceholder',
      desc: '',
      args: [],
    );
  }

  /// `Please select a site supervisor.`
  String get assetPleaseSelectSupervisor {
    return Intl.message(
      'Please select a site supervisor.',
      name: 'assetPleaseSelectSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `No site supervisors found for this site.`
  String get assetNoSiteSupervisors {
    return Intl.message(
      'No site supervisors found for this site.',
      name: 'assetNoSiteSupervisors',
      desc: '',
      args: [],
    );
  }

  /// `No assets available to assign.`
  String get assetNoAssetsToAssign {
    return Intl.message(
      'No assets available to assign.',
      name: 'assetNoAssetsToAssign',
      desc: '',
      args: [],
    );
  }

  /// `Notes`
  String get assetNotes {
    return Intl.message('Notes', name: 'assetNotes', desc: '', args: []);
  }

  /// `Deactivate asset`
  String get assetInactiveTitle {
    return Intl.message(
      'Deactivate asset',
      name: 'assetInactiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Activate asset`
  String get assetActiveTitle {
    return Intl.message(
      'Activate asset',
      name: 'assetActiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to deactivate this asset?`
  String get assetInactiveDesc {
    return Intl.message(
      'Are you sure you want to deactivate this asset?',
      name: 'assetInactiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to activate this asset?`
  String get assetActiveDesc {
    return Intl.message(
      'Are you sure you want to activate this asset?',
      name: 'assetActiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Asset Details`
  String get assetDetails {
    return Intl.message(
      'Asset Details',
      name: 'assetDetails',
      desc: '',
      args: [],
    );
  }

  /// `History`
  String get assetHistory {
    return Intl.message('History', name: 'assetHistory', desc: '', args: []);
  }

  /// `No history yet.`
  String get assetNoHistory {
    return Intl.message(
      'No history yet.',
      name: 'assetNoHistory',
      desc: '',
      args: [],
    );
  }

  /// `Asset not found.`
  String get assetNotFound {
    return Intl.message(
      'Asset not found.',
      name: 'assetNotFound',
      desc: '',
      args: [],
    );
  }

  /// `Active assignment`
  String get assetActiveAssignment {
    return Intl.message(
      'Active assignment',
      name: 'assetActiveAssignment',
      desc: '',
      args: [],
    );
  }

  /// `Delete this asset?`
  String get assetDeleteTitle {
    return Intl.message(
      'Delete this asset?',
      name: 'assetDeleteTitle',
      desc: '',
      args: [],
    );
  }

  /// `This action cannot be undone.`
  String get assetDeleteDesc {
    return Intl.message(
      'This action cannot be undone.',
      name: 'assetDeleteDesc',
      desc: '',
      args: [],
    );
  }

  /// `Asset deleted successfully.`
  String get assetDeletedSuccessfully {
    return Intl.message(
      'Asset deleted successfully.',
      name: 'assetDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Company → Site`
  String get assetLevelCompanyToSite {
    return Intl.message(
      'Company → Site',
      name: 'assetLevelCompanyToSite',
      desc: '',
      args: [],
    );
  }

  /// `Site → Employee`
  String get assetLevelSiteToEmployee {
    return Intl.message(
      'Site → Employee',
      name: 'assetLevelSiteToEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Created`
  String get assetActionCreated {
    return Intl.message(
      'Created',
      name: 'assetActionCreated',
      desc: '',
      args: [],
    );
  }

  /// `Updated`
  String get assetActionUpdated {
    return Intl.message(
      'Updated',
      name: 'assetActionUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Deactivated`
  String get assetActionDeactivated {
    return Intl.message(
      'Deactivated',
      name: 'assetActionDeactivated',
      desc: '',
      args: [],
    );
  }

  /// `Activated`
  String get assetActionActivated {
    return Intl.message(
      'Activated',
      name: 'assetActionActivated',
      desc: '',
      args: [],
    );
  }

  /// `Deleted`
  String get assetActionDeleted {
    return Intl.message(
      'Deleted',
      name: 'assetActionDeleted',
      desc: '',
      args: [],
    );
  }

  /// `Assigned`
  String get assetActionAssign {
    return Intl.message(
      'Assigned',
      name: 'assetActionAssign',
      desc: '',
      args: [],
    );
  }

  /// `Handed over`
  String get assetActionHandover {
    return Intl.message(
      'Handed over',
      name: 'assetActionHandover',
      desc: '',
      args: [],
    );
  }

  /// `Returned`
  String get assetActionReturn {
    return Intl.message(
      'Returned',
      name: 'assetActionReturn',
      desc: '',
      args: [],
    );
  }

  /// `Cancelled`
  String get assetActionCancel {
    return Intl.message(
      'Cancelled',
      name: 'assetActionCancel',
      desc: '',
      args: [],
    );
  }

  /// `Reassigned`
  String get assetActionReassign {
    return Intl.message(
      'Reassigned',
      name: 'assetActionReassign',
      desc: '',
      args: [],
    );
  }

  /// `Return`
  String get returnAsset {
    return Intl.message('Return', name: 'returnAsset', desc: '', args: []);
  }

  /// `Return this asset?`
  String get assetReturnTitle {
    return Intl.message(
      'Return this asset?',
      name: 'assetReturnTitle',
      desc: '',
      args: [],
    );
  }

  /// `This asset will be returned to the company pool.`
  String get assetReturnDesc {
    return Intl.message(
      'This asset will be returned to the company pool.',
      name: 'assetReturnDesc',
      desc: '',
      args: [],
    );
  }

  /// `This asset will be returned to the site pool.`
  String get assetReturnDescSite {
    return Intl.message(
      'This asset will be returned to the site pool.',
      name: 'assetReturnDescSite',
      desc: '',
      args: [],
    );
  }

  /// `Asset returned successfully.`
  String get assetReturnedSuccessfully {
    return Intl.message(
      'Asset returned successfully.',
      name: 'assetReturnedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Return asset to?`
  String get assetReturnToTitle {
    return Intl.message(
      'Return asset to?',
      name: 'assetReturnToTitle',
      desc: '',
      args: [],
    );
  }

  /// `Company`
  String get assetReturnToCompany {
    return Intl.message(
      'Company',
      name: 'assetReturnToCompany',
      desc: '',
      args: [],
    );
  }

  /// `Site`
  String get assetReturnToSite {
    return Intl.message('Site', name: 'assetReturnToSite', desc: '', args: []);
  }

  /// `Reassign`
  String get reassignAsset {
    return Intl.message('Reassign', name: 'reassignAsset', desc: '', args: []);
  }

  /// `Assign this asset to another employee.`
  String get assetReassignDesc {
    return Intl.message(
      'Assign this asset to another employee.',
      name: 'assetReassignDesc',
      desc: '',
      args: [],
    );
  }

  /// `Asset reassigned successfully.`
  String get assetReassignedSuccessfully {
    return Intl.message(
      'Asset reassigned successfully.',
      name: 'assetReassignedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor`
  String get siteSupervisor {
    return Intl.message(
      'Site Supervisor',
      name: 'siteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisors`
  String get siteSupervisorList {
    return Intl.message(
      'Site Supervisors',
      name: 'siteSupervisorList',
      desc: '',
      args: [],
    );
  }

  /// `Add Site Supervisor`
  String get addSiteSupervisor {
    return Intl.message(
      'Add Site Supervisor',
      name: 'addSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Edit Site Supervisor`
  String get editSiteSupervisor {
    return Intl.message(
      'Edit Site Supervisor',
      name: 'editSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor ID`
  String get siteSupervisorId {
    return Intl.message(
      'Site Supervisor ID',
      name: 'siteSupervisorId',
      desc: '',
      args: [],
    );
  }

  /// `Enter site supervisor ID`
  String get enterSiteSupervisorId {
    return Intl.message(
      'Enter site supervisor ID',
      name: 'enterSiteSupervisorId',
      desc: '',
      args: [],
    );
  }

  /// `Assigned Sites`
  String get assignedSites {
    return Intl.message(
      'Assigned Sites',
      name: 'assignedSites',
      desc: '',
      args: [],
    );
  }

  /// `Select at least one site`
  String get selectAtLeastOneSite {
    return Intl.message(
      'Select at least one site',
      name: 'selectAtLeastOneSite',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor Document`
  String get siteSupervisorDocument {
    return Intl.message(
      'Site Supervisor Document',
      name: 'siteSupervisorDocument',
      desc: '',
      args: [],
    );
  }

  /// `Site supervisor deleted successfully`
  String get siteSupervisorDeletedSuccessfully {
    return Intl.message(
      'Site supervisor deleted successfully',
      name: 'siteSupervisorDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Site supervisor created successfully`
  String get siteSupervisorCreatedSuccessfully {
    return Intl.message(
      'Site supervisor created successfully',
      name: 'siteSupervisorCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Site supervisor updated successfully`
  String get siteSupervisorUpdatedSuccessfully {
    return Intl.message(
      'Site supervisor updated successfully',
      name: 'siteSupervisorUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No site supervisor found!`
  String get noSiteSupervisorListFound {
    return Intl.message(
      'No site supervisor found!',
      name: 'noSiteSupervisorListFound',
      desc: '',
      args: [],
    );
  }

  /// `Site supervisors you add will appear here.`
  String get noSiteSupervisorDesc {
    return Intl.message(
      'Site supervisors you add will appear here.',
      name: 'noSiteSupervisorDesc',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor Details`
  String get siteSupervisorDetails {
    return Intl.message(
      'Site Supervisor Details',
      name: 'siteSupervisorDetails',
      desc: '',
      args: [],
    );
  }

  /// `Personal Information`
  String get personalInformation {
    return Intl.message(
      'Personal Information',
      name: 'personalInformation',
      desc: '',
      args: [],
    );
  }

  /// `Enter an email or a mobile number`
  String get emailOrMobileRequired {
    return Intl.message(
      'Enter an email or a mobile number',
      name: 'emailOrMobileRequired',
      desc: '',
      args: [],
    );
  }

  /// `Name can contain letters and spaces only`
  String get nameOnlyLetters {
    return Intl.message(
      'Name can contain letters and spaces only',
      name: 'nameOnlyLetters',
      desc: '',
      args: [],
    );
  }

  /// `Name must be between 2 and 50 characters`
  String get nameLength {
    return Intl.message(
      'Name must be between 2 and 50 characters',
      name: 'nameLength',
      desc: '',
      args: [],
    );
  }

  /// `Enter a valid email`
  String get emailInvalid {
    return Intl.message(
      'Enter a valid email',
      name: 'emailInvalid',
      desc: '',
      args: [],
    );
  }

  /// `Mobile number must be between 8 and 20 characters`
  String get mobileLength {
    return Intl.message(
      'Mobile number must be between 8 and 20 characters',
      name: 'mobileLength',
      desc: '',
      args: [],
    );
  }

  /// `Password must be between 8 and 20 characters`
  String get passwordLength {
    return Intl.message(
      'Password must be between 8 and 20 characters',
      name: 'passwordLength',
      desc: '',
      args: [],
    );
  }

  /// `Password must include uppercase, lowercase, a number, and a special character`
  String get passwordComplexity {
    return Intl.message(
      'Password must include uppercase, lowercase, a number, and a special character',
      name: 'passwordComplexity',
      desc: '',
      args: [],
    );
  }

  /// `ID can contain letters, numbers, and hyphens only`
  String get supervisorNumberFormat {
    return Intl.message(
      'ID can contain letters, numbers, and hyphens only',
      name: 'supervisorNumberFormat',
      desc: '',
      args: [],
    );
  }

  /// `Date of birth must be in the past`
  String get dateOfBirthPast {
    return Intl.message(
      'Date of birth must be in the past',
      name: 'dateOfBirthPast',
      desc: '',
      args: [],
    );
  }

  /// `Enter a valid join date`
  String get joinDateInvalid {
    return Intl.message(
      'Enter a valid join date',
      name: 'joinDateInvalid',
      desc: '',
      args: [],
    );
  }

  /// `Address must be between 2 and 255 characters`
  String get addressLength {
    return Intl.message(
      'Address must be between 2 and 255 characters',
      name: 'addressLength',
      desc: '',
      args: [],
    );
  }

  /// `Civil ID must be 12 digits`
  String get civilIdFormat {
    return Intl.message(
      'Civil ID must be 12 digits',
      name: 'civilIdFormat',
      desc: '',
      args: [],
    );
  }

  /// `Civil ID expiry date is required`
  String get civilIdExpiryRequired {
    return Intl.message(
      'Civil ID expiry date is required',
      name: 'civilIdExpiryRequired',
      desc: '',
      args: [],
    );
  }

  /// `Passport number must be 5 to 20 letters or numbers`
  String get passportFormat {
    return Intl.message(
      'Passport number must be 5 to 20 letters or numbers',
      name: 'passportFormat',
      desc: '',
      args: [],
    );
  }

  /// `Passport expiry date is required`
  String get passportExpiryRequired {
    return Intl.message(
      'Passport expiry date is required',
      name: 'passportExpiryRequired',
      desc: '',
      args: [],
    );
  }

  /// `Driving licence must be 5 to 30 letters, numbers, or hyphens`
  String get drivingLicenceFormat {
    return Intl.message(
      'Driving licence must be 5 to 30 letters, numbers, or hyphens',
      name: 'drivingLicenceFormat',
      desc: '',
      args: [],
    );
  }

  /// `Qualification must be between 2 and 100 characters`
  String get qualificationLength {
    return Intl.message(
      'Qualification must be between 2 and 100 characters',
      name: 'qualificationLength',
      desc: '',
      args: [],
    );
  }

  /// `Experience must be between 0 and 60 years`
  String get experienceRange {
    return Intl.message(
      'Experience must be between 0 and 60 years',
      name: 'experienceRange',
      desc: '',
      args: [],
    );
  }

  /// `Notes must be between 2 and 255 characters`
  String get notesLength {
    return Intl.message(
      'Notes must be between 2 and 255 characters',
      name: 'notesLength',
      desc: '',
      args: [],
    );
  }

  /// `Enter a valid height up to 300 cm`
  String get heightFormat {
    return Intl.message(
      'Enter a valid height up to 300 cm',
      name: 'heightFormat',
      desc: '',
      args: [],
    );
  }

  /// `Enter a valid weight up to 500 kg`
  String get weightFormat {
    return Intl.message(
      'Enter a valid weight up to 500 kg',
      name: 'weightFormat',
      desc: '',
      args: [],
    );
  }

  /// `You can select up to 5 week off days`
  String get weekOffDaysMax {
    return Intl.message(
      'You can select up to 5 week off days',
      name: 'weekOffDaysMax',
      desc: '',
      args: [],
    );
  }

  /// `Company Role`
  String get companyRole {
    return Intl.message(
      'Company Role',
      name: 'companyRole',
      desc: '',
      args: [],
    );
  }

  /// `Attendance Grace Settings`
  String get attendanceGraceSettings {
    return Intl.message(
      'Attendance Grace Settings',
      name: 'attendanceGraceSettings',
      desc: '',
      args: [],
    );
  }

  /// `Employee settings are separate from Site Supervisors. Most specific wins: individual employee, then employee group, then the site on their schedule, then this track's company default.`
  String get graceBanner {
    return Intl.message(
      'Employee settings are separate from Site Supervisors. Most specific wins: individual employee, then employee group, then the site on their schedule, then this track\'s company default.',
      name: 'graceBanner',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor settings are separate from Employees. Most specific wins: individual site supervisor, then site supervisor group, then the site on their schedule, then this track's company default.`
  String get graceBannerSiteSupervisor {
    return Intl.message(
      'Site Supervisor settings are separate from Employees. Most specific wins: individual site supervisor, then site supervisor group, then the site on their schedule, then this track\'s company default.',
      name: 'graceBannerSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Cascading resolution`
  String get graceCascadeBadge {
    return Intl.message(
      'Cascading resolution',
      name: 'graceCascadeBadge',
      desc: '',
      args: [],
    );
  }

  /// `Company Default Grace (Site Supervisors)`
  String get graceCompanyTitleSiteSupervisor {
    return Intl.message(
      'Company Default Grace (Site Supervisors)',
      name: 'graceCompanyTitleSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `These minutes apply to site supervisors unless a site or individual site supervisor override exists.`
  String get graceCompanyDescriptionSiteSupervisor {
    return Intl.message(
      'These minutes apply to site supervisors unless a site or individual site supervisor override exists.',
      name: 'graceCompanyDescriptionSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `No company grace has been saved. The numbers below are only the system fallback until you save a company default.`
  String get graceCompanyFallbackDescription {
    return Intl.message(
      'No company grace has been saved. The numbers below are only the system fallback until you save a company default.',
      name: 'graceCompanyFallbackDescription',
      desc: '',
      args: [],
    );
  }

  /// `No company grace has been saved. 15 and 15 are only the system fallback until you save a company default.`
  String get graceFallbackNote {
    return Intl.message(
      'No company grace has been saved. 15 and 15 are only the system fallback until you save a company default.',
      name: 'graceFallbackNote',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor Groups`
  String get graceGroupsTitleSiteSupervisor {
    return Intl.message(
      'Site Supervisor Groups',
      name: 'graceGroupsTitleSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Group site supervisors that share the same grace rule. Each site supervisor can belong to one group.`
  String get graceGroupsDescriptionSiteSupervisor {
    return Intl.message(
      'Group site supervisors that share the same grace rule. Each site supervisor can belong to one group.',
      name: 'graceGroupsDescriptionSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Create Site Supervisor Group`
  String get graceCreateGroupSiteSupervisor {
    return Intl.message(
      'Create Site Supervisor Group',
      name: 'graceCreateGroupSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `No site supervisor groups created yet`
  String get graceNoGroupsTitleSiteSupervisor {
    return Intl.message(
      'No site supervisor groups created yet',
      name: 'graceNoGroupsTitleSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Create a group to apply one grace policy to a team of site supervisors.`
  String get graceNoGroupsTextSiteSupervisor {
    return Intl.message(
      'Create a group to apply one grace policy to a team of site supervisors.',
      name: 'graceNoGroupsTextSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Individual Site Supervisor Overrides`
  String get graceGuardsTitleSiteSupervisor {
    return Intl.message(
      'Individual Site Supervisor Overrides',
      name: 'graceGuardsTitleSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `A site supervisor override has the highest priority and replaces group, site, and company rules.`
  String get graceGuardsDescriptionSiteSupervisor {
    return Intl.message(
      'A site supervisor override has the highest priority and replaces group, site, and company rules.',
      name: 'graceGuardsDescriptionSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Add Site Supervisor Override`
  String get graceAddGuardOverrideSiteSupervisor {
    return Intl.message(
      'Add Site Supervisor Override',
      name: 'graceAddGuardOverrideSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Search site supervisors`
  String get graceSearchGuardsSiteSupervisor {
    return Intl.message(
      'Search site supervisors',
      name: 'graceSearchGuardsSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Site supervisor override`
  String get graceGuardOverrideSiteSupervisor {
    return Intl.message(
      'Site supervisor override',
      name: 'graceGuardOverrideSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `No site supervisors match your search.`
  String get graceNoGuardsSiteSupervisor {
    return Intl.message(
      'No site supervisors match your search.',
      name: 'graceNoGuardsSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Choose a site supervisor to see the grace minutes that site supervisor will receive on today's schedule.`
  String get gracePreviewDescriptionSiteSupervisor {
    return Intl.message(
      'Choose a site supervisor to see the grace minutes that site supervisor will receive on today\'s schedule.',
      name: 'gracePreviewDescriptionSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Search by name, email, or supervisor number`
  String get graceSearchGuardSiteSupervisor {
    return Intl.message(
      'Search by name, email, or supervisor number',
      name: 'graceSearchGuardSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Select a site supervisor, then calculate the effective policy.`
  String get graceSelectGuardFirstSiteSupervisor {
    return Intl.message(
      'Select a site supervisor, then calculate the effective policy.',
      name: 'graceSelectGuardFirstSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `This site supervisor is not in a group.`
  String get graceNoGroupSiteSupervisor {
    return Intl.message(
      'This site supervisor is not in a group.',
      name: 'graceNoGroupSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `This site supervisor has an individual override. It replaces group, site, and company rules.`
  String get graceExplainGuardSiteSupervisor {
    return Intl.message(
      'This site supervisor has an individual override. It replaces group, site, and company rules.',
      name: 'graceExplainGuardSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Search site supervisors by name, email, or supervisor number`
  String get graceSearchMembersSiteSupervisor {
    return Intl.message(
      'Search site supervisors by name, email, or supervisor number',
      name: 'graceSearchMembersSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `A site supervisor can belong to only one group. Site supervisors already assigned to another group cannot be selected.`
  String get graceOneGroupNoteSiteSupervisor {
    return Intl.message(
      'A site supervisor can belong to only one group. Site supervisors already assigned to another group cannot be selected.',
      name: 'graceOneGroupNoteSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Company`
  String get graceTabCompany {
    return Intl.message('Company', name: 'graceTabCompany', desc: '', args: []);
  }

  /// `Sites`
  String get graceTabSites {
    return Intl.message('Sites', name: 'graceTabSites', desc: '', args: []);
  }

  /// `Groups`
  String get graceTabGroups {
    return Intl.message('Groups', name: 'graceTabGroups', desc: '', args: []);
  }

  /// `Employees`
  String get graceTabGuards {
    return Intl.message(
      'Employees',
      name: 'graceTabGuards',
      desc: '',
      args: [],
    );
  }

  /// `Preview`
  String get graceTabPreview {
    return Intl.message('Preview', name: 'graceTabPreview', desc: '', args: []);
  }

  /// `Company-Wide Default Grace Periods`
  String get graceCompanyTitle {
    return Intl.message(
      'Company-Wide Default Grace Periods',
      name: 'graceCompanyTitle',
      desc: '',
      args: [],
    );
  }

  /// `These minutes apply to every shift and employee unless a site, group, or employee override exists.`
  String get graceCompanyDescription {
    return Intl.message(
      'These minutes apply to every shift and employee unless a site, group, or employee override exists.',
      name: 'graceCompanyDescription',
      desc: '',
      args: [],
    );
  }

  /// `Edit Default Policy`
  String get graceEditDefault {
    return Intl.message(
      'Edit Default Policy',
      name: 'graceEditDefault',
      desc: '',
      args: [],
    );
  }

  /// `Set Company Default`
  String get graceSetDefault {
    return Intl.message(
      'Set Company Default',
      name: 'graceSetDefault',
      desc: '',
      args: [],
    );
  }

  /// `No grace default has been saved yet. These minutes come from the previous attendance setting.`
  String get graceLegacyNote {
    return Intl.message(
      'No grace default has been saved yet. These minutes come from the previous attendance setting.',
      name: 'graceLegacyNote',
      desc: '',
      args: [],
    );
  }

  /// `Late Check-In Grace`
  String get graceLateLabel {
    return Intl.message(
      'Late Check-In Grace',
      name: 'graceLateLabel',
      desc: '',
      args: [],
    );
  }

  /// `Early Check-Out Grace`
  String get graceEarlyLabel {
    return Intl.message(
      'Early Check-Out Grace',
      name: 'graceEarlyLabel',
      desc: '',
      args: [],
    );
  }

  /// `minutes`
  String get graceMinutesUnit {
    return Intl.message(
      'minutes',
      name: 'graceMinutesUnit',
      desc: '',
      args: [],
    );
  }

  /// `Check-ins after shift start within this period are not counted late.`
  String get graceLateHint {
    return Intl.message(
      'Check-ins after shift start within this period are not counted late.',
      name: 'graceLateHint',
      desc: '',
      args: [],
    );
  }

  /// `Check-outs before shift end within this period do not count as early.`
  String get graceEarlyHint {
    return Intl.message(
      'Check-outs before shift end within this period do not count as early.',
      name: 'graceEarlyHint',
      desc: '',
      args: [],
    );
  }

  /// `Site-Level Grace Overrides`
  String get graceSitesTitle {
    return Intl.message(
      'Site-Level Grace Overrides',
      name: 'graceSitesTitle',
      desc: '',
      args: [],
    );
  }

  /// `Custom grace rules for a site. An employee or group override still takes priority.`
  String get graceSitesDescription {
    return Intl.message(
      'Custom grace rules for a site. An employee or group override still takes priority.',
      name: 'graceSitesDescription',
      desc: '',
      args: [],
    );
  }

  /// `Add Site Override`
  String get graceAddSiteOverride {
    return Intl.message(
      'Add Site Override',
      name: 'graceAddSiteOverride',
      desc: '',
      args: [],
    );
  }

  /// `Search sites`
  String get graceSearchSites {
    return Intl.message(
      'Search sites',
      name: 'graceSearchSites',
      desc: '',
      args: [],
    );
  }

  /// `Override`
  String get graceOverride {
    return Intl.message('Override', name: 'graceOverride', desc: '', args: []);
  }

  /// `Company default`
  String get graceCompanyDefault {
    return Intl.message(
      'Company default',
      name: 'graceCompanyDefault',
      desc: '',
      args: [],
    );
  }

  /// `Late Grace`
  String get graceLateGrace {
    return Intl.message(
      'Late Grace',
      name: 'graceLateGrace',
      desc: '',
      args: [],
    );
  }

  /// `Early Checkout`
  String get graceEarlyCheckout {
    return Intl.message(
      'Early Checkout',
      name: 'graceEarlyCheckout',
      desc: '',
      args: [],
    );
  }

  /// `Remove`
  String get graceRemove {
    return Intl.message('Remove', name: 'graceRemove', desc: '', args: []);
  }

  /// `No sites match your search.`
  String get graceNoSites {
    return Intl.message(
      'No sites match your search.',
      name: 'graceNoSites',
      desc: '',
      args: [],
    );
  }

  /// `Employee Groups`
  String get graceGroupsTitle {
    return Intl.message(
      'Employee Groups',
      name: 'graceGroupsTitle',
      desc: '',
      args: [],
    );
  }

  /// `Group employees that share the same grace rule. Each employee can belong to one group.`
  String get graceGroupsDescription {
    return Intl.message(
      'Group employees that share the same grace rule. Each employee can belong to one group.',
      name: 'graceGroupsDescription',
      desc: '',
      args: [],
    );
  }

  /// `Create Employee Group`
  String get graceCreateGroup {
    return Intl.message(
      'Create Employee Group',
      name: 'graceCreateGroup',
      desc: '',
      args: [],
    );
  }

  /// `Search groups`
  String get graceSearchGroups {
    return Intl.message(
      'Search groups',
      name: 'graceSearchGroups',
      desc: '',
      args: [],
    );
  }

  /// `No employee groups created yet`
  String get graceNoGroupsTitle {
    return Intl.message(
      'No employee groups created yet',
      name: 'graceNoGroupsTitle',
      desc: '',
      args: [],
    );
  }

  /// `Create a group to apply one grace policy to a team of employees.`
  String get graceNoGroupsText {
    return Intl.message(
      'Create a group to apply one grace policy to a team of employees.',
      name: 'graceNoGroupsText',
      desc: '',
      args: [],
    );
  }

  /// `Create First Group`
  String get graceCreateFirstGroup {
    return Intl.message(
      'Create First Group',
      name: 'graceCreateFirstGroup',
      desc: '',
      args: [],
    );
  }

  /// `Members`
  String get graceMembers {
    return Intl.message('Members', name: 'graceMembers', desc: '', args: []);
  }

  /// `Late {late} min · Early {early} min`
  String graceLateEarly(Object late, Object early) {
    return Intl.message(
      'Late $late min · Early $early min',
      name: 'graceLateEarly',
      desc: '',
      args: [late, early],
    );
  }

  /// `Inherits site or company default`
  String get graceInheritsParent {
    return Intl.message(
      'Inherits site or company default',
      name: 'graceInheritsParent',
      desc: '',
      args: [],
    );
  }

  /// `Edit Grace`
  String get graceEditGrace {
    return Intl.message(
      'Edit Grace',
      name: 'graceEditGrace',
      desc: '',
      args: [],
    );
  }

  /// `Set Grace`
  String get graceSetGrace {
    return Intl.message('Set Grace', name: 'graceSetGrace', desc: '', args: []);
  }

  /// `No groups match your search.`
  String get graceNoGroupsMatch {
    return Intl.message(
      'No groups match your search.',
      name: 'graceNoGroupsMatch',
      desc: '',
      args: [],
    );
  }

  /// `Individual Employee Overrides`
  String get graceGuardsTitle {
    return Intl.message(
      'Individual Employee Overrides',
      name: 'graceGuardsTitle',
      desc: '',
      args: [],
    );
  }

  /// `An employee override has the highest priority and replaces group, site, and company rules.`
  String get graceGuardsDescription {
    return Intl.message(
      'An employee override has the highest priority and replaces group, site, and company rules.',
      name: 'graceGuardsDescription',
      desc: '',
      args: [],
    );
  }

  /// `Add Employee Override`
  String get graceAddGuardOverride {
    return Intl.message(
      'Add Employee Override',
      name: 'graceAddGuardOverride',
      desc: '',
      args: [],
    );
  }

  /// `Search employees`
  String get graceSearchGuards {
    return Intl.message(
      'Search employees',
      name: 'graceSearchGuards',
      desc: '',
      args: [],
    );
  }

  /// `Employee override`
  String get graceGuardOverride {
    return Intl.message(
      'Employee override',
      name: 'graceGuardOverride',
      desc: '',
      args: [],
    );
  }

  /// `Inherited`
  String get graceInherited {
    return Intl.message(
      'Inherited',
      name: 'graceInherited',
      desc: '',
      args: [],
    );
  }

  /// `No employees match your search.`
  String get graceNoGuards {
    return Intl.message(
      'No employees match your search.',
      name: 'graceNoGuards',
      desc: '',
      args: [],
    );
  }

  /// `Policy Preview`
  String get gracePreviewTitle {
    return Intl.message(
      'Policy Preview',
      name: 'gracePreviewTitle',
      desc: '',
      args: [],
    );
  }

  /// `Choose an employee to see the grace minutes that employee will receive on today's schedule.`
  String get gracePreviewDescription {
    return Intl.message(
      'Choose an employee to see the grace minutes that employee will receive on today\'s schedule.',
      name: 'gracePreviewDescription',
      desc: '',
      args: [],
    );
  }

  /// `Search by name, email, or badge number`
  String get graceSearchGuard {
    return Intl.message(
      'Search by name, email, or badge number',
      name: 'graceSearchGuard',
      desc: '',
      args: [],
    );
  }

  /// `No employees found`
  String get graceNoGuardsFound {
    return Intl.message(
      'No employees found',
      name: 'graceNoGuardsFound',
      desc: '',
      args: [],
    );
  }

  /// `Load more`
  String get graceLoadMore {
    return Intl.message('Load more', name: 'graceLoadMore', desc: '', args: []);
  }

  /// `Calculate Effective Policy`
  String get graceCalculate {
    return Intl.message(
      'Calculate Effective Policy',
      name: 'graceCalculate',
      desc: '',
      args: [],
    );
  }

  /// `Resolving...`
  String get graceResolving {
    return Intl.message(
      'Resolving...',
      name: 'graceResolving',
      desc: '',
      args: [],
    );
  }

  /// `Select an employee, then calculate the effective policy.`
  String get graceSelectGuardFirst {
    return Intl.message(
      'Select an employee, then calculate the effective policy.',
      name: 'graceSelectGuardFirst',
      desc: '',
      args: [],
    );
  }

  /// `Effective policy`
  String get graceEffectivePolicy {
    return Intl.message(
      'Effective policy',
      name: 'graceEffectivePolicy',
      desc: '',
      args: [],
    );
  }

  /// `Source`
  String get graceSource {
    return Intl.message('Source', name: 'graceSource', desc: '', args: []);
  }

  /// `This employee has an individual override. It replaces group, site, and company rules.`
  String get graceExplainGuard {
    return Intl.message(
      'This employee has an individual override. It replaces group, site, and company rules.',
      name: 'graceExplainGuard',
      desc: '',
      args: [],
    );
  }

  /// `No individual override. The group rule from {group} follows this employee onto every site, including {site}.`
  String graceExplainGroup(Object group, Object site) {
    return Intl.message(
      'No individual override. The group rule from $group follows this employee onto every site, including $site.',
      name: 'graceExplainGroup',
      desc: '',
      args: [group, site],
    );
  }

  /// `No employee or group override. The rule comes from the site {site}.`
  String graceExplainSite(Object site) {
    return Intl.message(
      'No employee or group override. The rule comes from the site $site.',
      name: 'graceExplainSite',
      desc: '',
      args: [site],
    );
  }

  /// `No employee, group, site, or company grace default. These minutes come from the previous attendance setting.`
  String get graceExplainLegacy {
    return Intl.message(
      'No employee, group, site, or company grace default. These minutes come from the previous attendance setting.',
      name: 'graceExplainLegacy',
      desc: '',
      args: [],
    );
  }

  /// `No employee, group, or site override. The rule comes from the company default.`
  String get graceExplainCompany {
    return Intl.message(
      'No employee, group, or site override. The rule comes from the company default.',
      name: 'graceExplainCompany',
      desc: '',
      args: [],
    );
  }

  /// `Site used: {site} (today's schedule).`
  String graceSiteFromSchedule(Object site) {
    return Intl.message(
      'Site used: $site (today\'s schedule).',
      name: 'graceSiteFromSchedule',
      desc: '',
      args: [site],
    );
  }

  /// `No schedule today. Site used: {site} (profile site).`
  String graceSiteFromProfile(Object site) {
    return Intl.message(
      'No schedule today. Site used: $site (profile site).',
      name: 'graceSiteFromProfile',
      desc: '',
      args: [site],
    );
  }

  /// `No schedule today and no profile site, so site rules were not applied.`
  String get graceSiteFromNone {
    return Intl.message(
      'No schedule today and no profile site, so site rules were not applied.',
      name: 'graceSiteFromNone',
      desc: '',
      args: [],
    );
  }

  /// `Group: {group}.`
  String graceGroupUsed(Object group) {
    return Intl.message(
      'Group: $group.',
      name: 'graceGroupUsed',
      desc: '',
      args: [group],
    );
  }

  /// `This employee is not in a group.`
  String get graceNoGroup {
    return Intl.message(
      'This employee is not in a group.',
      name: 'graceNoGroup',
      desc: '',
      args: [],
    );
  }

  /// `Group`
  String get graceGroup {
    return Intl.message('Group', name: 'graceGroup', desc: '', args: []);
  }

  /// `Remove Grace Override?`
  String get graceRemoveOverrideTitle {
    return Intl.message(
      'Remove Grace Override?',
      name: 'graceRemoveOverrideTitle',
      desc: '',
      args: [],
    );
  }

  /// `Removing the override for {name} will cause attendance to inherit from the parent level (group, site, or company default).`
  String graceRemoveOverrideBody(Object name) {
    return Intl.message(
      'Removing the override for $name will cause attendance to inherit from the parent level (group, site, or company default).',
      name: 'graceRemoveOverrideBody',
      desc: '',
      args: [name],
    );
  }

  /// `Yes, Remove Override`
  String get graceYesRemove {
    return Intl.message(
      'Yes, Remove Override',
      name: 'graceYesRemove',
      desc: '',
      args: [],
    );
  }

  /// `Override removed. Policy now inherits from the parent level.`
  String get graceOverrideRemoved {
    return Intl.message(
      'Override removed. Policy now inherits from the parent level.',
      name: 'graceOverrideRemoved',
      desc: '',
      args: [],
    );
  }

  /// `Delete Group "{name}"?`
  String graceDeleteGroupTitle(Object name) {
    return Intl.message(
      'Delete Group "$name"?',
      name: 'graceDeleteGroupTitle',
      desc: '',
      args: [name],
    );
  }

  /// `This group and its member assignments will be deleted. Any group-level grace override will revert to site or company defaults.`
  String get graceDeleteGroupBody {
    return Intl.message(
      'This group and its member assignments will be deleted. Any group-level grace override will revert to site or company defaults.',
      name: 'graceDeleteGroupBody',
      desc: '',
      args: [],
    );
  }

  /// `Yes, Delete Group`
  String get graceYesDeleteGroup {
    return Intl.message(
      'Yes, Delete Group',
      name: 'graceYesDeleteGroup',
      desc: '',
      args: [],
    );
  }

  /// `Employee group deleted successfully.`
  String get graceGroupDeleted {
    return Intl.message(
      'Employee group deleted successfully.',
      name: 'graceGroupDeleted',
      desc: '',
      args: [],
    );
  }

  /// `Company Default Grace Policy`
  String get graceCompanyPolicyTitle {
    return Intl.message(
      'Company Default Grace Policy',
      name: 'graceCompanyPolicyTitle',
      desc: '',
      args: [],
    );
  }

  /// `Site Override: {name}`
  String graceSiteOverrideNamed(Object name) {
    return Intl.message(
      'Site Override: $name',
      name: 'graceSiteOverrideNamed',
      desc: '',
      args: [name],
    );
  }

  /// `Add Site Grace Override`
  String get graceAddSiteGraceTitle {
    return Intl.message(
      'Add Site Grace Override',
      name: 'graceAddSiteGraceTitle',
      desc: '',
      args: [],
    );
  }

  /// `Group Override: {name}`
  String graceGroupOverrideNamed(Object name) {
    return Intl.message(
      'Group Override: $name',
      name: 'graceGroupOverrideNamed',
      desc: '',
      args: [name],
    );
  }

  /// `Add Employee Group Grace Override`
  String get graceAddGroupGraceTitle {
    return Intl.message(
      'Add Employee Group Grace Override',
      name: 'graceAddGroupGraceTitle',
      desc: '',
      args: [],
    );
  }

  /// `Employee Override: {name}`
  String graceGuardOverrideNamed(Object name) {
    return Intl.message(
      'Employee Override: $name',
      name: 'graceGuardOverrideNamed',
      desc: '',
      args: [name],
    );
  }

  /// `Add Employee Grace Override`
  String get graceAddGuardGraceTitle {
    return Intl.message(
      'Add Employee Grace Override',
      name: 'graceAddGuardGraceTitle',
      desc: '',
      args: [],
    );
  }

  /// `Select {target}`
  String graceSelectTarget(Object target) {
    return Intl.message(
      'Select $target',
      name: 'graceSelectTarget',
      desc: '',
      args: [target],
    );
  }

  /// `Select a target before saving.`
  String get graceTargetRequired {
    return Intl.message(
      'Select a target before saving.',
      name: 'graceTargetRequired',
      desc: '',
      args: [],
    );
  }

  /// `Late Check-In Grace (Minutes)`
  String get graceLateField {
    return Intl.message(
      'Late Check-In Grace (Minutes)',
      name: 'graceLateField',
      desc: '',
      args: [],
    );
  }

  /// `Early Check-Out Grace (Minutes)`
  String get graceEarlyField {
    return Intl.message(
      'Early Check-Out Grace (Minutes)',
      name: 'graceEarlyField',
      desc: '',
      args: [],
    );
  }

  /// `Enter a whole number from 0 to 240.`
  String get graceMinutesRange {
    return Intl.message(
      'Enter a whole number from 0 to 240.',
      name: 'graceMinutesRange',
      desc: '',
      args: [],
    );
  }

  /// `Grace configuration updated successfully.`
  String get graceGraceUpdated {
    return Intl.message(
      'Grace configuration updated successfully.',
      name: 'graceGraceUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Grace configuration created successfully.`
  String get graceGraceCreated {
    return Intl.message(
      'Grace configuration created successfully.',
      name: 'graceGraceCreated',
      desc: '',
      args: [],
    );
  }

  /// `Create New Employee Group`
  String get graceCreateGroupTitle {
    return Intl.message(
      'Create New Employee Group',
      name: 'graceCreateGroupTitle',
      desc: '',
      args: [],
    );
  }

  /// `Group Name`
  String get graceGroupName {
    return Intl.message(
      'Group Name',
      name: 'graceGroupName',
      desc: '',
      args: [],
    );
  }

  /// `e.g. Night Shift Patrol Team`
  String get graceGroupNameHint {
    return Intl.message(
      'e.g. Night Shift Patrol Team',
      name: 'graceGroupNameHint',
      desc: '',
      args: [],
    );
  }

  /// `Description (Optional)`
  String get graceDescriptionOptional {
    return Intl.message(
      'Description (Optional)',
      name: 'graceDescriptionOptional',
      desc: '',
      args: [],
    );
  }

  /// `Brief description of this group...`
  String get graceGroupDescriptionHint {
    return Intl.message(
      'Brief description of this group...',
      name: 'graceGroupDescriptionHint',
      desc: '',
      args: [],
    );
  }

  /// `Edit Site Supervisor Group`
  String get graceEditGroupTitleSiteSupervisor {
    return Intl.message(
      'Edit Site Supervisor Group',
      name: 'graceEditGroupTitleSiteSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Edit Employee Group`
  String get graceEditGroupTitle {
    return Intl.message(
      'Edit Employee Group',
      name: 'graceEditGroupTitle',
      desc: '',
      args: [],
    );
  }

  /// `Group name is required.`
  String get graceNameRequired {
    return Intl.message(
      'Group name is required.',
      name: 'graceNameRequired',
      desc: '',
      args: [],
    );
  }

  /// `Employee group created successfully.`
  String get graceGroupCreated {
    return Intl.message(
      'Employee group created successfully.',
      name: 'graceGroupCreated',
      desc: '',
      args: [],
    );
  }

  /// `Employee group updated successfully.`
  String get graceGroupUpdated {
    return Intl.message(
      'Employee group updated successfully.',
      name: 'graceGroupUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Manage Members: {name}`
  String graceManageMembers(Object name) {
    return Intl.message(
      'Manage Members: $name',
      name: 'graceManageMembers',
      desc: '',
      args: [name],
    );
  }

  /// `{count} selected`
  String graceSelectedCount(Object count) {
    return Intl.message(
      '$count selected',
      name: 'graceSelectedCount',
      desc: '',
      args: [count],
    );
  }

  /// `Search employees by name, email, or badge number`
  String get graceSearchMembers {
    return Intl.message(
      'Search employees by name, email, or badge number',
      name: 'graceSearchMembers',
      desc: '',
      args: [],
    );
  }

  /// `An employee can belong to only one group. Employees already assigned to another group cannot be selected.`
  String get graceOneGroupNote {
    return Intl.message(
      'An employee can belong to only one group. Employees already assigned to another group cannot be selected.',
      name: 'graceOneGroupNote',
      desc: '',
      args: [],
    );
  }

  /// `Group members updated successfully ({count} employees).`
  String graceMembersSaved(Object count) {
    return Intl.message(
      'Group members updated successfully ($count employees).',
      name: 'graceMembersSaved',
      desc: '',
      args: [count],
    );
  }

  /// `Already in {group}`
  String graceAssignedTo(Object group) {
    return Intl.message(
      'Already in $group',
      name: 'graceAssignedTo',
      desc: '',
      args: [group],
    );
  }

  /// `Employees checking in within this period after shift start will not be marked late (0–240 mins).`
  String get graceLateFieldHelp {
    return Intl.message(
      'Employees checking in within this period after shift start will not be marked late (0–240 mins).',
      name: 'graceLateFieldHelp',
      desc: '',
      args: [],
    );
  }

  /// `Employees checking out within this period before scheduled shift end will not trigger an early departure warning (0–240 mins).`
  String get graceEarlyFieldHelp {
    return Intl.message(
      'Employees checking out within this period before scheduled shift end will not trigger an early departure warning (0–240 mins).',
      name: 'graceEarlyFieldHelp',
      desc: '',
      args: [],
    );
  }

  /// `Replaced`
  String get replaced {
    return Intl.message('Replaced', name: 'replaced', desc: '', args: []);
  }

  /// `Chat`
  String get chat {
    return Intl.message('Chat', name: 'chat', desc: '', args: []);
  }

  /// `New Chat`
  String get chatNew {
    return Intl.message('New Chat', name: 'chatNew', desc: '', args: []);
  }

  /// `Search people...`
  String get chatSearchPeople {
    return Intl.message(
      'Search people...',
      name: 'chatSearchPeople',
      desc: '',
      args: [],
    );
  }

  /// `Search conversations`
  String get chatSearchConversations {
    return Intl.message(
      'Search conversations',
      name: 'chatSearchConversations',
      desc: '',
      args: [],
    );
  }

  /// `Write a message...`
  String get chatWriteMessage {
    return Intl.message(
      'Write a message...',
      name: 'chatWriteMessage',
      desc: '',
      args: [],
    );
  }

  /// `No conversations yet`
  String get chatNoConversations {
    return Intl.message(
      'No conversations yet',
      name: 'chatNoConversations',
      desc: '',
      args: [],
    );
  }

  /// `Start a new chat with your team members.`
  String get chatNoConversationsHint {
    return Intl.message(
      'Start a new chat with your team members.',
      name: 'chatNoConversationsHint',
      desc: '',
      args: [],
    );
  }

  /// `Something went wrong`
  String get chatSomethingWrong {
    return Intl.message(
      'Something went wrong',
      name: 'chatSomethingWrong',
      desc: '',
      args: [],
    );
  }

  /// `We couldn't load your conversations. Please try again.`
  String get chatLoadConversationsFailed {
    return Intl.message(
      'We couldn\'t load your conversations. Please try again.',
      name: 'chatLoadConversationsFailed',
      desc: '',
      args: [],
    );
  }

  /// `No people found`
  String get chatNoPeople {
    return Intl.message(
      'No people found',
      name: 'chatNoPeople',
      desc: '',
      args: [],
    );
  }

  /// `Try a different search or check again later.`
  String get chatNoPeopleHint {
    return Intl.message(
      'Try a different search or check again later.',
      name: 'chatNoPeopleHint',
      desc: '',
      args: [],
    );
  }

  /// `We couldn't load the recipients. Please try again.`
  String get chatLoadRecipientsFailed {
    return Intl.message(
      'We couldn\'t load the recipients. Please try again.',
      name: 'chatLoadRecipientsFailed',
      desc: '',
      args: [],
    );
  }

  /// `No messages yet`
  String get chatNoMessages {
    return Intl.message(
      'No messages yet',
      name: 'chatNoMessages',
      desc: '',
      args: [],
    );
  }

  /// `Start the conversation with {name}.`
  String chatStartWith(Object name) {
    return Intl.message(
      'Start the conversation with $name.',
      name: 'chatStartWith',
      desc: '',
      args: [name],
    );
  }

  /// `Couldn't load messages`
  String get chatLoadMessagesFailed {
    return Intl.message(
      'Couldn\'t load messages',
      name: 'chatLoadMessagesFailed',
      desc: '',
      args: [],
    );
  }

  /// `Please try again.`
  String get chatTryAgain {
    return Intl.message(
      'Please try again.',
      name: 'chatTryAgain',
      desc: '',
      args: [],
    );
  }

  /// `View Profile`
  String get chatViewProfile {
    return Intl.message(
      'View Profile',
      name: 'chatViewProfile',
      desc: '',
      args: [],
    );
  }

  /// `Clear Chat`
  String get chatClear {
    return Intl.message('Clear Chat', name: 'chatClear', desc: '', args: []);
  }

  /// `Delete Chat`
  String get chatDelete {
    return Intl.message('Delete Chat', name: 'chatDelete', desc: '', args: []);
  }

  /// `Clear chat?`
  String get chatClearTitle {
    return Intl.message(
      'Clear chat?',
      name: 'chatClearTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to clear this conversation history?`
  String get chatClearConfirm {
    return Intl.message(
      'Are you sure you want to clear this conversation history?',
      name: 'chatClearConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Delete chat?`
  String get chatDeleteTitle {
    return Intl.message(
      'Delete chat?',
      name: 'chatDeleteTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to delete this conversation?`
  String get chatDeleteConfirm {
    return Intl.message(
      'Are you sure you want to delete this conversation?',
      name: 'chatDeleteConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Unread`
  String get chatUnread {
    return Intl.message('Unread', name: 'chatUnread', desc: '', args: []);
  }

  /// `Employees`
  String get chatGuards {
    return Intl.message('Employees', name: 'chatGuards', desc: '', args: []);
  }

  /// `Supervisors`
  String get chatSupervisors {
    return Intl.message(
      'Supervisors',
      name: 'chatSupervisors',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisors`
  String get chatSiteSupervisors {
    return Intl.message(
      'Site Supervisors',
      name: 'chatSiteSupervisors',
      desc: '',
      args: [],
    );
  }

  /// `Company`
  String get chatCompany {
    return Intl.message('Company', name: 'chatCompany', desc: '', args: []);
  }

  /// `Company Roles`
  String get chatCompanyRoles {
    return Intl.message(
      'Company Roles',
      name: 'chatCompanyRoles',
      desc: '',
      args: [],
    );
  }

  /// `Employee`
  String get chatRoleGuard {
    return Intl.message('Employee', name: 'chatRoleGuard', desc: '', args: []);
  }

  /// `Connecting…`
  String get chatConnecting {
    return Intl.message(
      'Connecting…',
      name: 'chatConnecting',
      desc: '',
      args: [],
    );
  }

  /// `Message cannot exceed 2000 characters.`
  String get chatMessageTooLong {
    return Intl.message(
      'Message cannot exceed 2000 characters.',
      name: 'chatMessageTooLong',
      desc: '',
      args: [],
    );
  }

  /// `You can upload up to 5 files.`
  String get chatMaxFiles {
    return Intl.message(
      'You can upload up to 5 files.',
      name: 'chatMaxFiles',
      desc: '',
      args: [],
    );
  }

  /// `Only image, video, or audio files are allowed.`
  String get chatInvalidMedia {
    return Intl.message(
      'Only image, video, or audio files are allowed.',
      name: 'chatInvalidMedia',
      desc: '',
      args: [],
    );
  }

  /// `Only PDF files are allowed.`
  String get chatInvalidPdf {
    return Intl.message(
      'Only PDF files are allowed.',
      name: 'chatInvalidPdf',
      desc: '',
      args: [],
    );
  }

  /// `Only DOC and DOCX files are allowed.`
  String get chatInvalidDocument {
    return Intl.message(
      'Only DOC and DOCX files are allowed.',
      name: 'chatInvalidDocument',
      desc: '',
      args: [],
    );
  }

  /// `PDF`
  String get chatPdf {
    return Intl.message('PDF', name: 'chatPdf', desc: '', args: []);
  }

  /// `Document`
  String get chatDocument {
    return Intl.message('Document', name: 'chatDocument', desc: '', args: []);
  }

  /// `File is too large (max {size}MB).`
  String chatFileTooLarge(Object size) {
    return Intl.message(
      'File is too large (max ${size}MB).',
      name: 'chatFileTooLarge',
      desc: '',
      args: [size],
    );
  }

  /// `Failed to upload files.`
  String get chatUploadFailed {
    return Intl.message(
      'Failed to upload files.',
      name: 'chatUploadFailed',
      desc: '',
      args: [],
    );
  }

  /// `Original message is unavailable.`
  String get chatOriginalUnavailable {
    return Intl.message(
      'Original message is unavailable.',
      name: 'chatOriginalUnavailable',
      desc: '',
      args: [],
    );
  }

  /// `Photo`
  String get chatPhoto {
    return Intl.message('Photo', name: 'chatPhoto', desc: '', args: []);
  }

  /// `Send current location`
  String get chatSendCurrentLocation {
    return Intl.message(
      'Send current location',
      name: 'chatSendCurrentLocation',
      desc: '',
      args: [],
    );
  }

  /// `Accurate to {meters}m`
  String chatAccurateTo(Object meters) {
    return Intl.message(
      'Accurate to ${meters}m',
      name: 'chatAccurateTo',
      desc: '',
      args: [meters],
    );
  }

  /// `Video`
  String get chatVideo {
    return Intl.message('Video', name: 'chatVideo', desc: '', args: []);
  }

  /// `Audio`
  String get chatAudio {
    return Intl.message('Audio', name: 'chatAudio', desc: '', args: []);
  }

  /// `Media`
  String get chatMedia {
    return Intl.message('Media', name: 'chatMedia', desc: '', args: []);
  }

  /// `Edited`
  String get chatEdited {
    return Intl.message('Edited', name: 'chatEdited', desc: '', args: []);
  }

  /// `Reply`
  String get chatReply {
    return Intl.message('Reply', name: 'chatReply', desc: '', args: []);
  }

  /// `Go to original message`
  String get chatGoToMessage {
    return Intl.message(
      'Go to original message',
      name: 'chatGoToMessage',
      desc: '',
      args: [],
    );
  }

  /// `You are no longer assigned to this site. Messaging is no longer available.`
  String get chatStopGuardSelf {
    return Intl.message(
      'You are no longer assigned to this site. Messaging is no longer available.',
      name: 'chatStopGuardSelf',
      desc: '',
      args: [],
    );
  }

  /// `Conversation stopped because the employee site changed.`
  String get chatStopGuard {
    return Intl.message(
      'Conversation stopped because the employee site changed.',
      name: 'chatStopGuard',
      desc: '',
      args: [],
    );
  }

  /// `You are no longer part of this site.`
  String get chatStopSupervisorSelf {
    return Intl.message(
      'You are no longer part of this site.',
      name: 'chatStopSupervisorSelf',
      desc: '',
      args: [],
    );
  }

  /// `This supervisor is no longer part of this site.`
  String get chatStopSupervisor {
    return Intl.message(
      'This supervisor is no longer part of this site.',
      name: 'chatStopSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `This user has been deactivated. Messaging is no longer available.`
  String get chatStopDeactivated {
    return Intl.message(
      'This user has been deactivated. Messaging is no longer available.',
      name: 'chatStopDeactivated',
      desc: '',
      args: [],
    );
  }

  /// `This user has been deleted. Messaging is no longer available.`
  String get chatStopDeleted {
    return Intl.message(
      'This user has been deleted. Messaging is no longer available.',
      name: 'chatStopDeleted',
      desc: '',
      args: [],
    );
  }

  /// `No conversations match your search.`
  String get chatNoMatches {
    return Intl.message(
      'No conversations match your search.',
      name: 'chatNoMatches',
      desc: '',
      args: [],
    );
  }

  /// `Unknown`
  String get chatUnknown {
    return Intl.message('Unknown', name: 'chatUnknown', desc: '', args: []);
  }

  /// `Groups`
  String get chatGroups {
    return Intl.message('Groups', name: 'chatGroups', desc: '', args: []);
  }

  /// `Create group`
  String get chatCreateGroup {
    return Intl.message(
      'Create group',
      name: 'chatCreateGroup',
      desc: '',
      args: [],
    );
  }

  /// `Group name`
  String get chatGroupName {
    return Intl.message(
      'Group name',
      name: 'chatGroupName',
      desc: '',
      args: [],
    );
  }

  /// `Description (optional)`
  String get chatGroupDescription {
    return Intl.message(
      'Description (optional)',
      name: 'chatGroupDescription',
      desc: '',
      args: [],
    );
  }

  /// `Group name is required.`
  String get chatGroupNameRequired {
    return Intl.message(
      'Group name is required.',
      name: 'chatGroupNameRequired',
      desc: '',
      args: [],
    );
  }

  /// `Group name must be at least 3 characters.`
  String get chatGroupNameMin {
    return Intl.message(
      'Group name must be at least 3 characters.',
      name: 'chatGroupNameMin',
      desc: '',
      args: [],
    );
  }

  /// `Group name must be at most 100 characters.`
  String get chatGroupNameMax {
    return Intl.message(
      'Group name must be at most 100 characters.',
      name: 'chatGroupNameMax',
      desc: '',
      args: [],
    );
  }

  /// `Description must be at most 500 characters.`
  String get chatGroupDescriptionMax {
    return Intl.message(
      'Description must be at most 500 characters.',
      name: 'chatGroupDescriptionMax',
      desc: '',
      args: [],
    );
  }

  /// `Select at least one member.`
  String get chatGroupMinMembers {
    return Intl.message(
      'Select at least one member.',
      name: 'chatGroupMinMembers',
      desc: '',
      args: [],
    );
  }

  /// `Group created.`
  String get chatGroupCreated {
    return Intl.message(
      'Group created.',
      name: 'chatGroupCreated',
      desc: '',
      args: [],
    );
  }

  /// `Group updated.`
  String get chatGroupUpdated {
    return Intl.message(
      'Group updated.',
      name: 'chatGroupUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Members`
  String get chatGroupMembers {
    return Intl.message(
      'Members',
      name: 'chatGroupMembers',
      desc: '',
      args: [],
    );
  }

  /// `{count} members`
  String chatGroupMemberCount(Object count) {
    return Intl.message(
      '$count members',
      name: 'chatGroupMemberCount',
      desc: '',
      args: [count],
    );
  }

  /// `Group info`
  String get chatGroupInfo {
    return Intl.message(
      'Group info',
      name: 'chatGroupInfo',
      desc: '',
      args: [],
    );
  }

  /// `Edit group`
  String get chatGroupEdit {
    return Intl.message(
      'Edit group',
      name: 'chatGroupEdit',
      desc: '',
      args: [],
    );
  }

  /// `Delete group`
  String get chatGroupDelete {
    return Intl.message(
      'Delete group',
      name: 'chatGroupDelete',
      desc: '',
      args: [],
    );
  }

  /// `Delete group?`
  String get chatGroupDeleteTitle {
    return Intl.message(
      'Delete group?',
      name: 'chatGroupDeleteTitle',
      desc: '',
      args: [],
    );
  }

  /// `This will delete the group for all members.`
  String get chatGroupDeleteConfirm {
    return Intl.message(
      'This will delete the group for all members.',
      name: 'chatGroupDeleteConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Leave group`
  String get chatGroupLeave {
    return Intl.message(
      'Leave group',
      name: 'chatGroupLeave',
      desc: '',
      args: [],
    );
  }

  /// `Leave group?`
  String get chatGroupLeaveTitle {
    return Intl.message(
      'Leave group?',
      name: 'chatGroupLeaveTitle',
      desc: '',
      args: [],
    );
  }

  /// `You will no longer receive messages from this group.`
  String get chatGroupLeaveConfirm {
    return Intl.message(
      'You will no longer receive messages from this group.',
      name: 'chatGroupLeaveConfirm',
      desc: '',
      args: [],
    );
  }

  /// `You left the group.`
  String get chatGroupLeft {
    return Intl.message(
      'You left the group.',
      name: 'chatGroupLeft',
      desc: '',
      args: [],
    );
  }

  /// `Add members`
  String get chatGroupAddMembers {
    return Intl.message(
      'Add members',
      name: 'chatGroupAddMembers',
      desc: '',
      args: [],
    );
  }

  /// `Remove member?`
  String get chatGroupRemoveTitle {
    return Intl.message(
      'Remove member?',
      name: 'chatGroupRemoveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Remove {name} from this group?`
  String chatGroupRemoveConfirm(Object name) {
    return Intl.message(
      'Remove $name from this group?',
      name: 'chatGroupRemoveConfirm',
      desc: '',
      args: [name],
    );
  }

  /// `No groups yet`
  String get chatNoGroups {
    return Intl.message(
      'No groups yet',
      name: 'chatNoGroups',
      desc: '',
      args: [],
    );
  }

  /// `Create a group to message several people at once.`
  String get chatNoGroupsHint {
    return Intl.message(
      'Create a group to message several people at once.',
      name: 'chatNoGroupsHint',
      desc: '',
      args: [],
    );
  }

  /// `You`
  String get chatYou {
    return Intl.message('You', name: 'chatYou', desc: '', args: []);
  }

  /// `{actor} added {targets}`
  String chatSystemMemberAdded(Object actor, Object targets) {
    return Intl.message(
      '$actor added $targets',
      name: 'chatSystemMemberAdded',
      desc: '',
      args: [actor, targets],
    );
  }

  /// `{actor} removed {target}`
  String chatSystemMemberRemoved(Object actor, Object target) {
    return Intl.message(
      '$actor removed $target',
      name: 'chatSystemMemberRemoved',
      desc: '',
      args: [actor, target],
    );
  }

  /// `{actor} left`
  String chatSystemMemberLeft(Object actor) {
    return Intl.message(
      '$actor left',
      name: 'chatSystemMemberLeft',
      desc: '',
      args: [actor],
    );
  }

  /// `Admin`
  String get chatGroupAdmin {
    return Intl.message('Admin', name: 'chatGroupAdmin', desc: '', args: []);
  }

  /// `Select members`
  String get chatSelectMembers {
    return Intl.message(
      'Select members',
      name: 'chatSelectMembers',
      desc: '',
      args: [],
    );
  }

  /// `Search members`
  String get chatSearchMembers {
    return Intl.message(
      'Search members',
      name: 'chatSearchMembers',
      desc: '',
      args: [],
    );
  }

  /// `No description`
  String get chatGroupNoDescription {
    return Intl.message(
      'No description',
      name: 'chatGroupNoDescription',
      desc: '',
      args: [],
    );
  }

  /// `Remove photo`
  String get chatGroupRemovePhoto {
    return Intl.message(
      'Remove photo',
      name: 'chatGroupRemovePhoto',
      desc: '',
      args: [],
    );
  }

  /// `You cannot create a group.`
  String get chatGroupNotAllowed {
    return Intl.message(
      'You cannot create a group.',
      name: 'chatGroupNotAllowed',
      desc: '',
      args: [],
    );
  }

  /// `Only the group admin can do this.`
  String get chatGroupNotAdmin {
    return Intl.message(
      'Only the group admin can do this.',
      name: 'chatGroupNotAdmin',
      desc: '',
      args: [],
    );
  }

  /// `You are not a member of this group.`
  String get chatGroupNotMember {
    return Intl.message(
      'You are not a member of this group.',
      name: 'chatGroupNotMember',
      desc: '',
      args: [],
    );
  }

  /// `This group is no longer available.`
  String get chatGroupNotFound {
    return Intl.message(
      'This group is no longer available.',
      name: 'chatGroupNotFound',
      desc: '',
      args: [],
    );
  }

  /// `One or more people cannot be added to this group.`
  String get chatGroupMemberNotEligible {
    return Intl.message(
      'One or more people cannot be added to this group.',
      name: 'chatGroupMemberNotEligible',
      desc: '',
      args: [],
    );
  }

  /// `Peer Verification`
  String get peerVerification {
    return Intl.message(
      'Peer Verification',
      name: 'peerVerification',
      desc: '',
      args: [],
    );
  }

  /// `Assign Peer Verification`
  String get assignPeerVerification {
    return Intl.message(
      'Assign Peer Verification',
      name: 'assignPeerVerification',
      desc: '',
      args: [],
    );
  }

  /// `Assign again`
  String get assignPeerVerificationAgain {
    return Intl.message(
      'Assign again',
      name: 'assignPeerVerificationAgain',
      desc: '',
      args: [],
    );
  }

  /// `Peer Verification assigned. The selected colleagues have been notified.`
  String get peerVerificationAssignedSuccessfully {
    return Intl.message(
      'Peer Verification assigned. The selected colleagues have been notified.',
      name: 'peerVerificationAssignedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Peer Verification assigned again.`
  String get peerVerificationReassignedSuccessfully {
    return Intl.message(
      'Peer Verification assigned again.',
      name: 'peerVerificationReassignedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `No peer verifications found`
  String get noPeerVerificationsFound {
    return Intl.message(
      'No peer verifications found',
      name: 'noPeerVerificationsFound',
      desc: '',
      args: [],
    );
  }

  /// `You have no Peer Verification assignments.`
  String get noPeerVerificationAssignments {
    return Intl.message(
      'You have no Peer Verification assignments.',
      name: 'noPeerVerificationAssignments',
      desc: '',
      args: [],
    );
  }

  /// `Colleague`
  String get peerVerificationColleague {
    return Intl.message(
      'Colleague',
      name: 'peerVerificationColleague',
      desc: '',
      args: [],
    );
  }

  /// `Photo time`
  String get peerVerificationPhotoTime {
    return Intl.message(
      'Photo time',
      name: 'peerVerificationPhotoTime',
      desc: '',
      args: [],
    );
  }

  /// `Peer Verified`
  String get peerVerificationVerified {
    return Intl.message(
      'Peer Verified',
      name: 'peerVerificationVerified',
      desc: '',
      args: [],
    );
  }

  /// `Failed`
  String get peerVerificationFailed {
    return Intl.message(
      'Failed',
      name: 'peerVerificationFailed',
      desc: '',
      args: [],
    );
  }

  /// `Select guard`
  String get peerVerificationSelectEmployee {
    return Intl.message(
      'Select guard',
      name: 'peerVerificationSelectEmployee',
      desc: '',
      args: [],
    );
  }

  /// `Select site`
  String get peerVerificationSelectSite {
    return Intl.message(
      'Select site',
      name: 'peerVerificationSelectSite',
      desc: '',
      args: [],
    );
  }

  /// `Search site`
  String get peerVerificationSearchSite {
    return Intl.message(
      'Search site',
      name: 'peerVerificationSearchSite',
      desc: '',
      args: [],
    );
  }

  /// `No guards are checked in right now.`
  String get peerVerificationNoCheckedInEmployees {
    return Intl.message(
      'No guards are checked in right now.',
      name: 'peerVerificationNoCheckedInEmployees',
      desc: '',
      args: [],
    );
  }

  /// `No guard found`
  String get peerVerificationEmployeeNotFound {
    return Intl.message(
      'No guard found',
      name: 'peerVerificationEmployeeNotFound',
      desc: '',
      args: [],
    );
  }

  /// `Select colleagues`
  String get peerVerificationSelectColleagues {
    return Intl.message(
      'Select colleagues',
      name: 'peerVerificationSelectColleagues',
      desc: '',
      args: [],
    );
  }

  /// `No other guards are available at this site.`
  String get peerVerificationNoColleagues {
    return Intl.message(
      'No other guards are available at this site.',
      name: 'peerVerificationNoColleagues',
      desc: '',
      args: [],
    );
  }

  /// `Deadline (minutes)`
  String get peerVerificationDeadlineMinutes {
    return Intl.message(
      'Deadline (minutes)',
      name: 'peerVerificationDeadlineMinutes',
      desc: '',
      args: [],
    );
  }

  /// `Deadline passed with no accepted photo`
  String get peerVerificationReasonDeadline {
    return Intl.message(
      'Deadline passed with no accepted photo',
      name: 'peerVerificationReasonDeadline',
      desc: '',
      args: [],
    );
  }

  /// `Photo was taken outside the site`
  String get peerVerificationReasonOutside {
    return Intl.message(
      'Photo was taken outside the site',
      name: 'peerVerificationReasonOutside',
      desc: '',
      args: [],
    );
  }

  /// `Employee had already checked out`
  String get peerVerificationReasonCheckedOut {
    return Intl.message(
      'Employee had already checked out',
      name: 'peerVerificationReasonCheckedOut',
      desc: '',
      args: [],
    );
  }

  /// `Take photo`
  String get peerVerificationTakePhoto {
    return Intl.message(
      'Take photo',
      name: 'peerVerificationTakePhoto',
      desc: '',
      args: [],
    );
  }

  /// `Submit photo`
  String get peerVerificationSubmitPhoto {
    return Intl.message(
      'Submit photo',
      name: 'peerVerificationSubmitPhoto',
      desc: '',
      args: [],
    );
  }

  /// `Take a live photo of the employee named below.`
  String get peerVerificationCaptureHint {
    return Intl.message(
      'Take a live photo of the employee named below.',
      name: 'peerVerificationCaptureHint',
      desc: '',
      args: [],
    );
  }

  /// `Only add a note if you are not able to submit the image.`
  String get peerVerificationSubmitNoteHint {
    return Intl.message(
      'Only add a note if you are not able to submit the image.',
      name: 'peerVerificationSubmitNoteHint',
      desc: '',
      args: [],
    );
  }

  /// `Explain why the photo could not be taken...`
  String get peerVerificationSubmitNotePlaceholder {
    return Intl.message(
      'Explain why the photo could not be taken...',
      name: 'peerVerificationSubmitNotePlaceholder',
      desc: '',
      args: [],
    );
  }

  /// `Submit note`
  String get peerVerificationSubmitNote {
    return Intl.message(
      'Submit note',
      name: 'peerVerificationSubmitNote',
      desc: '',
      args: [],
    );
  }

  /// `Submit a photo or a note.`
  String get peerVerificationPhotoOrNoteRequired {
    return Intl.message(
      'Submit a photo or a note.',
      name: 'peerVerificationPhotoOrNoteRequired',
      desc: '',
      args: [],
    );
  }

  /// `Location is required before you can submit.`
  String get peerVerificationLocationRequired {
    return Intl.message(
      'Location is required before you can submit.',
      name: 'peerVerificationLocationRequired',
      desc: '',
      args: [],
    );
  }

  /// `Deadline must be between 5 and 240 minutes.`
  String get peerVerificationDeadlineRange {
    return Intl.message(
      'Deadline must be between 5 and 240 minutes.',
      name: 'peerVerificationDeadlineRange',
      desc: '',
      args: [],
    );
  }

  /// `A live camera is required. Open the camera and take the photo now.`
  String get peerVerificationCameraRequired {
    return Intl.message(
      'A live camera is required. Open the camera and take the photo now.',
      name: 'peerVerificationCameraRequired',
      desc: '',
      args: [],
    );
  }

  /// `All statuses`
  String get peerVerificationAllStatuses {
    return Intl.message(
      'All statuses',
      name: 'peerVerificationAllStatuses',
      desc: '',
      args: [],
    );
  }

  /// `All sites`
  String get peerVerificationAllSites {
    return Intl.message(
      'All sites',
      name: 'peerVerificationAllSites',
      desc: '',
      args: [],
    );
  }

  /// `Review note`
  String get peerVerificationReviewNote {
    return Intl.message(
      'Review note',
      name: 'peerVerificationReviewNote',
      desc: '',
      args: [],
    );
  }

  /// `Peer Verification Assigned`
  String get peerVerificationAssigned {
    return Intl.message(
      'Peer Verification Assigned',
      name: 'peerVerificationAssigned',
      desc: '',
      args: [],
    );
  }

  /// `Photo`
  String get peerVerificationPhoto {
    return Intl.message(
      'Photo',
      name: 'peerVerificationPhoto',
      desc: '',
      args: [],
    );
  }

  /// `Select at least one colleague.`
  String get peerVerificationColleaguesRequired {
    return Intl.message(
      'Select at least one colleague.',
      name: 'peerVerificationColleaguesRequired',
      desc: '',
      args: [],
    );
  }

  /// `Penalty List`
  String get penaltyList {
    return Intl.message(
      'Penalty List',
      name: 'penaltyList',
      desc: '',
      args: [],
    );
  }

  /// `Pending and approved penalties for this payroll month. Review each tab before releasing salary.`
  String get payrollPenaltyListHint {
    return Intl.message(
      'Pending and approved penalties for this payroll month. Review each tab before releasing salary.',
      name: 'payrollPenaltyListHint',
      desc: '',
      args: [],
    );
  }

  /// `Bank details updated successfully.`
  String get bankDetailsUpdatedSuccessfully {
    return Intl.message(
      'Bank details updated successfully.',
      name: 'bankDetailsUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Account holder name must be at least 2 characters.`
  String get accountHolderNameMin {
    return Intl.message(
      'Account holder name must be at least 2 characters.',
      name: 'accountHolderNameMin',
      desc: '',
      args: [],
    );
  }

  /// `Account holder name must be at most 55 characters.`
  String get accountHolderNameMax {
    return Intl.message(
      'Account holder name must be at most 55 characters.',
      name: 'accountHolderNameMax',
      desc: '',
      args: [],
    );
  }

  /// `Account number must be at least 16 characters.`
  String get accountNumberMin {
    return Intl.message(
      'Account number must be at least 16 characters.',
      name: 'accountNumberMin',
      desc: '',
      args: [],
    );
  }

  /// `Account number must be at most 30 characters.`
  String get accountNumberMax {
    return Intl.message(
      'Account number must be at most 30 characters.',
      name: 'accountNumberMax',
      desc: '',
      args: [],
    );
  }

  /// `Bank name must be at least 2 characters.`
  String get bankNameMin {
    return Intl.message(
      'Bank name must be at least 2 characters.',
      name: 'bankNameMin',
      desc: '',
      args: [],
    );
  }

  /// `Bank name must be at most 55 characters.`
  String get bankNameMax {
    return Intl.message(
      'Bank name must be at most 55 characters.',
      name: 'bankNameMax',
      desc: '',
      args: [],
    );
  }

  /// `IBAN code must be at least 8 characters.`
  String get swiftCodeMin {
    return Intl.message(
      'IBAN code must be at least 8 characters.',
      name: 'swiftCodeMin',
      desc: '',
      args: [],
    );
  }

  /// `IBAN code must be at most 16 characters.`
  String get swiftCodeMax {
    return Intl.message(
      'IBAN code must be at most 16 characters.',
      name: 'swiftCodeMax',
      desc: '',
      args: [],
    );
  }

  /// `Enter account number`
  String get enterAccountNumber {
    return Intl.message(
      'Enter account number',
      name: 'enterAccountNumber',
      desc: '',
      args: [],
    );
  }

  /// `Enter account holder name`
  String get enterAccountHolderName {
    return Intl.message(
      'Enter account holder name',
      name: 'enterAccountHolderName',
      desc: '',
      args: [],
    );
  }

  /// `Enter bank name`
  String get enterBankName {
    return Intl.message(
      'Enter bank name',
      name: 'enterBankName',
      desc: '',
      args: [],
    );
  }

  /// `Enter IBAN code`
  String get enterSwiftCode {
    return Intl.message(
      'Enter IBAN code',
      name: 'enterSwiftCode',
      desc: '',
      args: [],
    );
  }

  /// `Confirm your presence`
  String get selfieReminderWarningTitle {
    return Intl.message(
      'Confirm your presence',
      name: 'selfieReminderWarningTitle',
      desc: '',
      args: [],
    );
  }

  /// `Your attendance for today may be at risk if you do not confirm your presence.`
  String get selfieReminderAttendanceAtRisk {
    return Intl.message(
      'Your attendance for today may be at risk if you do not confirm your presence.',
      name: 'selfieReminderAttendanceAtRisk',
      desc: '',
      args: [],
    );
  }

  /// `If you are unable to submit the geotagged selfie, provide a reason. It will be sent to your supervisor and the security company for review.`
  String get selfieReminderProvideReasonHint {
    return Intl.message(
      'If you are unable to submit the geotagged selfie, provide a reason. It will be sent to your supervisor and the security company for review.',
      name: 'selfieReminderProvideReasonHint',
      desc: '',
      args: [],
    );
  }

  /// `Unable to upload selfie right now`
  String get selfieReminderUnableNow {
    return Intl.message(
      'Unable to upload selfie right now',
      name: 'selfieReminderUnableNow',
      desc: '',
      args: [],
    );
  }

  /// `Your reason was sent for review.`
  String get selfieReminderReasonSubmitted {
    return Intl.message(
      'Your reason was sent for review.',
      name: 'selfieReminderReasonSubmitted',
      desc: '',
      args: [],
    );
  }

  /// `Site supervisor reason`
  String get selfieReminderSiteReviewReason {
    return Intl.message(
      'Site supervisor reason',
      name: 'selfieReminderSiteReviewReason',
      desc: '',
      args: [],
    );
  }

  /// `Company reason`
  String get selfieReminderCompanyReviewReason {
    return Intl.message(
      'Company reason',
      name: 'selfieReminderCompanyReviewReason',
      desc: '',
      args: [],
    );
  }

  /// `Reason`
  String get selfieReminderReasonLabel {
    return Intl.message(
      'Reason',
      name: 'selfieReminderReasonLabel',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a reason of at least 5 characters.`
  String get selfieReminderReasonRequired {
    return Intl.message(
      'Please enter a reason of at least 5 characters.',
      name: 'selfieReminderReasonRequired',
      desc: '',
      args: [],
    );
  }

  /// `Reason must be at most 2000 characters.`
  String get selfieReminderReasonMaxLength {
    return Intl.message(
      'Reason must be at most 2000 characters.',
      name: 'selfieReminderReasonMaxLength',
      desc: '',
      args: [],
    );
  }

  /// `Selfie Reminder`
  String get selfieReminderNotification {
    return Intl.message(
      'Selfie Reminder',
      name: 'selfieReminderNotification',
      desc: '',
      args: [],
    );
  }

  /// `Selfie Reminder Warning`
  String get selfieReminderWarningNotification {
    return Intl.message(
      'Selfie Reminder Warning',
      name: 'selfieReminderWarningNotification',
      desc: '',
      args: [],
    );
  }

  /// `Selfie reminder needs review`
  String get selfieReminderNeedsReviewNotification {
    return Intl.message(
      'Selfie reminder needs review',
      name: 'selfieReminderNeedsReviewNotification',
      desc: '',
      args: [],
    );
  }

  /// `Selfie reminder escalated`
  String get selfieReminderEscalatedNotification {
    return Intl.message(
      'Selfie reminder escalated',
      name: 'selfieReminderEscalatedNotification',
      desc: '',
      args: [],
    );
  }

  /// `Escalated to company`
  String get selfieReminderEscalatedToCompany {
    return Intl.message(
      'Escalated to company',
      name: 'selfieReminderEscalatedToCompany',
      desc: '',
      args: [],
    );
  }

  /// `Escalated to company`
  String get selfieReminderHistoryEscalated {
    return Intl.message(
      'Escalated to company',
      name: 'selfieReminderHistoryEscalated',
      desc: '',
      args: [],
    );
  }

  /// `Revoked`
  String get selfieReminderHistoryRevoked {
    return Intl.message(
      'Revoked',
      name: 'selfieReminderHistoryRevoked',
      desc: '',
      args: [],
    );
  }

  /// `Sent reminder`
  String get selfieReminderTabSent {
    return Intl.message(
      'Sent reminder',
      name: 'selfieReminderTabSent',
      desc: '',
      args: [],
    );
  }

  /// `On time`
  String get selfieReminderTabResponded {
    return Intl.message(
      'On time',
      name: 'selfieReminderTabResponded',
      desc: '',
      args: [],
    );
  }

  /// `Needs review`
  String get selfieReminderTabReview {
    return Intl.message(
      'Needs review',
      name: 'selfieReminderTabReview',
      desc: '',
      args: [],
    );
  }

  /// `Missed`
  String get selfieReminderTabMissed {
    return Intl.message(
      'Missed',
      name: 'selfieReminderTabMissed',
      desc: '',
      args: [],
    );
  }

  /// `Resolved`
  String get selfieReminderTabResolved {
    return Intl.message(
      'Resolved',
      name: 'selfieReminderTabResolved',
      desc: '',
      args: [],
    );
  }

  /// `Send Reminder`
  String get selfieReminderSend {
    return Intl.message(
      'Send Reminder',
      name: 'selfieReminderSend',
      desc: '',
      args: [],
    );
  }

  /// `Send to`
  String get selfieReminderTargetType {
    return Intl.message(
      'Send to',
      name: 'selfieReminderTargetType',
      desc: '',
      args: [],
    );
  }

  /// `One employee`
  String get selfieReminderTargetGuard {
    return Intl.message(
      'One employee',
      name: 'selfieReminderTargetGuard',
      desc: '',
      args: [],
    );
  }

  /// `Employee group`
  String get selfieReminderTargetGuardGroup {
    return Intl.message(
      'Employee group',
      name: 'selfieReminderTargetGuardGroup',
      desc: '',
      args: [],
    );
  }

  /// `One site`
  String get selfieReminderTargetSite {
    return Intl.message(
      'One site',
      name: 'selfieReminderTargetSite',
      desc: '',
      args: [],
    );
  }

  /// `Multiple sites`
  String get selfieReminderTargetSites {
    return Intl.message(
      'Multiple sites',
      name: 'selfieReminderTargetSites',
      desc: '',
      args: [],
    );
  }

  /// `Select employee`
  String get selfieReminderSelectGuard {
    return Intl.message(
      'Select employee',
      name: 'selfieReminderSelectGuard',
      desc: '',
      args: [],
    );
  }

  /// `Select employees`
  String get selfieReminderSelectGuards {
    return Intl.message(
      'Select employees',
      name: 'selfieReminderSelectGuards',
      desc: '',
      args: [],
    );
  }

  /// `Select site`
  String get selfieReminderSelectSite {
    return Intl.message(
      'Select site',
      name: 'selfieReminderSelectSite',
      desc: '',
      args: [],
    );
  }

  /// `Select sites`
  String get selfieReminderSelectSites {
    return Intl.message(
      'Select sites',
      name: 'selfieReminderSelectSites',
      desc: '',
      args: [],
    );
  }

  /// `No employees are checked in right now.`
  String get selfieReminderNoCheckedInGuards {
    return Intl.message(
      'No employees are checked in right now.',
      name: 'selfieReminderNoCheckedInGuards',
      desc: '',
      args: [],
    );
  }

  /// `Please select a target`
  String get selfieReminderSelectTarget {
    return Intl.message(
      'Please select a target',
      name: 'selfieReminderSelectTarget',
      desc: '',
      args: [],
    );
  }

  /// `Selfie reminder sent.`
  String get selfieReminderSentSuccessfully {
    return Intl.message(
      'Selfie reminder sent.',
      name: 'selfieReminderSentSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Review submitted.`
  String get selfieReminderReviewedSuccessfully {
    return Intl.message(
      'Review submitted.',
      name: 'selfieReminderReviewedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Please enter an approval reason of at least 5 characters.`
  String get selfieReminderApproveReasonRequired {
    return Intl.message(
      'Please enter an approval reason of at least 5 characters.',
      name: 'selfieReminderApproveReasonRequired',
      desc: '',
      args: [],
    );
  }

  /// `Please enter a reason of at least 5 characters.`
  String get selfieReminderRejectReasonRequired {
    return Intl.message(
      'Please enter a reason of at least 5 characters.',
      name: 'selfieReminderRejectReasonRequired',
      desc: '',
      args: [],
    );
  }

  /// `Mark as Absent`
  String get selfieReminderMarkAbsent {
    return Intl.message(
      'Mark as Absent',
      name: 'selfieReminderMarkAbsent',
      desc: '',
      args: [],
    );
  }

  /// `Mark as Half Day`
  String get selfieReminderMarkHalfDay {
    return Intl.message(
      'Mark as Half Day',
      name: 'selfieReminderMarkHalfDay',
      desc: '',
      args: [],
    );
  }

  /// `Apply Penalty`
  String get selfieReminderApplyPenalty {
    return Intl.message(
      'Apply Penalty',
      name: 'selfieReminderApplyPenalty',
      desc: '',
      args: [],
    );
  }

  /// `Accept reason`
  String get selfieReminderAcceptReason {
    return Intl.message(
      'Accept reason',
      name: 'selfieReminderAcceptReason',
      desc: '',
      args: [],
    );
  }

  /// `Guard reason`
  String get selfieReminderGuardReason {
    return Intl.message(
      'Guard reason',
      name: 'selfieReminderGuardReason',
      desc: '',
      args: [],
    );
  }

  /// `Uploaded selfie`
  String get selfieReminderUploadedSelfie {
    return Intl.message(
      'Uploaded selfie',
      name: 'selfieReminderUploadedSelfie',
      desc: '',
      args: [],
    );
  }

  /// `Sent`
  String get selfieReminderStatusSent {
    return Intl.message(
      'Sent',
      name: 'selfieReminderStatusSent',
      desc: '',
      args: [],
    );
  }

  /// `On time`
  String get selfieReminderStatusResponded {
    return Intl.message(
      'On time',
      name: 'selfieReminderStatusResponded',
      desc: '',
      args: [],
    );
  }

  /// `Warning`
  String get selfieReminderStatusWarning {
    return Intl.message(
      'Warning',
      name: 'selfieReminderStatusWarning',
      desc: '',
      args: [],
    );
  }

  /// `Reason submitted`
  String get selfieReminderStatusReview {
    return Intl.message(
      'Reason submitted',
      name: 'selfieReminderStatusReview',
      desc: '',
      args: [],
    );
  }

  /// `Site Supervisor Approval`
  String get siteSupervisorApproval {
    return Intl.message(
      'Site Supervisor Approval',
      name: 'siteSupervisorApproval',
      desc: '',
      args: [],
    );
  }

  /// `Missed`
  String get selfieReminderStatusMissed {
    return Intl.message(
      'Missed',
      name: 'selfieReminderStatusMissed',
      desc: '',
      args: [],
    );
  }

  /// `Resolved`
  String get selfieReminderStatusResolved {
    return Intl.message(
      'Resolved',
      name: 'selfieReminderStatusResolved',
      desc: '',
      args: [],
    );
  }

  /// `Decision`
  String get selfieReminderDecision {
    return Intl.message(
      'Decision',
      name: 'selfieReminderDecision',
      desc: '',
      args: [],
    );
  }

  /// `Action`
  String get selfieReminderReviewAction {
    return Intl.message(
      'Action',
      name: 'selfieReminderReviewAction',
      desc: '',
      args: [],
    );
  }

  /// `Enter a penalty amount greater than 0.`
  String get selfieReminderPenaltyAmountRequired {
    return Intl.message(
      'Enter a penalty amount greater than 0.',
      name: 'selfieReminderPenaltyAmountRequired',
      desc: '',
      args: [],
    );
  }

  /// `Select a penalty option.`
  String get selfieReminderPenaltyOptionRequired {
    return Intl.message(
      'Select a penalty option.',
      name: 'selfieReminderPenaltyOptionRequired',
      desc: '',
      args: [],
    );
  }

  /// `Enter reason`
  String get selfieReminderEnterReason {
    return Intl.message(
      'Enter reason',
      name: 'selfieReminderEnterReason',
      desc: '',
      args: [],
    );
  }

  /// `Enter reason for approval`
  String get selfieReminderApproveReasonPlaceholder {
    return Intl.message(
      'Enter reason for approval',
      name: 'selfieReminderApproveReasonPlaceholder',
      desc: '',
      args: [],
    );
  }

  /// `Selfie reminder details`
  String get selfieReminderDetails {
    return Intl.message(
      'Selfie reminder details',
      name: 'selfieReminderDetails',
      desc: '',
      args: [],
    );
  }

  /// `System (Scheduled)`
  String get selfieReminderSentBySystem {
    return Intl.message(
      'System (Scheduled)',
      name: 'selfieReminderSentBySystem',
      desc: '',
      args: [],
    );
  }

  /// `Reviewed at`
  String get selfieReminderReviewedAt {
    return Intl.message(
      'Reviewed at',
      name: 'selfieReminderReviewedAt',
      desc: '',
      args: [],
    );
  }

  /// `Recommendation`
  String get selfieReminderSiteRecommendation {
    return Intl.message(
      'Recommendation',
      name: 'selfieReminderSiteRecommendation',
      desc: '',
      args: [],
    );
  }

  /// `Action history`
  String get selfieReminderActionHistory {
    return Intl.message(
      'Action history',
      name: 'selfieReminderActionHistory',
      desc: '',
      args: [],
    );
  }

  /// `No action history yet.`
  String get selfieReminderActionHistoryEmpty {
    return Intl.message(
      'No action history yet.',
      name: 'selfieReminderActionHistoryEmpty',
      desc: '',
      args: [],
    );
  }

  /// `This selfie reminder`
  String get selfieReminderHistoryThisReminder {
    return Intl.message(
      'This selfie reminder',
      name: 'selfieReminderHistoryThisReminder',
      desc: '',
      args: [],
    );
  }

  /// `Existing actions found`
  String get selfieReminderExistingActions {
    return Intl.message(
      'Existing actions found',
      name: 'selfieReminderExistingActions',
      desc: '',
      args: [],
    );
  }

  /// `Please review the existing actions before taking a new action.`
  String get selfieReminderExistingActionsHelp {
    return Intl.message(
      'Please review the existing actions before taking a new action.',
      name: 'selfieReminderExistingActionsHelp',
      desc: '',
      args: [],
    );
  }

  /// `Approved`
  String get selfieReminderHistoryApproved {
    return Intl.message(
      'Approved',
      name: 'selfieReminderHistoryApproved',
      desc: '',
      args: [],
    );
  }

  /// `Rejected`
  String get selfieReminderHistoryRejected {
    return Intl.message(
      'Rejected',
      name: 'selfieReminderHistoryRejected',
      desc: '',
      args: [],
    );
  }

  /// `Action updated`
  String get selfieReminderHistoryUpdated {
    return Intl.message(
      'Action updated',
      name: 'selfieReminderHistoryUpdated',
      desc: '',
      args: [],
    );
  }

  /// `Superseded by later attendance action`
  String get selfieReminderHistorySuperseded {
    return Intl.message(
      'Superseded by later attendance action',
      name: 'selfieReminderHistorySuperseded',
      desc: '',
      args: [],
    );
  }

  /// `Penalty amount`
  String get selfieReminderPenaltyAmount {
    return Intl.message(
      'Penalty amount',
      name: 'selfieReminderPenaltyAmount',
      desc: '',
      args: [],
    );
  }

  /// `Absent`
  String get selfieReminderActionAbsent {
    return Intl.message(
      'Absent',
      name: 'selfieReminderActionAbsent',
      desc: '',
      args: [],
    );
  }

  /// `Half day`
  String get selfieReminderActionHalfDay {
    return Intl.message(
      'Half day',
      name: 'selfieReminderActionHalfDay',
      desc: '',
      args: [],
    );
  }

  /// `Penalty`
  String get selfieReminderActionPenalty {
    return Intl.message(
      'Penalty',
      name: 'selfieReminderActionPenalty',
      desc: '',
      args: [],
    );
  }

  /// `by`
  String get selfieReminderChangedBy {
    return Intl.message(
      'by',
      name: 'selfieReminderChangedBy',
      desc: '',
      args: [],
    );
  }

  /// `Id`
  String get selfieExistingActionColumnId {
    return Intl.message(
      'Id',
      name: 'selfieExistingActionColumnId',
      desc: '',
      args: [],
    );
  }

  /// `Scheduled Time`
  String get selfieExistingActionScheduledTime {
    return Intl.message(
      'Scheduled Time',
      name: 'selfieExistingActionScheduledTime',
      desc: '',
      args: [],
    );
  }

  /// `Actual Time`
  String get selfieExistingActionActualTime {
    return Intl.message(
      'Actual Time',
      name: 'selfieExistingActionActualTime',
      desc: '',
      args: [],
    );
  }

  /// `Missed Selfie`
  String get selfieExistingActionMissedSelfie {
    return Intl.message(
      'Missed Selfie',
      name: 'selfieExistingActionMissedSelfie',
      desc: '',
      args: [],
    );
  }

  /// `An action has already been taken for this Employee, Shift and Date. Please review the existing actions before proceeding.`
  String get selfieExistingActionWarningSingle {
    return Intl.message(
      'An action has already been taken for this Employee, Shift and Date. Please review the existing actions before proceeding.',
      name: 'selfieExistingActionWarningSingle',
      desc: '',
      args: [],
    );
  }

  /// `You have already taken actions on this Employee's shift. Please review the existing actions before taking a new action.`
  String get selfieExistingActionWarningMultiple {
    return Intl.message(
      'You have already taken actions on this Employee\'s shift. Please review the existing actions before taking a new action.',
      name: 'selfieExistingActionWarningMultiple',
      desc: '',
      args: [],
    );
  }

  /// `Loading existing actions…`
  String get selfieExistingActionsLoading {
    return Intl.message(
      'Loading existing actions…',
      name: 'selfieExistingActionsLoading',
      desc: '',
      args: [],
    );
  }

  /// `By`
  String get selfieExistingActionBy {
    return Intl.message(
      'By',
      name: 'selfieExistingActionBy',
      desc: '',
      args: [],
    );
  }

  /// `Date/Time`
  String get selfieExistingActionDateTime {
    return Intl.message(
      'Date/Time',
      name: 'selfieExistingActionDateTime',
      desc: '',
      args: [],
    );
  }

  /// `Delivery`
  String get deliveryTitle {
    return Intl.message('Delivery', name: 'deliveryTitle', desc: '', args: []);
  }

  /// `Report delivery`
  String get deliveryReport {
    return Intl.message(
      'Report delivery',
      name: 'deliveryReport',
      desc: '',
      args: [],
    );
  }

  /// `Expect delivery`
  String get deliveryExpect {
    return Intl.message(
      'Expect delivery',
      name: 'deliveryExpect',
      desc: '',
      args: [],
    );
  }

  /// `Delivery details`
  String get deliveryDetails {
    return Intl.message(
      'Delivery details',
      name: 'deliveryDetails',
      desc: '',
      args: [],
    );
  }

  /// `Status`
  String get deliveryStatus {
    return Intl.message('Status', name: 'deliveryStatus', desc: '', args: []);
  }

  /// `Source`
  String get deliveryOrigin {
    return Intl.message('Source', name: 'deliveryOrigin', desc: '', args: []);
  }

  /// `Waiting for guard`
  String get deliveryStatusWaiting {
    return Intl.message(
      'Waiting for guard',
      name: 'deliveryStatusWaiting',
      desc: '',
      args: [],
    );
  }

  /// `Awaiting delivery`
  String get deliveryStatusExpected {
    return Intl.message(
      'Awaiting delivery',
      name: 'deliveryStatusExpected',
      desc: '',
      args: [],
    );
  }

  /// `Received`
  String get deliveryStatusReceived {
    return Intl.message(
      'Received',
      name: 'deliveryStatusReceived',
      desc: '',
      args: [],
    );
  }

  /// `Approved`
  String get deliveryStatusApproved {
    return Intl.message(
      'Approved',
      name: 'deliveryStatusApproved',
      desc: '',
      args: [],
    );
  }

  /// `Completed`
  String get deliveryStatusClosed {
    return Intl.message(
      'Completed',
      name: 'deliveryStatusClosed',
      desc: '',
      args: [],
    );
  }

  /// `Already received`
  String get deliveryWalkIn {
    return Intl.message(
      'Already received',
      name: 'deliveryWalkIn',
      desc: '',
      args: [],
    );
  }

  /// `Expected`
  String get deliveryExpectedOrigin {
    return Intl.message(
      'Expected',
      name: 'deliveryExpectedOrigin',
      desc: '',
      args: [],
    );
  }

  /// `Type`
  String get deliveryKind {
    return Intl.message('Type', name: 'deliveryKind', desc: '', args: []);
  }

  /// `Comment`
  String get deliveryComment {
    return Intl.message('Comment', name: 'deliveryComment', desc: '', args: []);
  }

  /// `Employee`
  String get deliveryGuard {
    return Intl.message('Employee', name: 'deliveryGuard', desc: '', args: []);
  }

  /// `Site`
  String get deliverySite {
    return Intl.message('Site', name: 'deliverySite', desc: '', args: []);
  }

  /// `Expected time`
  String get deliveryExpectedTime {
    return Intl.message(
      'Expected time',
      name: 'deliveryExpectedTime',
      desc: '',
      args: [],
    );
  }

  /// `History`
  String get deliveryHistory {
    return Intl.message('History', name: 'deliveryHistory', desc: '', args: []);
  }

  /// `No history yet.`
  String get deliveryNoHistory {
    return Intl.message(
      'No history yet.',
      name: 'deliveryNoHistory',
      desc: '',
      args: [],
    );
  }

  /// `Accept`
  String get deliveryAccept {
    return Intl.message('Accept', name: 'deliveryAccept', desc: '', args: []);
  }

  /// `Received`
  String get deliveryMarkReceived {
    return Intl.message(
      'Received',
      name: 'deliveryMarkReceived',
      desc: '',
      args: [],
    );
  }

  /// `Approve`
  String get deliveryApprove {
    return Intl.message('Approve', name: 'deliveryApprove', desc: '', args: []);
  }

  /// `Complete`
  String get deliveryClose {
    return Intl.message('Complete', name: 'deliveryClose', desc: '', args: []);
  }

  /// `Handling instructions`
  String get deliveryHandlingComment {
    return Intl.message(
      'Handling instructions',
      name: 'deliveryHandlingComment',
      desc: '',
      args: [],
    );
  }

  /// `Example: Deliver to Room 49, 5th floor`
  String get deliveryHandlingHint {
    return Intl.message(
      'Example: Deliver to Room 49, 5th floor',
      name: 'deliveryHandlingHint',
      desc: '',
      args: [],
    );
  }

  /// `Handling instructions are required`
  String get deliveryHandlingRequired {
    return Intl.message(
      'Handling instructions are required',
      name: 'deliveryHandlingRequired',
      desc: '',
      args: [],
    );
  }

  /// `A comment and a photo or file are required.`
  String get deliveryProofRequired {
    return Intl.message(
      'A comment and a photo or file are required.',
      name: 'deliveryProofRequired',
      desc: '',
      args: [],
    );
  }

  /// `Comment is required`
  String get deliveryCommentRequired {
    return Intl.message(
      'Comment is required',
      name: 'deliveryCommentRequired',
      desc: '',
      args: [],
    );
  }

  /// `Photo or file is required`
  String get deliveryAttachmentRequired {
    return Intl.message(
      'Photo or file is required',
      name: 'deliveryAttachmentRequired',
      desc: '',
      args: [],
    );
  }

  /// `Type is required`
  String get deliveryTypeRequired {
    return Intl.message(
      'Type is required',
      name: 'deliveryTypeRequired',
      desc: '',
      args: [],
    );
  }

  /// `Delivery saved.`
  String get deliverySaved {
    return Intl.message(
      'Delivery saved.',
      name: 'deliverySaved',
      desc: '',
      args: [],
    );
  }

  /// `Delivery accepted.`
  String get deliveryAcceptedMessage {
    return Intl.message(
      'Delivery accepted.',
      name: 'deliveryAcceptedMessage',
      desc: '',
      args: [],
    );
  }

  /// `Delivery marked as received.`
  String get deliveryReceivedMessage {
    return Intl.message(
      'Delivery marked as received.',
      name: 'deliveryReceivedMessage',
      desc: '',
      args: [],
    );
  }

  /// `Delivery approved.`
  String get deliveryApprovedMessage {
    return Intl.message(
      'Delivery approved.',
      name: 'deliveryApprovedMessage',
      desc: '',
      args: [],
    );
  }

  /// `Delivery completed.`
  String get deliveryClosedMessage {
    return Intl.message(
      'Delivery completed.',
      name: 'deliveryClosedMessage',
      desc: '',
      args: [],
    );
  }

  /// `No deliveries`
  String get deliveryEmptyTitle {
    return Intl.message(
      'No deliveries',
      name: 'deliveryEmptyTitle',
      desc: '',
      args: [],
    );
  }

  /// `Parcel and delivery updates will appear here.`
  String get deliveryEmptyDesc {
    return Intl.message(
      'Parcel and delivery updates will appear here.',
      name: 'deliveryEmptyDesc',
      desc: '',
      args: [],
    );
  }

  /// `All statuses`
  String get deliveryAllStatuses {
    return Intl.message(
      'All statuses',
      name: 'deliveryAllStatuses',
      desc: '',
      args: [],
    );
  }

  /// `All types`
  String get deliveryAllTypes {
    return Intl.message(
      'All types',
      name: 'deliveryAllTypes',
      desc: '',
      args: [],
    );
  }

  /// `All sites`
  String get deliveryAllSites {
    return Intl.message(
      'All sites',
      name: 'deliveryAllSites',
      desc: '',
      args: [],
    );
  }

  /// `Created`
  String get deliveryActionCreated {
    return Intl.message(
      'Created',
      name: 'deliveryActionCreated',
      desc: '',
      args: [],
    );
  }

  /// `Accepted`
  String get deliveryActionAccepted {
    return Intl.message(
      'Accepted',
      name: 'deliveryActionAccepted',
      desc: '',
      args: [],
    );
  }

  /// `Reminder`
  String get deliveryActionReminded {
    return Intl.message(
      'Reminder',
      name: 'deliveryActionReminded',
      desc: '',
      args: [],
    );
  }

  /// `Received`
  String get deliveryActionReceived {
    return Intl.message(
      'Received',
      name: 'deliveryActionReceived',
      desc: '',
      args: [],
    );
  }

  /// `Approved`
  String get deliveryActionApproved {
    return Intl.message(
      'Approved',
      name: 'deliveryActionApproved',
      desc: '',
      args: [],
    );
  }

  /// `Completed`
  String get deliveryActionClosed {
    return Intl.message(
      'Completed',
      name: 'deliveryActionClosed',
      desc: '',
      args: [],
    );
  }

  /// `Assigned`
  String get deliveryActionAssigned {
    return Intl.message(
      'Assigned',
      name: 'deliveryActionAssigned',
      desc: '',
      args: [],
    );
  }

  /// `Transfer`
  String get deliveryTransfer {
    return Intl.message(
      'Transfer',
      name: 'deliveryTransfer',
      desc: '',
      args: [],
    );
  }

  /// `Transfer delivery`
  String get deliveryTransferTitle {
    return Intl.message(
      'Transfer delivery',
      name: 'deliveryTransferTitle',
      desc: '',
      args: [],
    );
  }

  /// `After your shift ends, you can transfer this delivery to another employee at this site.`
  String get deliveryTransferHint {
    return Intl.message(
      'After your shift ends, you can transfer this delivery to another employee at this site.',
      name: 'deliveryTransferHint',
      desc: '',
      args: [],
    );
  }

  /// `Choose an employee`
  String get deliveryTransferGuardRequired {
    return Intl.message(
      'Choose an employee',
      name: 'deliveryTransferGuardRequired',
      desc: '',
      args: [],
    );
  }

  /// `No other employee is assigned to this site.`
  String get deliveryTransferNoGuards {
    return Intl.message(
      'No other employee is assigned to this site.',
      name: 'deliveryTransferNoGuards',
      desc: '',
      args: [],
    );
  }

  /// `Delivery transferred.`
  String get deliveryTransferredMessage {
    return Intl.message(
      'Delivery transferred.',
      name: 'deliveryTransferredMessage',
      desc: '',
      args: [],
    );
  }

  /// `Update`
  String get deliveryActivity {
    return Intl.message('Update', name: 'deliveryActivity', desc: '', args: []);
  }

  /// `A reminder is sent about every 30 minutes during your shift until the parcel is marked received. Reminders pause when your shift ends.`
  String get deliveryReminderHint {
    return Intl.message(
      'A reminder is sent about every 30 minutes during your shift until the parcel is marked received. Reminders pause when your shift ends.',
      name: 'deliveryReminderHint',
      desc: '',
      args: [],
    );
  }

  /// `Accept this delivery. If you leave it, it stays waiting for another guard at the site.`
  String get deliveryAcceptHint {
    return Intl.message(
      'Accept this delivery. If you leave it, it stays waiting for another guard at the site.',
      name: 'deliveryAcceptHint',
      desc: '',
      args: [],
    );
  }

  /// `Delivery type`
  String get deliverySelectType {
    return Intl.message(
      'Delivery type',
      name: 'deliverySelectType',
      desc: '',
      args: [],
    );
  }

  /// `Add a comment`
  String get deliveryCommentHint {
    return Intl.message(
      'Add a comment',
      name: 'deliveryCommentHint',
      desc: '',
      args: [],
    );
  }

  /// `Take photo`
  String get deliveryTakePhoto {
    return Intl.message(
      'Take photo',
      name: 'deliveryTakePhoto',
      desc: '',
      args: [],
    );
  }

  /// `Upload file`
  String get deliveryUploadFile {
    return Intl.message(
      'Upload file',
      name: 'deliveryUploadFile',
      desc: '',
      args: [],
    );
  }

  /// `Expected date`
  String get deliveryExpectedDate {
    return Intl.message(
      'Expected date',
      name: 'deliveryExpectedDate',
      desc: '',
      args: [],
    );
  }

  /// `Expected time`
  String get deliveryExpectedClock {
    return Intl.message(
      'Expected time',
      name: 'deliveryExpectedClock',
      desc: '',
      args: [],
    );
  }

  /// `Expected date and time must be in the future for the company timezone`
  String get deliveryExpectedPast {
    return Intl.message(
      'Expected date and time must be in the future for the company timezone',
      name: 'deliveryExpectedPast',
      desc: '',
      args: [],
    );
  }

  /// `Choose when the parcel is expected.`
  String get deliveryExpectedRequired {
    return Intl.message(
      'Choose when the parcel is expected.',
      name: 'deliveryExpectedRequired',
      desc: '',
      args: [],
    );
  }

  /// `Expected date is required`
  String get deliveryExpectedDateRequired {
    return Intl.message(
      'Expected date is required',
      name: 'deliveryExpectedDateRequired',
      desc: '',
      args: [],
    );
  }

  /// `Time is required`
  String get deliveryExpectedClockRequired {
    return Intl.message(
      'Time is required',
      name: 'deliveryExpectedClockRequired',
      desc: '',
      args: [],
    );
  }

  /// `Attachments`
  String get deliveryAttachments {
    return Intl.message(
      'Attachments',
      name: 'deliveryAttachments',
      desc: '',
      args: [],
    );
  }

  /// `Save`
  String get deliverySave {
    return Intl.message('Save', name: 'deliverySave', desc: '', args: []);
  }

  /// `Comment (optional)`
  String get deliveryOptionalComment {
    return Intl.message(
      'Comment (optional)',
      name: 'deliveryOptionalComment',
      desc: '',
      args: [],
    );
  }

  /// `Add a comment and a photo or file of the parcel you received.`
  String get deliveryReceivedProofHint {
    return Intl.message(
      'Add a comment and a photo or file of the parcel you received.',
      name: 'deliveryReceivedProofHint',
      desc: '',
      args: [],
    );
  }

  /// `Only site management can approve or complete this delivery.`
  String get deliveryClientWillClose {
    return Intl.message(
      'Only site management can approve or complete this delivery.',
      name: 'deliveryClientWillClose',
      desc: '',
      args: [],
    );
  }

  /// `You can view this delivery. Only site management can complete it.`
  String get deliveryViewOnly {
    return Intl.message(
      'You can view this delivery. Only site management can complete it.',
      name: 'deliveryViewOnly',
      desc: '',
      args: [],
    );
  }

  /// `Delivery received`
  String get deliveryNotificationSubmitted {
    return Intl.message(
      'Delivery received',
      name: 'deliveryNotificationSubmitted',
      desc: '',
      args: [],
    );
  }

  /// `Expected delivery`
  String get deliveryNotificationExpected {
    return Intl.message(
      'Expected delivery',
      name: 'deliveryNotificationExpected',
      desc: '',
      args: [],
    );
  }

  /// `Delivery accepted`
  String get deliveryNotificationAccepted {
    return Intl.message(
      'Delivery accepted',
      name: 'deliveryNotificationAccepted',
      desc: '',
      args: [],
    );
  }

  /// `Delivery reminder`
  String get deliveryNotificationReminder {
    return Intl.message(
      'Delivery reminder',
      name: 'deliveryNotificationReminder',
      desc: '',
      args: [],
    );
  }

  /// `Delivery received`
  String get deliveryNotificationReceived {
    return Intl.message(
      'Delivery received',
      name: 'deliveryNotificationReceived',
      desc: '',
      args: [],
    );
  }

  /// `Delivery approved`
  String get deliveryNotificationApproved {
    return Intl.message(
      'Delivery approved',
      name: 'deliveryNotificationApproved',
      desc: '',
      args: [],
    );
  }

  /// `Delivery completed`
  String get deliveryNotificationClosed {
    return Intl.message(
      'Delivery completed',
      name: 'deliveryNotificationClosed',
      desc: '',
      args: [],
    );
  }

  /// `Delivery assigned`
  String get deliveryNotificationAssigned {
    return Intl.message(
      'Delivery assigned',
      name: 'deliveryNotificationAssigned',
      desc: '',
      args: [],
    );
  }

  /// `No delivery types are available.`
  String get deliveryNoTypes {
    return Intl.message(
      'No delivery types are available.',
      name: 'deliveryNoTypes',
      desc: '',
      args: [],
    );
  }

  /// `You can attach up to 5 files.`
  String get deliveryTooManyFiles {
    return Intl.message(
      'You can attach up to 5 files.',
      name: 'deliveryTooManyFiles',
      desc: '',
      args: [],
    );
  }

  /// `View Leave Balance`
  String get viewLeaveBalance {
    return Intl.message(
      'View Leave Balance',
      name: 'viewLeaveBalance',
      desc: '',
      args: [],
    );
  }

  /// `Allocated`
  String get leaveBalanceAllocated {
    return Intl.message(
      'Allocated',
      name: 'leaveBalanceAllocated',
      desc: '',
      args: [],
    );
  }

  /// `Taken`
  String get leaveBalanceTaken {
    return Intl.message('Taken', name: 'leaveBalanceTaken', desc: '', args: []);
  }

  /// `Remaining`
  String get leaveBalanceRemaining {
    return Intl.message(
      'Remaining',
      name: 'leaveBalanceRemaining',
      desc: '',
      args: [],
    );
  }

  /// `Paid`
  String get leavePaidShort {
    return Intl.message('Paid', name: 'leavePaidShort', desc: '', args: []);
  }

  /// `Unpaid`
  String get leaveUnpaidShort {
    return Intl.message('Unpaid', name: 'leaveUnpaidShort', desc: '', args: []);
  }

  /// `Advance notice: for {leaveDays} day(s) of leave, apply at least {applyBeforeDays} day(s) before the start date.`
  String advanceNoticeRuleHint(Object leaveDays, Object applyBeforeDays) {
    return Intl.message(
      'Advance notice: for $leaveDays day(s) of leave, apply at least $applyBeforeDays day(s) before the start date.',
      name: 'advanceNoticeRuleHint',
      desc: '',
      args: [leaveDays, applyBeforeDays],
    );
  }

  /// `No leave balances found.`
  String get noLeaveBalancesFound {
    return Intl.message(
      'No leave balances found.',
      name: 'noLeaveBalancesFound',
      desc: '',
      args: [],
    );
  }

  /// `Employees`
  String get employees {
    return Intl.message('Employees', name: 'employees', desc: '', args: []);
  }

  /// `Site Supervisors`
  String get siteSupervisors {
    return Intl.message(
      'Site Supervisors',
      name: 'siteSupervisors',
      desc: '',
      args: [],
    );
  }

  /// `Sites without employee`
  String get sitesWithoutGuard {
    return Intl.message(
      'Sites without employee',
      name: 'sitesWithoutGuard',
      desc: '',
      args: [],
    );
  }

  /// `No employee`
  String get noGuard {
    return Intl.message('No employee', name: 'noGuard', desc: '', args: []);
  }

  /// `Every active site has an employee scheduled today.`
  String get sitesWithoutGuardEmpty {
    return Intl.message(
      'Every active site has an employee scheduled today.',
      name: 'sitesWithoutGuardEmpty',
      desc: '',
      args: [],
    );
  }

  /// `Unable to load sites without an assigned employee.`
  String get sitesWithoutGuardError {
    return Intl.message(
      'Unable to load sites without an assigned employee.',
      name: 'sitesWithoutGuardError',
      desc: '',
      args: [],
    );
  }

  /// `Sites without supervisor`
  String get sitesWithoutSupervisor {
    return Intl.message(
      'Sites without supervisor',
      name: 'sitesWithoutSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `No supervisor`
  String get noSupervisor {
    return Intl.message(
      'No supervisor',
      name: 'noSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Every active site management has a supervisor.`
  String get sitesWithoutSupervisorEmpty {
    return Intl.message(
      'Every active site management has a supervisor.',
      name: 'sitesWithoutSupervisorEmpty',
      desc: '',
      args: [],
    );
  }

  /// `Unable to load site managements without a supervisor.`
  String get sitesWithoutSupervisorError {
    return Intl.message(
      'Unable to load site managements without a supervisor.',
      name: 'sitesWithoutSupervisorError',
      desc: '',
      args: [],
    );
  }

  /// `No site supervisors match the availability criteria.`
  String get noSiteSupervisorsMatchAvailability {
    return Intl.message(
      'No site supervisors match the availability criteria.',
      name: 'noSiteSupervisorsMatchAvailability',
      desc: '',
      args: [],
    );
  }

  /// `Site supervisor will be free`
  String get supervisorWillBeFree {
    return Intl.message(
      'Site supervisor will be free',
      name: 'supervisorWillBeFree',
      desc: '',
      args: [],
    );
  }

  /// `Free site supervisors`
  String get freeSiteSupervisors {
    return Intl.message(
      'Free site supervisors',
      name: 'freeSiteSupervisors',
      desc: '',
      args: [],
    );
  }

  /// `Change Period`
  String get changePeriod {
    return Intl.message(
      'Change Period',
      name: 'changePeriod',
      desc: '',
      args: [],
    );
  }

  /// `Choose dates within this schedule. A day whose shift has already started stays unchanged; later days can still be changed.`
  String get changePeriodWithinHint {
    return Intl.message(
      'Choose dates within this schedule. A day whose shift has already started stays unchanged; later days can still be changed.',
      name: 'changePeriodWithinHint',
      desc: '',
      args: [],
    );
  }

  /// `Cannot change a past period`
  String get cannotChangePastPeriod {
    return Intl.message(
      'Cannot change a past period',
      name: 'cannotChangePastPeriod',
      desc: '',
      args: [],
    );
  }

  /// `Date must be within the selected schedule range`
  String get periodMustBeWithinSchedule {
    return Intl.message(
      'Date must be within the selected schedule range',
      name: 'periodMustBeWithinSchedule',
      desc: '',
      args: [],
    );
  }

  /// `Start time must be before end time`
  String get startMustBeBeforeEnd {
    return Intl.message(
      'Start time must be before end time',
      name: 'startMustBeBeforeEnd',
      desc: '',
      args: [],
    );
  }

  /// `From date must be on or before to date`
  String get fromDateMustBeBeforeToDate {
    return Intl.message(
      'From date must be on or before to date',
      name: 'fromDateMustBeBeforeToDate',
      desc: '',
      args: [],
    );
  }

  /// `Cannot change the schedule to a past time.`
  String get cannotChangeToPastTime {
    return Intl.message(
      'Cannot change the schedule to a past time.',
      name: 'cannotChangeToPastTime',
      desc: '',
      args: [],
    );
  }

  /// `Cannot change a schedule that has already started.`
  String get cannotChangeStartedScheduling {
    return Intl.message(
      'Cannot change a schedule that has already started.',
      name: 'cannotChangeStartedScheduling',
      desc: '',
      args: [],
    );
  }

  /// `Schedule period updated successfully.`
  String get periodChangedSuccessfully {
    return Intl.message(
      'Schedule period updated successfully.',
      name: 'periodChangedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Select start time`
  String get selectStartTime {
    return Intl.message(
      'Select start time',
      name: 'selectStartTime',
      desc: '',
      args: [],
    );
  }

  /// `Select end time`
  String get selectEndTime {
    return Intl.message(
      'Select end time',
      name: 'selectEndTime',
      desc: '',
      args: [],
    );
  }

  /// `Start Time`
  String get startTime {
    return Intl.message('Start Time', name: 'startTime', desc: '', args: []);
  }

  /// `End Time`
  String get endTime {
    return Intl.message('End Time', name: 'endTime', desc: '', args: []);
  }

  /// `From date is required`
  String get fromDateRequired {
    return Intl.message(
      'From date is required',
      name: 'fromDateRequired',
      desc: '',
      args: [],
    );
  }

  /// `To date is required`
  String get toDateRequired {
    return Intl.message(
      'To date is required',
      name: 'toDateRequired',
      desc: '',
      args: [],
    );
  }

  /// `No schedule overlaps this period for the selected person.`
  String get noScheduleToChange {
    return Intl.message(
      'No schedule overlaps this period for the selected person.',
      name: 'noScheduleToChange',
      desc: '',
      args: [],
    );
  }

  /// `More than one schedule overlaps this period. Change them one at a time.`
  String get multipleSchedulesOverlapPeriod {
    return Intl.message(
      'More than one schedule overlaps this period. Change them one at a time.',
      name: 'multipleSchedulesOverlapPeriod',
      desc: '',
      args: [],
    );
  }

  /// `Select Schedule`
  String get selectSchedule {
    return Intl.message(
      'Select Schedule',
      name: 'selectSchedule',
      desc: '',
      args: [],
    );
  }

  /// `Multiple schedules overlap this period for the employee. Select which schedule to update.`
  String get multipleSchedulesSelectHint {
    return Intl.message(
      'Multiple schedules overlap this period for the employee. Select which schedule to update.',
      name: 'multipleSchedulesSelectHint',
      desc: '',
      args: [],
    );
  }

  /// `Could not change the schedule period.`
  String get periodChangeFailed {
    return Intl.message(
      'Could not change the schedule period.',
      name: 'periodChangeFailed',
      desc: '',
      args: [],
    );
  }

  /// `Old Shift`
  String get oldShift {
    return Intl.message('Old Shift', name: 'oldShift', desc: '', args: []);
  }

  /// `Add New`
  String get addNewShift {
    return Intl.message('Add New', name: 'addNewShift', desc: '', args: []);
  }

  /// `Select Shift Name`
  String get selectShiftName {
    return Intl.message(
      'Select Shift Name',
      name: 'selectShiftName',
      desc: '',
      args: [],
    );
  }

  /// `No shifts found`
  String get noShiftsFound {
    return Intl.message(
      'No shifts found',
      name: 'noShiftsFound',
      desc: '',
      args: [],
    );
  }

  /// `You want to delete this scheduling?`
  String get deleteScheduleConfirmText {
    return Intl.message(
      'You want to delete this scheduling?',
      name: 'deleteScheduleConfirmText',
      desc: '',
      args: [],
    );
  }

  /// `All assigned tasks for this schedule will be deactivated.`
  String get deleteScheduleTasksInactive {
    return Intl.message(
      'All assigned tasks for this schedule will be deactivated.',
      name: 'deleteScheduleTasksInactive',
      desc: '',
      args: [],
    );
  }

  /// `You want to cancel this scheduling?`
  String get cancelScheduleConfirmText {
    return Intl.message(
      'You want to cancel this scheduling?',
      name: 'cancelScheduleConfirmText',
      desc: '',
      args: [],
    );
  }

  /// `This scheduling has been cancelled successfully.`
  String get cancelScheduleSuccessfully {
    return Intl.message(
      'This scheduling has been cancelled successfully.',
      name: 'cancelScheduleSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Cannot reactivate schedule once it is cancelled.`
  String get cannotReactivateCancelledScheduling {
    return Intl.message(
      'Cannot reactivate schedule once it is cancelled.',
      name: 'cannotReactivateCancelledScheduling',
      desc: '',
      args: [],
    );
  }

  /// `Deliveries`
  String get deliveryMenu {
    return Intl.message('Deliveries', name: 'deliveryMenu', desc: '', args: []);
  }

  /// `Types`
  String get deliveryTypes {
    return Intl.message('Types', name: 'deliveryTypes', desc: '', args: []);
  }

  /// `Add type`
  String get deliveryAddType {
    return Intl.message(
      'Add type',
      name: 'deliveryAddType',
      desc: '',
      args: [],
    );
  }

  /// `Edit type`
  String get deliveryEditType {
    return Intl.message(
      'Edit type',
      name: 'deliveryEditType',
      desc: '',
      args: [],
    );
  }

  /// `Type name`
  String get deliveryTypeName {
    return Intl.message(
      'Type name',
      name: 'deliveryTypeName',
      desc: '',
      args: [],
    );
  }

  /// `Enter type name ({lang})`
  String deliveryEnterTypeName(String lang) {
    return Intl.message(
      'Enter type name ($lang)',
      name: 'deliveryEnterTypeName',
      desc: '',
      args: [lang],
    );
  }

  /// `Type name ({lang}) is required`
  String deliveryTypeNameRequired(String lang) {
    return Intl.message(
      'Type name ($lang) is required',
      name: 'deliveryTypeNameRequired',
      desc: '',
      args: [lang],
    );
  }

  /// `Type name must be at least 2 characters`
  String get deliveryTypeNameMin {
    return Intl.message(
      'Type name must be at least 2 characters',
      name: 'deliveryTypeNameMin',
      desc: '',
      args: [],
    );
  }

  /// `Type name cannot exceed 50 characters`
  String get deliveryTypeNameMax {
    return Intl.message(
      'Type name cannot exceed 50 characters',
      name: 'deliveryTypeNameMax',
      desc: '',
      args: [],
    );
  }

  /// `Type name must include a letter and may contain numbers, spaces, and . - _`
  String get deliveryTypeNameFormat {
    return Intl.message(
      'Type name must include a letter and may contain numbers, spaces, and . - _',
      name: 'deliveryTypeNameFormat',
      desc: '',
      args: [],
    );
  }

  /// `Delivery type saved.`
  String get deliveryTypeSaved {
    return Intl.message(
      'Delivery type saved.',
      name: 'deliveryTypeSaved',
      desc: '',
      args: [],
    );
  }

  /// `Deactivate type`
  String get deliveryTypeInactiveTitle {
    return Intl.message(
      'Deactivate type',
      name: 'deliveryTypeInactiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Activate type`
  String get deliveryTypeActiveTitle {
    return Intl.message(
      'Activate type',
      name: 'deliveryTypeActiveTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to deactivate this type?`
  String get deliveryTypeInactiveDesc {
    return Intl.message(
      'Are you sure you want to deactivate this type?',
      name: 'deliveryTypeInactiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to activate this type?`
  String get deliveryTypeActiveDesc {
    return Intl.message(
      'Are you sure you want to activate this type?',
      name: 'deliveryTypeActiveDesc',
      desc: '',
      args: [],
    );
  }

  /// `No types found`
  String get deliveryNoTypesFound {
    return Intl.message(
      'No types found',
      name: 'deliveryNoTypesFound',
      desc: '',
      args: [],
    );
  }

  /// `Add a delivery type to get started.`
  String get deliveryNoTypesFoundDesc {
    return Intl.message(
      'Add a delivery type to get started.',
      name: 'deliveryNoTypesFoundDesc',
      desc: '',
      args: [],
    );
  }

  /// `Full Day Off`
  String get attendanceFullDayOff {
    return Intl.message(
      'Full Day Off',
      name: 'attendanceFullDayOff',
      desc: '',
      args: [],
    );
  }

  /// `From manual entry`
  String get attendanceFromManualEntry {
    return Intl.message(
      'From manual entry',
      name: 'attendanceFromManualEntry',
      desc: '',
      args: [],
    );
  }

  /// `From late check-in`
  String get attendanceFromLateCheckIn {
    return Intl.message(
      'From late check-in',
      name: 'attendanceFromLateCheckIn',
      desc: '',
      args: [],
    );
  }

  /// `From early check-out`
  String get attendanceFromEarlyCheckOut {
    return Intl.message(
      'From early check-out',
      name: 'attendanceFromEarlyCheckOut',
      desc: '',
      args: [],
    );
  }

  /// `From missed selfie`
  String get attendanceFromMissedSelfie {
    return Intl.message(
      'From missed selfie',
      name: 'attendanceFromMissedSelfie',
      desc: '',
      args: [],
    );
  }

  /// `Deduct penalty from salary`
  String get attendanceDeductPenalty {
    return Intl.message(
      'Deduct penalty from salary',
      name: 'attendanceDeductPenalty',
      desc: '',
      args: [],
    );
  }

  /// `Past dates are not allowed.`
  String get pastDatesNotAllowed {
    return Intl.message(
      'Past dates are not allowed.',
      name: 'pastDatesNotAllowed',
      desc: '',
      args: [],
    );
  }

  /// `Passport number must be at least 5 characters.`
  String get passportNumberMin {
    return Intl.message(
      'Passport number must be at least 5 characters.',
      name: 'passportNumberMin',
      desc: '',
      args: [],
    );
  }

  /// `Passport number cannot exceed 20 characters.`
  String get passportNumberMax {
    return Intl.message(
      'Passport number cannot exceed 20 characters.',
      name: 'passportNumberMax',
      desc: '',
      args: [],
    );
  }

  /// `Passport number must contain only letters and numbers.`
  String get passportNumberFormat {
    return Intl.message(
      'Passport number must contain only letters and numbers.',
      name: 'passportNumberFormat',
      desc: '',
      args: [],
    );
  }

  /// `Driving licence expiry date is required`
  String get drivingLicenceExpiryRequired {
    return Intl.message(
      'Driving licence expiry date is required',
      name: 'drivingLicenceExpiryRequired',
      desc: '',
      args: [],
    );
  }

  /// `Name must be at least 2 characters long`
  String get nameMin {
    return Intl.message(
      'Name must be at least 2 characters long',
      name: 'nameMin',
      desc: '',
      args: [],
    );
  }

  /// `Name cannot exceed 50 characters`
  String get nameMax {
    return Intl.message(
      'Name cannot exceed 50 characters',
      name: 'nameMax',
      desc: '',
      args: [],
    );
  }

  /// `Name must contain only letters.`
  String get nameLettersOnly {
    return Intl.message(
      'Name must contain only letters.',
      name: 'nameLettersOnly',
      desc: '',
      args: [],
    );
  }

  /// `This person has no active schedule at any site for the selected date(s): {dates}.`
  String noActiveScheduleForLeaveDates(Object dates) {
    return Intl.message(
      'This person has no active schedule at any site for the selected date(s): $dates.',
      name: 'noActiveScheduleForLeaveDates',
      desc: '',
      args: [dates],
    );
  }

  /// `Selected date(s) are not in this person's schedule at your site: {dates}.`
  String leaveDatesNotInSchedule(Object dates) {
    return Intl.message(
      'Selected date(s) are not in this person\'s schedule at your site: $dates.',
      name: 'leaveDatesNotInSchedule',
      desc: '',
      args: [dates],
    );
  }

  /// `This employee has no leave balance available.`
  String get zeroLeaveBalance {
    return Intl.message(
      'This employee has no leave balance available.',
      name: 'zeroLeaveBalance',
      desc: '',
      args: [],
    );
  }

  /// `On leave`
  String get taskSkipOnLeave {
    return Intl.message(
      'On leave',
      name: 'taskSkipOnLeave',
      desc: '',
      args: [],
    );
  }

  /// `Holiday`
  String get taskSkipHoliday {
    return Intl.message('Holiday', name: 'taskSkipHoliday', desc: '', args: []);
  }

  /// `Week-off`
  String get taskSkipWeekOff {
    return Intl.message(
      'Week-off',
      name: 'taskSkipWeekOff',
      desc: '',
      args: [],
    );
  }

  /// `Half-day leave`
  String get taskHalfDayLeave {
    return Intl.message(
      'Half-day leave',
      name: 'taskHalfDayLeave',
      desc: '',
      args: [],
    );
  }

  /// `Rescheduled from {date}`
  String taskRescheduledFrom(String date) {
    return Intl.message(
      'Rescheduled from $date',
      name: 'taskRescheduledFrom',
      desc: '',
      args: [date],
    );
  }

  /// `Rescheduled from {date} ({reason})`
  String taskRescheduledFromWithReason(String date, String reason) {
    return Intl.message(
      'Rescheduled from $date ($reason)',
      name: 'taskRescheduledFromWithReason',
      desc: '',
      args: [date, reason],
    );
  }

  /// `Cancel day`
  String get taskCancelDay {
    return Intl.message(
      'Cancel day',
      name: 'taskCancelDay',
      desc: '',
      args: [],
    );
  }

  /// `Cancel this skipped day? The task stays on record and will not be worked.`
  String get taskCancelSkippedConfirm {
    return Intl.message(
      'Cancel this skipped day? The task stays on record and will not be worked.',
      name: 'taskCancelSkippedConfirm',
      desc: '',
      args: [],
    );
  }

  /// `Task canceled successfully`
  String get taskScheduledCanceled {
    return Intl.message(
      'Task canceled successfully',
      name: 'taskScheduledCanceled',
      desc: '',
      args: [],
    );
  }

  /// `Approved On: {date}`
  String taskApprovedOn(String date) {
    return Intl.message(
      'Approved On: $date',
      name: 'taskApprovedOn',
      desc: '',
      args: [date],
    );
  }

  /// `Rescheduled On: {date}`
  String taskRescheduledOn(String date) {
    return Intl.message(
      'Rescheduled On: $date',
      name: 'taskRescheduledOn',
      desc: '',
      args: [date],
    );
  }
}

class AppLocalizationDelegate extends LocalizationsDelegate<AppLocalizations> {
  const AppLocalizationDelegate();

  List<Locale> get supportedLocales {
    return const <Locale>[
      Locale.fromSubtags(languageCode: 'en'),
      Locale.fromSubtags(languageCode: 'ar'),
      Locale.fromSubtags(languageCode: 'hi'),
      Locale.fromSubtags(languageCode: 'ur'),
    ];
  }

  @override
  bool isSupported(Locale locale) => _isSupported(locale);
  @override
  Future<AppLocalizations> load(Locale locale) => AppLocalizations.load(locale);
  @override
  bool shouldReload(AppLocalizationDelegate old) => false;

  bool _isSupported(Locale locale) {
    for (var supportedLocale in supportedLocales) {
      if (supportedLocale.languageCode == locale.languageCode) {
        return true;
      }
    }
    return false;
  }
}
