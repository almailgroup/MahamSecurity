import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/send_email_repository.dart';
import 'package:security_saas/src/data/services/network/response/send_email_response_data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/logic/send_email_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/logic/send_email_list_state.dart';

base class SendEmailListBloc extends PaginationListBloc<SendEmailData> {
  SendEmailListBloc(super.initialState, {required this.sendEmailRepository}) {
    on<SearchSendEmailList>(_onSearch);
    on<DebouncedSearchSendEmailList>(_performSearch);
    on<ChangeSendEmailFilter>(_onChangeFilter);
  }

  final SendEmailRepository sendEmailRepository;

  Timer? _debounce;
  String? search;

  @override
  Future<List<SendEmailData>> fetchListData(int page) {
    final currentState = state as SendEmailListState;
    return sendEmailRepository.getSendEmailList(
      page: page,
      search: search,
      targetType: currentState.targetTypeFilter?.value,
      fromDate: currentState.fromDateFilter != null ? DateFormat('yyyy-MM-dd').format(currentState.fromDateFilter!) : null,
      toDate: currentState.toDateFilter != null ? DateFormat('yyyy-MM-dd').format(currentState.toDateFilter!) : null,
    );
  }

  void _onSearch(SearchSendEmailList event, Emitter<PaginationListState<SendEmailData>> emit) {
    search = event.query.trim();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchSendEmailList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchSendEmailList event,
    Emitter<PaginationListState<SendEmailData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await fetchListData(1);
      emit(state.copyWith(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  Future<void> _onChangeFilter(
    ChangeSendEmailFilter event,
    Emitter<PaginationListState<SendEmailData>> emit,
  ) async {
    final currentState = state as SendEmailListState;
    emit(
      currentState.copyWith(
        targetTypeFilter: event.targetType,
        fromDateFilter: event.fromDate,
        toDateFilter: event.toDate,
        clearTargetTypeFilter: event.clearTargetType,
        clearFromDateFilter: event.clearFromDate,
        clearToDateFilter: event.clearToDate,
        loading: true,
        error: null,
      ),
    );
    try {
      final result = await fetchListData(1);
      final newState = state as SendEmailListState;
      emit(newState.copyWith(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      final newState = state as SendEmailListState;
      emit(newState.copyWith(loading: false, error: error));
    }
  }

  @override
  Future<void> onRefreshPaginationList(RefreshPaginationList event, Emitter<PaginationListState<SendEmailData>> emit) async {
    final currentState = state as SendEmailListState;
    emit(currentState.copyWith(loading: true, data: []));
    add(const FetchPaginationList());
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
