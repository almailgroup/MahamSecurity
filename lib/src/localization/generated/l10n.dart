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
    final name =
        (locale.countryCode?.isEmpty ?? false)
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

  /// `Security Saas`
  String get appName {
    return Intl.message('Security Saas', name: 'appName', desc: '', args: []);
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

  /// `Password must be at least 8 characters, uppercase, lowercase, number and special characters like !@#$%^&*_,.?’:;`
  String get errorPasswordInvalidPattern {
    return Intl.message(
      'Password must be at least 8 characters, uppercase, lowercase, number and special characters like !@#\$%^&*_,.?’:;',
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

  /// `Tasks & Reports`
  String get tasks {
    return Intl.message('Tasks & Reports', name: 'tasks', desc: '', args: []);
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

  /// `Entry Successful`
  String get visitorEntrySuccess {
    return Intl.message(
      'Entry Successful',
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

  /// `Address:`
  String get address {
    return Intl.message('Address:', name: 'address', desc: '', args: []);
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

  /// `available`
  String get available {
    return Intl.message('available', name: 'available', desc: '', args: []);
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
  String get deleteMarkOrNote {
    return Intl.message(
      'Are you sure you want to delete?',
      name: 'deleteMarkOrNote',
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

  /// `read more`
  String get readMore {
    return Intl.message('read more', name: 'readMore', desc: '', args: []);
  }

  /// `read less`
  String get readLess {
    return Intl.message('read less', name: 'readLess', desc: '', args: []);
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

  /// `No Guards added yet`
  String get emptyGuardTitle {
    return Intl.message(
      'No Guards added yet',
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

  /// `Are you sure you want to delete this guard?`
  String get deleteGuardDesc {
    return Intl.message(
      'Are you sure you want to delete this guard?',
      name: 'deleteGuardDesc',
      desc: '',
      args: [],
    );
  }

  /// `Site`
  String get site {
    return Intl.message('Site', name: 'site', desc: '', args: []);
  }

  /// `Select Site`
  String get selectSite {
    return Intl.message('Select Site', name: 'selectSite', desc: '', args: []);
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
