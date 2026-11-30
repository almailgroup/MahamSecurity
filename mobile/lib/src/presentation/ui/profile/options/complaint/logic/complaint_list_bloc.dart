import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

class _TabFilterState {
  String search = '';
  ComplaintStatus? selectStatus;
  SiteData? selectSite;
  String? fromDate;
  String? toDate;
}

base class ComplaintListBloc extends PaginationListBloc<ComplaintResponseData> {
  ComplaintListBloc(
    super.initialState, {
    required this.taskRepository,
    required this.loadingHandler,
    required this.companyRepository,
    required this.userRepository,
    this.initialSite,
    this.listArgument,
  }) {
    on<DeleteComplaintList>(onDeleteComplain);
    on<SearchComplainList>(_onSearchComplainList);
    on<DebouncedSearchComplainList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetSiteList>(_getSiteList);
    on<ClearComplaintFilters>(_onClearComplaintFilters);
    on<ChangeComplaintType>(_onChangeComplaintType);
    on<ExportComplaintListEvent>(_exportComplaintList);

    _siteTabFilter.selectSite = initialSite;
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  final CompanyRepository companyRepository;
  final UserRepository userRepository;
  final SiteData? initialSite;
  final ComplaintListArgument? listArgument;

  Timer? _debounce;
  List<SiteData>? siteList;
  int? complainType;

  final _siteTabFilter = _TabFilterState();
  final _siteSupervisorTabFilter = _TabFilterState();
  final _guardTabFilter = _TabFilterState();

  bool get _isSiteUser {
    final userData = userRepository.getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    return userType == UserType.siteSupervisor;
  }

  int get effectiveComplainType {
    if (complainType != null) return complainType!;
    if (listArgument?.complainType != null) return listArgument!.complainType!;
    return _isSiteUser ? ComplainType.siteSupervisor.type : ComplainType.siteManagement.type;
  }

  _TabFilterState get _activeFilterState {
    final currentType = effectiveComplainType;
    if (currentType == ComplainType.guard.type) return _guardTabFilter;
    if (currentType == ComplainType.siteSupervisor.type) return _siteSupervisorTabFilter;
    return _siteTabFilter;
  }

  int? _creatorUserType(int? requestComplainType) {
    if (listArgument?.creatorUserType != null) return listArgument!.creatorUserType;
    if (listArgument?.listScope == 'own' || listArgument?.listScope == 'assigned') return null;
    if (requestComplainType == ComplainType.siteSupervisor.type) return UserType.siteSupervisor.value;
    if (requestComplainType == ComplainType.siteManagement.type) return UserType.siteManagement.value;
    return null;
  }

  String? _requestSiteId(int? requestComplainType, _TabFilterState active) {
    if (requestComplainType == ComplainType.siteSupervisor.type) return null;
    if (requestComplainType == ComplainType.guard.type && initialSite == null) return null;
    return active.selectSite?.id;
  }

  String get search => _activeFilterState.search;

  ComplaintStatus? get selectStatus => _activeFilterState.selectStatus;

  SiteData? get selectSite => _activeFilterState.selectSite;

  String? get fromDate => _activeFilterState.fromDate;

  String? get toDate => _activeFilterState.toDate;

  bool get isFilterApplied {
    final active = _activeFilterState;
    return active.search.isNotEmpty ||
        active.selectStatus != null ||
        (active.selectSite != null && active.selectSite?.id != initialSite?.id) ||
        active.fromDate != null ||
        active.toDate != null;
  }

  @override
  Future<List<ComplaintResponseData>> fetchListData(int page) => _getList(page);

  Future<List<ComplaintResponseData>> _getList(int page) async {
    final userData = userRepository.getCurrentUser();
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final requestComplainType = switch (userType) {
      UserType.guard => null,
      UserType.company || UserType.companyRole || UserType.siteSupervisor => effectiveComplainType,
      _ => ComplainType.guard.type,
    };
    final active = _activeFilterState;
    final requestSiteId = _requestSiteId(requestComplainType, active);

    return taskRepository.getComplaintList(
      page: page,
      search: active.search.isEmpty ? null : active.search,
      status: active.selectStatus?.value,
      siteId: requestSiteId,
      complainType: requestComplainType,
      creatorUserType: _creatorUserType(requestComplainType),
      listScope: listArgument?.listScope,
      fromDate: active.fromDate,
      toDate: active.toDate,
    );
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<ComplaintResponseData>> emit) async {
    final userData = userRepository.getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    if (userType == UserType.guard || userType == UserType.siteSupervisor) {
      siteList = null;
      _siteTabFilter.selectSite = null;
      _siteSupervisorTabFilter.selectSite = null;
      _guardTabFilter.selectSite = null;
      return;
    }
    try {
      final result = await processRequest(() => companyRepository.getSiteList(page: 0, limit: 0));
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ComplaintResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  Future<void> onDeleteComplain(
    DeleteComplaintList event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(
        () => taskRepository.deleteComplain(complainId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void _onSearchComplainList(SearchComplainList event, Emitter<PaginationListState<ComplaintResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    _activeFilterState.search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchComplainList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchComplainList event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(
    OnApplyFilterEvent event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) {
    final active = _activeFilterState;
    if (event.selectStatus.isNullOrEmpty) {
      active.selectStatus = null;
    } else {
      active.selectStatus = ComplaintStatus.values.firstWhereOrNull(
        (element) => element.getLocalizedValue() == event.selectStatus,
      );
    }
    if (event.selectSite.isNullOrEmpty) {
      active.selectSite = null;
    } else {
      active.selectSite = siteList?.firstWhereOrNull(
        (element) => element.nameWithEmail == event.selectSite || element.name == event.selectSite,
      );
    }
    active.fromDate = event.fromDate;
    active.toDate = event.toDate;

    add(const DebouncedSearchComplainList());
  }

  FutureOr<void> _onClearComplaintFilters(
    ClearComplaintFilters event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) {
    final active = _activeFilterState;
    active.search = '';
    active.selectStatus = event.status;
    active.selectSite = initialSite;
    active.fromDate = event.fromDate;
    active.toDate = event.toDate;

    add(const DebouncedSearchComplainList());
  }

  FutureOr<void> _onChangeComplaintType(
    ChangeComplaintType event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) {
    if (complainType != event.complainType) {
      complainType = event.complainType;
      add(const DebouncedSearchComplainList());
    }
  }

  Future<void> _exportComplaintList(
    ExportComplaintListEvent event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) async {
    try {
      event.onStart();

      final userData = userRepository.getCurrentUser();
      UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
      final requestComplainType = switch (userType) {
        UserType.guard => null,
        UserType.company || UserType.companyRole || UserType.siteSupervisor => effectiveComplainType,
        _ => ComplainType.guard.type,
      };
      final active = _activeFilterState;
      final requestSiteId = _requestSiteId(requestComplainType, active);

      final Map<String, dynamic> queryParams = {
        if (active.search.isNotEmpty) 'search': active.search,
        if (active.selectStatus != null) 'status': active.selectStatus!.value,
        'siteId': ?requestSiteId,
        'complainType': ?requestComplainType,
        if (_creatorUserType(requestComplainType) != null) 'creatorUserType': _creatorUserType(requestComplainType),
        if (listArgument?.listScope != null) 'listScope': listArgument!.listScope,
        if (active.fromDate != null) 'fromDate': active.fromDate,
        if (active.toDate != null) 'toDate': active.toDate,
        'exportType': event.exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = event.exportType == 1 ? ExportType.excel : ExportType.pdf;

      final filePath = await exportService.downloadFile(
        endpoint: '/complain/export-complain',
        queryParameters: queryParams,
        fileNamePrefix: 'complaints',
        exportType: type,
      );

      event.onStop();
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      event.onStop();
      handleError(error, stackTrace);
    }
  }
}
