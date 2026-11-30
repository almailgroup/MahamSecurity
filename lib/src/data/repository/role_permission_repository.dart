import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/add_role_request.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/supervisor_request.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/utils/constants.dart';

final class RolePermissionRepository extends BaseRepository {
  RolePermissionRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<dynamic> getPermissionList() async {
    try {
      final response = await _apiClientService.permissionList();
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GetRoleDetails> getRoleDetails({required String id}) async {
    try {
      final response = await _apiClientService.roleDetails(id);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<RoleListResponse>> getRoleList({int page = 1, int limit = AppConstants.pageSize, String? search, int? isActive}) async {
    try {
      final response = await _apiClientService.getRoleList(CommonQueryParams(page: page, limit: limit, search: search, status: isActive));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addRole({required AddRoleRequest request}) async {
    try {
      await _apiClientService.roleAdd(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> editRole({required AddRoleRequest request}) async {
    try {
      await _apiClientService.roleEdit(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateRoleStatus({required String id}) async {
    try {
      await _apiClientService.updateRoleStatus(id);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteRole({required String id}) async {
    try {
      await _apiClientService.deleteRole(id);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SupervisorResponseData>> getSupervisorList({required int page, String? search, int? isActive}) async {
    try {
      final response = await _apiClientService.getSupervisorList(
        CommonQueryParams(page: page, search: search, isActive: isActive),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteSupervisor({required String supervisorId}) async {
    try {
      await _apiClientService.deleteSupervisor(SupervisorRequest(id: supervisorId));

      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> activeInactiveSupervisor({String supervisorId = ''}) async {
    try {
      await _apiClientService.activeInactiveSupervisor(SupervisorRequest(id: supervisorId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addSupervisor({
    required String name,
    required String email,
    required String mobile,
    required String password,
    required String roleId,
  }) async {
    try {
      await _apiClientService.addSupervisor(
        SupervisorRequest(name: name, email: email, mobile: mobile, password: password, roleId: roleId),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateSupervisor({
    required String supervisorId,
    required String name,
    required String email,
    required String mobile,
    required String roleId,
  }) async {
    try {
      await _apiClientService.updateSupervisor(
        SupervisorRequest(id: supervisorId, name: name, email: email, mobile: mobile, roleId: roleId),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
