import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/logic/shift_event.dart';

base class ShiftBloc extends PaginationListBloc<GuardShiftData> {
  ShiftBloc(
    super.initialState, {
    required this.guardRepository,
    required this.loadingHandler,
    required this.companyRepository,
  }) {
    on<SearchShiftList>(_onSearchShiftList);
    on<DebouncedShiftList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
  }

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;
  final CompanyRepository companyRepository;

  Timer? _debounce;
  String? search;
  String? fromDate;
  String? toDate;
  List<SiteData>? siteList;
  SiteData? selectSite;

  @override
  Future<List<GuardShiftData>> fetchListData(int page) => _getList(page);

  Future<List<GuardShiftData>> _getList(int page) async {
    return guardRepository.getGuardShift(
      limit: pageSize,
      page: page,
      search: search,
      fromDate: fromDate,
      toDate: toDate,
    );
  }

  FutureOr<void> _onSearchShiftList(SearchShiftList event, Emitter<PaginationListState<GuardShiftData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedShiftList());
    });
  }

  Future<void> _performSearch(DebouncedShiftList event, Emitter<PaginationListState<GuardShiftData>> emit) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<GuardShiftData>> emit) {
    if (event.fromDate != null) {
      if (event.fromDate!.isEmpty) {
        fromDate = null;
      } else {
        fromDate = event.fromDate;
      }
    }
    if (event.toDate != null) {
      if (event.toDate!.isEmpty) {
        toDate = null;
      } else {
        toDate = event.toDate;
      }
    }
    add(const DebouncedShiftList());
  }
}
