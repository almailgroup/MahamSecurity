import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/utils/constants.dart';

import 'notification_list_event.dart';

typedef NotificationListState = PaginationListState<NotificationData>;

base class NotificationListBloc extends BaseBloc<NotificationListEvent, NotificationListState> {
  NotificationListBloc({required UserRepository userRepository})
    : _userRepository = userRepository,
      super(const NotificationListState()) {
    on<FetchNotificationList>(_onFetchNotificationList, transformer: droppable());
    on<RefreshNotificationList>(_onRefreshNotificationList, transformer: droppable());
    on<LoadMoreNotificationList>(_onLoadMoreNotificationList, transformer: droppable());
  }

  final UserRepository _userRepository;

  Future<void> _onFetchNotificationList(FetchNotificationList event, Emitter<NotificationListState> emit) async {
    if (state.reachAtEnd) return; //  Already at end, do nothing

    const totalItems = 40;
    const pageSize = AppConstants.pageSize;
    final currentPage = (state.data.length ~/ pageSize) + 1;

    emit(state.copyWith(loading: true));

    await Future<void>.delayed(const Duration(milliseconds: 500));

    final fullList = List.generate(totalItems, (index) {
      final now = DateTime.now();
      return NotificationData(
        id: index.toString(),
        title: 'Notification #$index',
        message: 'Test notification message for item $index.',
        notificationType: index % 3,
        isRead: index.isEven,
        data: '{"sampleKey":"sampleValue"}',
        createdAt: now.subtract(Duration(days: index)),
        updatedAt: now.subtract(Duration(days: index)),
      );
    });

    final startIndex = (currentPage - 1) * pageSize;
    final endIndex = (startIndex + pageSize).clamp(0, totalItems);
    final nextPageItems = startIndex < endIndex ? fullList.sublist(startIndex, endIndex) : <void>[];

    final isLastPage = endIndex >= totalItems;

    emit(
      state.copyWith(
        data: [...state.data, ...nextPageItems as List<NotificationData>],
        reachAtEnd: isLastPage,
        loading: false,
      ),
    );
  }

  Future<void> _onRefreshNotificationList(RefreshNotificationList event, Emitter<NotificationListState> emit) async {
    emit(const NotificationListState());
    add(const FetchNotificationList());
  }

  Future<void> _onLoadMoreNotificationList(LoadMoreNotificationList event, Emitter<NotificationListState> emit) async {
    if (state.reachAtEnd) return;
    add(const FetchNotificationList());
  }
}
