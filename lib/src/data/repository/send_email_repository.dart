import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/send_email_request.dart';
import 'package:security_saas/src/data/services/network/response/send_email_response_data.dart';
import 'package:security_saas/src/utils/constants.dart';

final class SendEmailRepository extends BaseRepository {
  SendEmailRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<SendEmailData>> getSendEmailList({
    required int page,
    int limit = AppConstants.pageSize,
    String? search,
    String? targetType,
    String? fromDate,
    String? toDate,
  }) async {
    try {
      return await _apiClientService.getSendEmailList(
        CommonQueryParams(
          page: page,
          limit: limit,
          search: search,
          targetType: targetType,
          fromDate: fromDate,
          toDate: toDate,
        ),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SendNotificationRoleData>> getSendEmailRoles() async {
    try {
      return await _apiClientService.getSendNotificationRoles();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SiteData>> getSendEmailSites() async {
    try {
      return await _apiClientService.getActiveSitesList();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendEmail(SendEmailRequest request) async {
    try {
      await _apiClientService.sendEmail(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
