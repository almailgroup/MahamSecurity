import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/api_client_service.dart';

final class PeerVerificationRepository extends BaseRepository {
  PeerVerificationRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<PeerVerificationModel>> getPeerVerifications({
    required int page,
    int limit = 10,
    String? search,
    String? siteId,
    int? status,
    String? fromDate,
    String? toDate,
  }) async {
    try {
      return await _apiClientService.getPeerVerifications(
        page: page,
        limit: limit,
        search: search,
        siteId: siteId,
        status: status,
        fromDate: fromDate,
        toDate: toDate,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SiteData>> getFilterSites() async {
    try {
      return await _apiClientService.getActiveSitesList();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<PeerPerson>> getSites() async {
    try {
      return await _apiClientService.getPeerVerificationSites();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<PeerPerson>> getCheckedInGuards(String siteId) async {
    try {
      return await _apiClientService.getPeerVerificationCheckedInGuards(siteId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<PeerColleagueLookup> getColleagues({
    required String guardId,
    String? peerVerificationId,
    String? siteId,
  }) async {
    try {
      return await _apiClientService.getPeerVerificationColleagues(
        guardId: guardId,
        peerVerificationId: peerVerificationId,
        siteId: siteId,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> assign({
    required String siteId,
    required String guardId,
    required List<String> colleagueIds,
    required int deadlineMinutes,
  }) async {
    try {
      await _apiClientService.assignPeerVerification(
        siteId: siteId,
        guardId: guardId,
        colleagueIds: colleagueIds,
        deadlineMinutes: deadlineMinutes,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> reassign({
    required String id,
    required List<String> colleagueIds,
    required int deadlineMinutes,
  }) async {
    try {
      await _apiClientService.reassignPeerVerification(
        id: id,
        colleagueIds: colleagueIds,
        deadlineMinutes: deadlineMinutes,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> close({required String id, String? reviewNote}) async {
    try {
      await _apiClientService.closePeerVerification(id: id, reviewNote: reviewNote);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<PeerVerificationModel>> getAssigned() async {
    try {
      return await _apiClientService.getAssignedPeerVerifications();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> submit({
    required String id,
    String? photo,
    String? note,
    required double latitude,
    required double longitude,
  }) async {
    try {
      await _apiClientService.submitPeerVerification(
        id: id,
        photo: photo,
        note: note,
        latitude: latitude,
        longitude: longitude,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
