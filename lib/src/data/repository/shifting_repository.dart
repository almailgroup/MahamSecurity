import 'dart:async';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/utils/constants.dart';

final class ShiftingRepository extends BaseRepository {
  ShiftingRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<bool> addShifting({required ShiftingRequest request}) async {
    try {
      await _apiClientService.addShifting(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ShiftingModel>> getShiftList({
    int page = 1,
    int limit = AppConstants.pageSize,
    required String siteId,
    int? isActive,
  }) async {
    try {
      final response = await _apiClientService.getShiftingList(
        CommonQueryParams(siteId: siteId, page: page, limit: limit, isActive: isActive),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateShifting({required ShiftingRequest request}) async {
    try {
      await _apiClientService.updateShifting(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
