import 'dart:async';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/update_attendance_setting_model.dart';
import 'package:security_saas/src/data/services/network/request/leave_setting.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';

final class SettingRepository extends BaseRepository {
  SettingRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<bool> leaveSetting({required LeaveSettingRequest request}) async {
    try {
      await _apiClientService.leaveSetting(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<LeaveData> getLeaveSetting() async {
    try {
      final response = await _apiClientService.getLeaveSetting();
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> attendanceSetting({required int type, required int days}) async {
    try {
      await _apiClientService.updateAttendanceSetting(UpdateAttendanceSettingRequest(type: type, days: days));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<UpdateAttendanceSettingModel>> getAttendanceSetting() async {
    try {
      final response = await _apiClientService.getAttendanceSetting();
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
