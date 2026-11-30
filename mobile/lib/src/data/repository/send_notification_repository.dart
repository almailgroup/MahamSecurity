import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/send_notification_request.dart';
import 'package:security_saas/src/data/services/network/response/send_notification_response_data.dart';
import 'package:security_saas/src/utils/constants.dart';

final class SendNotificationRepository extends BaseRepository {
  SendNotificationRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<SendNotificationData>> getSendNotificationList({
    required int page,
    int limit = AppConstants.pageSize,
    String? search,
  }) async {
    try {
      return await _apiClientService.getSendNotificationList(
        CommonQueryParams(page: page, limit: limit, search: search),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SendNotificationRoleData>> getSendNotificationRoles() async {
    try {
      return await _apiClientService.getSendNotificationRoles();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SiteData>> getSendNotificationSites() async {
    try {
      return await _apiClientService.getActiveSitesList();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendNotification(SendNotificationRequest request) async {
    try {
      await _apiClientService.sendNotification(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> resendNotification({required String notificationId}) async {
    try {
      await _apiClientService.resendNotification(notificationId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
