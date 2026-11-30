import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/news_request.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/utils/constants.dart';

final class NewsRepository extends BaseRepository {
  NewsRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<NewsData>> getNewsList({
    required int page,
    int limit = AppConstants.pageSize,
    required String type,
    int? status,
    int? targetType,
    String? search,
  }) async {
    try {
      return await _apiClientService.getNewsList(
        NewsListQueryParams(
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

  /// Roles of the current company, used to target news to specific roles.
  Future<List<SendNotificationRoleData>> getNewsRoles() async {
    try {
      return await _apiClientService.getRoleTemplates();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addOrUpdateNews(NewsRequest request) async {
    try {
      await _apiClientService.addOrUpdateNews(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> changeNewsStatus(String newsId) async {
    try {
      await _apiClientService.changeNewsStatus(newsId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteNews(String newsId) async {
    try {
      await _apiClientService.deleteNews(newsId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
