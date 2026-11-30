import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/announcement_request.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/utils/constants.dart';

final class AnnouncementRepository extends BaseRepository {
  AnnouncementRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<NewsData>> getAnnouncementList({
    required int page,
    int limit = AppConstants.pageSize,
    required String type,
    int? status,
    int? targetType,
    String? search,
  }) async {
    try {
      return await _apiClientService.getAnnouncementList(
        AnnouncementListQueryParams(
          page: page,
          limit: limit,
          type: type,
          status: status,
          targetType: targetType,
          search: search,
        ),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SendNotificationRoleData>> getAnnouncementRoles() async {
    try {
      return await _apiClientService.getRoleTemplates();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addOrUpdateAnnouncement(AnnouncementRequest request) async {
    try {
      await _apiClientService.addOrUpdateAnnouncement(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> changeAnnouncementStatus(String announcementId) async {
    try {
      await _apiClientService.changeAnnouncementStatus(announcementId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteAnnouncement(String announcementId) async {
    try {
      await _apiClientService.deleteAnnouncement(announcementId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
