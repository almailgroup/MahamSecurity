import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../selfie_reminder_flow.dart';
import 'missed_selfie_actions_event.dart';

base class MissedSelfieActionsBloc extends PaginationListBloc<MissedSelfieActionModel> {
  MissedSelfieActionsBloc(
    super.initialState, {
    required this.guardRepository,
    required this.companyRepository,
    required this.userRepository,
    required this.loadingHandler,
  }) {
    on<SearchMissedSelfieActions>(_onSearch);
    on<DebouncedSearchMissedSelfieActions>(_performSearch);
    on<FilterMissedSelfieActions>(_onFilter);
    on<ClearMissedSelfieActionsFilters>(_onClearFilters);
    on<ChangeMissedSelfieListType>(_onChangeListType);
    on<ExportMissedSelfieActionsListEvent>(_exportMissedSelfieActionsList);
  }

  final GuardRepository guardRepository;
  final CompanyRepository companyRepository;
  final UserRepository userRepository;
  final LoadingHandler loadingHandler;

  Timer? _debounce;
  String? search;
  String? siteId;
  String? startDate;
  String? endDate;
  String? fromDate;
  String? toDate;
  String listType = SelfieReminderListType.missed;
  List<SiteData> siteList = [];

  bool get isFilterApplied =>
      siteId != null ||
      (startDate != null && startDate!.isNotEmpty) ||
      (endDate != null && endDate!.isNotEmpty) ||
      (fromDate != null && fromDate!.isNotEmpty) ||
      (toDate != null && toDate!.isNotEmpty);

  Future<void> getFilterData() async {
    final shouldFetchSites = UserType.fromValue(userRepository.getCurrentUser()?.userType)?.showsSiteFilterInLists ?? false;
    if (!shouldFetchSites || siteList.isNotEmpty) return;
    try {
      await processRequest(() async {
        siteList = await companyRepository.getSiteList(page: 0, limit: 0);
      }, loadingHandler: loadingHandler.handleLoading);
    } catch (e) {
      // ignore
    }
  }

  @override
  Future<List<MissedSelfieActionModel>> fetchListData(int page) {
    return guardRepository.getMissedSelfieReminders(
      limit: pageSize,
      page: page,
      search: search,
      siteId: siteId,
      startDate: startDate ?? fromDate,
      endDate: endDate ?? toDate,
      fromDate: fromDate ?? startDate,
      toDate: toDate ?? endDate,
      listType: listType,
    );
  }

  void _onSearch(SearchMissedSelfieActions event, Emitter<PaginationListState<MissedSelfieActionModel>> emit) {
    search = event.query.trim().toLowerCase();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchMissedSelfieActions());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchMissedSelfieActions event,
    Emitter<PaginationListState<MissedSelfieActionModel>> emit,
  ) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onFilter(FilterMissedSelfieActions event, Emitter<PaginationListState<MissedSelfieActionModel>> emit) {
    siteId = event.siteId;
    startDate = event.startDate;
    endDate = event.endDate;
    fromDate = event.fromDate;
    toDate = event.toDate;
    add(const DebouncedSearchMissedSelfieActions());
  }

  FutureOr<void> _onChangeListType(
    ChangeMissedSelfieListType event,
    Emitter<PaginationListState<MissedSelfieActionModel>> emit,
  ) {
    if (listType == event.listType) return null;
    listType = event.listType;
    add(const DebouncedSearchMissedSelfieActions());
    return null;
  }

  FutureOr<void> _onClearFilters(ClearMissedSelfieActionsFilters event, Emitter<PaginationListState<MissedSelfieActionModel>> emit) {
    siteId = null;
    startDate = null;
    endDate = null;
    fromDate = null;
    toDate = null;
    add(const DebouncedSearchMissedSelfieActions());
  }

  Future<void> _exportMissedSelfieActionsList(
    ExportMissedSelfieActionsListEvent event,
    Emitter<PaginationListState<MissedSelfieActionModel>> emit,
  ) async {
    try {
      event.onStart();
      final Map<String, dynamic> queryParams = {
        'exportType': event.exportType,
        if (search?.isNotEmpty == true) 'search': search,
        if (siteId?.isNotEmpty == true) 'siteId': siteId,
        if (startDate?.isNotEmpty == true) 'startDate': startDate,
        if (endDate?.isNotEmpty == true) 'endDate': endDate,
        if (fromDate?.isNotEmpty == true) 'fromDate': fromDate,
        if (toDate?.isNotEmpty == true) 'toDate': toDate,
        'listType': listType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = event.exportType == 1 ? ExportType.excel : ExportType.pdf;

      final filePath = await exportService.downloadFile(
        endpoint: '/selfie-reminders/missed/export',
        queryParameters: queryParams,
        fileNamePrefix: 'missed-selfie-actions',
        exportType: type,
      );
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      event.onStop();
    }
  }
}

