import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/utils/constants.dart';

abstract interface class SiteSupervisorGateway {
  Future<List<SiteSupervisorListItem>> fetchList({
    required int page,
    String? search,
    int? isActive,
    String? siteId,
    int? limit,
    bool isPermission = false,
  });

  Future<SiteSupervisorDetails> fetchDetails(String siteSupervisorId, {bool isPermission = false});

  Future<bool> save(Map<String, dynamic> body, {required bool isEdit});

  Future<bool> deleteSupervisor(String siteSupervisorId);

  Future<bool> updateStatus(String siteSupervisorId);

  Future<List<LeavePolicyData>> fetchSiteLeavePolicies();
}

final class SiteSupervisorRepository extends BaseRepository implements SiteSupervisorGateway {
  SiteSupervisorRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  @override
  Future<List<SiteSupervisorListItem>> fetchList({
    required int page,
    String? search,
    int? isActive,
    String? siteId,
    int? limit,
    bool isPermission = false,
  }) async {
    try {
      return await _apiClientService.getSiteSupervisorList(
        CommonQueryParams(
          page: page,
          limit: limit ?? AppConstants.pageSize,
          search: search,
          isActive: isActive,
          siteId: siteId,
        ),
        isPermission: isPermission,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  @override
  Future<SiteSupervisorDetails> fetchDetails(String siteSupervisorId, {bool isPermission = false}) async {
    try {
      return await _apiClientService.getSiteSupervisor(siteSupervisorId, isPermission: isPermission);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  @override
  Future<bool> save(Map<String, dynamic> body, {required bool isEdit}) async {
    try {
      if (isEdit) {
        await _apiClientService.updateSiteSupervisor(body);
      } else {
        await _apiClientService.addSiteSupervisor(body);
      }
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  @override
  Future<bool> deleteSupervisor(String siteSupervisorId) async {
    try {
      await _apiClientService.deleteSiteSupervisor(siteSupervisorId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  @override
  Future<bool> updateStatus(String siteSupervisorId) async {
    try {
      await _apiClientService.updateSiteSupervisorStatus(siteSupervisorId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  @override
  Future<List<LeavePolicyData>> fetchSiteLeavePolicies() async {
    try {
      return await _apiClientService.getSiteLeavePolicies();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
