import 'dart:async';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/utils/constants.dart';

final class InstructionRepository extends BaseRepository {
  InstructionRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<bool> createInstruction({required InstructionRequest request}) async {
    try {
      await _apiClientService.createInstruction(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateInstruction({required InstructionRequest request}) async {
    try {
      await _apiClientService.updateInstruction(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<InstructionResponse>> getInstruction({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? siteId,
    String? search,
  }) async {
    try {
      final response = await _apiClientService.getInstruction(
        CommonQueryParams(siteId: siteId, page: page, limit: limit, search: search),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteInstruction({required String instructionId}) async {
    try {
      await _apiClientService.deleteInstruction(DeleteInstructionRequest(instructionId: instructionId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
