import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/logic/payroll_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class PayrollListBloc extends PaginationListBloc<PayrollResponseData> {
  PayrollListBloc(
    super.initialState, {
    required this.userRepository,
    required this.loadingHandler,
    this.filterByAssigneeType = false,
  }) {
    on<SearchPayrollList>(_onSearchPayrollList);
    on<DebouncedSearchPayrollList>(_performSearch);
    on<ChangePayrollWorkforceTab>(_onChangeWorkforceTab);
  }

  final UserRepository userRepository;
  final LoadingHandler loadingHandler;
  final bool filterByAssigneeType;
  int assigneeUserType = UserType.guard.value;
  Timer? _debounce;
  String? search;

  @override
  Future<List<PayrollResponseData>> fetchListData(int page) => _getList(page);

  Future<List<PayrollResponseData>> _getList(int page) async {
    return userRepository.getCompanyPayrollList(
      page: page,
      search: search,
      assigneeUserType: filterByAssigneeType ? assigneeUserType : null,
    );
  }

  void _onSearchPayrollList(SearchPayrollList event, Emitter<PaginationListState<PayrollResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchPayrollList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchPayrollList event,
    Emitter<PaginationListState<PayrollResponseData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  void _onChangeWorkforceTab(
    ChangePayrollWorkforceTab event,
    Emitter<PaginationListState<PayrollResponseData>> emit,
  ) {
    if (!filterByAssigneeType || assigneeUserType == event.assigneeUserType) return;
    assigneeUserType = event.assigneeUserType;
    search = null;
    add(const DebouncedSearchPayrollList());
  }
}
