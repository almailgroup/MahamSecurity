import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:http_parser/http_parser.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart' as mime;
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/model/slips_details_model.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/payroll_request.dart';
import 'package:security_saas/src/data/services/network/request/payslips_release_request.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';
import 'package:security_saas/src/data/services/network/response/manage_payslips_response.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/utils/log.dart';

import '../services/network/request/user.dart';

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

  Future<void> updateProfile({/*String? fullName, String? dateOfBirth,*/ String? profileImage}) async {
    try {
      await _apiClientService.updateUserProfile(UpdateProfileRequest(profileImage: profileImage));

      UserData? userData = _localStorageService.userData?.copyWith(profileImage: profileImage);
      if (userData != null) {
        _updateUserData(userData);
      }
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> userUnauthorized() async {
    await Future.wait<void>([_firebaseService.deleteToken(), _localStorageService.clearData()]);
    _userStreamController.add(null);
  }

  Future<List<UploadFileResponse>> uploadFiles({required XFile upload, required String type}) async {
    try {
      final bytes = await upload.readAsBytes();
      final mimeType = mime.lookupMimeType(upload.name);

      final multipartFile = MultipartFile.fromBytes(
        bytes,
        filename: upload.name,
        contentType: mimeType == null ? null : MediaType.parse(mimeType),
      );

      final formData = FormData.fromMap({'upload': multipartFile, 'type': type});

      final response = await _apiClientService.uploadProfilePicture(formData);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<UploadFileResponse>> uploadMultipleFiles({required List<dynamic> files, required String type}) async {
    try {
      List<MultipartFile> multipartFiles = [];
      await Future.forEach(files, (file) async {
        multipartFiles.add(await getMultipartFile(file));
      });
      Map<String, dynamic> data = {'type': type, 'upload': multipartFiles};
      final formData = FormData.fromMap(data);
      final response = await _apiClientService.uploadProfilePicture(formData);
      return response;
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

  Future<void> deletePreviousProfilePicture({required String filePath}) async {
    try {
      await _apiClientService.deletePreviousProfilePicture(RemoveProfilePictureRequest(filepath: filePath));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<PayrollResponseData>> getCompanyPayrollList({required int page,String? search}) async {
    try {
      final responseData = await _apiClientService.getCompanyPayrollList(CommonQueryParams(page: page,search:search ));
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
    required int hourlyWage,
    required double overTimeWage,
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
          hourlyWage: hourlyWage,
          overTimeWage: overTimeWage,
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
    required int hourlyWage,
    required double overTimeWage,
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
          hourlyWage: hourlyWage,
          overTimeWage: overTimeWage,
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

  Future<MonthlyPayrollSummaryData?> monthlyPayrollSummary({String? guardId, int? month, int? year}) async {
    try {
      if (kIsWeb) return null;
      final responseData = await _apiClientService.monthlyPayrollSummary(
        MonthlyPayrollRequest(guardId: guardId ?? '', month: month, year: year),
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

  Future<bool> updateSalary({
    required int month,
    required int year,
  }) async {
    try {
      await _apiClientService.updateSalary(
        UpdateSalaryRequest(
          month: month,
          year: year,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<SlipsDetailsData?> getOneSalary({String? guardId, int? month, int? year}) async {
    try {
      if (kIsWeb) return null;
      final responseData = await _apiClientService.getOneSalary(
        MonthlyPayrollRequest(guardId: guardId ?? '', month: month, year: year),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<dynamic> getRolePermission() async {
    try {
      final responseData = await _apiClientService.getRolePermissionList();
      _updateRolePermission((responseData as List<dynamic>).map((e) => e.toString()).toList());
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<MonthlyStatusResponse>> getMonthlyStatus({required int year}) async {
    try {
      final responseData = await _apiClientService.getMonthlyStatusResponse(MonthlyPayrollRequest(year: year));
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> releaseBulkPayslips({required int year, required int month, required List<String> guardIds}) async {
    try {
      await _apiClientService.releaseBulkPayslips(PayslipsReleaseRequest(year: year, month: month, guardIds: guardIds));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendPayslipByEmail({required int year, required int month, required List<String> guardIds}) async {
    try {
      await _apiClientService.sendPayslipByEmail(PayslipsReleaseRequest(year: year, month: month, guardIds: guardIds));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DashboardSummaryResponse> getDashboardSummary({required int year, required int month}) async {
    try {
      final responseData = await _apiClientService.getDashboardSummaryResponse(
        MonthlyPayrollRequest(month: month, year: year),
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
  }) async {
    try {
      final responseData = await _apiClientService.bulkMonthlyPayrollSummary(
        BulkMonthlyPayrollRequest(month: month, year: year, page: page, limit: 10),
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
  }) async {
    try {
      final responseData = await _apiClientService.bankDetailsAndBonusAndOvertime(
        MonthlyPayrollRequest(month: month, year: year, limit: limit, page: page),
      );
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
