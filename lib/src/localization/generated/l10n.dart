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

  /// `Visitor List`
  String get visitorScreenTitle {
    return Intl.message(
      'Visitor List',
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

  /// `No guard list found!`
  String get emptyGuardTitle {
    return Intl.message(
      'No guard list found!',
      name: 'emptyGuardTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please add guards`
  String get emptyGuardDescription {
    return Intl.message(
      'Please add guards',
      name: 'emptyGuardDescription',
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

  /// `Guard Entry`
  String get guardEntryTitle {
    return Intl.message(
      'Guard Entry',
      name: 'guardEntryTitle',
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

  /// `Guard List`
  String get guardListTitle {
    return Intl.message(
      'Guard List',
      name: 'guardListTitle',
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

  /// `Guard Type`
  String get guardType {
    return Intl.message('Guard Type', name: 'guardType', desc: '', args: []);
  }

  /// `Select Guard Type`
  String get selectGuardType {
    return Intl.message(
      'Select Guard Type',
      name: 'selectGuardType',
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

  /// `Guard Documents`
  String get guardDocuments {
    return Intl.message(
      'Guard Documents',
      name: 'guardDocuments',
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

  /// `Guard`
  String get guard {
    return Intl.message('Guard', name: 'guard', desc: '', args: []);
  }

  /// `Select Guard`
  String get selectGuard {
    return Intl.message(
      'Select Guard',
      name: 'selectGuard',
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

  /// `Assign Guard`
  String get assignGuard {
    return Intl.message(
      'Assign Guard',
      name: 'assignGuard',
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

  /// `No guard available`
  String get noGuardAvailable {
    return Intl.message(
      'No guard available',
      name: 'noGuardAvailable',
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

  /// `Please select site`
  String get pleaseSelectSite {
    return Intl.message(
      'Please select site',
      name: 'pleaseSelectSite',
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

  /// `Add Guard`
  String get addGuard {
    return Intl.message('Add Guard', name: 'addGuard', desc: '', args: []);
  }

  /// `Edit Guard`
  String get editGuard {
    return Intl.message('Edit Guard', name: 'editGuard', desc: '', args: []);
  }

  /// `Address`
  String get addressLabel {
    return Intl.message('Address', name: 'addressLabel', desc: '', args: []);
  }

  /// `Add guard using the bottom right button.`
  String get addGuardDesc {
    return Intl.message(
      'Add guard using the bottom right button.',
      name: 'addGuardDesc',
      desc: '',
      args: [],
    );
  }

  /// `Guard created successfully.`
  String get guardCreatedSuccessfully {
    return Intl.message(
      'Guard created successfully.',
      name: 'guardCreatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Guard updated successfully.`
  String get guardUpdatedSuccessfully {
    return Intl.message(
      'Guard updated successfully.',
      name: 'guardUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Guard`
  String get inactiveGuard {
    return Intl.message(
      'Inactive Guard',
      name: 'inactiveGuard',
      desc: '',
      args: [],
    );
  }

  /// `Active Guard`
  String get activeGuard {
    return Intl.message(
      'Active Guard',
      name: 'activeGuard',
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

  /// `Are you sure want to {value}?`
  String activeInactiveGuardDesc(Object value) {
    return Intl.message(
      'Are you sure want to $value?',
      name: 'activeInactiveGuardDesc',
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

  /// `inactive this guard`
  String get inActiveThisGuard {
    return Intl.message(
      'inactive this guard',
      name: 'inActiveThisGuard',
      desc: '',
      args: [],
    );
  }

  /// `active this guard`
  String get activeThisGuard {
    return Intl.message(
      'active this guard',
      name: 'activeThisGuard',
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

  /// `Add Guard Type`
  String get createGuardType {
    return Intl.message(
      'Add Guard Type',
      name: 'createGuardType',
      desc: '',
      args: [],
    );
  }

  /// `Edit Guard Type`
  String get updateGuardType {
    return Intl.message(
      'Edit Guard Type',
      name: 'updateGuardType',
      desc: '',
      args: [],
    );
  }

  /// `Enter Guard Type`
  String get enterGuardType {
    return Intl.message(
      'Enter Guard Type',
      name: 'enterGuardType',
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

  /// `No guard type list found!`
  String get noGuardTypeYet {
    return Intl.message(
      'No guard type list found!',
      name: 'noGuardTypeYet',
      desc: '',
      args: [],
    );
  }

  /// `Add guard type using the bottom right button.`
  String get addGuardTypeUsingTheBottomRightButton {
    return Intl.message(
      'Add guard type using the bottom right button.',
      name: 'addGuardTypeUsingTheBottomRightButton',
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

  /// `Show visitor list when guard add visitor data.`
  String get showVisitorListDesc {
    return Intl.message(
      'Show visitor list when guard add visitor data.',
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

  /// `Select guard first`
  String get selectGuardFirst {
    return Intl.message(
      'Select guard first',
      name: 'selectGuardFirst',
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

  /// `Guard Type`
  String get guardTypeTitle {
    return Intl.message(
      'Guard Type',
      name: 'guardTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Please add guard type`
  String get pleaseAddGuardType {
    return Intl.message(
      'Please add guard type',
      name: 'pleaseAddGuardType',
      desc: '',
      args: [],
    );
  }

  /// `Inactive Guard Type`
  String get inactiveGuardTypeTitle {
    return Intl.message(
      'Inactive Guard Type',
      name: 'inactiveGuardTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Active Guard Type`
  String get activeGuardTypeTitle {
    return Intl.message(
      'Active Guard Type',
      name: 'activeGuardTypeTitle',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to inactive guard type?`
  String get areYouSureWantToInactiveGuardTypeDesc {
    return Intl.message(
      'Are you sure want to inactive guard type?',
      name: 'areYouSureWantToInactiveGuardTypeDesc',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure want to active guard type?`
  String get areYouSureWantToActiveGuardTypeDesc {
    return Intl.message(
      'Are you sure want to active guard type?',
      name: 'areYouSureWantToActiveGuardTypeDesc',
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

  /// `Assigned to: {guardName}`
  String assignedTo(Object guardName) {
    return Intl.message(
      'Assigned to: $guardName',
      name: 'assignedTo',
      desc: '',
      args: [guardName],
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

  /// `SWIFT Code`
  String get swiftCode {
    return Intl.message('SWIFT Code', name: 'swiftCode', desc: '', args: []);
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

  /// `Please enter the SWIFT code`
  String get pleaseEnterSwiftCode {
    return Intl.message(
      'Please enter the SWIFT code',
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

  /// `Supervisor List`
  String get supervisorList {
    return Intl.message(
      'Supervisor List',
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

  /// `Supervisors List`
  String get supervisorsList {
    return Intl.message(
      'Supervisors List',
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

  /// `Add Supervisor`
  String get addSupervisor {
    return Intl.message(
      'Add Supervisor',
      name: 'addSupervisor',
      desc: '',
      args: [],
    );
  }

  /// `Edit Supervisor`
  String get editSupervisor {
    return Intl.message(
      'Edit Supervisor',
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

  /// `Select Role`
  String get selectRole {
    return Intl.message('Select Role', name: 'selectRole', desc: '', args: []);
  }

  /// `Mobile:`
  String get mobile {
    return Intl.message('Mobile:', name: 'mobile', desc: '', args: []);
  }

  /// `Vehicle no:`
  String get vehicleNo {
    return Intl.message('Vehicle no:', name: 'vehicleNo', desc: '', args: []);
  }

  /// `Purpose:`
  String get purpose {
    return Intl.message('Purpose:', name: 'purpose', desc: '', args: []);
  }

  /// `Guard Details`
  String get guardDetails {
    return Intl.message(
      'Guard Details',
      name: 'guardDetails',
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

  /// `Guard Type deleted successfully`
  String get guardTypeDeletedSuccessfully {
    return Intl.message(
      'Guard Type deleted successfully',
      name: 'guardTypeDeletedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Guard Type updated successfully`
  String get guardTypeUpdatedSuccessfully {
    return Intl.message(
      'Guard Type updated successfully',
      name: 'guardTypeUpdatedSuccessfully',
      desc: '',
      args: [],
    );
  }

  /// `Guard Type created successfully`
  String get guardTypeCreatedSuccessfully {
    return Intl.message(
      'Guard Type created successfully',
      name: 'guardTypeCreatedSuccessfully',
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

  /// `Guard deleted successfully.`
  String get guardDeletedSuccessfully {
    return Intl.message(
      'Guard deleted successfully.',
      name: 'guardDeletedSuccessfully',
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

  /// `Open link`
  String get openLink {
    return Intl.message('Open link', name: 'openLink', desc: '', args: []);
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

  /// `Deactive Account`
  String get deactiveAccount {
    return Intl.message(
      'Deactive Account',
      name: 'deactiveAccount',
      desc: '',
      args: [],
    );
  }

  /// `Are you sure you want to deactive account?`
  String get areYouSureYouWantToDeactiveAccount {
    return Intl.message(
      'Are you sure you want to deactive account?',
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

  /// `Total Guards`
  String get totalGuards {
    return Intl.message(
      'Total Guards',
      name: 'totalGuards',
      desc: '',
      args: [],
    );
  }

  /// `Today guards`
  String get todayGuards {
    return Intl.message(
      'Today guards',
      name: 'todayGuards',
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

  /// `Guard List`
  String get guardList {
    return Intl.message('Guard List', name: 'guardList', desc: '', args: []);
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

  /// `Bank Swift Code`
  String get bankSwiftCode {
    return Intl.message(
      'Bank Swift Code',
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

  /// `USD($)`
  String get usd {
    return Intl.message('USD(\$)', name: 'usd', desc: '', args: []);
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

  /// `Created by Guard`
  String get createdByGuard {
    return Intl.message(
      'Created by Guard',
      name: 'createdByGuard',
      desc: '',
      args: [],
    );
  }

  /// `Created by you`
  String get createdByYou {
    return Intl.message(
      'Created by you',
      name: 'createdByYou',
      desc: '',
      args: [],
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
}

class AppLocalizationDelegate extends LocalizationsDelegate<AppLocalizations> {
  const AppLocalizationDelegate();

  List<Locale> get supportedLocales {
    return const <Locale>[
      Locale.fromSubtags(languageCode: 'en'),
      Locale.fromSubtags(languageCode: 'de'),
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
