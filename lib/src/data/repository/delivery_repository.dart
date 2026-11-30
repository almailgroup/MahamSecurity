import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';

final class DeliveryRepository extends BaseRepository {
  DeliveryRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<DeliveryTypeModel>> getActiveDeliveryTypes() async {
    try {
      const pageSize = 200;
      final types = <DeliveryTypeModel>[];
      final seen = <String>{};
      for (var page = 1; page <= 20; page++) {
        final batch = await _apiClientService.getDeliveryTypes(page: page, limit: pageSize, isActive: 1);
        for (final type in batch) {
          if (type.id.isEmpty || !seen.add(type.id)) continue;
          types.add(type);
        }
        if (batch.length < pageSize) break;
      }
      return types;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<DeliveryTypeModel>> getDeliveryTypes({
    int page = 1,
    int limit = 10,
    String? search,
    int? isActive,
  }) async {
    try {
      return await _apiClientService.getDeliveryTypes(
        page: page,
        limit: limit,
        search: search,
        isActive: isActive,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> createDeliveryType({required Map<String, String> title}) async {
    try {
      await _apiClientService.createDeliveryType(title: title);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> updateDeliveryType({required String id, required Map<String, String> title}) async {
    try {
      await _apiClientService.updateDeliveryType(id: id, title: title);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> toggleDeliveryTypeStatus({required String id}) async {
    try {
      await _apiClientService.toggleDeliveryTypeStatus(id: id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<DeliveryRecord>> getDeliveries({
    int? page,
    int? limit,
    String? search,
    int? status,
    String? deliveryType,
    String? siteManagementId,
    String? fromDate,
    String? toDate,
  }) async {
    try {
      return await _apiClientService.getDeliveries(
        page: page,
        limit: limit,
        search: search,
        status: status,
        deliveryType: deliveryType,
        siteManagementId: siteManagementId,
        fromDate: fromDate,
        toDate: toDate,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DeliveryRecord> getDeliveryDetails({required String deliveryId}) async {
    try {
      return await _apiClientService.getDeliveryDetails(deliveryId: deliveryId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DeliveryRecord> createDelivery({
    required String deliveryType,
    String? comment,
    DateTime? expectedAt,
    List<DeliveryDocument> documents = const [],
  }) async {
    try {
      return await _apiClientService.createDelivery(
        deliveryType: deliveryType,
        comment: comment,
        expectedAt: expectedAt,
        documents: documents,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DeliveryRecord> acceptDelivery({required String deliveryId, String? comment}) async {
    try {
      return await _apiClientService.acceptDelivery(deliveryId: deliveryId, comment: comment);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DeliveryRecord> markDeliveryReceived({
    required String deliveryId,
    required String comment,
    required List<DeliveryDocument> documents,
  }) async {
    try {
      return await _apiClientService.markDeliveryReceived(
        deliveryId: deliveryId,
        comment: comment,
        documents: documents,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DeliveryRecord> approveDelivery({required String deliveryId, required String comment}) async {
    try {
      return await _apiClientService.reviewDelivery(deliveryId: deliveryId, comment: comment);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<DeliveryPerson>> getAssignableGuards({required String deliveryId}) async {
    try {
      return await _apiClientService.getAssignableGuards(deliveryId: deliveryId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DeliveryRecord> assignDelivery({
    required String deliveryId,
    required String toGuardId,
    String comment = '',
  }) async {
    try {
      return await _apiClientService.assignDelivery(
        deliveryId: deliveryId,
        toGuardId: toGuardId,
        comment: comment,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<DeliveryRecord> closeDelivery({required String deliveryId, String comment = ''}) async {
    try {
      return await _apiClientService.closeDelivery(deliveryId: deliveryId, comment: comment);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
