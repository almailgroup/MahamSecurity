import 'dart:async';

import 'package:dio/dio.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart' hide RequestProcessingException;
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/data/model/update_attendance_setting_model.dart';
import 'package:security_saas/src/data/services/network/request/leave_setting.dart';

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

  Future<bool> attendanceSetting({required UpdateAttendanceSettingRequest request}) async {
    try {
      await _apiClientService.updateAttendanceSetting(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<UpdateAttendanceSettingModel> getAttendanceSetting() async {
    try {
      final response = await _apiClientService.getAttendanceSetting();
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateSelfieReminderSetting({required SelfieReminderSettingModel request}) async {
    try {
      await _apiClientService.updateSelfieReminderSetting(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<SelfieReminderSettingModel> getSelfieReminderSetting({bool isPermission = false}) async {
    try {
      final response = await _apiClientService.getSelfieReminderSetting(isPermission: isPermission);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<CompanyGraceBaseline> getCompanyGraceBaseline({required int assigneeUserType}) async {
    try {
      return await _apiClientService.getCompanyGraceBaseline(assigneeUserType: assigneeUserType);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<GraceConfigItem>> getGraceConfigs({
    String? siteManagmentIds,
    String? guardIds,
    int limit = 10,
    required int assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getGraceConfigs(
        siteManagmentIds: siteManagmentIds,
        guardIds: guardIds,
        limit: limit,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> createGraceConfig({
    required String scopeType,
    required int lateCheckInTime,
    required int earlyCheckOutTime,
    required int assigneeUserType,
    String? siteManagmentId,
    String? guardGroupId,
    String? guardId,
  }) async {
    try {
      await _apiClientService.createGraceConfig(
        scopeType: scopeType,
        lateCheckInTime: lateCheckInTime,
        earlyCheckOutTime: earlyCheckOutTime,
        assigneeUserType: assigneeUserType,
        siteManagmentId: siteManagmentId,
        guardGroupId: guardGroupId,
        guardId: guardId,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updateGraceConfig({
    required String id,
    required int lateCheckInTime,
    required int earlyCheckOutTime,
  }) async {
    try {
      await _apiClientService.updateGraceConfig(
        id: id,
        lateCheckInTime: lateCheckInTime,
        earlyCheckOutTime: earlyCheckOutTime,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteGraceConfig(String id) async {
    try {
      await _apiClientService.deleteGraceConfig(id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<ResolvedGracePreview> previewGraceConfig(String guardId) async {
    try {
      return await _apiClientService.previewGraceConfig(guardId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GracePage<GuardGroupItem>> getGuardGroups({
    required int page,
    required int limit,
    required int assigneeUserType,
    String? search,
  }) async {
    try {
      return await _apiClientService.getGuardGroups(
        page: page,
        limit: limit,
        assigneeUserType: assigneeUserType,
        search: search,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GuardGroupDetail> getGuardGroup(String id) async {
    try {
      return await _apiClientService.getGuardGroup(id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<GroupAssignment>> getGroupAssignments() async {
    try {
      return await _apiClientService.getGroupAssignments();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> createGuardGroup({required String name, required int assigneeUserType, String? description}) async {
    try {
      await _apiClientService.createGuardGroup(name: name, assigneeUserType: assigneeUserType, description: description);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updateGuardGroup({required String id, required String name, String? description}) async {
    try {
      await _apiClientService.updateGuardGroup(id: id, name: name, description: description);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteGuardGroup(String id) async {
    try {
      await _apiClientService.deleteGuardGroup(id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updateGuardGroupMembers({required String id, required List<String> guardIds}) async {
    try {
      await _apiClientService.updateGuardGroupMembers(id: id, guardIds: guardIds);
    } on DioException catch (error, stackTrace) {
      final data = error.response?.data;
      if (data is Map && data['conflicts'] is List) {
        final lines = <String>[];
        for (final item in data['conflicts'] as List) {
          if (item is! Map) continue;
          final guardName = item['guardName']?.toString().trim() ?? '';
          final groupName = item['groupName']?.toString().trim() ?? '';
          if (guardName.isEmpty) continue;
          lines.add(groupName.isEmpty ? guardName : '$guardName ($groupName)');
        }
        final message = data['error']?.toString().trim();
        final detail = lines.join('\n');
        throw RequestProcessingException(
          message: [
            if (message != null && message.isNotEmpty) message,
            if (detail.isNotEmpty) detail,
          ].join('\n'),
        );
      }
      throw transformError(error, stackTrace);
    } catch (error, stackTrace) {
      if (error is BaseException) rethrow;
      throw transformError(error, stackTrace);
    }
  }
}
