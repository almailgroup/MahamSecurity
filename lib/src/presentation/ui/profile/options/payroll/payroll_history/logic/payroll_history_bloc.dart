import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/constants.dart';

import 'payroll_history_event.dart';

typedef PayrollHistoryState = PaginationListState<PayrollHistoryModel>;

base class PayrollHistoryBloc extends BaseBloc<PayrollHistoryEvent, PayrollHistoryState> {
  PayrollHistoryBloc({required UserRepository userRepository})
    : _userRepository = userRepository,
      super(const PayrollHistoryState()) {
    on<FetchPayrollHistoryList>(_onFetchPayrollHistoryList, transformer: droppable());
    on<LoadMorePayrollHistoryList>(_onLoadMorePayrollHistoryList, transformer: droppable());
    on<RefreshPayrollHistoryList>(_onRefreshPayrollHistoryList, transformer: droppable());
    add(const FetchPayrollHistoryList());

  }

  final UserRepository _userRepository;

  Future<void> _onFetchPayrollHistoryList(FetchPayrollHistoryList event, Emitter<PayrollHistoryState> emit) async {
    if (state.reachAtEnd) return;

    const totalItems = 100;
    const pageSize = AppConstants.pageSize*2;
    final currentPage = (state.data.length ~/ pageSize) + 1;

    emit(state.copyWith(loading: true));

    await Future<void>.delayed(const Duration(milliseconds: 500));

    final now = DateTime.now();

    final fullList = List.generate(totalItems, (index) {
      return PayrollHistoryModel(id: index.toString(), date: now.toIso8601String());
    });

    final startIndex = (currentPage - 1) * pageSize;
    final endIndex = (startIndex + pageSize).clamp(0, totalItems);
    final nextPageItems = startIndex < endIndex ? fullList.sublist(startIndex, endIndex) : <void>[];

    final isLastPage = endIndex >= totalItems;

    emit(
      state.copyWith(
        data: [...state.data, ...nextPageItems as List<PayrollHistoryModel>],
        reachAtEnd: isLastPage,
        loading: false,
      ),
    );
  }

  Future<void> _onRefreshPayrollHistoryList(RefreshPayrollHistoryList event, Emitter<PayrollHistoryState> emit) async {
    emit(const PayrollHistoryState());
    add(const FetchPayrollHistoryList());
  }

  Future<void> _onLoadMorePayrollHistoryList(
    LoadMorePayrollHistoryList event,
    Emitter<PayrollHistoryState> emit,
  ) async {
    if (state.reachAtEnd) return;
    add(const FetchPayrollHistoryList());
  }
}
