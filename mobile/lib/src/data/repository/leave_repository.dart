import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/leave_approve_request.dart';
import 'package:security_saas/src/data/services/network/request/leave_request.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/utils/enum.dart';

final class LeaveRepository extends BaseRepository {
  LeaveRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<LeaveData> getAvailableLeaves({String? guardId, bool isPermission = false}) async {
    try {
      final storage = DependencyHelper.instance<LocalStorageService>();
      var effectiveGuardId = guardId ?? storage.guardId;
      if ((effectiveGuardId == null || effectiveGuardId.isEmpty) &&
          storage.userData?.userType == UserType.siteSupervisor.value) {
        effectiveGuardId = storage.userData?.id;
      }
      if (effectiveGuardId != null && effectiveGuardId.isNotEmpty) {
        return await _apiClientService.getLeaveBalances(guardId: effectiveGuardId, isPermission: isPermission);
      } else {
        final response = await _apiClientService.getLeaveSetting(request: LeaveRequest(guardId: guardId));
        return response;
      }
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
    String? siteId,
    int? assigneeUserType,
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
          siteId: siteId,
          assigneeUserType: assigneeUserType,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
  Future<List<LeaveResponseData>> getSiteLeaveList({
    required int page,
    String? search,
    String? startDate,
    String? endDate,
    int? status,
    int? leaveType,
    String? siteId,
    int? assigneeUserType,
  }) async {
    try {
      final response = await _apiClientService.getSiteLeaveList(
        CommonQueryParams(
          page: page,
          search: search,
          startDate: startDate,
          endDate: endDate,
          status: status,
          leaveType: leaveType,
          siteId: siteId,
          assigneeUserType: assigneeUserType,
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
    String? assigneeId,
    required int leaveType,
    required List<LeaveDate> leaveDate,
    required String reason,
    required List<UploadFileResponse> attachments,
    String? companyLeaveTypeId,
  }) async {
    try {
      await _apiClientService.applyLeave(
        LeaveRequest(
          assigneeId: assigneeId,
          leaveType: leaveType,
          leaveDate: leaveDate,
          reason: reason,
          attachments: attachments,
          companyLeaveTypeId: companyLeaveTypeId,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateLeave({
    required String id,
    String? assigneeId,
    required int leaveType,
    required List<LeaveDate> leaveDate,
    required String reason,
    required List<UploadFileResponse> attachments,
    required final List<dynamic>? removeAttachments,
    String? companyLeaveTypeId,
  }) async {
    try {
      await _apiClientService.applyLeave(
        LeaveRequest(
          id: id,
          assigneeId: assigneeId,
          leaveType: leaveType,
          leaveDate: leaveDate,
          reason: reason,
          attachments: attachments,
          removeAttachments: removeAttachments,
          companyLeaveTypeId: companyLeaveTypeId,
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

  Future<bool> bulkUpdateLeaveStatus(List<BulkLeaveStatusItem> leaves) async {
    try {
      await _apiClientService.bulkUpdateLeaveStatus(leaves);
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

  Future<List<LeaveTypeData>> getLeaveTypes({
    required String policyId,
    String? assigneeId,
    bool isPermission = false,
  }) async {
    try {
      final response = await _apiClientService.getLeaveTypes(
        policyId,
        assigneeId: assigneeId,
        isPermission: isPermission,
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> cancelLeave({required String leaveId}) async {
    try {
      await _apiClientService.cancelLeave(leaveId: leaveId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
