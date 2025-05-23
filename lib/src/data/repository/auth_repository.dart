import 'dart:async';
import 'dart:io';

import 'package:device_info_plus/device_info_plus.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:retry/retry.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';

import '../../utils/log.dart';

final class AuthRepository extends BaseRepository {
  AuthRepository({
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

  Future<String?> _getFirebaseToken() async {
    String? pushToken = await retry(
      _firebaseService.getToken,
      retryIf: (exception) => exception is FirebaseException,
      maxAttempts: 3,
      delayFactor: Durations.short2,
    ).catchError((_) => '');
    return pushToken;
  }

  Future<String> _getDeviceId() async {
    final deviceInfoPlugin = DeviceInfoPlugin();
    if (Platform.isAndroid) {
      final androidInfo = await deviceInfoPlugin.androidInfo;
      return androidInfo.id;
    } else if (Platform.isIOS) {
      final iosInfo = await deviceInfoPlugin.iosInfo;
      return iosInfo.identifierForVendor ?? iosInfo.modelName;
    } else {
      throw UnimplementedError('This method is not implemented for other platforms.');
    }
  }

  void _onUserAuthenticated(AuthSuccessResponse response) {
    _localStorageService.sessionToken = response.accessToken;
    _localStorageService.refreshSessionToken = response.refreshToken;
    _localStorageService.userData = response.user;
  }

  Future<UserData> login({required int type, required String emailAddress, required String password}) async {
    try {
      final [pushToken, deviceId] = await Future.wait([_getFirebaseToken(), _getDeviceId()]);

      final responseData = await _apiClientService.userLogin(
        LoginRequest(type: type, email: emailAddress, password: password, pushToken: pushToken, deviceId: deviceId),
      );
      _onUserAuthenticated(responseData);
      return responseData.user;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> userLogout() async {
    try {
      await _apiClientService.userLogout();
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<ForgotPasswordResponse> forgotPassword({String? emailAddress, String? mobile, required int type}) async {
    Map<String, dynamic> data = {};

    if (mobile != null) {
      data['mobile'] = mobile;
    }
    if (emailAddress != null) {
      data['email'] = emailAddress;
    }
    data['type'] = type;

    try {
      final responseData = await _apiClientService.forgotPassword(data);
      return responseData;
    } catch (error, stackTrace) {
      Log.debug('error===>$error');
      throw transformError(error, stackTrace);
    }
  }

  Future<String> verifyForgotPasswordOtp({
    required String otpCode,
    required String token,
    required int verifyType,
    required int type,
  }) async {
    try {
      final responseData = await _apiClientService.verifyForgotPasswordOtp(
        VerifyOtpRequest(otp: otpCode, token: token, verifyType: verifyType, type: type),
      );
      return responseData.token;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> resetPassword({
    required String password,
    required String confirmPassword,
    required String token,
    required int type,
  }) async {
    try {
      await _apiClientService.resetPassword(
        ResetPasswordRequest(password: password, confirmPassword: confirmPassword, token: token, type: type),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<CountryModel>> getCountryList() async {
    try {
      return  await _apiClientService.getCountryList();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<StateModel>> getStateList() async {
    try {
      return  await _apiClientService.getStateList();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<CityModel>> getCityList() async {
    try {
      return  await _apiClientService.getCityList();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

}
