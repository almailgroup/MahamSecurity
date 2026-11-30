import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/account_delete_request_model.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/utils/enum.dart';

final class AccountDeleteRequestRepository extends BaseRepository {
  AccountDeleteRequestRepository({required ApiClientService apiClientService})
      : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<AccountDeleteRequestModel>> getRequests({
    required int page,
    int limit = 10,
    String? search,
    int? requesterUserType,
  }) async {
    try {
      return await _apiClientService.getAccountDeleteRequestList(
        page: page,
        limit: limit,
        search: search,
        requesterUserType: requesterUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> approveRequest({required String requestId}) async {
    try {
      await _apiClientService.accountDeleteRequestApprovalReject(
        request: AccountDeleteRequestApprovalRejectRequest(
          requestId: requestId,
          status: AccountDeleteRequestApiAction.approve,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> rejectRequest({
    required String requestId,
    required String rejectReason,
  }) async {
    try {
      await _apiClientService.accountDeleteRequestApprovalReject(
        request: AccountDeleteRequestApprovalRejectRequest(
          requestId: requestId,
          status: AccountDeleteRequestApiAction.reject,
          rejectReason: rejectReason,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
