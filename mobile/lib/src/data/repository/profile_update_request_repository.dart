import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';

final class ProfileUpdateRequestRepository extends BaseRepository {
  ProfileUpdateRequestRepository({required ApiClientService apiClientService})
      : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  /// Fetch list of profile-update requests filtered by [status].
  /// status: 0=Pending, 1=Approved, 2=Rejected, null=All
  Future<List<ProfileUpdateRequestModel>> getRequests({
    int? status,
    int? companyStatus,
    int? siteStatus,
    String? siteId,
    String? search,
    String? fromDate,
    String? toDate,
    required int page,
    int limit = 10,
  }) async {
    try {
      return await _apiClientService.getProfileUpdateRequests(
        status: status,
        companyStatus: companyStatus,
        siteStatus: siteStatus,
        siteId: siteId,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        page: page,
        limit: limit,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  /// Approve a profile-update request (company side).
  Future<bool> approveRequest({required String requestId}) async {
    try {
      await _apiClientService.actionProfileUpdateRequest(
        requestId: requestId,
        action: 1,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  /// Reject a profile-update request with a reason (company side).
  Future<bool> rejectRequest({
    required String requestId,
    required String rejectionReason,
  }) async {
    try {
      await _apiClientService.actionProfileUpdateRequest(
        requestId: requestId,
        action: 2,
        rejectionReason: rejectionReason,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  /// Fetch a single profile-update request by [requestId].
  /// Used for notification deep-link navigation where only the ID is available.
  Future<ProfileUpdateRequestModel> getRequestById({required String requestId}) async {
    try {
      return await _apiClientService.getProfileUpdateRequestById(requestId: requestId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
