import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/data/repository/notification_repository.dart';

import 'notification_list_event.dart';

typedef NotificationListState = PaginationListState<NotificationData>;

base class NotificationListBloc extends PaginationListBloc<NotificationData> {
  NotificationListBloc({required NotificationRepository notificationRepository, required LoadingHandler loadingHandler})
    : _notificationRepository = notificationRepository,
      _loadingHandler = loadingHandler,
      super(const NotificationListState()) {
    on<ReadSingleNotificationEvent>(readSingleNotification);
    on<ReadAllNotificationEvent>(readAllNotification);
    on<DeleteSingleNotificationEvent>(deleteSingleNotification);
    on<DeleteAllNotificationEvent>(deleteAllNotification);
  }

  final NotificationRepository _notificationRepository;
  final LoadingHandler _loadingHandler;

  @override
  Future<List<NotificationData>> fetchListData(int page) async {
    final list = await _notificationRepository.getNotificationList(page: page);
    return list;
  }

  Future<void> readSingleNotification(
    ReadSingleNotificationEvent event,
    Emitter<PaginationListState<NotificationData>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return _notificationRepository.readSingleNotification(notificationId: event.id);
      }, loadingHandler: (val) => _loadingHandler.handleLoading(false));
      if (result ?? false) {
        readNotificationData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void readNotificationData(Emitter<PaginationListState> emit, String id) {
    final List<NotificationData> list = List.from(state.data);
    final index = list.indexWhere((e) => e.id == id);
    if (index == -1) return;
    list[index] = list[index].copyWith(isRead: true);
    emit(state.copyWith(data: list));
  }

  Future<void> readAllNotification(
    ReadAllNotificationEvent event,
    Emitter<PaginationListState<NotificationData>> emit,
  ) async {
    try {
      await processRequest(_notificationRepository.readAllNotification, loadingHandler: _loadingHandler.handleLoading);
      readAllNotificationData(emit);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void readAllNotificationData(Emitter<PaginationListState> emit) {
    final List<NotificationData> list = List.from(state.data);
    final tempList = list.map((e) => e.copyWith(isRead: true)).toList();
    emit(state.copyWith(data: tempList));
  }

  Future<void> deleteSingleNotification(
    DeleteSingleNotificationEvent event,
    Emitter<PaginationListState<NotificationData>> emit,
  ) async {
    try {
      await processRequest(
        () => _notificationRepository.deleteSingleNotification(notificationId: event.id),
        loadingHandler: _loadingHandler.handleLoading,
      );
      deleteSingleNotificationData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteSingleNotificationData(Emitter<PaginationListState> emit, String id) {
    final List<NotificationData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  Future<void> deleteAllNotification(
    DeleteAllNotificationEvent event,
    Emitter<PaginationListState<NotificationData>> emit,
  ) async {
    try {
      await processRequest(
        _notificationRepository.deleteAllNotification,
        loadingHandler: _loadingHandler.handleLoading,
      );
      deleteAllNotificationData(emit);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteAllNotificationData(Emitter<PaginationListState> emit) {
    final List<NotificationData> list = List.from(state.data);
    list.clear();
    emit(state.copyWith(data: list));
  }
}
