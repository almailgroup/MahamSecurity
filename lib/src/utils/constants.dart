import 'dart:io';

import 'package:flutter/foundation.dart';

abstract interface class AppConstants {
  static final emailPatternRegExp = RegExp(r'^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.(com|co|in)$', caseSensitive: false);
  static final namePatternRegExp = RegExp(r'^[a-zA-Z.]+( [a-zA-Z.]+)*$');
  static final numbersOnlyRegExp = RegExp(r'^\d+$');
  static final dayLeaveRegex = RegExp(r'^\d+(\.[05])?$');

  static final passwordPatternRegExp = RegExp(
    r'^.*(?=.{8,255})((?=.*[!@#$%^&*_,.?’:;"]))(?=.*\d)((?=.*[A-Z]))((?=.*[a-z])).*$',
  );
  static final emojiPatternRegExp = RegExp(
    r'(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff])',
  );
  static final isOnlyDigits = RegExp(r'^-?[0-9]+$');

  static const pageSize = 10;

  static const localDateFormat = 'dd/MM/yyyy';
  static const localTimeFormat = 'hh:mm a';
  static const localDateTimeFormat = '$localDateFormat $localTimeFormat';
  static const dateOfBirthFormat = 'yyyy/MM/dd';
  static const transactionsDateFormat = 'MMM dd, yyyy';
  static const supportDateFormat = 'MMM dd, yyyy';

  static const String playStoreUniversalLink = '';
  static const String appStoreUniversalLink = '';

  static const String playStoreDeepLink = '';
  static const String appStoreDeepLink = '';

  static String googleMapKey =
      kIsWeb
          ? 'AIzaSyCI0iYOMznlX8p5ZMvSk9spIpN4jBmv1JM'
          : Platform.isAndroid
          ? 'AIzaSyDfRdEKlka5wSKutPrE4G3QiHQ0fFuRFvY'
          : 'AIzaSyAnKbHzij1JaG3AVFfeiNkpmKa2aIy44fY';
}
