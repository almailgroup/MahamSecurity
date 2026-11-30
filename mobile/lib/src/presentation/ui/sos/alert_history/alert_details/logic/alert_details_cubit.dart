import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/local_storage_service.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/alert_details/logic/alert_details_state.dart';

base class AlertDetailsCubit extends BaseCubit<AlertDetailsState> {
  AlertDetailsCubit({
    required GuardRepository guardRepository,
    required LocalStorageService localStorageService,
    required LoadingHandler loadingHandler,
    required String sosAlertId,
  }) : _guardRepository = guardRepository,
       _localStorageService = localStorageService,
       _loadingHandler = loadingHandler,
       _sosAlertId = sosAlertId.trim(),
       super(const AlertDetailsState(isInitializing: true)) {
    _fetchDetails();
  }

  final GuardRepository _guardRepository;
  final LocalStorageService _localStorageService;
  final LoadingHandler _loadingHandler;
  final String _sosAlertId;

  Future<void> _fetchDetails() async {
    if (_sosAlertId.isEmpty) {
      emit(const AlertDetailsState(isInitializing: false));
      return;
    }

    try {
      final alert = await _guardRepository.getSosDetails(sosId: _sosAlertId);
      emit(AlertDetailsState(alert: alert, isInitializing: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(const AlertDetailsState(isInitializing: false));
    }
  }

  /// Builds an optimistic [AlertResponse] from the current user's local data.
  AlertResponse _optimisticReply(String messageBody) {
    final userData = _localStorageService.userData;
    Sender? respondent;
    if (userData != null) {
      respondent = Sender(
        id: userData.id,
        name: userData.name.isNotEmpty ? userData.name : null,
        profileImage: userData.profileImage,
        userType: userData.userType,
      );
    }
    return AlertResponse(
      userId: userData?.id,
      message: messageBody,
      createdAt: DateTime.now(),
      id: null,
      user: respondent,
    );
  }

  /// Returns a new [SosHistoryResponse] with the given [responses] list merged in.
  SosHistoryResponse _alertWithResponses(SosHistoryResponse alert, List<AlertResponse> responses) {
    return SosHistoryResponse(
      id: alert.id,
      userId: alert.userId,
      companyId: alert.companyId,
      siteId: alert.siteId,
      alertType: alert.alertType,
      alertTime: alert.alertTime,
      message: alert.message,
      address: alert.address,
      location: alert.location,
      responses: responses,
      isDeleted: alert.isDeleted,
      createdAt: alert.createdAt,
      sender: alert.sender,
    );
  }

  Future<void> submitReply(String messageBody) async {
    final snapshot = state.alert;
    if (snapshot == null) return;

    final sosId = snapshot.id?.trim();
    if (sosId == null || sosId.isEmpty) return;

    try {
      final result = await processRequest(
        () => _guardRepository.submitSosResponse(sosId: sosId, message: messageBody),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        final merged = _optimisticReply(messageBody);
        final previous = [...?snapshot.responses];
        emit(
          state.copyWith(
            alert: _alertWithResponses(snapshot, [...previous, merged]),
            successMessage: '', // non-null sentinel; view reads l10n string itself
          ),
        );
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(errorMessage: error.toString()));
    }
  }
}
