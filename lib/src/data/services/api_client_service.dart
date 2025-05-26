import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/utils/log.dart';
import '../model/site_list_model.dart';
import 'network/request/user.dart';

List<T> _parseList<T>(dynamic value, T Function(Map<String, dynamic> json) parser) {
  if (value is String && value.isNotEmpty) {
    try {
      value = jsonDecode(value);
    } catch (error) {
      Log.error('_parseList => $error');
    }
  }
  if (value is! Iterable) return [];

  final List<T> list = <T>[];
  for (final element in value) {
    try {
      list.add(parser(element as Map<String, dynamic>));
    } catch (error, stackTrace) {
      Log.error('_parseList => $error');
      Log.error('_parseList => $stackTrace');
    }
  }
  return list;
}

class ApiClientService {
  ApiClientService(this._dioClient);

  final Dio _dioClient;

  FutureOr<T> _parseResponseData<T>(Response<dynamic> response, T Function(dynamic responseData) parser) {
    return compute((message) => parser(message['data']), response.data);
  }

  Future<void> deletePreviousProfilePicture(RemoveProfilePictureRequest request) async {
    await _dioClient.delete<dynamic>('/remove-file', data: request.toJson());
  }

  //region ---------------------------------------- Auth ----------------------------------------

  Future<AuthSuccessResponse> userLogin(LoginRequest request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/login', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => AuthSuccessResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> userLogout() async {
    await _dioClient.patch<dynamic>('/user/auth/log-out');
  }

  ///forgot-password
  Future<ForgotPasswordResponse> forgotPassword(Map<String, dynamic> request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/forgot-password', data: request);
    return _parseResponseData(response, (responseData) {
      return ForgotPasswordResponse.fromJson(responseData as Map<String, dynamic>);
    });
  }

  Future<ForgotPasswordResponse> listCountry(Map<String, dynamic> request) async {
    final response = await _dioClient.post<dynamic>('/countries/list-countries', data: request);
    return _parseResponseData(response, (responseData) {
      return ForgotPasswordResponse.fromJson(responseData as Map<String, dynamic>);
    });
  }

  ///forgot-verify-otp
  Future<ForgotPasswordVerifyResponse> verifyForgotPasswordOtp(VerifyOtpRequest request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/verify-otp', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => ForgotPasswordVerifyResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> resetPassword(ResetPasswordRequest request) async {
    await _dioClient.post<dynamic>('/user/auth/reset-password', data: request.toJson());
  }

  Future<void> createSite(AddSiteRequest request) async {
    await _dioClient.post<dynamic>(
      '/site/add-site',
      data: request.toJson(),
      options: Options(headers: {'env': 'test'}),
    );
  }

  Future<void> updateSite(AddSiteRequest request) async {
    await _dioClient.put<dynamic>(
      '/site/update-site',
      data: request.toJson(),
      options: Options(headers: {'env': 'test'}),
    );
  }

  Future<List<SiteData>> getSitesList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>('/site/site-list', queryParameters: paginationRequest.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, SiteData.fromJson));
  }

  Future<void> deleteSite(DeleteSite request) async {
    await _dioClient.delete<dynamic>('/site/delete-site', queryParameters: request.toJson());
  }

  Future<void> activeInactiveSite(DeleteSite request) async {
    await _dioClient.patch<dynamic>('/site/site-status', queryParameters: request.toJson());
  }

  //endregion ---------------------------------------- Auth ----------------------------------------

  //region ---------------------------------------- User ----------------------------------------

  Future<UserData> getUserProfile() async {
    final response = await _dioClient.get<dynamic>('/user/get-profile');
    return _parseResponseData(response, (responseData) => UserData.fromJson(responseData as Map<String, dynamic>));
  }

  Future<void> updateUserProfile(UpdateProfileRequest request) async {
    await _dioClient.put<dynamic>('/user/update-personal-profile', data: request.toJson());
  }

  Future<void> changeUserPassword(ChangePasswordRequest request) async {
    await _dioClient.post<dynamic>('/user/auth/change-password', data: request.toJson());
  }

  Future<List<UploadFileResponse>> uploadProfilePicture(FormData formData) async {
    final response = await _dioClient.post<dynamic>('/upload-file', data: formData);
    return _parseResponseData(response, (responseData) => _parseList(responseData, UploadFileResponse.fromJson));
  }

  //endregion ---------------------------------------- User ----------------------------------------

  // region ---------------------------------------- Guard ----------------------------------------

  Future<void> addGuard(GuardData request) async {
    Log.debug('client service logs ${request.toJson().remove('_id')}');
    await _dioClient.post<dynamic>('/gaurd/add-guard', data: request.toJson());
  }

  Future<List<GuardResponseData>> getGuardsList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>('/gaurd/guard-list', queryParameters: paginationRequest.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardResponseData.fromJson));
  }

  Future<List<GuardType>> getGuardType(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/gaurd/get-guard-types',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardType.fromJson));
  }

  Future<void> updateGuard(GuardData request) async {
    await _dioClient.put<dynamic>('/gaurd/update-guard', data: request.toJson());
  }

  Future<void> deleteGuard(DeleteGuard request) async {
    await _dioClient.delete<dynamic>('/gaurd/delete-guard', queryParameters: request.toJson());
  }

  Future<void> activeInactiveGuard(DeleteGuard request) async {
    await _dioClient.patch<dynamic>('/site/site-status', queryParameters: request.toJson());
  }

  //endregion ---------------------------------------- Guard ----------------------------------------

  // region ---------------------------------------- Common ----------------------------------------

  Future<AppVersionData> getVersionData(String platform) async {
    final response = await _dioClient.get<dynamic>('/user/auth/get-version', queryParameters: {'platform': platform});
    return _parseResponseData(
      response,
      (responseData) => AppVersionData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<CountryModel>> getCountryList() async {
    final response = await _dioClient.get<dynamic>('/countries/list-countries');
    return _parseResponseData(response, (responseData) => _parseList(responseData, CountryModel.fromJson));
  }

  Future<List<StateModel>> getStateList(StateListRequest request) async {
    final response = await _dioClient.get<dynamic>('/countries/list-states', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, StateModel.fromJson));
  }

  Future<List<CityModel>> getCityList(CityListRequest request) async {
    final response = await _dioClient.get<dynamic>('/countries/list-cities', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, CityModel.fromJson));
  }

  //endregion ---------------------------------------- Common ----------------------------------------
}
