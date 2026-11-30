import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:http_parser/http_parser.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart' as mime;
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/incomplete_task_penalty_model.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/model/slips_details_model.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/payroll_request.dart';
import 'package:security_saas/src/data/services/network/request/payslips_release_request.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';
import 'package:security_saas/src/data/services/network/response/manage_payslips_response.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_setting_history_response.dart';
import 'package:security_saas/src/utils/log.dart';

import '../services/network/request/user.dart';

enum ReleaseBulkPayslipsStatus { success, recalculationRequired, partialFailure }

class BulkPayslipReleaseError {
  const BulkPayslipReleaseError({required this.name, required this.error});

  final String name;
  final String error;
}

class ReleaseBulkPayslipsResult {
  const ReleaseBulkPayslipsResult({required this.status, this.errors = const []});

  final ReleaseBulkPayslipsStatus status;
  final List<BulkPayslipReleaseError> errors;
}

final class UserRepository extends BaseRepository {
  UserRepository({
    required LocalStorageService localStorageService,
    required ApiClientService apiClientService,
    required FirebaseService firebaseService,
  }) : _localStorageService = localStorageService,
       _apiClientService = apiClientService,
       _firebaseService = firebaseService;
  final LocalStorageService _localStorageService;
  final ApiClientService _apiClientService;
  final FirebaseService _firebaseService;

  final StreamController<UserData?> _userStreamController = StreamController.broadcast();

  @override
  void dispose() {
    _userStreamController.close();
    super.dispose();
  }

  Stream<UserData?> get userStream => _userStreamController.stream;

  void _updateUserData(UserData? userData) {
    _localStorageService.userData = userData;
    _userStreamController.add(userData);
  }

  void _updateRolePermission(List<String> rolePermissionList) {
    _localStorageService.rolePermissionList = rolePermissionList;
  }

  void setUserData(UserData userData) {
    _localStorageService.userData = userData;
  }

  bool isUserAuthorized() {
    return _localStorageService.sessionToken != null;
  }

  List<String> get rolePermissionList => _localStorageService.rolePermissionList ?? const [];

  UserData? getCurrentUser() {
    try {
      return _localStorageService.userData;
    } catch (error) {
      Log.debug(error);
    }
    return null;
  }

  Future<UserData> getProfile() async {
    try {
      final responseData = await _apiClientService.getUserProfile();
      _updateUserData(responseData);
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> changePassword({
    required String currentPassword,
    required String newPassword,
    required String confirmPassword,
  }) async {
    try {
      await _apiClientService.changeUserPassword(
        ChangePasswordRequest(
          currentPassword: currentPassword,
          newPassword: newPassword,
          confirmPassword: confirmPassword,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateProfile({
    String? profileImage,
    String? name,
    String? email,
    String? mobile,
    String? gender,
    String? dateOfBirth,
    String? height,
    String? weight,
    String? language,
    String? nationality,
    String? nationalityId,
    int? experience,
    String? qualification,
    String? civilId,
    String? civilIdExpiryDate,
    String? passportNumber,
    String? passportExpiryDate,
    String? drivingLicence,
    String? drivingLicenceExpiryDate,
    String? emailToken,
    String? mobileToken,
  }) async {
    try {
      await _apiClientService.updateUserProfile(
        UpdateProfileRequest(
          profileImage: profileImage,
          name: name,
          email: email,
          mobile: mobile,
          gender: gender,
          dateOfBirth: dateOfBirth,
          height: height,
          weight: weight,
          language: language,
          nationalityId: nationalityId,
          experience: experience,
          qualification: qualification,
          civilId: civilId,
          civilIdExpiryDate: civilIdExpiryDate,
          passportNumber: passportNumber,
          passportExpiryDate: passportExpiryDate,
          drivingLicence: drivingLicence,
          drivingLicenceExpiryDate: drivingLicenceExpiryDate,
          emailToken: emailToken,
          mobileToken: mobileToken,
        ),
      );

      // We should re-fetch profile to get updated details, or just update local
      UserData? userData = _localStorageService.userData?.copyWith(
        profileImage: profileImage,
        name: name,
        mobile: mobile,
        gender: gender,
        height: height,
        weight: weight,
        language: language,
        guardDetails: _localStorageService.userData?.guardDetails?.copyWith(
          nationality: nationality,
          experience: experience,
          qualification: qualification,
          civilId: civilId,
          civilIdExpiryDate: civilIdExpiryDate,
          passportNumber: passportNumber,
          passportExpiryDate: passportExpiryDate,
          drivingLicence: drivingLicence,
          drivingLicenceExpiryDate: drivingLicenceExpiryDate,
          dateOfBirth: dateOfBirth,
        ),
      );
      if (userData != null) {
        _updateUserData(userData);
      }
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> createProfileUpdateRequest(Map<String, dynamic> requestBody) async {
    try {
      await _apiClientService.createProfileUpdateRequest(requestBody);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> userUnauthorized() async {
    await Future.wait<void>([_firebaseService.deleteToken(), _localStorageService.clearData()]);
    _userStreamController.add(null);
  }

  Future<bool> removeFile(List<String> fileList) async {
    try {
      await _apiClientService.deleteFile(fileList);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<MultipartFile> getMultipartFile(dynamic file) async {
    if (file is Uint8List) {
      final bytes = <int>[];
      for (final uInt8 in file) {
        bytes.add(uInt8);
      }
      return MultipartFile.fromBytes(bytes, filename: path.basename(DateTime.now().millisecondsSinceEpoch.toString()));
    } else if (file is XFile) {
      final uInt8List = await file.readAsBytes();
      final bytes = <int>[];
      for (final uInt8 in uInt8List) {
        bytes.add(uInt8);
      }
      return MultipartFile.fromBytes(bytes, filename: path.basename(file.name));
    } else {
      final filePath = file.path;
      final String? mimeType = mime.lookupMimeType(filePath.toString());
      final mediaType = mimeType == null ? null : MediaType.parse(mimeType);
      return MultipartFile.fromFile(
        filePath.toString(),
        filename: path.basename(filePath.toString()),
        contentType: mediaType,
      );
    }
  }

  Future<List<PayrollResponseData>> getCompanyPayrollList({
    required int page,
    String? search,
    int? assigneeUserType,
  }) async {
    try {
      final responseData = await _apiClientService.getCompanyPayrollList(
        CommonQueryParams(page: page, search: search, assigneeUserType: assigneeUserType),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addPayroll({
    required String guardId,
    required int basicWage,
    required int grossWage,
    required int netWage,
    required String effectiveDate,
    required String accountNumber,
    required String accountHolderName,
    required String bankName,
    required String swiftCode,
  }) async {
    try {
      await _apiClientService.addPayroll(
        PayrollRequest(
          guardId: guardId,
          basicWage: basicWage,
          grossWage: grossWage,
          netWage: netWage,
          effectedDate: effectiveDate,
          accountNumber: accountNumber,
          accountHolderName: accountHolderName,
          bankName: bankName,
          swiftCode: swiftCode,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updatePayroll({
    required String payrollSettingId,
    required String guardId,
    required int basicWage,
    required int grossWage,
    required int netWage,
    required String effectiveDate,
    required String accountNumber,
    required String accountHolderName,
    required String bankName,
    required String swiftCode,
  }) async {
    try {
      await _apiClientService.updatePayroll(
        PayrollRequest(
          payrollSettingId: payrollSettingId,
          guardId: guardId,
          basicWage: basicWage,
          grossWage: grossWage,
          netWage: netWage,
          effectedDate: effectiveDate,
          accountNumber: accountNumber,
          accountHolderName: accountHolderName,
          bankName: bankName,
          swiftCode: swiftCode,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<PayrollSettingHistoryResponse> getPayrollSettingHistory({required String guardId}) async {
    try {
      return await _apiClientService.getPayrollSettingHistory(guardId: guardId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<MonthlyPayrollSummaryData?> monthlyPayrollSummary({String? guardId, int? month, int? year}) async {
    try {
      if (kIsWeb) return null;
      final responseData = await _apiClientService.monthlyPayrollSummary(
        MonthlyPayrollRequest(month: month, year: year, guardId: guardId),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> releasePayroll({
    required String guardId,
    required int month,
    required int year,
    required int overtimeMinutes,
    required String notes,
    required int bonus,
    required String accountNumber,
    required String accountHolderName,
    required String bankName,
    required String swiftCode,
  }) async {
    try {
      await _apiClientService.releasePayroll(
        ReleasePayrollRequest(
          guardId: guardId,
          month: month,
          year: year,
          overtimeMinutes: overtimeMinutes,
          notes: notes,
          bonus: bonus,
          accountNumber: accountNumber,
          accountHolderName: accountHolderName,
          bankName: bankName,
          swiftCode: swiftCode,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<String>> updateSalary({required int month, required int year, int? assigneeUserType}) async {
    try {
      final rows = await _apiClientService.updateSalary(
        UpdateSalaryRequest(month: month, year: year, assigneeUserType: assigneeUserType),
      );
      return rows
          .where((row) => row['code'] == 'NET_WAGE_NOT_SET')
          .map((row) => (row['name'] as String?)?.trim() ?? '')
          .where((name) => name.isNotEmpty)
          .toList();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<SlipsDetailsData?> getOneSalary({String? guardId, int? month, int? year}) async {
    try {
      if (kIsWeb) return null;
      final responseData = await _apiClientService.getOneSalary(
        MonthlyPayrollRequest(month: month, year: year),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<String>> getRolePermission() async {
    try {
      final responseData = await _apiClientService.getRolePermissionList();
      final permissions = (responseData as List<dynamic>)
          .map((item) => item.toString().trim())
          .where((item) => item.isNotEmpty)
          .toList();
      _updateRolePermission(permissions);
      return permissions;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<IncompleteTaskPenaltyModel>> getIncompleteTaskPenalties({
    required int month,
    required int year,
    required List<String> guardIds,
  }) async {
    try {
      return await _apiClientService.getIncompleteTaskPenalties(month, year, guardIds);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> decideIncompleteTaskPenalties(IncompleteTaskPenaltyDecisionPayload payload) async {
    try {
      await _apiClientService.decideIncompleteTaskPenalties(payload);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<MonthlyStatusResponse>> getMonthlyStatus({required int year, int? assigneeUserType}) async {
    try {
      final responseData = await _apiClientService.getMonthlyStatusResponse(
        MonthlyPayrollRequest(year: year, assigneeUserType: assigneeUserType),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<ReleaseBulkPayslipsResult> releaseBulkPayslips({
    required int year,
    required int month,
    required List<String> guardIds,
    int? assigneeUserType,
  }) async {
    try {
      final response = await _apiClientService.releaseBulkPayslips(
        PayslipsReleaseRequest(
          year: year,
          month: month,
          guardIds: guardIds,
          assigneeUserType: assigneeUserType,
        ),
      );
      if (_isRecalculationRequired(response.data)) {
        return const ReleaseBulkPayslipsResult(status: ReleaseBulkPayslipsStatus.recalculationRequired);
      }

      final releaseErrors = _extractReleaseErrors(response.data);
      if (releaseErrors.isNotEmpty) {
        return ReleaseBulkPayslipsResult(
          status: ReleaseBulkPayslipsStatus.partialFailure,
          errors: releaseErrors,
        );
      }

      return const ReleaseBulkPayslipsResult(status: ReleaseBulkPayslipsStatus.success);
    } catch (error, stackTrace) {
      final exception = transformError(error, stackTrace);
      if (exception is InvalidResponseException && exception.message == 'recalculation_required') {
        return const ReleaseBulkPayslipsResult(status: ReleaseBulkPayslipsStatus.recalculationRequired);
      }
      throw exception;
    }
  }

  List<BulkPayslipReleaseError> _extractReleaseErrors(dynamic data) {
    if (data is! Map<String, dynamic>) return [];

    final dataList = data['data'];
    if (dataList is! Iterable) return [];

    final errors = <BulkPayslipReleaseError>[];
    for (final item in dataList) {
      if (item is! Map<String, dynamic>) continue;

      final error = item['error'] as String?;
      if (error == null || error.isEmpty) continue;

      errors.add(
        BulkPayslipReleaseError(
          name: item['name'] as String? ?? '',
          error: error,
        ),
      );
    }

    return errors;
  }

  bool _isRecalculationRequired(dynamic data) {
    if (data is Map<String, dynamic>) {
      return data['error'] == 'recalculation_required';
    }
    return false;
  }

  Future<bool> sendPayslipByEmail({
    required int year,
    required int month,
    required List<String> guardIds,
    int? assigneeUserType,
  }) async {
    try {
      await _apiClientService.sendPayslipByEmail(
        PayslipsReleaseRequest(
          year: year,
          month: month,
          guardIds: guardIds,
          assigneeUserType: assigneeUserType,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DashboardSummaryResponse> getDashboardSummary({
    required int year,
    required int month,
    int? assigneeUserType,
  }) async {
    try {
      final responseData = await _apiClientService.getDashboardSummaryResponse(
        MonthlyPayrollRequest(month: month, year: year, assigneeUserType: assigneeUserType),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<MonthlyPayrollSummaryData>> getBulkMonthlyPayroll({
    required int month,
    required int year,
    required int page,
    String? guardTypeId,
    String? search,
    int? assigneeUserType,
  }) async {
    try {
      final trimmedSearch = search?.trim();
      final responseData = await _apiClientService.bulkMonthlyPayrollSummary(
        BulkMonthlyPayrollRequest(
          month: month,
          year: year,
          page: page,
          limit: 10,
          guardTypeId: guardTypeId,
          search: (trimmedSearch != null && trimmedSearch.isNotEmpty) ? trimmedSearch : null,
          assigneeUserType: assigneeUserType,
        ),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DashboardSummaryResponse> bankDetails({required int year, required int month}) async {
    try {
      final responseData = await _apiClientService.getDashboardSummaryResponse(
        MonthlyPayrollRequest(month: month, year: year),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<BankBonusOvertimeResponse>> bonusAndOvertime({
    required int limit,
    required int page,
    required int year,
    required int month,
    String? search,
    int? assigneeUserType,
  }) async {
    try {
      final responseData = await _apiClientService.bankDetailsAndBonusAndOvertime(
        MonthlyPayrollRequest(
          month: month,
          year: year,
          limit: limit,
          page: page,
          assigneeUserType: assigneeUserType,
        ),
        search: search,
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateMultipleBankDetails({
    required int month,
    required int year,
    required List<BankGuardUpdate> guards,
  }) async {
    try {
      await _apiClientService.updateMultipleBankDetails(
        UpdateMultipleBankDetailsRequest(month: month, year: year, guards: guards),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateBonusOvertime({
    required int month,
    required int year,
    required List<BonusGuardUpdate> guards,
  }) async {
    try {
      await _apiClientService.updateBonusOvertime(
        UpdateBonusOvertimeRequest(month: month, year: year, guards: guards),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GenerateAuthModel> onRegenerateGoogle2faCode() async {
    try {
      final responseData = await _apiClientService.generateGoogle2FA();
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<dynamic> check2FAVerification({required String verificationCode}) async {
    try {
      final responseData = await _apiClientService.check2FAVerification(otp: verificationCode);
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> verifyGoogleTwoFactorOtp({required String otp}) async {
    try {
      await _apiClientService.verifyGoogleTwoFactorOtp(otp: otp);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> resetUserPassword({
    required String userId,
    required String newPassword,
    required String confirmPassword,
  }) async {
    try {
      await _apiClientService.resetUserPassword(
        ResetUserPasswordRequest(userId: userId, newPassword: newPassword, confirmPassword: confirmPassword),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
