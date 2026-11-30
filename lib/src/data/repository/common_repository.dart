import 'dart:async';
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/request/user.dart';
import 'package:security_saas/src/data/services/network/response/dashboard_data_model.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:url_launcher/url_launcher_string.dart';

final class CommonRepository extends BaseRepository {
  CommonRepository({
    required LocalStorageService localStorageService,
    required ApiClientService apiClientService,
    required FirebaseService firebaseService,
    required AppEnvironment environment,
  }) : _localStorageService = localStorageService,
       _apiClientService = apiClientService,
       _firebaseService = firebaseService;

  final LocalStorageService _localStorageService;
  final ApiClientService _apiClientService;
  final FirebaseService _firebaseService;

  Stream<RemoteMessage> get onRemoveMessage {
    _firebaseService.getToken();
    return _firebaseService.getOnMessageStream();
  }

  Stream<RemoteMessage> get onRemoteMessageOpenedApp => _firebaseService.getOnMessageOpenedAppStream();

  Future<RemoteMessage?> get initialMessage => _firebaseService.getInitialMessage();

  bool shouldShowIntro() {
    return _localStorageService.sessionToken == null && _localStorageService.showIntro;
  }

  bool shouldShowAuth() {
    return _localStorageService.sessionToken == null;
  }

  void introCompleted() {
    _localStorageService.showIntro = false;
  }

  String? getLanguageCode() {
    return _localStorageService.languageCode ?? 'en';
  }

  void updateLanguageCode(String languageCode) {
    _localStorageService.languageCode = languageCode;
  }

  String getCompanyTimeZone() {
    UserData? userData = _localStorageService.userData;
    final timezone = userData?.attendanceTimezone ?? userData?.companyDetails?.attendanceTimezone ?? '';
    return timezone;
  }

  Future<String> getCurrentTimeZone() async {
    final TimezoneInfo currentTimeZone = await FlutterTimezone.getLocalTimezone();
    return currentTimeZone.identifier;
  }

  bool getNotificationStatus() {
    return _localStorageService.notificationStatus;
  }

  void updateNotificationStatus(bool status) {
    _localStorageService.notificationStatus = status;
  }

  String getPrimaryColorKey() => _localStorageService.primaryColorKey;

  void updatePrimaryColorKey(String key) => _localStorageService.primaryColorKey = key;

  ThemeMode getThemeMode() => _localStorageService.themeMode;

  void updateThemeMode(ThemeMode mode) => _localStorageService.themeMode = mode;

  Future<AppVersionData?> getVersionData() async {
    try {
      if (kIsWeb) return null;
      final responseData = await _apiClientService.getVersionData(Platform.operatingSystem);
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> redirectToStore() async {
    String storeDeeplinkUrl;
    String storeUniversalUrl;

    if (Platform.isAndroid) {
      storeDeeplinkUrl = AppConstants.playStoreDeepLink;
      storeUniversalUrl = AppConstants.playStoreUniversalLink;
    } else if (Platform.isIOS) {
      storeDeeplinkUrl = AppConstants.appStoreDeepLink;
      storeUniversalUrl = AppConstants.appStoreUniversalLink;
    } else {
      throw UnsupportedError('Platform not supported!');
    }

    bool canLaunchUrl = await canLaunchUrlString(storeDeeplinkUrl);
    if (canLaunchUrl) {
      launchUrlString(storeDeeplinkUrl, mode: LaunchMode.externalNonBrowserApplication);
    } else {
      launchUrlString(storeUniversalUrl, mode: LaunchMode.externalApplication);
    }
  }

  Future<List<CountryModel>> getCountryList() async {
    try {
      final response = await _apiClientService.getCountryList();
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<StateModel>> getStateList({required String countryId}) async {
    try {
      return await _apiClientService.getStateList(StateListRequest(countryId: countryId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<CityModel>> getCityList({required String stateId}) async {
    try {
      return await _apiClientService.getCityList(CityListRequest(stateId: stateId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DashboardDataModel> getDashboardData() async {
    try {
      return await _apiClientService.getDashboardData();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> addFeedback(FeedbackRequest request) async {
    try {
      await _apiClientService.addFeedback(request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
