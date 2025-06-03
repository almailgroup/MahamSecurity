import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/leave_request.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';

final class LeaveRepository extends BaseRepository {
  LeaveRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<LeaveData> getAvailableLeaves() async {
    try {
      final response = await _apiClientService.getLeaveSetting();
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<LeaveResponseData>> getLeaveList({required int page}) async {
    try {
      final response = await _apiClientService.getLeaveList(PaginationRequest(page: page));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> applyLeave({
    required int leaveType,
    required List<LeaveDate> leaveDate,
    required String reason,
    required List<UploadFileResponse> attachments,
  }) async {
    try {
      await _apiClientService.applyLeave(
        LeaveRequest(
          leaveType: leaveType,
          leaveDate: leaveDate,
          reason: reason,
          attachments: attachments,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
