import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/leave_approve_request.dart';
import 'package:security_saas/src/data/services/network/request/leave_request.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';
import 'package:security_saas/src/utils/enum.dart';

final class LeaveRepository extends BaseRepository {
  LeaveRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<LeaveData> getAvailableLeaves({String? guardId}) async {
    try {
      final response = await _apiClientService.getLeaveSetting(request: LeaveRequest(guardId: guardId));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<LeaveResponseData>> getLeaveList({
    required int page,
    String? search,
    String? startDate,
    String? endDate,
    int? status,
    int? leaveType,
  }) async {
    try {
      final response = await _apiClientService.getLeaveList(
        CommonQueryParams(
          page: page,
          search: search,
          startDate: startDate,
          endDate: endDate,
          status: status,
          leaveType: leaveType,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<LeaveResponseData> getLeaveDetails({required String leaveId}) async {
    try {
      final response = await _apiClientService.getLeaveDetails(leaveId: leaveId);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> applyLeave({
    String? guardId,
    required int leaveType,
    required List<LeaveDate> leaveDate,
    required String reason,
    required List<UploadFileResponse> attachments,
  }) async {
    try {
      await _apiClientService.applyLeave(
        LeaveRequest(
          guardId: guardId,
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

  Future<bool> updateLeave({
    required String id,
    String? guardId,
    required int leaveType,
    required List<LeaveDate> leaveDate,
    required String reason,
    required List<UploadFileResponse> attachments,
    required final List<dynamic>? removeAttachments,
  }) async {
    try {
      await _apiClientService.applyLeave(
        LeaveRequest(
          id: id,
          guardId: guardId,
          leaveType: leaveType,
          leaveDate: leaveDate,
          reason: reason,
          attachments: attachments,
          removeAttachments: removeAttachments,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> approveLeave({required String leaveId}) async {
    try {
      await _apiClientService.approveLeave(
        LeaveApproveRequest(leaveId: leaveId, status: CompanyLeaveDecisionStatus.accept.value),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> rejectLeave({required String leaveId, required String rejectionReason}) async {
    try {
      await _apiClientService.approveLeave(
        LeaveApproveRequest(
          leaveId: leaveId,
          status: CompanyLeaveDecisionStatus.reject.value,
          rejectionReason: rejectionReason,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> cancelLeave({required String leaveId}) async {
    try {
      await _apiClientService.cancelLeave(LeaveApproveRequest(leaveId: leaveId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
