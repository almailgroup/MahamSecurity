import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/asset_category_model.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';
import 'package:security_saas/src/data/services/network/request/asset_request.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/utils/enum.dart';

final class AssetRepository extends BaseRepository {
  AssetRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<AssetCategoryModel>> getAssetCategoryList({
    required int page,
    int limit = 10,
    String? search,
    int? isActive,
  }) async {
    try {
      return await _apiClientService.getAssetCategoryList(page: page, limit: limit, search: search, isActive: isActive);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  /// Loads every active category. One page of 200 hides later titles from create, edit, and filter.
  Future<List<AssetCategoryModel>> getActiveAssetCategories() async {
    try {
      const pageSize = 200;
      final categories = <AssetCategoryModel>[];
      final seen = <String>{};
      for (var page = 1; page <= 50; page++) {
        final batch = await _apiClientService.getAssetCategoryList(
          page: page,
          limit: pageSize,
          isActive: ActiveStatus.active.value,
        );
        for (final category in batch) {
          if (category.id.isEmpty || !seen.add(category.id)) continue;
          categories.add(category);
        }
        if (batch.length < pageSize) break;
      }
      return categories;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> createAssetCategory({required CreateAssetCategoryRequest request}) async {
    try {
      await _apiClientService.createAssetCategory(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updateAssetCategory({required CreateAssetCategoryRequest request}) async {
    try {
      await _apiClientService.updateAssetCategory(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> toggleAssetCategoryStatus({required String id}) async {
    try {
      await _apiClientService.toggleAssetCategoryStatus(id: id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<AssetModel>> getAssetList({
    int? page,
    int? limit,
    String? search,
    int? status,
    String? category,
    int? condition,
    String? siteId,
    int? isActive,
  }) async {
    try {
      return await _apiClientService.getAssetList(
        page: page,
        limit: limit,
        search: search,
        status: status,
        category: category,
        condition: condition,
        siteId: siteId,
        isActive: isActive,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<AssetModel>> getGuardAssignedAssets({int? page, int? limit, String? search}) async {
    try {
      return await _apiClientService.getGuardAssignedAssets(page: page, limit: limit, search: search);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> createAsset({required CreateAssetRequest request}) async {
    try {
      await _apiClientService.createAsset(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updateAsset({required String id, required CreateAssetRequest request}) async {
    try {
      await _apiClientService.updateAsset(id: id, request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updateAssetStatus({required String id, required int isActive}) async {
    try {
      await _apiClientService.updateAssetStatus(id: id, isActive: isActive);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> assignAssets({required AssignAssetsRequest request}) async {
    try {
      await _apiClientService.assignAssets(request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> returnAssetById({required String id, required ReturnAssetByIdRequest request}) async {
    try {
      await _apiClientService.returnAssetById(id: id, request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> reassignAsset({required String id, required ReassignAssetRequest request}) async {
    try {
      await _apiClientService.reassignAsset(id: id, request: request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<GuardResponseData>> getHandoverGuards() async {
    try {
      return await _apiClientService.getHandoverGuards();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<AssetModel> getAssetById({required String id}) async {
    try {
      return await _apiClientService.getAssetById(id: id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteAsset({required String id}) async {
    try {
      await _apiClientService.deleteAsset(id: id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
