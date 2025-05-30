import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/logic/leave_balances_event.dart';
import 'package:security_saas/src/utils/constants.dart';


typedef LeaveBalanceState = PaginationListState<NotificationData>;
///create model for LeaveData

base class LeaveBalanceBloc extends BaseBloc<LeaveBalanceEvent, LeaveBalanceState> {
  LeaveBalanceBloc({required UserRepository userRepository})
    : _userRepository = userRepository,
      super(const LeaveBalanceState()) {
    on<FetchLeaveBalance>(_onFetchLeaveBalance, transformer: droppable());
    on<RefreshLeaveBalance>(_onRefreshLeaveBalance, transformer: droppable());
    on<LoadMoreLeaveBalance>(_onLoadMoreLeaveBalance, transformer: droppable());
  }

  final UserRepository _userRepository;

  Future<void> _onFetchLeaveBalance(FetchLeaveBalance event, Emitter<LeaveBalanceState> emit) async {
    if (state.reachAtEnd) return; //  Already at end, do nothing

    const totalItems = 20;
    const pageSize = AppConstants.pageSize;
    final currentPage = (state.data.length ~/ pageSize) + 1;

    emit(state.copyWith(loading: true));

    await Future<void>.delayed(const Duration(milliseconds: 500));

    final fullList = List.generate(totalItems, (index) {
      final now = DateTime.now();
      return NotificationData(
        id: index.toString(),
        title: 'Leave #$index',
        message: 'Test leave $index.',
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

  Future<void> _onRefreshLeaveBalance(RefreshLeaveBalance event, Emitter<LeaveBalanceState> emit) async {
    emit(const LeaveBalanceState());
    add(const FetchLeaveBalance());
  }

  Future<void> _onLoadMoreLeaveBalance(LoadMoreLeaveBalance event, Emitter<LeaveBalanceState> emit) async {
    if (state.reachAtEnd) return;
    add(const FetchLeaveBalance());
  }
}
