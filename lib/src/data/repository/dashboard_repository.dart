import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';

final class DashboardRepository extends BaseRepository {
  DashboardRepository({
    required ApiClientService apiClientService,
  }) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<DashboardSummaryModel> getTodayAttendanceSummary() async {
    try {
      return await _apiClientService.getTodayAttendanceSummary();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
