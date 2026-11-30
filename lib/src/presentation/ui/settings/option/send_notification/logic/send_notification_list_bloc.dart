import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/send_notification_repository.dart';
import 'package:security_saas/src/data/services/network/response/send_notification_response_data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/logic/send_notification_list_event.dart';

base class SendNotificationListBloc extends PaginationListBloc<SendNotificationData> {
  SendNotificationListBloc(
    super.initialState, {
    required this.sendNotificationRepository,
    required this.loadingHandler,
  }) {
    on<SearchSendNotificationList>(_onSearch);
    on<DebouncedSearchSendNotificationList>(_performSearch);
    on<ResendSendNotificationEvent>(_onResendNotification);
  }

  final SendNotificationRepository sendNotificationRepository;
  final LoadingHandler loadingHandler;

  Timer? _debounce;
  String? search;

  @override
  Future<List<SendNotificationData>> fetchListData(int page) {
    return sendNotificationRepository.getSendNotificationList(page: page, search: search);
  }

  void _onSearch(SearchSendNotificationList event, Emitter<PaginationListState<SendNotificationData>> emit) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchSendNotificationList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchSendNotificationList event,
    Emitter<PaginationListState<SendNotificationData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  FutureOr<void> _onResendNotification(
    ResendSendNotificationEvent event,
    Emitter<PaginationListState<SendNotificationData>> emit,
  ) async {
    try {
      await processRequest(
        () => sendNotificationRepository.resendNotification(notificationId: event.notificationId),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      event.onSuccess?.call();
      add(const RefreshPaginationList());
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
