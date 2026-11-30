import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/policy_request.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';
import 'package:security_saas/src/data/services/network/response/policy_template_response.dart';
import 'package:security_saas/src/utils/constants.dart';

final class PolicyRepository extends BaseRepository {
  PolicyRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  List<PolicyTemplateResponse>? _cachedTemplates;

  Future<List<PolicyResponse>> getPolicies({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    String status = 'all',
    String type = 'created',
    int? targetType,
  }) async {
    try {
      final policies = await _apiClientService.getPolicies(
        PolicyQueryParams(
          page: page,
          limit: limit,
          search: search,
          status: status,
          type: type,
          targetType: targetType,
        ),
      );

      try {
        final templates = await getPolicyTemplates();
        final templateObjMap = <String, PolicyTemplateResponse>{};
        for (final t in templates) {
          if (t.id != null) {
            templateObjMap[t.id!] = t;
          }
        }

        return policies.map((p) {
          final rawT = p.policyTemplate;
          if (rawT != null && templateObjMap.containsKey(rawT)) {
            final tObj = templateObjMap[rawT]!;
            return p.copyWith(
              policyTemplate: tObj.title,
              templateMap: tObj.titleMap,
            );
          }
          return p;
        }).toList();
      } catch (_) {
        return policies;
      }
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<PolicyTemplateResponse>> getPolicyTemplates({
    int page = 1,
    int limit = 50,
    String? search,
    bool forceRefresh = false,
  }) async {
    try {
      if (!forceRefresh && _cachedTemplates != null && _cachedTemplates!.isNotEmpty) {
        return _cachedTemplates!;
      }
      final templates = await _apiClientService.getPolicyTemplates(
        PolicyQueryParams(page: page, limit: limit, search: search, type: 'template'),
      );
      if (templates.isNotEmpty) {
        _cachedTemplates = templates;
      }
      return templates;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SendNotificationRoleData>> getPolicyRoles() async {
    try {
      return await _apiClientService.getRoleTemplates();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addUpdatePolicy({required PolicyRequest request}) async {
    try {
      await _apiClientService.addUpdatePolicy(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deletePolicy({required String policyId}) async {
    try {
      await _apiClientService.deletePolicy(DeletePolicyRequest(policyId: policyId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updatePolicyStatus({required String policyId}) async {
    try {
      await _apiClientService.changePolicyStatus(policyId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
