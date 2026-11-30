import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/attendance_approval_request.dart';

final class AttendanceApprovalRepository extends BaseRepository {
  AttendanceApprovalRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<AttendanceApprovalModel>> getApprovalList({
    required int page,
    int limit = 10,
    int? type,
    int? status,
    String? statuses,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getAttendanceApprovalList(
        page: page,
        limit: limit,
        type: type,
        status: status,
        statuses: statuses,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<int> getApprovalCount({
    int? type,
    int? status,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getAttendanceApprovalCount(
        type: type,
        status: status,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<AttendanceApprovalModel>> getManualEntryList({
    required int page,
    int limit = 10,
    int? type,
    int? status,
    String? statuses,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getManualEntryList(
        page: page,
        limit: limit,
        type: type,
        status: status,
        statuses: statuses,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<int> getManualEntryCount({
    int? type,
    int? status,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getManualEntryCount(
        type: type,
        status: status,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<AttendanceApprovalModel> getApprovalDetail({required String approvalRequestId}) async {
    try {
      return await _apiClientService.getAttendanceApprovalDetail(approvalRequestId: approvalRequestId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> approveRequest({required String approvalRequestId}) async {
    try {
      await _apiClientService.approveAttendanceApproval(
        request: ApproveAttendanceApprovalRequest(approvalRequestId: approvalRequestId),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> rejectRequest({
    required String approvalRequestId,
    required String rejectionReason,
    required int rejectionActionType,
    num? penaltyAmount,
    String? penaltyOptionId,
  }) async {
    try {
      await _apiClientService.rejectAttendanceApproval(
        request: RejectAttendanceApprovalRequest(
          approvalRequestId: approvalRequestId,
          rejectionReason: rejectionReason,
          rejectionActionType: rejectionActionType,
          penaltyAmount: penaltyAmount,
          penaltyOptionId: penaltyOptionId,
        ),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> approveManualEntry({
    required String requestId,
    int? appliedActionType,
    String? appliedCheckInTime,
    String? appliedCheckOutTime,
    num? appliedPenaltyAmount,
  }) async {
    try {
      await _apiClientService.approveManualEntry(
        request: ApproveManualEntryRequest(
          requestId: requestId,
          appliedActionType: appliedActionType,
          appliedCheckInTime: appliedCheckInTime,
          appliedCheckOutTime: appliedCheckOutTime,
          appliedPenaltyAmount: appliedPenaltyAmount,
        ),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> rejectManualEntry({required String requestId, required String rejectionReason}) async {
    try {
      await _apiClientService.rejectManualEntry(
        request: RejectManualEntryRequest(requestId: requestId, rejectionReason: rejectionReason),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> cancelManualEntry({required String requestId}) async {
    try {
      await _apiClientService.cancelManualEntry(request: CancelManualEntryRequest(requestId: requestId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> revokeAttendancePenalty({
    required String approvalRequestId,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    try {
      await _apiClientService.revokeAttendancePenalty(
        request: RevokeAttendancePenaltyRequest(
          approvalRequestId: approvalRequestId,
          revokeReason: revokeReason,
          attendanceAction: attendanceAction,
        ),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> revokeManualEntryPenalty({
    required String requestId,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    try {
      await _apiClientService.revokeManualEntryPenalty(
        request: RevokeManualEntryPenaltyRequest(
          requestId: requestId,
          revokeReason: revokeReason,
          attendanceAction: attendanceAction,
        ),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<AttendanceApprovalModel> getManualEntryDetail({required String requestId}) async {
    try {
      return await _apiClientService.getManualEntryDetail(id: requestId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
