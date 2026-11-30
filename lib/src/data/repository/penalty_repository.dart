import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/model/task_penalty_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/penalty_request.dart';

final class PenaltyRepository extends BaseRepository {
  PenaltyRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<PenaltyModel>> getPenaltyList({
    required int page,
    int limit = 10,
    int? status,
    String? statuses,
    String? search,
    String? fromDate,
    String? toDate,
    String? siteId,
    String? siteSupervisorId,
    String? source,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getPenaltyList(
        page: page,
        limit: limit,
        status: status,
        statuses: statuses,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        siteId: siteId,
        siteSupervisorId: siteSupervisorId,
        source: source,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<int> getPenaltyCount({
    int? status,
    String? statuses,
    String? fromDate,
    String? toDate,
    String? source,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getPenaltyCount(
        status: status,
        statuses: statuses,
        fromDate: fromDate,
        toDate: toDate,
        source: source,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<TaskPenaltyModel>> getTaskPenalties({
    required int page,
    int limit = 10,
    int? decision,
    String? startDate,
    String? endDate,
    String? search,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getTaskPenalties(
        page: page,
        limit: limit,
        decision: decision,
        startDate: startDate,
        endDate: endDate,
        search: search,
        assigneeUserType: assigneeUserType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<PenaltyModel> getPenaltyDetail({required String id}) async {
    try {
      return await _apiClientService.getPenaltyDetail(id: id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> createPenalty({required CreatePenaltyRequest request}) async {
    try {
      await _apiClientService.createPenalty(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> reviewPenalty({required String id, required ReviewPenaltyRequest request}) async {
    try {
      await _apiClientService.reviewPenalty(id: id, request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> revokePenalty({required String id, required RevokePenaltyRequest request}) async {
    try {
      await _apiClientService.revokePenalty(id: id, request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> revokeTaskPenalty({required RevokeTaskPenaltyRequest request}) async {
    try {
      await _apiClientService.revokeTaskPenalty(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<PenaltyOptionModel>> getPenaltyOptionList({
    required int page,
    int limit = 10,
    String? search,
    int? isActive,
  }) async {
    try {
      return await _apiClientService.getPenaltyOptionList(page: page, limit: limit, search: search, isActive: isActive);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<PenaltyOptionModel>> getActivePenaltyOptions({bool isPermission = false}) async {
    try {
      return await _apiClientService.getActivePenaltyOptions(isPermission: isPermission);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> createPenaltyOption({required CreatePenaltyOptionRequest request}) async {
    try {
      await _apiClientService.createPenaltyOption(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updatePenaltyOption({required CreatePenaltyOptionRequest request}) async {
    try {
      await _apiClientService.updatePenaltyOption(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deletePenaltyOption({required String id}) async {
    try {
      await _apiClientService.deletePenaltyOption(id: id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> togglePenaltyOptionStatus({required String id}) async {
    try {
      await _apiClientService.togglePenaltyOptionStatus(id: id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
